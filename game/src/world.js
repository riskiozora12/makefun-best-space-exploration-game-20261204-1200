// VOID CHART — world.js: the Ember Reach itself. Generates the star system from
// a seed, advances orbits and drifting rocks, and answers position questions.
// No DOM, no canvas: the simulation (and the screenshot scenes) run on this alone.

import { WORLD, BODIES, STAR, STATION, BELT, ROCKS, LANES } from './config.js';
import { mulberry32, range } from './random.js';

export function bodyPosition(sys, body, time) {
  if (body.kind === 'derelict' || body.kind === 'beacon') return { x: body.x, y: body.y };
  const angle = body.angle + body.speed * time;
  return {
    x: STAR.x + Math.cos(angle) * body.orbit,
    y: STAR.y + Math.sin(angle) * body.orbit,
  };
}

export function stationPosition(sys, time) {
  const angle = STATION.angle + STATION.speed * time;
  return {
    x: STAR.x + Math.cos(angle) * STATION.orbit,
    y: STAR.y + Math.sin(angle) * STATION.orbit,
  };
}

export function generateSystem(seed) {
  const rng = mulberry32(seed);
  const planets = BODIES.map((def) => ({
    ...def,
    charted: false,
    scanProgress: 0,
    // Pre-rolled surface detail so every render of a planet looks the same.
    craters: Array.from({ length: 9 }, () => ({
      a: rng() * Math.PI * 2,
      d: range(rng, 0.15, 0.8),
      r: range(rng, 0.06, 0.16),
      shade: rng() > 0.5,
    })),
    bands: Array.from({ length: 4 }, () => ({
      y: range(rng, -0.7, 0.7),
      w: range(rng, 0.08, 0.22),
      light: rng() > 0.5,
    })),
  }));

  // The asteroid belt: a ring of rocks between Vessa and Tethys.
  const asteroids = [];
  for (let i = 0; i < BELT.count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const radius = range(rng, BELT.inner, BELT.outer);
    asteroids.push({
      kind: 'rock',
      x: STAR.x + Math.cos(angle) * radius,
      y: STAR.y + Math.sin(angle) * radius,
      vx: range(rng, -6, 6),
      vy: range(rng, -6, 6),
      r: range(rng, 9, 26),
      rot: rng() * Math.PI * 2,
      rotSpeed: range(rng, -0.4, 0.4),
      mined: false,
      seed: rng() * 1000,
    });
  }
  // Mineable rocks: ice (fuel) out past Nivalis, ore (cargo) in the belt's shadow.
  for (let i = 0; i < ROCKS.ice; i += 1) {
    const angle = rng() * Math.PI * 2;
    const radius = range(rng, 1700, 1780);
    asteroids.push({
      kind: 'ice',
      x: STAR.x + Math.cos(angle) * radius,
      y: STAR.y + Math.sin(angle) * radius,
      vx: range(rng, -4, 4),
      vy: range(rng, -4, 4),
      r: range(rng, 12, 20),
      rot: rng() * Math.PI * 2,
      rotSpeed: range(rng, -0.3, 0.3),
      mined: false,
      seed: rng() * 1000,
    });
  }
  for (let i = 0; i < ROCKS.ore; i += 1) {
    const angle = rng() * Math.PI * 2;
    const radius = range(rng, 1050, 1250);
    asteroids.push({
      kind: 'ore',
      x: STAR.x + Math.cos(angle) * radius,
      y: STAR.y + Math.sin(angle) * radius,
      vx: range(rng, -5, 5),
      vy: range(rng, -5, 5),
      r: range(rng, 12, 20),
      rot: rng() * Math.PI * 2,
      rotSpeed: range(rng, -0.3, 0.3),
      mined: false,
      seed: rng() * 1000,
    });
  }

  // Background stars and nebula blobs, in world space, for the renderer.
  const stars = Array.from({ length: 420 }, () => ({
    x: rng() * WORLD.width,
    y: rng() * WORLD.height,
    r: range(rng, 0.5, 1.8),
    depth: range(rng, 0.25, 0.7),
    twinkle: rng() * Math.PI * 2,
  }));
  const nebulae = [
    { x: 600, y: 600, r: 800, color: '88,60,160' },
    { x: 4200, y: 3000, r: 900, color: '30,90,140' },
    { x: 4000, y: 500, r: 700, color: '150,60,70' },
    { x: 800, y: 3100, r: 750, color: '40,110,90' },
  ];

  return {
    seed,
    time: 0,
    planets,
    asteroids,
    stars,
    nebulae,
    lanes: LANES.map((lane) => ({ ...lane, active: false })),
    station: { ...STATION, name: 'Relay Kestrel' },
  };
}

export function updateWorld(sys, dt) {
  sys.time += dt;
  for (const rock of sys.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.rotSpeed * dt;
    // Rocks drift back inside the Reach instead of leaving it.
    if (rock.x < 60 || rock.x > WORLD.width - 60) rock.vx *= -1;
    if (rock.y < 60 || rock.y > WORLD.height - 60) rock.vy *= -1;
  }
}

/** The nearest uncharted chart point to a position, with its distance. */
export function nearestChartPoint(sys, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of sys.planets) {
    const pos = bodyPosition(sys, planet, sys.time);
    const d = Math.hypot(pos.x - x, pos.y - y) - planet.radius;
    if (d < bestDist) {
      bestDist = d;
      best = { body: planet, pos, dist: d };
    }
  }
  return best;
}

/** The nearest mineable rock to a position, with its distance. */
export function nearestRock(sys, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const rock of sys.asteroids) {
    if (rock.mined || rock.kind === 'rock') continue;
    const d = Math.hypot(rock.x - x, rock.y - y) - rock.r;
    if (d < bestDist) {
      bestDist = d;
      best = { rock, dist: d };
    }
  }
  return best;
}

/** True when a point rides a lit slipstream lane (within the lane's pull). */
export function laneBoost(sys, x, y, vx, vy) {
  for (const lane of sys.lanes) {
    if (!lane.active) continue;
    const t = lanePointDistance(lane, x, y);
    if (t.dist < 70) return { ax: t.tx, ay: t.ty, strength: 260 };
  }
  return null;
}

// Distance from a point to the quadratic curve of a lane, plus the curve's
// direction there (used to pull the ship along the lane).
function lanePointDistance(lane, x, y) {
  let best = { dist: Infinity, tx: 0, ty: 0 };
  for (let i = 0; i <= 24; i += 1) {
    const t = i / 24;
    const px = quad(lane.from.x, lane.ctrl.x, lane.to.x, t);
    const py = quad(lane.from.y, lane.ctrl.y, lane.to.y, t);
    const d = Math.hypot(px - x, py - y);
    if (d < best.dist) {
      // Tangent of the quadratic at t.
      const tx = 2 * (1 - t) * (lane.ctrl.x - lane.from.x) + 2 * t * (lane.to.x - lane.ctrl.x);
      const ty = 2 * (1 - t) * (lane.ctrl.y - lane.from.y) + 2 * t * (lane.to.y - lane.ctrl.y);
      const len = Math.hypot(tx, ty) || 1;
      best = { dist: d, tx: tx / len, ty: ty / len };
    }
  }
  return best;
}

function quad(a, b, c, t) {
  const u = 1 - t;
  return u * u * a + 2 * u * t * b + t * t * c;
}
