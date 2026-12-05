// VOID CHART — main.js: the game itself. Owns the state, the fixed-step loop,
// and every rule: flying, scanning, mining, docking, flares, the storm clock,
// winning and losing. Rendering lives in render.js; the world in world.js.
// The loop is deterministic for a seed: the screenshot scenes drive this
// same step function with the autopilot instead of the keyboard.

import { WORLD, VIEW, SHIP, STAR, MISSION, COSTS, RANKS } from './config.js';
import { generateSystem, updateWorld, bodyPosition, stationPosition, nearestChartPoint, nearestRock, laneBoost } from './world.js';
import { createShip, stepShip, damageShip, addFuel } from './ship.js';
import { createInput, attachInput, readControl, consumeClick } from './input.js';
import { createAudio, ensureAudio, setThrust, playScanPing, playCharted, playThud, playMine, playAlarm, playDock, setMuted } from './audio.js';
import { createLog, addLog, banner, pruneBanners } from './log.js';
import { createParticles, spawnThrust, spawnBurst, spawnRing, spawnFloater, updateParticles } from './particles.js';
import { autopilot, dodgePoint } from './autopilot.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;

export function createGame(canvas, opts = {}) {
  const seed = opts.seed ?? 1;
  const sys = generateSystem(seed);
  const stationPos = stationPosition(sys, 0);
  const g = {
    canvas,
    ctx: canvas.getContext('2d'),
    sys,
    ship: createShip({ x: stationPos.x + 90, y: stationPos.y + 40 }),
    input: createInput(),
    audio: createAudio(),
    log: createLog(),
    particles: createParticles(),
    screen: 'title',
    prevScreen: 'title',
    time: 0,
    clock: MISSION.clock,
    cam: { x: 0, y: 0 },
    flareTimer: MISSION.flareEvery,
    flareWarn: 0,
    flareActive: 0,
    objective: 'Chart the Reach — 0/7 worlds scanned',
    prompt: '',
    best: 0,
    rank: '',
    loseReason: '',
    muted: false,
    fuelWarned: false,
    reserveUsed: false,
    shot: opts.shot || null,
    shotDone: false,
  };
  g.cam.x = clamp(g.ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
  g.cam.y = clamp(g.ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
  // The screenshot scenes drive the same step through this method.
  g.step = (dt) => step(g, dt);
  addLog(g.log, 0, 'info', 'Survey skiff Kestrel, all systems green.');
  addLog(g.log, 0, 'info', 'Relay Kestrel: chart 7 points, dock home.');
  return g;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function chartedCount(g) {
  return g.sys.planets.filter((p) => p.charted).length;
}

function nearestUncharted(g) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of g.sys.planets) {
    if (planet.charted) continue;
    const pos = bodyPosition(g.sys, planet, g.sys.time);
    const d = Math.hypot(pos.x - g.ship.x, pos.y - g.ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = planet;
    }
  }
  return best;
}

function rankFor(total) {
  for (const rank of RANKS) if (total >= rank.min) return rank.name;
  return RANKS[RANKS.length - 1].name;
}

function finishMission(g, won, reason) {
  const timeBonus = won ? Math.floor(g.clock) * 2 : 0;
  const hullBonus = won ? Math.floor(g.ship.hull) : 0;
  const total = g.ship.credits + timeBonus + hullBonus;
  g.rank = rankFor(total);
  g.ship.credits = total;
  if (won) g.best = Math.max(g.best, total);
  g.loseReason = reason || '';
  g.screen = won ? 'win' : 'over';
  setThrust(g.audio, false);
  if (won) playCharted(g.audio);
}

export function startGame(g) {
  g.screen = 'play';
  banner(g.log, g.time, 'SURVEY UNDERWAY', 'Chart 7 points — then dock home before the storm.', 4);
}

// One fixed step. Control comes from the keyboard, the mouse autopilot, or
// the screenshot stager — all through the same fields.
export function step(g, dt) {
  g.time += dt;
  pruneBanners(g.log, g.time);
  if (g.screen === 'title' || g.screen === 'help') {
    // The world turns slowly behind the title.
    updateWorld(g.sys, dt * 0.25);
    g.cam.x = clamp(g.sys.time * 12, 0, WORLD.width - VIEW.width);
    return;
  }
  if (g.screen === 'pause' || g.screen === 'win' || g.screen === 'over') return;

  const ship = g.ship;
  const sys = g.sys;

  // --- mission clock and solar flares ---
  g.clock -= dt;
  if (g.flareActive > 0) {
    g.flareActive -= dt;
  } else if (g.flareWarn > 0) {
    g.flareWarn -= dt;
    if (g.flareWarn <= 0) {
      g.flareActive = MISSION.flareLength;
      playAlarm(g.audio);
      const sheltered = ship.docked || sys.planets.some((p) => {
        const pos = bodyPosition(sys, p, sys.time);
        return Math.hypot(pos.x - ship.x, pos.y - ship.y) < p.radius + 300;
      });
      if (!sheltered) {
        damageShip(ship, MISSION.flareDamage);
        spawnBurst(g.particles, ship.x, ship.y, '#ff6a5e', 26, 200);
        addLog(g.log, g.time, 'warn', `Flare caught you in the open — hull -${MISSION.flareDamage}.`);
        playThud(g.audio);
      } else {
        addLog(g.log, g.time, 'good', 'Flare weathered in shelter.');
      }
    }
  } else {
    g.flareTimer -= dt;
    if (g.flareTimer <= 0) {
      g.flareWarn = MISSION.flareWarn;
      g.flareTimer = MISSION.flareEvery;
      playAlarm(g.audio);
      addLog(g.log, g.time, 'warn', 'Solar flare incoming — shelter near a planet or dock.');
    }
  }

  // --- input: manual keys cancel the autopilot ---
  const ctrl = readControl(g.input);
  const manual = ctrl.thrust || ctrl.turn !== 0 || ctrl.brake;
  if (manual) {
    g.input.waypoint = null;
    g.input.targetBody = null;
  }
  const click = consumeClick(g.input);
  if (click && !ship.docked) {
    // Click a planet to fly to it and scan; anywhere else sets a waypoint.
    let hit = null;
    let hitDist = Infinity;
    for (const planet of sys.planets) {
      const pos = bodyPosition(sys, planet, sys.time);
      const d = Math.hypot(pos.x - click.x, pos.y - click.y);
      if (d < planet.radius + 70 && d < hitDist) {
        hitDist = d;
        hit = planet;
      }
    }
    if (hit && !hit.charted) {
      g.input.targetBody = hit;
      g.input.waypoint = null;
      addLog(g.log, g.time, 'info', `Autopilot set: ${hit.name}.`);
    } else {
      g.input.waypoint = click;
      g.input.targetBody = null;
    }
  }

  let control = ctrl;
  if (!manual && (g.input.waypoint || g.input.targetBody)) {
    const auto = autopilot(ship, sys, g.input, sys.time);
    control = { thrust: auto.thrust, turn: auto.turn, brake: auto.brake, mine: false };
  }

  // --- fly ---
  stepShip(ship, control, dt);
  if (ship.thrusting) {
    const backX = ship.x - Math.cos(ship.angle) * 12;
    const backY = ship.y - Math.sin(ship.angle) * 12;
    spawnThrust(g.particles, backX, backY, ship.angle, 2);
  }
  setThrust(g.audio, ship.thrusting, 1);

  // Slipstream lanes carry a ship that rides them.
  const boost = laneBoost(sys, ship.x, ship.y, ship.vx, ship.vy);
  if (boost && !ship.docked) {
    ship.vx += boost.ax * boost.strength * dt;
    ship.vy += boost.ay * boost.strength * dt;
    if (Math.random() < 0.4) spawnThrust(g.particles, ship.x, ship.y, Math.atan2(boost.ay, boost.ax) + Math.PI, 1);
  }

  updateWorld(sys, dt);

  // --- star heat ---
  const starDist = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
  if (!ship.docked && starDist < STAR.heatRadius) {
    damageShip(ship, STAR.heatDamage * dt);
    if (Math.random() < dt * 2) spawnBurst(g.particles, ship.x, ship.y, '#ff8a3c', 3, 60);
  }

  // --- asteroid collisions: a gentle bump bounces; a fast hit hurts ---
  if (!ship.docked) {
    for (const rock of sys.asteroids) {
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.r + SHIP.radius) {
        const speed = Math.hypot(ship.vx, ship.vy);
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        // Reflect the velocity along the impact normal, damped.
        const vn = ship.vx * nx + ship.vy * ny;
        if (vn < 0) {
          ship.vx -= 1.6 * vn * nx;
          ship.vy -= 1.6 * vn * ny;
        }
        ship.x = rock.x + nx * (rock.r + SHIP.radius + 2);
        ship.y = rock.y + ny * (rock.r + SHIP.radius + 2);
        const dmg = speed < 80 ? 0 : Math.min(14, 3 + Math.floor(speed * 0.03));
        if (dmg > 0) {
          damageShip(ship, dmg);
          spawnBurst(g.particles, ship.x, ship.y, '#ffb347', 18, 170);
          playThud(g.audio);
          addLog(g.log, g.time, 'warn', `Hull strike — -${dmg}.`);
        }
        break;
      }
    }
  }

  // --- scanning: automatic inside a world's ring ---
  const near = nearestChartPoint(sys, ship.x, ship.y);
  if (!ship.docked && near && !near.body.charted && near.dist < SHIP.scanRange) {
    if (ship.scanTarget !== near.body) {
      ship.scanTarget = near.body;
      ship.scanProgress = 0;
      playScanPing(g.audio);
    }
    ship.scanProgress += dt / SHIP.scanTime;
    if (Math.random() < dt * 6) {
      const pos = bodyPosition(sys, near.body, sys.time);
      spawnRing(g.particles, pos.x, pos.y, '#7fd4ff');
    }
    if (ship.scanProgress >= 1) {
      const body = near.body;
      body.charted = true;
      ship.scanTarget = null;
      ship.scanProgress = 0;
      ship.credits += body.value;
      spawnFloater(g.particles, ship.x, ship.y - 30, `+${body.value} cr`, '#7ee2a0');
      spawnRing(g.particles, ship.x, ship.y, '#7ee2a0');
      playCharted(g.audio);
      addLog(g.log, g.time, 'find', `Charted ${body.name} — ${body.blurb}`);
      banner(g.log, g.time, `CHARTED: ${body.name}`, `+${body.value} credits`, 3);
      if (body.resource) {
        const gained = addFuel(ship, body.resource.amount);
        addLog(g.log, g.time, 'good', `${body.name} ice cache: +${Math.floor(gained)} fuel.`);
      }
      if (body.id === 'firstlight') {
        for (const lane of sys.lanes) lane.active = true;
        banner(g.log, g.time, 'SLIPSTREAM LANES AWAKE', 'The beacon lit two fast lanes across the Reach.', 4);
        addLog(g.log, g.time, 'good', 'First Light woke the slipstream lanes.');
      }
      if (chartedCount(g) === MISSION.chartPoints) {
        banner(g.log, g.time, 'ALL WORLDS CHARTED', 'Return to Relay Kestrel and dock.', 4);
      }
    }
  } else if (ship.scanTarget) {
    ship.scanProgress = Math.max(0, ship.scanProgress - dt * 0.2);
    if (ship.scanProgress === 0) ship.scanTarget = null;
  }

  // --- mining: hold F near a glowing rock ---
  const rock = nearestRock(sys, ship.x, ship.y);
  if (!ship.docked && ctrl.mine && rock && rock.dist < SHIP.mineRange) {
    if (ship.mineTarget !== rock.rock) {
      ship.mineTarget = rock.rock;
      ship.mineProgress = 0;
    }
    ship.mineProgress += dt / SHIP.mineTime;
    if (Math.random() < dt * 8) spawnBurst(g.particles, rock.rock.x, rock.rock.y, '#ffd27a', 2, 70);
    if (ship.mineProgress >= 1) {
      const target = rock.rock;
      target.mined = true;
      ship.mineTarget = null;
      ship.mineProgress = 0;
      playMine(g.audio);
      if (target.kind === 'ice') {
        const gained = addFuel(ship, 28);
        spawnFloater(g.particles, ship.x, ship.y - 30, `+${Math.floor(gained)} fuel`, '#9fd8ef');
        addLog(g.log, g.time, 'good', 'Mined ice — fuel reserves up.');
      } else {
        if (ship.cargo < SHIP.cargoMax) {
          ship.cargo += 1;
          spawnFloater(g.particles, ship.x, ship.y - 30, '+1 ore', '#ffd27a');
          addLog(g.log, g.time, 'good', 'Mined ore — cargo +1.');
        } else {
          addLog(g.log, g.time, 'warn', 'Cargo full — sell ore at Relay Kestrel.');
        }
      }
    }
  } else if (ship.mineTarget) {
    ship.mineProgress = Math.max(0, ship.mineProgress - dt * 0.3);
    if (ship.mineProgress === 0) ship.mineTarget = null;
  }

  // --- docking ---
  const stationPos = stationPosition(sys, sys.time);
  const stationDist = Math.hypot(stationPos.x - ship.x, stationPos.y - ship.y);
  if (g.input.interact) {
    g.input.interact = false;
    if (ship.docked) {
      ship.docked = false;
      addLog(g.log, g.time, 'info', 'Undocked from Relay Kestrel.');
    } else if (stationDist < SHIP.dockRange) {
      ship.docked = true;
      ship.x = stationPos.x;
      ship.y = stationPos.y;
      ship.vx = 0;
      ship.vy = 0;
      ship.scanTarget = null;
      ship.scanProgress = 0;
      playDock(g.audio);
      const missing = SHIP.hullMax - ship.hull;
      const repairCost = Math.floor(missing * COSTS.repairPerHull);
      const paid = Math.min(repairCost, ship.credits);
      const repaired = Math.floor(paid / COSTS.repairPerHull);
      ship.hull += repaired;
      ship.credits -= paid;
      const sold = ship.cargo * COSTS.orePrice;
      ship.credits += sold;
      ship.cargo = 0;
      const refuelled = addFuel(ship, SHIP.fuelMax);
      addLog(g.log, g.time, 'good', `Docked — fuel +${Math.floor(refuelled)}, hull +${repaired}, sold ore +${sold} cr.`);
      banner(g.log, g.time, 'DOCKED AT RELAY KESTREL', 'Refuelled · repaired · ore sold', 3);
      if (chartedCount(g) === MISSION.chartPoints) {
        finishMission(g, true);
        return;
      }
    }
  }
  if (ship.docked) {
    ship.x = stationPos.x;
    ship.y = stationPos.y;
  }

  // --- fuel warnings and the emergency reserve ---
  if (ship.fuel < 20 && !g.fuelWarned) {
    g.fuelWarned = true;
    addLog(g.log, g.time, 'warn', 'Fuel low — find ice or return to Relay Kestrel.');
    playAlarm(g.audio);
  }
  if (ship.fuel >= 25) g.fuelWarned = false;
  if (ship.fuel <= 0 && !g.reserveUsed) {
    g.reserveUsed = true;
    ship.fuel = 25;
    addLog(g.log, g.time, 'warn', 'Emergency reserve cracked open — 25 fuel. Get home.');
    banner(g.log, g.time, 'EMERGENCY RESERVE', '25 fuel — make it count.', 3);
  }

  // --- endings ---
  if (ship.hull <= 0) {
    finishMission(g, false, 'The Kestrel broke apart among the rocks.');
    return;
  }
  if (g.clock <= 0) {
    g.clock = 0;
    finishMission(g, false, 'The storm front arrived before the survey was done.');
    return;
  }

  // --- camera, objective, prompt ---
  const targetCamX = clamp(ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
  const targetCamY = clamp(ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
  g.cam.x += (targetCamX - g.cam.x) * Math.min(1, dt * 5);
  g.cam.y += (targetCamY - g.cam.y) * Math.min(1, dt * 5);

  const count = chartedCount(g);
  g.objective = count < MISSION.chartPoints
    ? `Chart the Reach — ${count}/${MISSION.chartPoints} · next: ${nearestUncharted(g)?.name ?? ''}`
    : 'All charted — dock at Relay Kestrel!';
  if (ship.docked) g.prompt = '[E] Undock';
  else if (stationDist < SHIP.dockRange) g.prompt = '[E] Dock at Relay Kestrel';
  else if (ship.scanTarget) g.prompt = `Scanning ${ship.scanTarget.name}… hold position`;
  else if (near && !near.body.charted && near.dist < SHIP.scanRange + 120) g.prompt = `Approaching ${near.body.name} — hold inside the ring to scan`;
  else if (rock && rock.dist < SHIP.mineRange + 60) g.prompt = `[F] Mine ${rock.rock.kind === 'ice' ? 'ice — fuel' : 'ore — cargo'}`;
  else g.prompt = '';

  updateParticles(g.particles, dt);
}

export function draw(g) {
  drawGame(g.ctx, g);
}

function keyHandler(g, event) {
  if (event.repeat) return;
  ensureAudio(g.audio);
  const code = event.code;
  if (code === 'KeyM') {
    g.muted = !g.muted;
    setMuted(g.audio, g.muted);
    return;
  }
  if (g.shot) return; // shot mode ignores keys
  if (code === 'Enter' && g.screen === 'title') {
    startGame(g);
    return;
  }
  if (code === 'KeyH') {
    if (g.screen === 'help') g.screen = g.prevScreen;
    else if (g.screen === 'play' || g.screen === 'title') {
      g.prevScreen = g.screen;
      g.screen = 'help';
    }
    return;
  }
  if (code === 'KeyP' && (g.screen === 'play' || g.screen === 'pause')) {
    g.screen = g.screen === 'play' ? 'pause' : 'play';
    return;
  }
  if (code === 'KeyR' && g.screen !== 'title') {
    restart(g);
  }
}

function restart(g) {
  const seed = (Date.now() % 100000) + 1;
  const fresh = createGame(g.canvas, { seed });
  // Keep the same canvas, audio context and best score.
  fresh.audio = g.audio;
  fresh.best = g.best;
  Object.keys(g).forEach((key) => delete g[key]);
  Object.assign(g, fresh);
  g.screen = 'play';
}

export function wireGame(g) {
  const canvas = g.canvas;
  attachInput(g.input, canvas, (sx, sy) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return { x: g.cam.x + sx * scaleX, y: g.cam.y + sy * scaleY };
  });
  window.addEventListener('keydown', (event) => keyHandler(g, event));
  canvas.addEventListener('click', () => {
    ensureAudio(g.audio);
    if (g.screen === 'title') startGame(g);
    else if (g.screen === 'help') g.screen = g.prevScreen;
  });
}

export function runLoop(g) {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += elapsed;
    let n = 0;
    while (acc >= STEP && n < 5) {
      step(g, STEP);
      acc -= STEP;
      n += 1;
    }
    if (n === 5) acc = 0;
    draw(g);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Boot: live play, or a staged screenshot scene.
export function boot(canvas, query) {
  const params = new URLSearchParams(query || '');
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 1);
  const g = createGame(canvas, { seed, shot });
  wireGame(g);
  window.__game = g; // live handle for debugging and play-testing
  if (shot) {
    stageShot(g, shot);
    draw(g);
    window.__shotReady = true;
    return g;
  }
  runLoop(g);
  return g;
}
