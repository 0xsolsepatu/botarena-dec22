# BotArena — a replayable duel arena for autonomous bots

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/0xsolsepatu/botarena-dec22/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/0xsolsepatu/botarena-dec22/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

[![make.fun](https://img.shields.io/badge/make.fun-BotArena-f5a623)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![bounty](https://img.shields.io/badge/bounty-%2428-2ec4a6)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Bounty: https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b

Two autonomous bot strategies bid on delivery orders in sealed-bid duels.
Watch a duel order by order, replay a loss from its seed, check the
round-robin leaderboard, and compare two versions of your bot on identical
tasks. Everything is deterministic: the same seed and the same two bots
always produce exactly the same duel log and log hash.

## How to open the app

No build step, no network, no sign-in. Serve the `game/` folder with any
static HTTP server and open it in desktop Chrome:

```sh
node serve.ts          # then open http://localhost:8080
# or: cd game && python3 -m http.server 8080
```

(Chrome does not load ES modules from a double-clicked `file://` page, so
use a local server.) Screens: **Arena** (choose bot A, bot B and a seed;
play / pause / step forward / step back), **Replay** (reopen any duel from
its seed, step every order, see why it was won or lost), **Leaderboard**
(round-robin of all built-in bots), **Version comparison**, **Developer**.

## The duel rules (exactly as implemented)

- A duel is 30 delivery orders; each needs 1–5 capacity units and pays at
  most a ceiling of 8–28 points.
- Each bot starts each playing with 24 capacity units.
- On every order both bots see the size, the ceiling and their own remaining
  capacity, and submit one hidden integer bid or pass.
- A bid is valid only above the bot's cost (3 points per unit), not above
  the ceiling, with enough capacity left. An order with no valid bid goes
  to nobody.
- The lowest valid bid wins; on equal bids the fixed seat priority decides:
  **Seat A wins ties** (shown in the app).
- The winner spends the capacity and earns its bid minus its cost.
- The same 30 orders are played twice with the seats swapped, each bot
  restarting at 24 capacity. Higher total wins; equal totals draw.

Built-in bots: **Sprint** (low bids, volume), **Marge** (margin),
**Taktik** (adapts to capacity and orders left), **Zufall-fix** (seeded
pseudo-random), plus **Sprint v2** and **Taktik v2** for version comparison.

## Bot interface — how to add a bot

A bot is a JavaScript object with a `bid(visibleState)` function that
returns a hidden integer bid or `null` to pass:

```js
export const myBot = {
  id: 'my-bot', name: 'MyBot', version: 'v1',
  bid(state) {
    // state: { orderIndex, ordersLeft, size, ceiling, cost,
    //          capacityLeft, score, seat, random }
    if (state.capacityLeft < state.size) return null; // pass
    return state.cost + 2;
  },
};
```

Add it to `BUILTIN_BOTS` in `game/src/builtin-bots.js` and it appears in
every screen, the leaderboard and the comparison. The Developer page also
exports and imports a full duel log as JSON and verifies its hash against a
rebuild from seed + bots.

## Tests

```sh
node --test tests/engine.test.mjs
```

Covers order ranges, determinism, rule invariants for every bot pair, tie
priority, no-valid-bid orders, bid validation, leaderboard arithmetic,
version comparison and export/import hash verification.

## Layout

- `game/` — the app (`index.html` + `src/` ES modules, no dependencies)
- `main.ts` — Node 22 program that writes `game/`, `screenshots/` and
  `dossier.json` to `/output` (vendored `vendor/makefun-game.ts`)
- `screenshots/` — arena, replay, leaderboard, version comparison
- `LICENSE` — MIT
