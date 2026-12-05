// VOID CHART — shots.js: the screenshot scenes behind ?shot=cover|scan|belt|
// complete. Each one plays the real rules forward from a fresh world with
// the autopilot, so the frame is what a real game looks like and the same
// seed always gives the same frame. No DOM, no audio: the scenes drive the
// game's own step function and stop on a fixed frame.

import { SHIP, STAR } from './config.js';
import { bodyPosition, stationPosition } from './world.js';

const STEP = 1 / 60;

function runSteps(g, seconds, until) {
  const max = Math.floor(seconds / STEP);
  for (let i = 0; i < max; i += 1) {
    g.step(STEP);
    if (until && until(g)) return true;
    if (g.screen === 'win' || g.screen === 'over') return true;
  }
  return false;
}

function setCameraOn(g, x, y, fx = 0.5, fy = 0.5) {
  g.cam.x = Math.max(0, Math.min(4800 - 1280, x - 1280 * fx));
  g.cam.y = Math.max(0, Math.min(3600 - 800, y - 800 * fy));
}

export function stageShot(g, name) {
  const sys = g.sys;
  if (name === 'cover') {
    // Title screen over the inner system: the star, Cinder and Vessa in one
    // frame, the Kestrel burning past Cinder.
    const cinder = sys.planets.find((p) => p.id === 'cinder');
    const pos = bodyPosition(sys, cinder, 0);
    g.ship.x = pos.x - 200;
    g.ship.y = pos.y - 100;
    g.ship.angle = Math.atan2(STAR.y - g.ship.y, STAR.x - g.ship.x);
    g.ship.thrusting = true;
    g.time = 6;
    g.cam.x = 1700;
    g.cam.y = 1700;
    g.screen = 'title';
    return;
  }

  g.screen = 'play';
  if (name === 'scan') {
    // Fly to the ringed giant Korgath and catch the scan half done.
    const korgath = sys.planets.find((p) => p.id === 'korgath');
    g.input.targetBody = korgath;
    runSteps(g, 150, () => g.ship.scanTarget === korgath && g.ship.scanProgress > 0.55);
    return;
  }

  if (name === 'belt') {
    // Cross the asteroid belt toward Vessa and catch the skiff inside it.
    const vessa = sys.planets.find((p) => p.id === 'vessa');
    g.input.targetBody = vessa;
    runSteps(g, 150, () => {
      const d = Math.hypot(g.ship.x - STAR.x, g.ship.y - STAR.y);
      return g.time > 4 && d > 860 && d < 1030;
    });
    return;
  }

  if (name === 'complete') {
    // Fly the whole survey: chart every point, refuel when low, dock home.
    runMission(g);
    return;
  }

  // Unknown scene name: the cover.
  stageShot(g, 'cover');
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

function runMission(g) {
  const max = Math.floor(600 / STEP); // 10 minutes of simulated flying, at most
  for (let i = 0; i < max; i += 1) {
    const ship = g.ship;
    const station = stationPosition(g.sys, g.sys.time);
    const stationDist = Math.hypot(station.x - ship.x, station.y - ship.y);

    if (ship.docked) {
      // Docked: refuel is instant; leave as soon as the tanks are full.
      g.input.interact = true;
      g.step(STEP);
      if (g.screen === 'win' || g.screen === 'over') return;
      continue;
    }

    const charted = g.sys.planets.filter((p) => p.charted).length;
    const needFuel = ship.fuel < 30;
    if (charted === 7 || needFuel) {
      // Head home: fly to the station and dock.
      if (stationDist < SHIP.dockRange - 20) {
        g.input.interact = true;
      } else {
        g.input.waypoint = { x: station.x, y: station.y };
        g.input.targetBody = null;
      }
    } else {
      const next = nearestUncharted(g);
      if (next) {
        g.input.targetBody = next;
        g.input.waypoint = null;
      }
    }
    g.step(STEP);
    if (g.screen === 'win' || g.screen === 'over') return;
  }
}
