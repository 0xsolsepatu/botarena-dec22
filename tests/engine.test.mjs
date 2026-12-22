import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ordersForSeed, runDuel, playSequence } from '../game/src/duel-engine.js';
import { validateBid } from '../game/src/bot-interface.js';
import { BUILTIN_BOTS, botById } from '../game/src/builtin-bots.js';
import { roundRobinLeaderboard, compareBotVersions } from '../game/src/leaderboard-and-compare.js';
import { exportDuelLogJson, importDuelLogJson, verifyReplayHash } from '../game/src/replay-log-export-import.js';

test('orders: 30 per seed, size 1..5, ceiling 8..28', () => {
  for (const seed of ['a', 'arena-7', '101', 'xyz']) {
    const orders = ordersForSeed(seed);
    assert.equal(orders.length, 30);
    for (const o of orders) {
      assert.ok(o.size >= 1 && o.size <= 5);
      assert.ok(o.ceiling >= 8 && o.ceiling <= 28);
    }
  }
});
test('determinism: same seed + bots => identical log and hash', () => {
  const a = runDuel(botById('taktik'), botById('sprint'), 'arena-7');
  const b = runDuel(botById('taktik'), botById('sprint'), 'arena-7');
  assert.deepEqual(a, b);
  assert.equal(a.hash.length, 12);
  const c = runDuel(botById('taktik'), botById('sprint'), 'arena-8');
  assert.notEqual(a.hash, c.hash);
});
test('rules invariants across all bot pairs and seeds', () => {
  for (const x of BUILTIN_BOTS) for (const y of BUILTIN_BOTS) {
    if (x === y) continue;
    const log = runDuel(x, y, 'check-1');
    assert.equal(log.playings.length, 2);
    let sumA = 0, sumB = 0;
    log.playings.forEach((rows, p) => {
      assert.equal(rows.length, 30);
      let capA = 24, capB = 24;
      for (const r of rows) {
        assert.equal(r.cost, 3 * r.size);
        for (const [bid, valid] of [[r.bidA, r.validA], [r.bidB, r.validB]]) {
          if (valid) assert.ok(Number.isInteger(bid) && bid > r.cost && bid <= r.ceiling);
        }
        if (r.winnerSeat === -1) { assert.ok(!r.validA && !r.validB); assert.equal(r.earned, 0); }
        else {
          const winBid = r.winnerSeat === 0 ? r.bidA : r.bidB;
          assert.equal(r.earned, winBid - r.cost);
          if (r.validA && r.validB) assert.ok(winBid <= Math.min(r.bidA, r.bidB));
          if (r.winnerSeat === 0) capA -= r.size; else capB -= r.size;
          assert.ok(capA >= 0 && capB >= 0);
          if (r.winnerBot === log.botA) sumA += r.earned; else sumB += r.earned;
        }
        assert.equal(r.capA, capA); assert.equal(r.capB, capB);
      }
      // seats swapped in playing 2: winnerBot mapping flips seat
      assert.ok(rows.every((r) => r.winnerSeat === -1 || r.winnerBot === (p === 0 ? [log.botA, log.botB][r.winnerSeat] : [log.botB, log.botA][r.winnerSeat])));
    });
    assert.equal(log.totalA, sumA); assert.equal(log.totalB, sumB);
    assert.equal(log.result, sumA > sumB ? log.botA : sumB > sumA ? log.botB : 'draw');
  }
});
test('tie: equal valid bids go to Seat A (fixed priority)', () => {
  const always = (id) => ({ id, name: id, version: 'v1', bid: (s) => (s.ceiling > s.cost && s.capacityLeft >= s.size ? s.cost + 1 : null) });
  const orders = [{ index: 0, size: 2, ceiling: 20 }];
  const { rows } = playSequence(orders, [always('x'), always('y')], 'tie', 1);
  assert.equal(rows[0].winnerSeat, 0);
  assert.match(rows[0].why, /Seat A wins ties/);
});
test('no valid bid: large order, low ceiling goes to nobody', () => {
  const greedy = (id) => ({ id, name: id, version: 'v1', bid: (s) => s.cost + 1 });
  const { rows } = playSequence([{ index: 0, size: 5, ceiling: 8 }], [greedy('x'), greedy('y')], 'none', 1);
  assert.equal(rows[0].winnerSeat, -1);
  assert.match(rows[0].why, /goes to nobody/);
});
test('validateBid rejects pass, non-integer, at-cost, over-ceiling, no capacity', () => {
  const s = { size: 2, ceiling: 20, cost: 6, capacityLeft: 10 };
  assert.equal(validateBid(null, s).valid, false);
  assert.equal(validateBid(7.5, s).valid, false);
  assert.equal(validateBid(6, s).valid, false);
  assert.equal(validateBid(21, s).valid, false);
  assert.equal(validateBid(7, { ...s, capacityLeft: 1 }).valid, false);
  assert.equal(validateBid(7, s).valid, true);
});
test('leaderboard: round-robin points and averages add up', () => {
  const { rows, duels } = roundRobinLeaderboard(BUILTIN_BOTS);
  assert.equal(rows.length, BUILTIN_BOTS.length);
  assert.equal(duels.length, 15 * 3);
  for (const r of rows) {
    assert.equal(r.played, 15);
    assert.equal(r.wins + r.draws + r.losses, 15);
    assert.equal(r.points, r.wins * 3 + r.draws);
    assert.ok(r.avgScore > 0);
  }
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].points >= rows[i].points);
});
test('version comparison: same opponents/seeds, changed orders listed', () => {
  const opps = [botById('sprint'), botById('marge'), botById('zufall-fix')];
  const c = compareBotVersions(botById('taktik'), botById('taktik-v2'), opps);
  assert.equal(c.matches.length, 9);
  assert.equal(c.diff, c.totalY - c.totalX);
  assert.ok(c.changedOrders.length > 0);
  for (const o of c.changedOrders) assert.notEqual(o.xOutcome, o.yOutcome);
});
test('export/import round-trip verifies the replay hash', () => {
  const log = runDuel(botById('marge'), botById('zufall-fix'), 'export-1');
  const back = importDuelLogJson(exportDuelLogJson(log));
  assert.deepEqual(back, log);
  assert.equal(verifyReplayHash(back).ok, true);
  assert.throws(() => importDuelLogJson('{"kind":"nope"}'));
  const tampered = { ...log, totalA: log.totalA + 1 };
  assert.equal(verifyReplayHash(tampered).ok, false);
});
