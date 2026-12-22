// BotArena app: Arena live duel, Replay, Leaderboard, Version comparison,
// Developer page — every screen driven by the real duel engine, no network.
import { runDuel } from './duel-engine.js';
import { BUILTIN_BOTS, botById } from './builtin-bots.js';
import { roundRobinLeaderboard, compareBotVersions } from './leaderboard-and-compare.js';
import { exportDuelLogJson, importDuelLogJson, verifyReplayHash, BOT_INTERFACE_EXAMPLE } from './replay-log-export-import.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function fillBots(sel, value) {
  sel.innerHTML = BUILTIN_BOTS.map((b) => `<option value="${b.id}">${b.name} ${b.version}</option>`).join('');
  sel.value = value;
}
['botA', 'replayA', 'cmpX'].forEach((id) => fillBots($(id), id === 'cmpX' ? 'taktik' : 'taktik'));
fillBots($('botB'), 'sprint'); fillBots($('replayB'), 'sprint'); fillBots($('cmpY'), 'taktik-v2');

document.querySelectorAll('#tabs button').forEach((btn) => btn.addEventListener('click', () => show(btn.dataset.screen)));
function show(name) {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.screen === name));
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === 'screen-' + name));
}

// ---- shared duel view (arena + replay): step 0..59 across both playings ----
function duelView(log, step, title) {
  const botA = botById(log.botA), botB = botById(log.botB);
  const playing = step < 30 ? 0 : 1, idx = step % 30;
  const row = log.playings[playing][idx];
  const seatBots = playing === 0 ? [botA, botB] : [botB, botA];
  // running totals for the two named bots up to this order
  let totA = 0, totB = 0;
  for (let p = 0; p <= playing; p++) for (let o = 0; o < (p === playing ? idx + 1 : 30); o++) {
    const r = log.playings[p][o];
    if (r.winnerBot === log.botA) totA += r.earned;
    if (r.winnerBot === log.botB) totB += r.earned;
  }
  const card = (seat) => {
    const bot = seatBots[seat], bid = seat === 0 ? row.bidA : row.bidB;
    const valid = seat === 0 ? row.validA : row.validB;
    const reason = seat === 0 ? row.reasonA : row.reasonB;
    const cap = seat === 0 ? row.capA : row.capB;
    const total = bot.id === log.botA ? totA : totB;
    return `<div class="botcard ${seat === 0 ? 'a' : 'b'} ${row.winnerSeat === seat ? 'win' : ''}">
      <div class="seat">SEAT ${seat === 0 ? 'A · wins equal bids' : 'B'} ${row.winnerSeat === seat ? '· ★ WON THIS ORDER +' + row.earned : ''}</div>
      <h2>${esc(bot.name)} ${esc(bot.version)}</h2>
      <div class="bigscore">${total} <small style="font-size:20px">pts total</small></div>
      <div>Capacity left: <b>${cap} / 24</b> units</div>
      <div class="capbar"><div class="capfill" style="width:${cap / 24 * 100}%"></div></div>
      <div class="bidbox">Hidden bid revealed: <b>${bid === null ? 'PASS' : bid}</b> ${valid ? '✓ valid' : '✗ ' + esc(reason)}</div>
    </div>`;
  };
  const strip = log.playings[playing].map((r, o) => {
    const cls = r.winnerSeat === 0 ? 'a' : r.winnerSeat === 1 ? 'b' : 'none';
    return `<div class="cell ${o <= idx ? cls : ''} ${o === idx ? 'now' : ''}" title="Order ${o + 1}"><span>${o + 1}</span><span>${r.size}u</span></div>`;
  }).join('');
  const done = step === 59;
  return `
  <div class="seedhash"><span class="lab">Seed</span><span class="val">${esc(log.seed)}</span>
    <span class="lab">Duel-log hash</span><span class="val hash">#${log.hash}</span>
    <span class="hint">${title} · playing ${playing + 1} of 2 ${playing ? '(seats swapped)' : ''}</span></div>
  <div class="versus">${card(0)}
    <div class="ordercard"><div class="ord">Order ${idx + 1} / 30</div>
      <div class="units">${row.size} units</div>
      <div class="ceil">ceiling <b>${row.ceiling} pts</b> · cost ${row.cost} (3/unit)</div>
      <div class="why">${esc(row.why)}</div>
      ${done ? `<div class="diff">${log.result === 'draw' ? 'DRAW' : esc(botById(log.result).name + ' ' + botById(log.result).version) + ' WINS'} ${log.totalA} – ${log.totalB}</div>` : ''}
    </div>${card(1)}</div>
  <div class="strip">${strip}</div>
  <p class="hint">Order strip: amber = Seat A won, teal = Seat B won, grey = nobody (no valid bid). Same seed + same bots ⇒ same log, same hash.</p>`;
}

