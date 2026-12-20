[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/markcc830-creator/flight-game-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/markcc830-creator/flight-game-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# Aurora Post — the dawn mail flight

Entry for the make.fun bounty
[best-flight-game-20261219-1200](https://make.fun/bounty/best-flight-game-20261219-1200):
a complete, original flight game that plays offline in a desktop browser,
built from scratch in a single session.

## The game

You fly the morning mail in a cream-and-crimson biplane over an island
archipelago at dawn. Take off from the home strip, thread eight lantern
rings in order as they kindle gold across the islands, then bring her
home and land gently on the runway. Centred rings, a swift route and a
soft touchdown all score; the sea and the hillsides end the run.

- **Chase view over real terrain:** a projected heightfield archipelago —
  sand, meadow, pine forest, rock and snow — with the aircraft in frame,
  a lit runway with edge lanterns, and a rising sun.
- **Instruments that look flown:** airspeed and altitude tapes, a heading
  ribbon, an artificial horizon, throttle arc and vertical-speed readout,
  all lit amber on dark glass.
- **A forgiving flight model:** throttle, pitch trading speed for height,
  banked turns, stall behaviour, ground steering and take-off rotation.
- **Sound:** a synthesised radial engine and wind, a bell for each
  lantern, a thud for arrivals.

## Controls

- **Shift / Ctrl** — throttle up / down
- **↑ ↓** (or W/S) — pitch · **← →** (or A/D) — bank and turn
- Hold the **mouse** to steer · **R** restarts · **Enter** starts

## Run it

Open `game/index.html` in a desktop browser, or serve the folder with any
static server. No network requests, no build step, no libraries.

`main.ts` is the entry program: it copies `game/` and `screenshots/` to
`/output` and writes `dossier.json` with the vendored make.fun library.
