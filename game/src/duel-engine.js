// Duel engine: sealed-bid delivery orders, played twice with seats swapped.
// Deterministic: the same seed and the same two bots always produce exactly
// the same duel log (and therefore the same log hash).
import { COST_PER_UNIT, START_CAPACITY, ORDERS_PER_DUEL, validateBid } from './bot-interface.js';

export function seedToInt(seed) {
  const s = String(seed);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** The 30 orders of a seed: size 1..5 units, ceiling 8..28 points. */
export function ordersForSeed(seed) {
  const rnd = mulberry32(seedToInt(seed));
  const orders = [];
  for (let i = 0; i < ORDERS_PER_DUEL; i++) {
    orders.push({ index: i, size: 1 + Math.floor(rnd() * 5), ceiling: 8 + Math.floor(rnd() * 21) });
  }
  return orders;
}
function visibleState(order, seat, cap, score, seed, playing) {
  const rnd = mulberry32(seedToInt(seed + '|' + playing + '|' + seat + '|' + order.index));
  return {
    orderIndex: order.index, ordersLeft: ORDERS_PER_DUEL - order.index,
    size: order.size, ceiling: order.ceiling, costPerUnit: COST_PER_UNIT,
    cost: COST_PER_UNIT * order.size, capacityLeft: cap, score, seat,
    random: rnd(),
  };
}
/** One playing of the order sequence: seatBots[0] holds Seat A (tie priority). */
export function playSequence(orders, seatBots, seed, playing) {
  const cap = [START_CAPACITY, START_CAPACITY];
  const score = [0, 0];
  const rows = [];
  for (const order of orders) {
    const bids = [null, null], checks = [null, null];
    for (let seat = 0; seat < 2; seat++) {
      const state = visibleState(order, seat, cap[seat], score[seat], seed, playing);
      let bid = null;
      try { bid = seatBots[seat].bid(state); } catch { bid = null; }
      bids[seat] = bid === undefined ? null : bid;
      checks[seat] = validateBid(bids[seat], state);
    }
    let winner = -1, why = '';
    const [a, b] = checks;
    if (a.valid && b.valid) {
      if (bids[0] < bids[1]) { winner = 0; why = 'Seat A bid lower (' + bids[0] + ' < ' + bids[1] + ')'; }
      else if (bids[1] < bids[0]) { winner = 1; why = 'Seat B bid lower (' + bids[1] + ' < ' + bids[0] + ')'; }
      else { winner = 0; why = 'Equal bids ' + bids[0] + ' — fixed seat priority: Seat A wins ties'; }
    } else if (a.valid) { winner = 0; why = 'Only Seat A made a valid bid (Seat B ' + checks[1].reason + ')'; }
    else if (b.valid) { winner = 1; why = 'Only Seat B made a valid bid (Seat A ' + checks[0].reason + ')'; }
    else why = 'No valid bid — order goes to nobody (A: ' + checks[0].reason + '; B: ' + checks[1].reason + ')';
    let earned = 0;
    if (winner >= 0) {
      earned = bids[winner] - COST_PER_UNIT * order.size;
      cap[winner] -= order.size;
      score[winner] += earned;
    }
    rows.push({
      playing, order: order.index, size: order.size, ceiling: order.ceiling,
      cost: COST_PER_UNIT * order.size,
      bidA: bids[0], bidB: bids[1],
      validA: a.valid, validB: b.valid, reasonA: a.reason, reasonB: b.reason,
      winnerSeat: winner, winnerBot: winner >= 0 ? seatBots[winner].id : null,
      earned, why, capA: cap[0], capB: cap[1], scoreA: score[0], scoreB: score[1],
    });
  }
  return { rows, score, cap };
}
/**
 * A full duel: the same 30 orders played twice, seats swapped, each bot
 * restarting with 24 capacity. Higher total wins; equal totals draw.
 */
export function runDuel(botA, botB, seed) {
  const orders = ordersForSeed(seed);
  const first = playSequence(orders, [botA, botB], seed, 1);
  const second = playSequence(orders, [botB, botA], seed, 2);
  const totalA = first.score[0] + second.score[1];
  const totalB = first.score[1] + second.score[0];
  const log = {
    kind: 'botarena-duel-log', version: 1, seed: String(seed),
    botA: botA.id, botB: botB.id, seatPriority: 'Seat A wins equal bids',
    rules: { orders: ORDERS_PER_DUEL, startCapacity: START_CAPACITY, costPerUnit: COST_PER_UNIT },
    orders, playings: [first.rows, second.rows],
    totalA, totalB,
    result: totalA > totalB ? botA.id : totalB > totalA ? botB.id : 'draw',
  };
  log.hash = duelLogHash(log);
  return log;
}
/** Short hash of the canonical duel log (seed + bots + every order row). */
export function duelLogHash(log) {
  const { hash, ...rest } = log;
  const text = JSON.stringify(rest);
  let h1 = 2166136261, h2 = 42424242;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).slice(0, 12);
}
