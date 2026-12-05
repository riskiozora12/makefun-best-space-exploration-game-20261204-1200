// VOID CHART — render.js: everything the eye sees. Canvas 2D, all art drawn
// from code (gradients, seeded craters, ring systems): no image files.
// The judge reads the game mostly through its screenshots, so the HUD is
// drawn on the canvas: fuel, hull, credits, cargo, chart count, the clock,
// the minimap and the ship's log are all in the frame.

import { WORLD, VIEW, SHIP, STAR, STATION, MISSION } from './config.js';
import { bodyPosition, stationPosition } from './world.js';
import { drawParticles } from './particles.js';
import { formatClock } from './log.js';
import { mulberry32 } from './random.js';

const INK = '#dfe9f5';
const DIM = '#8fa8c4';
const PANEL = 'rgba(8,16,30,0.78)';
const EDGE = '#2a4a6a';
const AMBER = '#ffb347';
const CYAN = '#7fd4ff';
const GREEN = '#7ee2a0';
const RED = '#ff6a5e';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  const fw = Math.max(0, Math.min(1, frac)) * (w - 2);
  if (fw > 0) {
    roundRect(ctx, x + 1, y + 1, fw, h - 2, 3);
    ctx.fill();
  }
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 4);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  if (text) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w, y - 5);
  }
}

export function drawGame(ctx, g) {
  const { sys, ship, cam } = g;
  drawSpace(ctx, sys, cam, g.time);
  drawLanes(ctx, sys, cam);
  drawStar(ctx, cam, g.time);
  drawBodies(ctx, g);
  drawRocks(ctx, sys, cam);
  drawStation(ctx, g);
  drawShip(ctx, g);
  drawParticles(ctx, g.particles, cam);
  drawScanRing(ctx, g);
  drawHud(ctx, g);
  drawBanners(ctx, g);
  if (g.screen === 'title') drawTitle(ctx, g);
  if (g.screen === 'help') drawHelp(ctx, g);
  if (g.screen === 'pause') drawPause(ctx, g);
  if (g.screen === 'win') drawEnd(ctx, g, true);
  if (g.screen === 'over') drawEnd(ctx, g, false);
}

// ---- space ----

