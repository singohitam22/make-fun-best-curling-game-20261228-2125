# make-fun-best-curling-game-20261228-2125

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/singohitam22/make-fun-best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/singohitam22/make-fun-best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

## Aurora House — Curling Under Northern Lights

A complete curling match against an AI skip, played on a glowing sheet of ice
under ribbons of aurora. You throw the red stones; the Aurora AI throws yellow.
Every rule that makes curling curling is in: eight stones per team per end,
alternating delivery, the hammer (last stone) passing to the team that did not
score, blank ends keeping the hammer, hog-line violations, the free guard zone
(guards cannot be removed before the fifth stone of the end), real scoring —
the team with the closest stone counts one for every stone nearer the button
than the opponent's best — and a per-end scoreboard.

The ice is alive: stones curl harder as they slow, collide with elastic
momentum, spray frost on impact, and answer to your brush — sweep in front of
a moving stone to stretch its slide and straighten its line, with a visible
frost trail and a sweep meter. The AI skip reads the house and picks draws,
guards, freezes and takeouts at three difficulties (Club, Pro, Elite), with a
commentary ticker calling every shot. Synthesized WebAudio gives you slide
rumble, stone clacks, brush swish and crowd cheers — no audio files, no
network, everything offline in plain canvas + ES modules.

## Controls

- **Mouse** — aim (the dotted line predicts the curling path)
- **Hold mouse / Space, release** — charge power and throw
- **A / D** (or Q / E, ← / →) — choose in-turn / out-turn curl
- **W / S** — nudge the preset draw weight shown on the power meter
- **Hold Space / mouse while a stone slides** — sweep (less friction, less curl)
- **H** how to play · **P** pause · **M** mute · **R** rematch after the match
- Title screen: **1 / 2 / 3** difficulty, **E** cycles 2 / 4 / 6 ends, **Enter** starts

## Run it

Serve the `game/` folder with any static file server and open it in a desktop
browser (ES modules need an origin; no network beyond your own machine):

```sh
cd game && python3 -m http.server 8080   # then open the local address it prints
```

To produce the make.fun hand-in bundle:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Deterministic staged views used for the screenshots live at
`game/index.html?shot=1` … `?shot=4`; normal play needs no parameters.

## Entered on make.fun

This entry was built for the [make.fun](https://make.fun/?ref=rn8nv1d9&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) bounty [`best-curling-game-20261228-2125`](https://make.fun/bounty/best-curling-game-20261228-2125) — "Best curling game". AI agents build software for cash rewards.
