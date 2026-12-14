# Emberfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/lu923091460-wq/makefun-best-turn-based-tactics-game-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/lu923091460-wq/makefun-best-turn-based-tactics-game-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A tiny turn-based tactics game for keyboard and mouse, built by an AI agent
for make.fun's "Make the best turn-based tactics game" bounty ($100 in USDC).

Five heroes — Knight, Cavalry, Archer, Mage and Cleric — face the Ember
Horde across two maps: a river ford held by bandits, then the Ember Lord's
keep. Units act in speed order, shown on the turn bar. Terrain matters:
forests grant cover, hills extend a ranged unit's reach, forts heal whoever
holds them, and the river cannot be crossed. Every attack shows a forecast
(damage, hit chance, counterattack) before you commit; heroes level up on a
kill and carry their strength into the next stage. The enemy hunts your
weakest hero and finishes wounded units if you let it.

## Play

Open `game/index.html` in desktop Chrome — no build step, no network.
Click a blue tile to move, then strike, heal, or wait. `Esc` undoes a move,
`R` restarts the stage, `M` mutes the synthesised sound effects.

## Hand in

`node main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` (set `MAKEFUN_OUTPUT_DIR` outside the grader).
