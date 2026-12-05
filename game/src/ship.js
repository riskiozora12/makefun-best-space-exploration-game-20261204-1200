// VOID CHART — ship.js: the survey skiff Kestrel. Holds the ship's state and
// the one step that moves it: thrust, rotation, drag, braking, fuel and hull.
// Collisions, scanning and mining live in main.js; this file only flies.

import { WORLD, SHIP } from './config.js';

export function createShip(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    cargo: 0,           // ore units aboard
    credits: 0,
    thrusting: false,
    docked: false,
    scanTarget: null,   // planet being scanned
    scanProgress: 0,
    mineTarget: null,   // rock being mined
    mineProgress: 0,
    invulnerable: 0,    // seconds of post-hit grace
  };
}

export function stepShip(ship, ctrl, dt) {
  // ctrl: { thrust, turn (-1/0/1), brake, waypoint } — waypoint is handled by
  // the autopilot before this step; here it is just thrust + turn.
  ship.thrusting = false;
  if (ship.docked) {
    ship.vx = 0;
    ship.vy = 0;
    return;
  }
  if (ctrl.turn !== 0) ship.angle += ctrl.turn * SHIP.turnRate * dt;
  if (ctrl.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
  }
  // Open-space drag keeps the skiff from running away forever.
  const damp = ctrl.brake ? SHIP.brake : SHIP.drag;
  const keep = Math.exp(-damp * dt);
  ship.vx *= keep;
  ship.vy *= keep;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The Reach has an edge: bounce softly back inside it. The top edge sits
  // below the HUD bar so the skiff never hides behind it.
  const m = 40;
  const top = 84;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - m) { ship.x = WORLD.width - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < top) { ship.y = top; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - m) { ship.y = WORLD.height - m; ship.vy = -Math.abs(ship.vy) * 0.5; }
  // Life support sips fuel even when the engine is quiet.
  ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurnIdle * dt);
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
}

export function damageShip(ship, amount) {
  if (ship.invulnerable > 0 || ship.docked) return 0;
  ship.hull = Math.max(0, ship.hull - amount);
  ship.invulnerable = 1.5;
  return amount;
}

export function addFuel(ship, amount) {
  const before = ship.fuel;
  ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + amount);
  return ship.fuel - before;
}
