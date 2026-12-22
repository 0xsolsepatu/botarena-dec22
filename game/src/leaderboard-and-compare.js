// Leaderboard (round-robin, both seat orders) and version comparison
// (two versions vs the same three opponents on the same seeds).
import { runDuel } from './duel-engine.js';

export const LEAGUE_SEEDS = ['101', '202', '303'];
/** Every pair duels on every league seed; a duel already plays both seat
 *  orders. League points: 3 per win, 1 per draw. */
export function roundRobinLeaderboard(bots, seeds = LEAGUE_SEEDS) {
  const table = new Map(bots.map((b) => [b.id, {
    bot: b, played: 0, wins: 0, draws: 0, losses: 0, points: 0, scoreFor: 0,
  }]));
  const duels = [];
  for (let i = 0; i < bots.length; i++) for (let j = i + 1; j < bots.length; j++) {
    for (const seed of seeds) {
      const log = runDuel(bots[i], bots[j], seed);
      duels.push(log);
      const A = table.get(bots[i].id), B = table.get(bots[j].id);
      A.played++; B.played++; A.scoreFor += log.totalA; B.scoreFor += log.totalB;
      if (log.result === 'draw') { A.draws++; B.draws++; A.points++; B.points++; }
      else if (log.result === bots[i].id) { A.wins++; B.losses++; A.points += 3; }
      else { B.wins++; A.losses++; B.points += 3; }
    }
  }
  const rows = [...table.values()].map((r) => ({ ...r, avgScore: r.scoreFor / r.played }));
  rows.sort((x, y) => y.points - x.points || y.avgScore - x.avgScore || x.bot.name.localeCompare(y.bot.name));
  return { rows, duels, seeds };
}
export const COMPARE_SEEDS = ['11', '22', '33'];
/** Version X and Y face the same three opponents on the same seeds.
 *  Returns totals, the difference, and every order whose winner changed. */
export function compareBotVersions(botX, botY, opponents, seeds = COMPARE_SEEDS) {
  const matches = [], changedOrders = [];
  let totalX = 0, totalY = 0, winsX = 0, winsY = 0;
  for (const opp of opponents.slice(0, 3)) for (const seed of seeds) {
    const lx = runDuel(botX, opp, seed);
    const ly = runDuel(botY, opp, seed);
    totalX += lx.totalA; totalY += ly.totalA;
    if (lx.result === botX.id) winsX++;
    if (ly.result === botY.id) winsY++;
    matches.push({ opponent: opp, seed, xScore: lx.totalA, yScore: ly.totalA, oppVsX: lx.totalB, oppVsY: ly.totalB, hashX: lx.hash, hashY: ly.hash });
    for (let p = 0; p < 2; p++) for (let o = 0; o < 30; o++) {
      const rx = lx.playings[p][o], ry = ly.playings[p][o];
      const wx = rx.winnerBot === botX.id ? 'version' : rx.winnerBot ? 'opponent' : 'nobody';
      const wy = ry.winnerBot === botY.id ? 'version' : ry.winnerBot ? 'opponent' : 'nobody';
      if (wx !== wy) changedOrders.push({
        opponent: opp.name + ' ' + opp.version, seed, playing: p + 1, order: o + 1,
        size: rx.size, ceiling: rx.ceiling, xOutcome: wx, yOutcome: wy,
        xBid: p === 0 ? rx.bidA : rx.bidB, yBid: p === 0 ? ry.bidA : ry.bidB,
      });
    }
  }
  return { botX, botY, opponents: opponents.slice(0, 3), seeds, matches, changedOrders, totalX, totalY, diff: totalY - totalX, winsX, winsY };
}
