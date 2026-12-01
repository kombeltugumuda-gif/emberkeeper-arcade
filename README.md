# EMBERKEEPER

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/kombeltugumuda-gif/emberkeeper-arcade/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/kombeltugumuda-gif/emberkeeper-arcade/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

An original arcade game for [make.fun's best arcade game bounty](https://make.fun/c/best-arcade-game-20261201-2000): keep the lantern lit, gather embers, build a combo, dash through shadow wisps and survive rising waves. Keyboard + mouse, no network, no build step — open `game/index.html` in desktop Chrome and play. `node serve.ts` serves it on http://localhost:8080.

## How to play

- **Move** — WASD or arrow keys.
- **Dash** — Space or click, toward the mouse when standing still. Dashing makes you briefly untouchable.
- **Grab embers** — each one inside the streak window raises the combo, up to x8. Sun embers pay 50. Heart embers restore a flame.
- **Clear a wave** — every 18 embers opens the next wave and pays a wave bonus of 25 × the new wave.
- **Dodge the shadow wisps** — they steer after you but turn slowly, so every death has a clear reason. Three flames, then the dark wins.
- **P** pause, **M** mute, **R** restart. Enter or click starts and restarts too.

## Why it plays well

One rule learned in ten seconds — grab the glowing embers, dodge the dark —
and a hundred rounds mastering it: the streak multiplier pays for risk, sun
embers tempt you across the field, and the wisps steer after you just slowly
enough that every death has a clear reason. Restarts are instant, the dash
answers in the same frame, and clearing a wave pays a bonus on top of the
streak. No build step, no network, no files beyond `game/` and `screenshots/`.
