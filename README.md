# VOID CHART — Survey of the Ember Reach

[![VOID CHART](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/riskiozora12/makefun-best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/riskiozora12/makefun-best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A complete, original space exploration game for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). Built with [make.fun](https://make.fun/?ref=wt28nn7m).

## The game

You fly the survey skiff **Kestrel** across the Ember Reach, a star system cut off by an incoming storm front. Chart all **7 worlds** — five planets, the derelict freighter *Marrow*, and the alien beacon *First Light* — then dock home at **Relay Kestrel** before the storm clock runs out.

- **Fuel is a decision.** Thrust burns fuel; the long way around the asteroid belt is safe but thirsty, the short way is fast but full of rocks.
- **Scans pay.** Fly inside a world's ring and the scan runs itself: credits, a log entry, and sometimes a cache of fuel.
- **Mine to survive.** Ice rocks refine into fuel, ore sells at the station.
- **Hazards:** the star's heat zone, the asteroid belt, and solar flares — shelter near a planet or dock when one is coming.
- **Discoveries change the next move:** scanning the First Light beacon wakes two slipstream lanes that carry you across the Reach fast and cheap.
- **Sound:** every sound is synthesized live with WebAudio — engine hum, scan pings, discovery chimes, flare alarms. No audio files.
- **Controls:** W/↑ thrust, A/D turn, Space brake, click a planet to fly there and scan it, E dock/undock, F mine, M sound, P pause, H help, R restart.

## Play it

Open `game/index.html` in a desktop browser (or serve `game/` with any static server — `node serve.ts` in the kit's starter works). No network request, no build step.

## Layout

- `main.ts` — the hand-in program (Node 22): copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
- `game/src/` — the game's own source, one file per job: `config` (tuning), `random` (seeded RNG), `world` (the star system), `ship` (flight), `input` (keyboard + mouse), `audio` (synth), `log` (ship's log), `particles` (sparks and rings), `autopilot` (click-to-fly), `render` (all drawing), `shots` (screenshot scenes), `main` (rules and loop).
- `screenshots/` — four real renders of the game's own code.

## License

MIT — see `LICENSE`.