// ---- Arena ----
let arena = { log: null, step: 0, timer: null };
function newArena(step = 0) {
  arena.log = runDuel(botById($('botA').value), botById($('botB').value), $('seed').value || 'arena-3');
  arena.step = step; renderArena();
}
function renderArena() { $('arenaMain').innerHTML = duelView(arena.log, arena.step, 'Live duel'); }
$('newDuel').addEventListener('click', () => newArena(0));
$('stepFwd').addEventListener('click', () => { arena.step = Math.min(59, arena.step + 1); renderArena(); });
$('stepBack').addEventListener('click', () => { arena.step = Math.max(0, arena.step - 1); renderArena(); });
$('toEnd').addEventListener('click', () => { arena.step = 59; renderArena(); });
$('playBtn').addEventListener('click', () => {
  if (arena.timer) { clearInterval(arena.timer); arena.timer = null; $('playBtn').textContent = '▶ Play'; return; }
  if (arena.step >= 59) arena.step = 0;
  $('playBtn').textContent = '⏸ Pause';
  arena.timer = setInterval(() => {
    arena.step = Math.min(59, arena.step + 1); renderArena();
    if (arena.step >= 59) { clearInterval(arena.timer); arena.timer = null; $('playBtn').textContent = '▶ Play'; }
  }, 650);
});
['botA', 'botB', 'seed'].forEach((id) => $(id).addEventListener('change', () => newArena(0)));

// ---- Replay ----
let replay = { log: null, step: 17 };
function openReplay(step = 37) {
  replay.log = runDuel(botById($('replayA').value), botById($('replayB').value), $('replaySeed').value || 'arena-3');
  replay.step = step; $('replayRange').value = step; renderReplay();
}
function renderReplay() {
  const v = verifyReplayHash(replay.log);
  $('replayMain').innerHTML = duelView(replay.log, replay.step, 'Replay') +
    `<div class="card">Replay check: rebuilt from seed <b>${esc(replay.log.seed)}</b> + ${esc(replay.log.botA)} vs ${esc(replay.log.botB)} →
     hash <b>#${v.rebuiltHash}</b> ${v.ok ? '✓ matches the duel log — deterministic replay verified' : '✗ MISMATCH'}.
     Final: ${esc(botById(replay.log.botA).name)} ${replay.log.totalA} – ${replay.log.totalB} ${esc(botById(replay.log.botB).name)}.</div>`;
}
$('openReplay').addEventListener('click', () => openReplay(37));
$('replayRange').addEventListener('input', (e) => { replay.step = Number(e.target.value); renderReplay(); });
$('replayFwd').addEventListener('click', () => { replay.step = Math.min(59, replay.step + 1); $('replayRange').value = replay.step; renderReplay(); });
$('replayBack').addEventListener('click', () => { replay.step = Math.max(0, replay.step - 1); $('replayRange').value = replay.step; renderReplay(); });

// ---- Leaderboard ----
function renderBoard() {
  const { rows, seeds } = roundRobinLeaderboard(BUILTIN_BOTS);
  $('boardMain').innerHTML = `<h1>Leaderboard — round-robin of all built-in bots</h1>
  <p class="hint">Every pair duels on seeds ${seeds.join(', ')}; each duel plays the 30 orders twice with seats swapped (both seat orders).
  League points: 3 per win, 1 per draw.</p>
  <div class="card"><table><tr><th># Bot</th><th>Played</th><th>Wins</th><th>Draws</th><th>Losses</th><th>League pts</th><th>Avg score</th></tr>
  ${rows.map((r, i) => `<tr class="${i === 0 ? 'top' : ''}"><td>${i + 1}. ${esc(r.bot.name)} ${esc(r.bot.version)}</td><td>${r.played}</td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td><td><b>${r.points}</b></td><td>${r.avgScore.toFixed(1)}</td></tr>`).join('')}
  </table></div>
  <div class="grid2" style="margin-top:14px">${BUILTIN_BOTS.map((b) => `<div class="card"><b>${esc(b.name)} ${esc(b.version)}</b><br><span class="hint">${esc(b.blurb)}</span></div>`).join('')}</div>`;
}

