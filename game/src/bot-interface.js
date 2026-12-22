// Bot interface: a bot is { id, name, version, blurb, bid(visibleState) }.
// bid() receives ONLY what the rules let a bot see and returns a hidden
// integer bid, or null to pass. It never sees the opponent's bid or capacity.
export const COST_PER_UNIT = 3;      // points of cost per capacity unit
export const START_CAPACITY = 24;    // capacity units at each playing's start
export const ORDERS_PER_DUEL = 30;   // delivery orders in one order sequence
export const SEAT_PRIORITY = 'Seat A wins equal bids (fixed seat priority)';

/**
 * The visible state handed to bid():
 * { orderIndex, ordersLeft, size, ceiling, costPerUnit, cost,
 *   capacityLeft, score, seat, random }
 * size 1..5, ceiling 8..28, cost = 3*size, random is a deterministic
 * value in [0,1) derived from the duel seed (for seeded-random bots).
 * A valid bid is an integer with cost < bid <= ceiling and
 * capacityLeft >= size. Anything else is invalid and treated as a pass.
 */
export function validateBid(bid, state) {
  if (bid === null || bid === undefined) return { valid: false, reason: 'passed' };
  if (!Number.isInteger(bid)) return { valid: false, reason: 'bid is not a whole number' };
  if (state.capacityLeft < state.size) return { valid: false, reason: 'not enough capacity left' };
  if (bid <= state.cost) return { valid: false, reason: 'bid not above cost ' + state.cost };
  if (bid > state.ceiling) return { valid: false, reason: 'bid above ceiling ' + state.ceiling };
  return { valid: true, reason: 'valid bid' };
}
