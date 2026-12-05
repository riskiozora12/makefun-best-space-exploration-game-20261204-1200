// VOID CHART — Survey of the Ember Reach.
// config.js: every tuning number and the fixed layout of the star system.
// One job: constants. Nothing here touches the DOM, the canvas or the clock,
// so the simulation can be driven headlessly for the screenshot scenes.

export const WORLD = { width: 4800, height: 3600 };
export const VIEW = { width: 1280, height: 800 };

export const SHIP = {
  thrust: 300,        // px/s^2 of main engine
  turnRate: 3.6,      // rad/s
  maxSpeed: 320,      // px/s
  drag: 0.22,         // 1/s velocity damping in open space
  brake: 3.0,         // 1/s damping while braking
  fuelMax: 100,
  fuelBurn: 3.2,      // fuel per second at full thrust
  fuelBurnIdle: 0.03, // fuel per second just keeping the lights on
  hullMax: 100,
  cargoMax: 12,       // ore units
  scanRange: 240,     // px from a chart point to start a scan
  scanTime: 4.0,      // seconds a scan takes
  mineRange: 180,
  mineTime: 1.6,
  dockRange: 220,
  radius: 14,
};

export const MISSION = {
  clock: 720,         // seconds until the storm front arrives
  chartPoints: 7,
  flareEvery: 78,     // seconds between solar flares
  flareWarn: 5,       // seconds of warning before a flare
  flareLength: 6,     // seconds a flare burns
  flareDamage: 14,    // hull lost if caught in the open
};

export const COSTS = {
  refuel: 0,          // refuelling at Relay Kestrel is free (it is your home)
  repairPerHull: 2,   // credits per hull point repaired at the station
  orePrice: 45,       // credits per ore unit sold
};

// The chart points of the Ember Reach. `orbit` is the radius around the star;
// `angle` is the starting angle; `speed` is the angular speed (rad/s).
// `value` is the credit reward for charting the body; `blurb` is the log line.
export const BODIES = [
  {
    id: 'cinder', name: 'Cinder', kind: 'planet', orbit: 520, angle: 0.6, speed: 0.011,
    radius: 46, value: 180, color: '#e8622a', dark: '#7a2a10', accent: '#ffb347',
    blurb: 'Lava seas under a cracked crust. Volcanic vents vent argon into the thin air.',
    resource: null,
  },
  {
    id: 'vessa', name: 'Vessa', kind: 'planet', orbit: 780, angle: 2.4, speed: 0.008,
    radius: 58, value: 200, color: '#c98f4e', dark: '#6e4a22', accent: '#e8c07a',
    blurb: 'Dune seas and buried riverbeds. Something once drank here.',
    resource: null,
  },
  {
    id: 'tethys', name: 'Tethys', kind: 'planet', orbit: 1050, angle: 4.2, speed: 0.006,
    radius: 66, value: 240, color: '#3f8fd2', dark: '#123a5e', accent: '#7fd4ff',
    blurb: 'A world ocean with no land at all. The water is warm and full of motion.',
    resource: null,
  },
  {
    id: 'korgath', name: 'Korgath', kind: 'planet', orbit: 1350, angle: 1.2, speed: 0.0045,
    radius: 92, value: 300, color: '#d8b25e', dark: '#8a6a2a', accent: '#f2d98c',
    blurb: 'A ringed giant. Its rings are shepherded by moons too small to chart.',
    resource: null, ringed: true,
  },
  {
    id: 'nivalis', name: 'Nivalis', kind: 'planet', orbit: 1650, angle: 3.5, speed: 0.0035,
    radius: 60, value: 260, color: '#cfe8f5', dark: '#5d7d94', accent: '#ffffff',
    blurb: 'Glacier plains over a black ocean. Ice cores here burn clean as fuel.',
    resource: { kind: 'fuel', amount: 35 },
  },
  {
    id: 'marrow', name: 'Marrow', kind: 'derelict', orbit: 0, angle: 0, speed: 0,
    x: 3900, y: 700, radius: 40, value: 320, color: '#9aa4b0', dark: '#4a525c', accent: '#ffd27a',
    blurb: 'Freighter MV Marrow, dead fifty years. Her log core is still warm.',
    resource: null,
  },
  {
    id: 'firstlight', name: 'First Light', kind: 'beacon', orbit: 0, angle: 0, speed: 0,
    x: 500, y: 3100, radius: 36, value: 400, color: '#b78cff', dark: '#4c2a86', accent: '#e3ccff',
    blurb: 'An alien beacon, older than the Reach. It wakes a slipstream lane when scanned.',
    resource: null,
  },
];

export const STAR = {
  x: WORLD.width / 2, y: WORLD.height / 2, radius: 190,
  heatRadius: 430, heatDamage: 5, // hull per second inside the heat radius
  color: '#ffb347', core: '#fff3c4',
};

export const STATION = {
  name: 'Relay Kestrel', orbit: 1720, angle: 5.1, speed: 0.003, radius: 34,
};

export const BELT = { inner: 880, outer: 1010, count: 55 };
export const ROCKS = { ice: 14, ore: 18 };
export const LANES = [
  // Slipstream lanes, woken by scanning the First Light beacon.
  { from: { x: 500, y: 3100 }, to: { x: 2350, y: 1850 }, ctrl: { x: 1100, y: 3000 } },
  { from: { x: 2350, y: 1850 }, to: { x: 4100, y: 900 }, ctrl: { x: 3500, y: 1100 } },
];

export const RANKS = [
  { min: 2400, name: 'S — Master Cartographer' },
  { min: 1800, name: 'A — Star Surveyor' },
  { min: 1200, name: 'B — Field Pilot' },
  { min: 600, name: 'C — Rookie Drifter' },
  { min: 0, name: 'D — Lost in the Reach' },
];
