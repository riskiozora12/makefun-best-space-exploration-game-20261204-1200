// VOID CHART — autopilot.js: steers the skiff toward a waypoint or a body
// and holds it still to scan. The mouse pilot and the screenshot scenes
// both fly through this; the live player can grab the stick at any time
// (any thrust key cancels the autopilot).

import { SHIP } from './config.js';
import { bodyPosition } from './world.js';

function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Steer `ship` toward (tx, ty). Returns { thrust, turn, brake } in the same
 * shape readControl returns. `arrive` is how close is close enough to stop.
 */
export function steerTo(ship, tx, ty, arrive = 40) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < arrive) {
    // Close: kill velocity, hold position.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed < 12) return { thrust: false, turn: 0, brake: true };
    const want = Math.atan2(-ship.vy, -ship.vx);
    return { thrust: Math.abs(angleDiff(ship.angle, want)) < 0.6, turn: turnToward(ship.angle, want), brake: false };
  }
  // Desired velocity: toward the target, capped, slowing as we close in.
  const cruise = Math.min(SHIP.maxSpeed * 0.85, 60 + dist * 0.35);
  const wantVx = (dx / dist) * cruise;
  const wantVy = (dy / dist) * cruise;
  const dvx = wantVx - ship.vx;
  const dvy = wantVy - ship.vy;
  const wantAngle = Math.atan2(dvy, dvx);
  const diff = angleDiff(ship.angle, wantAngle);
  const thrust = Math.abs(diff) < 1.1 && Math.hypot(dvx, dvy) > 14;
  return { thrust, turn: turnToward(ship.angle, wantAngle), brake: false };
}

function turnToward(angle, want) {
  const diff = angleDiff(angle, want);
  if (Math.abs(diff) < 0.06) return 0;
  return diff > 0 ? 1 : -1;
}

/**
 * The autopilot's target: a waypoint, a body to scan, or the station.
 * Returns { thrust, turn, brake, arrived }.
 */
export function autopilot(ship, sys, input, time) {
  // A body to scan: approach to just outside its scan ring, then hold.
  if (input.targetBody) {
    const body = input.targetBody;
    if (body.charted) {
      input.targetBody = null;
    } else {
      const pos = bodyPosition(sys, body, time);
      const dist = Math.hypot(pos.x - ship.x, pos.y - ship.y);
      const hold = body.radius + SHIP.scanRange * 0.55;
      if (dist > hold + 30) {
        const aim = dodgePoint(ship, sys, pos.x, pos.y);
        return { ...steerTo(ship, aim.x, aim.y, hold), arrived: false };
      }
      return { thrust: false, turn: 0, brake: true, arrived: true };
    }
  }
  if (input.waypoint) {
    const w = input.waypoint;
    const dist = Math.hypot(w.x - ship.x, w.y - ship.y);
    if (dist < 36) {
      input.waypoint = null;
      return { thrust: false, turn: 0, brake: true, arrived: true };
    }
    const aim = dodgePoint(ship, sys, w.x, w.y);
    return { ...steerTo(ship, aim.x, aim.y, 36), arrived: false };
  }
  return { thrust: false, turn: 0, brake: true, arrived: false };
}

/** Rough hazard dodge: if a rock is dead ahead, push the aim point sideways. */
export function dodgePoint(ship, sys, tx, ty) {
  const vx = ship.vx;
  const vy = ship.vy;
  const speed = Math.hypot(vx, vy);
  if (speed < 40) return { x: tx, y: ty };
  const nx = vx / speed;
  const ny = vy / speed;
  let worst = null;
  let worstAlong = Infinity;
  for (const rock of sys.asteroids) {
    if (rock.mined) continue;
    const rx = rock.x - ship.x;
    const ry = rock.y - ship.y;
    const along = rx * nx + ry * ny;
    if (along < 0 || along > 320) continue;
    const perp = Math.abs(rx * ny - ry * nx);
    if (perp < rock.r + 55 && along < worstAlong) {
      worstAlong = along;
      worst = { rx, ry, side: rx * ny - ry * nx > 0 ? 1 : -1 };
    }
  }
  if (!worst) return { x: tx, y: ty };
  return { x: tx - ny * worst.side * 200, y: ty + nx * worst.side * 200 };
}
