// Built-in reference bots: deterministic strategies shipped with the app.
// Each bid(state) returns a hidden integer bid or null to pass (see
// bot-interface.js). Sprint/Marge/Taktik/Zufall-fix, plus v2 versions of
// Sprint and Taktik so the version comparison has real versions to compare.
function clampBid(want, s) {
  if (s.capacityLeft < s.size) return null;
  const bid = Math.min(s.ceiling, Math.max(s.cost + 1, Math.round(want)));
  return bid > s.cost ? bid : null;
}
export const sprintBot = {
  id: 'sprint', name: 'Sprint', version: 'v1',
  blurb: 'Bids just above cost to win volume; capacity is its only brake.',
  bid(s) { const m = s.ceiling - s.cost; if (m < 1) return null; return clampBid(s.cost + 1 + Math.ceil(m * 0.15), s); },
};
export const sprintV2Bot = {
  id: 'sprint-v2', name: 'Sprint', version: 'v2',
  blurb: 'Sprint v2: still cheap, but skips thin-margin orders when capacity runs low.',
  bid(s) {
    if (s.capacityLeft <= 6 && s.ceiling - s.cost < 4) return null;
    return clampBid(s.cost + 1 + Math.ceil((s.ceiling - s.cost) * 0.25), s);
  },
};
export const margeBot = {
  id: 'marge', name: 'Marge', version: 'v1',
  blurb: 'Bids for margin: asks most of the ceiling, passes when the margin is thin.',
  bid(s) {
    if (s.ceiling - s.cost < 3) return null;
    return clampBid(s.cost + Math.ceil((s.ceiling - s.cost) * 0.55), s);
  },
};
export const taktikBot = {
  id: 'taktik', name: 'Taktik', version: 'v1',
  blurb: 'Adapts to remaining capacity and orders left: spends capacity where margin per unit is best.',
  bid(s) {
    const margin = s.ceiling - s.cost;
    if (margin < 2) return null;
    const scarcity = s.capacityLeft / Math.max(1, s.ordersLeft); // units per order left
    const share = scarcity > 1.2 ? 0.25 : scarcity > 0.7 ? 0.4 : 0.6;
    if (scarcity <= 0.7 && margin / s.size < 1.6) return null; // save units for better orders
    return clampBid(s.cost + Math.max(1, Math.ceil(margin * share)), s);
  },
};
export const taktikV2Bot = {
  id: 'taktik-v2', name: 'Taktik', version: 'v2',
  blurb: 'Taktik v2: sharper endgame — bids cost+1 in the last orders if capacity would otherwise expire.',
  bid(s) {
    const margin = s.ceiling - s.cost;
    if (margin < 1) return null;
    if (s.ordersLeft <= 4 && s.capacityLeft >= s.size) return clampBid(s.cost + 1, s);
    const scarcity = s.capacityLeft / Math.max(1, s.ordersLeft);
    const share = scarcity > 1.1 ? 0.3 : scarcity > 0.65 ? 0.48 : 0.68;
    if (scarcity <= 0.65 && margin / s.size < 1.2) return null;
    return clampBid(s.cost + Math.max(1, Math.ceil(margin * share)), s);
  },
};
export const zufallFixBot = {
  id: 'zufall-fix', name: 'Zufall-fix', version: 'v1',
  blurb: 'Seeded pseudo-random bids between cost+1 and the ceiling — same seed, same bids.',
  bid(s) {
    if (s.capacityLeft < s.size || s.ceiling <= s.cost) return null;
    if (s.random < 0.12) return null;
    return s.cost + 1 + Math.floor(s.random * (s.ceiling - s.cost));
  },
};
export const BUILTIN_BOTS = [sprintBot, margeBot, taktikBot, zufallFixBot, sprintV2Bot, taktikV2Bot];
export function botById(id) { return BUILTIN_BOTS.find((b) => b.id === id) || BUILTIN_BOTS[0]; }