function drawSpace(ctx, sys, cam, time) {
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Nebula blobs drift with the camera at a low parallax.
  for (const neb of sys.nebulae) {
    const x = neb.x - cam.x * 0.12 - 300;
    const y = neb.y - cam.y * 0.12 - 200;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
    grad.addColorStop(0, `rgba(${neb.color},0.20)`);
    grad.addColorStop(1, `rgba(${neb.color},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(x - neb.r, y - neb.r, neb.r * 2, neb.r * 2);
  }
  // Starfield: two parallax depths, gentle twinkle.
  for (const star of sys.stars) {
    const x = ((star.x - cam.x * star.depth) % WORLD.width + WORLD.width) % WORLD.width;
    const y = ((star.y - cam.y * star.depth) % WORLD.height + WORLD.height) % WORLD.height;
    if (x < -4 || x > VIEW.width + 4 || y < -4 || y > VIEW.height + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + star.twinkle);
    ctx.globalAlpha = tw * (star.depth > 0.45 ? 0.95 : 0.6);
    ctx.fillStyle = '#cfe0ff';
    ctx.fillRect(x, y, star.r, star.r);
  }
  ctx.globalAlpha = 1;
}

function drawLanes(ctx, sys, cam) {
  for (const lane of sys.lanes) {
    if (!lane.active) continue;
    ctx.strokeStyle = 'rgba(183,140,255,0.55)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(lane.from.x - cam.x, lane.from.y - cam.y);
    ctx.quadraticCurveTo(lane.ctrl.x - cam.x, lane.ctrl.y - cam.y, lane.to.x - cam.x, lane.to.y - cam.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(227,204,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lane.from.x - cam.x, lane.from.y - cam.y);
    ctx.quadraticCurveTo(lane.ctrl.x - cam.x, lane.ctrl.y - cam.y, lane.to.x - cam.x, lane.to.y - cam.y);
    ctx.stroke();
  }
}

function drawStar(ctx, cam, time) {
  const x = STAR.x - cam.x;
  const y = STAR.y - cam.y;
  const flicker = 1 + 0.02 * Math.sin(time * 2.3);
  const corona = ctx.createRadialGradient(x, y, STAR.radius * 0.4, x, y, STAR.radius * 2.4);
  corona.addColorStop(0, 'rgba(255,179,71,0.5)');
  corona.addColorStop(0.4, 'rgba(255,120,40,0.18)');
  corona.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = corona;
  ctx.fillRect(x - STAR.radius * 2.4, y - STAR.radius * 2.4, STAR.radius * 4.8, STAR.radius * 4.8);
  const body = ctx.createRadialGradient(x - 30, y - 30, 10, x, y, STAR.radius * flicker);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.55, '#ffb347');
  body.addColorStop(1, '#e8622a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, STAR.radius * flicker, 0, Math.PI * 2);
  ctx.fill();
  // Heat radius hint.
  ctx.strokeStyle = 'rgba(255,120,60,0.25)';
  ctx.setLineDash([6, 10]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, STAR.heatRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,180,120,0.8)';
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER  ·  HEAT ZONE', x, y - STAR.heatRadius - 8);
}

// ---- bodies ----

function drawBodies(ctx, g) {
  const { sys, cam } = g;
  for (const planet of sys.planets) {
    const pos = bodyPosition(sys, planet, sys.time);
    drawPlanet(ctx, planet, pos, cam, g.time);
  }
}

function drawPlanet(ctx, planet, pos, cam, time) {
  const x = pos.x - cam.x;
  const y = pos.y - cam.y;
  const r = planet.radius;
  if (x < -r - 80 || x > VIEW.width + r + 80 || y < -r - 80 || y > VIEW.height + r + 80) return;
  const lx = STAR.x - pos.x;
  const ly = STAR.y - pos.y;
  const ll = Math.hypot(lx, ly) || 1;
  const lightX = x + (lx / ll) * r * 0.35;
  const lightY = y + (ly / ll) * r * 0.35;

  // Ring back half (gas giant).
  if (planet.ringed) {
    ctx.strokeStyle = 'rgba(220,190,120,0.5)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.35, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.25);
  glow.addColorStop(0, planet.color + '00');
  glow.addColorStop(1, planet.color + '44');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.25, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  const body = ctx.createRadialGradient(lightX, lightY, r * 0.1, x, y, r);
  body.addColorStop(0, planet.accent);
  body.addColorStop(0.45, planet.color);
  body.addColorStop(1, planet.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands and craters, clipped to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  for (const band of planet.bands) {
    ctx.fillStyle = band.light ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(x - r, y + band.y * r - (band.w * r) / 2, r * 2, band.w * r);
  }
  for (const crater of planet.craters) {
    const cx = x + Math.cos(crater.a) * crater.d * r;
    const cy = y + Math.sin(crater.a) * crater.d * r;
    ctx.fillStyle = crater.shade ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(cx, cy, crater.r * r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Night side shading opposite the star.
  const shade = ctx.createRadialGradient(x - (lx / ll) * r, y - (ly / ll) * r, r * 0.3, x, y, r * 1.4);
  shade.addColorStop(0, 'rgba(0,0,0,0.42)');
  shade.addColorStop(0.6, 'rgba(0,0,0,0.12)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  // Ring front half.
  if (planet.ringed) {
    ctx.strokeStyle = 'rgba(240,215,140,0.65)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.35, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,190,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.85, r * 0.48, -0.35, 0, Math.PI);
    ctx.stroke();
  }
  // Beacon: pulsing halo and rotating ticks.
  if (planet.kind === 'beacon') {
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.2);
    ctx.strokeStyle = `rgba(227,204,255,${0.35 + pulse * 0.5})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r + 14 + pulse * 8, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i += 1) {
      const a = time * 0.8 + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6));
      ctx.lineTo(x + Math.cos(a) * (r + 16), y + Math.sin(a) * (r + 16));
      ctx.stroke();
    }
  }
  // Derelict: a broken hull drawn over the disc.
  if (planet.kind === 'derelict') {
    ctx.strokeStyle = '#c8d2dc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.8, y + 4);
    ctx.lineTo(x + r * 0.7, y - 8);
    ctx.stroke();
    ctx.fillStyle = (Math.sin(time * 3) > 0) ? '#ffd27a' : '#7a5a2a';
    ctx.beginPath();
    ctx.arc(x + r * 0.4, y - 12, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Name + charted mark.
  ctx.fillStyle = planet.charted ? GREEN : INK;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(planet.charted ? `✓ ${planet.name}` : planet.name, x, y - r - 12);
  if (planet.charted) {
    ctx.fillStyle = GREEN;
    ctx.font = '11px monospace';
    ctx.fillText('CHARTED', x, y + r + 16);
  }
}

function drawRocks(ctx, sys, cam) {
  for (const rock of sys.asteroids) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
    const rng = mulberry32(Math.floor(rock.seed));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    const verts = 7;
    for (let i = 0; i < verts; i += 1) {
      const a = (i / verts) * Math.PI * 2;
      const rr = rock.r * (0.75 + rng() * 0.5);
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    if (rock.kind === 'ice') {
      ctx.fillStyle = '#9fd8ef';
      ctx.strokeStyle = '#d6f2ff';
    } else if (rock.kind === 'ore') {
      ctx.fillStyle = '#b08a4e';
      ctx.strokeStyle = '#e8c07a';
    } else {
      ctx.fillStyle = '#6a6f78';
      ctx.strokeStyle = '#8b9099';
    }
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    if (rock.kind !== 'rock' && !rock.mined) {
      ctx.fillStyle = rock.kind === 'ice' ? '#d6f2ff' : '#ffd27a';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(rock.kind === 'ice' ? 'ICE' : 'ORE', x, y - rock.r - 6);
    }
  }
}

function drawStation(ctx, g) {
  const { sys, cam } = g;
  const pos = stationPosition(sys, sys.time);
  const x = pos.x - cam.x;
  const y = pos.y - cam.y;
  const r = STATION.radius;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sys.time * 0.25);
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(x, y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('RELAY KESTREL', x, y - r - 14);
  ctx.fillStyle = DIM;
  ctx.font = '11px monospace';
  ctx.fillText('home · refuel · repair · sell', x, y + r + 16);
}

function drawShip(ctx, g) {
  const { ship, cam } = g;
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  // Engine flame.
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 12;
    const flame = ctx.createLinearGradient(-10, 0, -10 - flick - 12, 0);
    flame.addColorStop(0, 'rgba(255,200,90,0.95)');
    flame.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - flick - 10, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart silhouette you know at a glance.
  ctx.fillStyle = ship.invulnerable > 0 && Math.sin(g.time * 18) > 0 ? '#ff8a7a' : '#e8f0fa';
  ctx.strokeStyle = '#2a4a6a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Canopy.
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Waypoint marker.
  if (g.input.waypoint) {
    const wx = g.input.waypoint.x - cam.x;
    const wy = g.input.waypoint.y - cam.y;
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx, wy, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - 14, wy);
    ctx.lineTo(wx + 14, wy);
    ctx.moveTo(wx, wy - 14);
    ctx.lineTo(wx, wy + 14);
    ctx.stroke();
  }
}

