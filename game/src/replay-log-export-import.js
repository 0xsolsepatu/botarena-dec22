// Replay + developer log tools: export a full duel log as JSON, import it
// back, and verify its hash — a replay is rebuilt from seed + bots and must
// match the exported hash exactly.
import { runDuel, duelLogHash } from './duel-engine.js';
import { botById } from './builtin-bots.js';

export function exportDuelLogJson(log) {
  return JSON.stringify(log, null, 2);
}
/** Parse an imported duel log; throws with a plain reason when malformed. */
export function importDuelLogJson(text) {
  let log;
  try { log = JSON.parse(text); } catch { throw new Error('Not valid JSON.'); }
  if (!log || log.kind !== 'botarena-duel-log') throw new Error('Not a BotArena duel log (kind must be "botarena-duel-log").');
  if (!Array.isArray(log.playings) || log.playings.length !== 2) throw new Error('Log must hold exactly two playings.');
  if (log.playings.some((p) => !Array.isArray(p) || p.length !== 30)) throw new Error('Each playing must hold 30 orders.');
  return log;
}
/** Rebuild the duel from its seed and bots; true when the hash reproduces. */
export function verifyReplayHash(log) {
  const rebuilt = runDuel(botById(log.botA), botById(log.botB), log.seed);
  return {
    ok: rebuilt.hash === log.hash && duelLogHash(log) === log.hash,
    expectedHash: log.hash, rebuiltHash: rebuilt.hash, rebuilt,
  };
}
export const BOT_INTERFACE_EXAMPLE = [
  '// A bot is a JavaScript object with a bid function:',
  'export const myBot = {',
  "  id: 'my-bot', name: 'MyBot', version: 'v1',",
  '  bid(state) {',
  '    // state: { orderIndex, ordersLeft, size, ceiling, cost,',
  '    //          capacityLeft, score, seat, random }',
  '    if (state.capacityLeft < state.size) return null; // pass',
  '    return state.cost + 2; // hidden integer bid, or null',
  '  },',
  '};',
].join('\n');
