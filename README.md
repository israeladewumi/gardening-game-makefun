# SUNHOLLOW

[![make.fun bounty](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/israeladewumi/gardening-game-makefun/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/israeladewumi/gardening-game-makefun/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

Entered in the make.fun [best gardening game bounty](https://make.fun/bounty/best-gardening-game-20261201-2200).

A seasons gardening game. Tend twelve beds through spring, summer, autumn and
winter: plant sprouts, berries and golden melons, keep the soil moist with your
watering can, harvest at the perfect glowing moment for double pay, spray the
aphids before they eat your crops, and stand guard when the crow's shadow falls.

## How to play

- **Move** — WASD / arrow keys / left touch stick
- **Smart tool** — click: plant on empty beds, water thirsty crops, harvest ripe
  ones, spray aphids. The dashed ring is your reach.
- **Seeds** — 1 Sprout · 2 Berry · 3 Melon (seeds auto-buy from earnings when empty)
- **Spray burst** — Space · **Pause** — P or Esc · **Help** — H · **Mute** — M

Crops grow only in moist soil; your can refills at the well. Dry crops wilt and
ripe crops left too long wither — either costs a garden heart. Harvest inside
the PERFECT window for ×2 pay and a growing bloom combo. Seasons turn every
four days: summer dries fast, autumn pays half again, winter is slow but
precious. Every 3,000 earnings restores a heart.

## Run it

Static files, no build step, no network: serve `game/` with any static server
and open `index.html`, or open the file directly in a desktop browser.

Hand in the entry with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Layout

- `game/index.html` + `game/style.css` — page shell
- `game/src/config.js` — beds, crops, seasons, weather and scoring constants
- `game/src/rng.js` — seeded random stream
- `game/src/input.js` — keyboard, mouse and touch input
- `game/src/audio.js` — synthesized WebAudio effects and music loop
- `game/src/particles.js` — droplets, leaf bursts, floating coin text
- `game/src/garden.js` — beds, crops, aphids, crows and the gardener
- `game/src/seasons.js` — the season calendar, day clock and weather
- `game/src/world.js` — simulation: growth, moisture, pests, economy, hearts
- `game/src/render.js` — canvas drawing: sky, beds, crops, HUD, screens
- `game/src/shots.js` — screenshot scenes staged by an autopilot gardener
- `game/src/main.js` — boot, fixed-step loop, screen state machine