// ---- Version comparison ----
function renderCompare() {
  const x = botById($('cmpX').value), y = botById($('cmpY').value);
  const opponents = BUILTIN_BOTS.filter((b) => b.id !== x.id && b.id !== y.id).slice(0, 3);
  const c = compareBotVersions(x, y, opponents);
  $('compareMain').innerHTML = `<h1>${esc(x.name)} ${esc(x.version)} (X) vs ${esc(y.name)} ${esc(y.version)} (Y)</h1>
  <p class="hint">Both versions faced the same three opponents (${opponents.map((o) => esc(o.name + ' ' + o.version)).join(', ')})
  on the same seeds (${c.seeds.join(', ')}): ${c.matches.length} duels each.</p>
  <div class="card"><span class="diff">X total ${c.totalX} pts (${c.winsX} duel wins) · Y total ${c.totalY} pts (${c.winsY} duel wins) ·
  difference <span class="${c.diff >= 0 ? 'pos' : 'neg'}">${c.diff >= 0 ? '+' : ''}${c.diff} for Y</span></span>
  <table><tr><th>Opponent</th><th>Seed</th><th>X score</th><th>Y score</th><th>Δ (Y−X)</th></tr>
  ${c.matches.map((m) => `<tr><td>${esc(m.opponent.name)} ${esc(m.opponent.version)}</td><td>${m.seed}</td><td>${m.xScore}</td><td>${m.yScore}</td><td class="${m.yScore - m.xScore >= 0 ? 'pos' : 'neg'}">${m.yScore - m.xScore >= 0 ? '+' : ''}${m.yScore - m.xScore}</td></tr>`).join('')}
  </table></div>
  <h3>Orders where the result changed (${c.changedOrders.length})</h3>
  <div class="card"><table><tr><th>Opponent</th><th>Seed</th><th>Playing</th><th>Order</th><th>Size / ceiling</th><th>X bid → outcome</th><th>Y bid → outcome</th></tr>
  ${c.changedOrders.slice(0, 14).map((o) => `<tr><td>${esc(o.opponent)}</td><td>${o.seed}</td><td>${o.playing}</td><td>${o.order}</td><td>${o.size}u / ${o.ceiling}</td><td>${o.xBid === null ? 'pass' : o.xBid} → ${o.xOutcome}</td><td>${o.yBid === null ? 'pass' : o.yBid} → ${o.yOutcome}</td></tr>`).join('')}
  </table>${c.changedOrders.length > 14 ? `<p class="hint">…and ${c.changedOrders.length - 14} more changed orders.</p>` : ''}</div>`;
}
$('runCompare').addEventListener('click', renderCompare);
['cmpX', 'cmpY'].forEach((id) => $(id).addEventListener('change', renderCompare));

// ---- Developer page ----
function renderDev() {
  $('devMain').innerHTML = `<h1>Developer page — bot interface &amp; duel-log JSON</h1>
  <div class="grid2"><div class="card"><h3 style="margin-top:0">The bot interface</h3>
  <p class="hint">A bot is a JavaScript function/module: <code>bid(visibleState)</code> returns a hidden integer bid or
  <code>null</code> to pass. It sees the order size, ceiling, its own capacity and score — never the opponent's bid.
  Valid: cost &lt; bid ≤ ceiling with enough capacity. Add a bot by adding it to <code>game/src/builtin-bots.js</code>.</p>
  <pre>${esc(BOT_INTERFACE_EXAMPLE)}</pre></div>
  <div class="card"><h3 style="margin-top:0">Export / import a full duel log (JSON)</h3>
  <button id="exportBtn" class="primary">Export current arena duel log</button>
  <button id="downloadBtn">Download .json</button>
  <textarea id="logText" placeholder="Exported duel-log JSON appears here — or paste a log to import it."></textarea>
  <button id="importBtn" class="primary">Import &amp; verify hash</button>
  <p id="devMsg" class="hint"></p></div></div>`;
  $('exportBtn').addEventListener('click', () => { $('logText').value = exportDuelLogJson(arena.log); $('devMsg').textContent = 'Exported seed ' + arena.log.seed + ', hash #' + arena.log.hash; });
  $('downloadBtn').addEventListener('click', () => {
    const blob = new Blob([exportDuelLogJson(arena.log)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'botarena-duel-' + arena.log.seed + '.json'; a.click(); URL.revokeObjectURL(a.href);
  });
  $('importBtn').addEventListener('click', () => {
    try {
      const log = importDuelLogJson($('logText').value);
      const v = verifyReplayHash(log);
      $('devMsg').textContent = v.ok
        ? '✓ Imported log verified: seed ' + log.seed + ', hash #' + log.hash + ' reproduces exactly. Open it in Replay with the same seed and bots.'
        : '✗ Imported, but hash does not reproduce (expected #' + v.expectedHash + ', rebuilt #' + v.rebuiltHash + ').';
    } catch (e) { $('devMsg').textContent = '✗ ' + e.message; }
  });
}

// ---- boot + screenshot presets (?shot=arena|replay|board|compare) ----
newArena(13); openReplay(37); renderBoard(); renderCompare(); renderDev();
const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'replay') show('replay');
else if (shot === 'board') show('board');
else if (shot === 'compare') show('compare');
else if (shot === 'dev') show('dev');
else show('arena');