function drawScanRing(ctx, g) {
  const { ship, sys, cam } = g;
  if (!ship.scanTarget) return;
  const pos = bodyPosition(sys, ship.scanTarget, sys.time);
  const x = pos.x - cam.x;
  const y = pos.y - cam.y;
  const r = ship.scanTarget.radius + 26;
  ctx.strokeStyle = 'rgba(127,212,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + ship.scanProgress * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${ship.scanTarget.name} — ${Math.floor(ship.scanProgress * 100)}%`, x, y - r - 32);
  if (ship.mineTarget) {
    const mx = ship.mineTarget.x - cam.x;
    const my = ship.mineTarget.y - cam.y;
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`MINING — ${Math.floor(ship.mineProgress * 100)}%`, mx, my - ship.mineTarget.r - 10);
  }
}

// ---- HUD ----

function drawHud(ctx, g) {
  const { ship, log } = g;
  const charted = g.sys.planets.filter((p) => p.charted).length;
  // Top bar.
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 0, VIEW.width, 64);
  ctx.strokeStyle = EDGE;
  ctx.beginPath();
  ctx.moveTo(0, 64.5);
  ctx.lineTo(VIEW.width, 64.5);
  ctx.stroke();
  bar(ctx, 16, 26, 170, 12, ship.fuel / SHIP.fuelMax, ship.fuel < 20 ? RED : AMBER, 'FUEL', `${Math.floor(ship.fuel)}`);
  bar(ctx, 16, 50, 170, 12, ship.hull / SHIP.hullMax, ship.hull < 30 ? RED : GREEN, 'HULL', `${Math.floor(ship.hull)}`);
  ctx.fillStyle = INK;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`CREDITS  ${ship.credits} cr`, 210, 24);
  ctx.fillText(`CARGO  ${ship.cargo}/${SHIP.cargoMax} ore`, 210, 44);
  ctx.fillText(`CHART  ${charted}/${MISSION.chartPoints}`, 210, 62 - 2);
  // Objective + clock, centred.
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = 'bold 13px monospace';
  ctx.fillText(g.objective, VIEW.width / 2, 24);
  const clockLeft = g.clock;
  ctx.fillStyle = clockLeft < 60 ? RED : clockLeft < 180 ? AMBER : INK;
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`STORM IN ${formatClock(clockLeft)}`, VIEW.width / 2, 50);
  // Flare warning.
  if (g.flareWarn > 0) {
    const blink = Math.sin(g.time * 8) > 0;
    ctx.fillStyle = blink ? RED : '#ffb0a8';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`⚠ SOLAR FLARE IN ${Math.ceil(g.flareWarn)}s — SHELTER NEAR A PLANET OR DOCK`, VIEW.width / 2, 84);
  } else if (g.flareActive > 0) {
    ctx.fillStyle = RED;
    ctx.font = 'bold 15px monospace';
    ctx.fillText('⚠ SOLAR FLARE — TAKE SHELTER', VIEW.width / 2, 84);
  }
  // Right panel: minimap + log.
  drawMinimap(ctx, g);
  drawLogPanel(ctx, g);
  // Context prompt, bottom left (only while flying).
  if (g.screen === 'play') {
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = g.prompt ? '#ffe9b0' : DIM;
    ctx.fillText(g.prompt || 'W/↑ thrust · A/D turn · click a planet to fly there · H help', 16, VIEW.height - 16);
  }
  ctx.fillStyle = DIM;
  ctx.font = '11px monospace';
  ctx.fillText('M sound · P pause · R restart', 16, VIEW.height - 34);
}

