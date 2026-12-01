# Lumen Drift

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Sheddysnow/lumen-drift/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Sheddysnow/lumen-drift/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An entry for the [make.fun](https://make.fun/bounty/best-arcade-game-20261201-2000) bounty **Make the best arcade game**. Lumen Drift is an original arcade game that plays offline in a desktop browser from its own files — no network, no installs.

## The game

You pilot a little lantern-ship through a night sky, catching falling light shards. Catching one colour in a row builds a combo multiplier (up to ×8); a different colour, or letting your chained colour slip past, breaks the chain. Golden sunshards are rare and worth 5× the combo. Void embers cost a life on touch — but one that slips past within a hair pays a +5 "DARE" near-miss bonus, so risk pays. Waves last 25 seconds each and escalate: faster falls, more embers, and set-piece patterns of colour streams and ember walls with a gap to thread.

- **Score, lives, waves:** score at the top, 3 lives in the corner, wave number shown throughout
- **Combo chains:** same-colour catches multiply your score; golden sunshards pay big
- **Risk and reward:** near-miss an ember for a DARE bonus, touch one and lose a life
- **Escalation:** each 25-second wave is faster and denser, with wave-clear bonuses
- **Feel:** particles, screen shake, and WebAudio tones whose pitch climbs with your combo

## Controls

Arrow keys or WASD to steer, or move the mouse — the ship follows. P to pause, M to mute, Space to start and to restart after game over.

## Play it

Open `game/index.html` in desktop Chrome. Everything the game loads lives under `game/`; all art is drawn in code and all sounds are generated tones — nothing is fetched from the network.