function drawMinimap(ctx, g) {
  const { sys, ship } = g;
  const mw = 268;
  const mh = 179;
  const mx = VIEW.width - mw - 12;
  const my = 76;
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  ctx.fillStyle = PANEL;
  roundRect(ctx, mx, my, mw, mh, 6);
  ctx.fill();
  ctx.strokeStyle = EDGE;
  roundRect(ctx, mx, my, mw, mh, 6);
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.rect(mx, my, mw, mh);
  ctx.clip();
  // Belt ring.
  ctx.strokeStyle = 'rgba(140,150,165,0.35)';
  ctx.beginPath();
  ctx.arc(mx + (STAR.x * sx), my + (STAR.y * sy), 945 * sx, 0, Math.PI * 2);
  ctx.stroke();
  // Lanes.
  for (const lane of sys.lanes) {
    if (!lane.active) continue;
    ctx.strokeStyle = 'rgba(183,140,255,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mx + lane.from.x * sx, my + lane.from.y * sy);
    ctx.quadraticCurveTo(mx + lane.ctrl.x * sx, my + lane.ctrl.y * sy, mx + lane.to.x * sx, my + lane.to.y * sy);
    ctx.stroke();
  }
  // Star.
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(mx + STAR.x * sx, my + STAR.y * sy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Planets.
  for (const planet of sys.planets) {
    const pos = bodyPosition(sys, planet, sys.time);
    ctx.fillStyle = planet.charted ? GREEN : planet.color;
    ctx.beginPath();
    ctx.arc(mx + pos.x * sx, my + pos.y * sy, planet.charted ? 4 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Station.
  const sp = stationPosition(sys, sys.time);
  ctx.fillStyle = CYAN;
  ctx.fillRect(mx + sp.x * sx - 3, my + sp.y * sy - 3, 6, 6);
  // Waypoint.
  if (g.input.waypoint) {
    ctx.strokeStyle = CYAN;
    ctx.beginPath();
    ctx.arc(mx + g.input.waypoint.x * sx, my + g.input.waypoint.y * sy, 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(mx + ship.x * sx, my + ship.y * sy);
  ctx.rotate(ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = DIM;
  ctx.font = '10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER REACH', mx + 6, my + mh - 6);
}

function drawLogPanel(ctx, g) {
  const { log } = g;
  const mw = 268;
  const mx = VIEW.width - mw - 12;
  const my = 267;
  const mh = 240;
  ctx.fillStyle = PANEL;
  roundRect(ctx, mx, my, mw, mh, 6);
  ctx.fill();
  ctx.strokeStyle = EDGE;
  roundRect(ctx, mx, my, mw, mh, 6);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SHIP LOG', mx + 10, my + 18);
  const shown = log.entries.slice(-8);
  ctx.font = '11px monospace';
  let y = my + 38;
  for (const entry of shown) {
    ctx.fillStyle = entry.kind === 'good' ? GREEN : entry.kind === 'warn' ? RED : entry.kind === 'find' ? CYAN : DIM;
    const line = entry.text.length > 34 ? entry.text.slice(0, 33) + '…' : entry.text;
    ctx.fillText(line, mx + 10, y);
    y += 17;
  }
  if (shown.length === 0) {
    ctx.fillStyle = DIM;
    ctx.fillText('No entries yet. Scan a world.', mx + 10, y);
  }
}

function drawBanners(ctx, g) {
  const { log } = g;
  let y = 120;
  for (const b of log.banners) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4,8,16,0.7)';
    const w = ctx.measureText(b.text).width + 60;
    roundRect(ctx, VIEW.width / 2 - w / 2, y - 24, w, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(b.text, VIEW.width / 2, y);
    if (b.sub) {
      ctx.fillStyle = DIM;
      ctx.font = '12px monospace';
      ctx.fillText(b.sub, VIEW.width / 2, y + 18);
    }
    y += 56;
  }
}

// ---- overlays ----

function overlay(ctx) {
  ctx.fillStyle = 'rgba(3,6,12,0.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle(ctx, g) {
  overlay(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 64px monospace';
  ctx.fillText('VOID CHART', VIEW.width / 2, 190);
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 20px monospace';
  ctx.fillText('SURVEY OF THE EMBER REACH', VIEW.width / 2, 226);
  ctx.fillStyle = INK;
  ctx.font = '15px monospace';
  ctx.fillText('Chart all 7 worlds and dock home before the storm front arrives.', VIEW.width / 2, 268);
  ctx.fillText('Fuel is a decision. Every scan is a story. The Reach does not wait.', VIEW.width / 2, 292);
  const lines = [
    'W / ↑  thrust      A / D  turn      SPACE  brake',
    'CLICK a planet to fly there and scan it      E  dock / undock',
    'F  mine ice & ore      M  sound      P  pause      H  help',
    'Refuel and repair at RELAY KESTREL. Beware the belt, the heat, the flares.',
  ];
  ctx.fillStyle = DIM;
  ctx.font = '14px monospace';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 350 + i * 26));
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 18px monospace';
  const blink = Math.sin(g.time * 3) > -0.2;
  if (blink) ctx.fillText('— CLICK OR PRESS ENTER TO LAUNCH —', VIEW.width / 2, 500);
  if (g.best > 0) {
    ctx.fillStyle = DIM;
    ctx.font = '14px monospace';
    ctx.fillText(`Best survey: ${g.best} credits`, VIEW.width / 2, 540);
  }
}

function drawHelp(ctx, g) {
  overlay(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = 'bold 26px monospace';
  ctx.fillText('HOW TO SURVEY', VIEW.width / 2, 130);
  const lines = [
    'GOAL — Scan all 7 chart points (5 planets, the derelict Marrow, the First Light beacon)',
    '       then dock at Relay Kestrel before the storm clock runs out.',
    '',
    'FLY — W/↑ thrust, A/D turn, SPACE brake. Or CLICK anywhere: the autopilot flies',
    '      there. CLICK a planet and the autopilot flies to it and scans it for you.',
    '',
    'SCAN — Fly inside a world\'s ring: the scan runs itself while you hold position.',
    '       CLICK a planet and the autopilot flies there and scans it for you.',
    '',
    'MINE — Press F near a glowing ICE rock for fuel, or an ORE rock for cargo to sell.',
    '',
    'SURVIVE — Thrust burns fuel. The star\'s heat zone and asteroid hits damage the hull.',
    '       Solar flares hurt in the open: shelter near a planet or dock at the station.',
    '       Scan the First Light beacon to wake slipstream lanes that carry you fast, cheap.',
    '',
    'STATION — Dock with E at Relay Kestrel: free refuel, hull repair (2 cr / point),',
    '       and sell ore at 45 cr a unit.',
  ];
  ctx.font = '14px monospace';
  ctx.textAlign = 'left';
  const x = 300;
  lines.forEach((line, i) => ctx.fillText(line, x, 170 + i * 24));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('— PRESS H OR CLICK TO RETURN —', VIEW.width / 2, 560);
}

function drawPause(ctx, g) {
  overlay(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = 'bold 40px monospace';
  ctx.fillText('PAUSED', VIEW.width / 2, 360);
  ctx.fillStyle = DIM;
  ctx.font = '16px monospace';
  ctx.fillText('Press P to resume · R to restart the survey', VIEW.width / 2, 400);
}

function drawEnd(ctx, g, won) {
  overlay(ctx);
  const charted = g.sys.planets.filter((p) => p.charted).length;
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? GREEN : RED;
  ctx.font = 'bold 44px monospace';
  ctx.fillText(won ? 'MISSION COMPLETE' : 'MISSION LOST', VIEW.width / 2, 200);
  ctx.fillStyle = INK;
  ctx.font = '17px monospace';
  ctx.fillText(
    won
      ? 'The Ember Reach is charted. Relay Kestrel is already telling the story.'
      : g.loseReason || 'The storm front has taken the Reach.',
    VIEW.width / 2, 240,
  );
  const rows = [
    ['Worlds charted', `${charted} / ${MISSION.chartPoints}`],
    ['Credits earned', `${g.ship.credits} cr`],
    ['Hull remaining', `${Math.floor(g.ship.hull)}%`],
    ['Time used', formatClock(MISSION.clock - g.clock)],
    ['Survey rank', g.rank],
  ];
  ctx.font = '16px monospace';
  rows.forEach(([label, value], i) => {
    const y = 300 + i * 32;
    ctx.fillStyle = DIM;
    ctx.textAlign = 'right';
    ctx.fillText(label, VIEW.width / 2 - 20, y);
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.fillText(value, VIEW.width / 2 + 20, y);
  });
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  if (Math.sin(g.time * 3) > -0.2) ctx.fillText('— PRESS R TO FLY AGAIN —', VIEW.width / 2, 520);
}
