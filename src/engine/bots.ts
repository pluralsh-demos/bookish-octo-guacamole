import { AVERAGE_CARD_VALUE, cardValue, type Card } from './cards';
import { canCallHeist, drawnPower, swappableOpponents } from './rules';
import { HAND_SIZE, type Action, type GameState, type SlotRef } from './types';

/**
 * Bot brain. Uses ONLY information the bot legitimately has:
 *  - its own `seen` list (cards it has looked at),
 *  - public info (discard pile, card movements, scores, who called HEIST),
 *  - the card it is currently holding (state.drawn on its own turn).
 */

type Known = (Card | null)[];

function knownHand(state: GameState, viewer: number, player: number): Known {
  const seen = new Set(state.seen[viewer]);
  return state.players[player].hand.map((c) => (seen.has(c.id) ? c : null));
}

/** Estimated value of a slot from `viewer`'s perspective. */
function estimate(card: Card | null): number {
  return card ? cardValue(card) : AVERAGE_CARD_VALUE;
}

export function estimateTotal(state: GameState, viewer: number, player: number): number {
  return knownHand(state, viewer, player).reduce((s, c) => s + estimate(c), 0);
}

/** Highest-value known card in my hand. */
function worstKnownSlot(known: Known): { slot: number; value: number } | null {
  let best: { slot: number; value: number } | null = null;
  known.forEach((c, slot) => {
    if (c && (!best || cardValue(c) > best.value)) best = { slot, value: cardValue(c) };
  });
  return best;
}

function unknownSlots(known: Known): number[] {
  return known.flatMap((c, i) => (c ? [] : [i]));
}

/** Leader = opponent the bot thinks is closest to winning (lowest estimated round total). */
function leader(state: GameState, me: number, candidates: number[]): number {
  return candidates.reduce((best, p) => (estimateTotal(state, me, p) < estimateTotal(state, me, best) ? p : best));
}

/** Best known low card held by a swappable opponent. */
function bestOpponentKnownLow(state: GameState, me: number): { ref: SlotRef; value: number } | null {
  let best: { ref: SlotRef; value: number } | null = null;
  for (const p of swappableOpponents(state, me)) {
    knownHand(state, me, p).forEach((c, slot) => {
      if (c && (!best || cardValue(c) < best.value)) best = { ref: { player: p, slot }, value: cardValue(c) };
    });
  }
  return best;
}

/** Pick a Jack/Queen swap, or null if none is worthwhile. */
function planSwap(state: GameState, me: number, seenSwap: boolean): { ownSlot: number; target: SlotRef } | null {
  const opponents = swappableOpponents(state, me);
  if (opponents.length === 0) return null;
  const known = knownHand(state, me, me);
  const worst = worstKnownSlot(known);
  const unknown = unknownSlots(known);

  // 1) Grab a known low opponent card in exchange for something worse.
  const low = bestOpponentKnownLow(state, me);
  if (low) {
    if (worst && worst.value > low.value + 1) return { ownSlot: worst.slot, target: low.ref };
    if (!worst && unknown.length && low.value <= 2) return { ownSlot: unknown[0], target: low.ref };
  }

  // 2) Dump a known high card onto the leader's unknown card.
  if (worst && worst.value >= 8) {
    const lead = leader(state, me, opponents);
    const leadKnown = knownHand(state, me, lead);
    const targetSlot = leadKnown.findIndex((c) => c === null);
    if (targetSlot >= 0) return { ownSlot: worst.slot, target: { player: lead, slot: targetSlot } };
    // All of the leader's cards are known — take their lowest if it beats ours.
    let min = 0;
    leadKnown.forEach((c, i) => {
      if (cardValue(c!) < cardValue(leadKnown[min]!)) min = i;
    });
    if (cardValue(leadKnown[min]!) < worst.value) return { ownSlot: worst.slot, target: { player: lead, slot: min } };
  }

  // 3) Queen only: swapping an unknown card is a free look at a new card — only if we are blind anyway.
  if (seenSwap && unknown.length >= 2) {
    const lead = leader(state, me, opponents);
    return { ownSlot: unknown[0], target: { player: lead, slot: Math.floor(HAND_SIZE / 2) } };
  }
  return null;
}

function planPower(state: GameState, me: number): Action | null {
  const power = state.pendingPower ?? drawnPower(state);
  if (!power) return null;
  const known = knownHand(state, me, me);
  switch (power) {
    case 'peek': {
      const unknown = unknownSlots(known);
      return unknown.length ? { type: 'USE_PEEK', player: me, slot: unknown[0] } : null;
    }
    case 'spy': {
      const opponents = state.players.map((p) => p.id).filter((p) => p !== me);
      // Spy on the leader's first unknown card (useful for later Queen swaps).
      const order = [...opponents].sort((a, b) => estimateTotal(state, me, a) - estimateTotal(state, me, b));
      for (const p of order) {
        const slot = knownHand(state, me, p).findIndex((c) => c === null);
        if (slot >= 0) return { type: 'USE_SPY', player: me, target: { player: p, slot } };
      }
      return null;
    }
    case 'blindSwap':
    case 'seenSwap': {
      const plan = planSwap(state, me, power === 'seenSwap');
      return plan ? { type: 'USE_SWAP', player: me, ...plan } : null;
    }
  }
}

/** When to shout HEIST: low estimated total, few unknowns, with a pinch of randomness. */
function wantsHeist(state: GameState, me: number, rand: () => number): boolean {
  if (!canCallHeist(state, me)) return false;
  const known = knownHand(state, me, me);
  if (unknownSlots(known).length > 1) return false;
  const total = estimateTotal(state, me, me);
  const threshold = 6 + rand() * 4; // ≈ 6..10, centred on 8
  return total <= threshold;
}

/**
 * Decide the next single step for bot `me`. Returns null if it isn't the bot's move.
 * `rand` is injectable so tests can be deterministic.
 */
export function botDecide(state: GameState, me: number, rand: () => number = Math.random): Action | null {
  if (state.current !== me) return null;
  const known = knownHand(state, me, me);
  const worst = worstKnownSlot(known);
  const unknown = unknownSlots(known);

  if (state.phase === 'turn') {
    if (wantsHeist(state, me, rand)) return { type: 'CALL_HEIST', player: me };
    const top = state.discard[state.discard.length - 1];
    if (top) {
      const v = cardValue(top);
      if (worst && worst.value > v + 2 && v <= 6) return { type: 'TAKE_DISCARD', player: me, slot: worst.slot };
      if (unknown.length && v <= 2) return { type: 'TAKE_DISCARD', player: me, slot: unknown[0] };
    }
    return { type: 'DRAW_DECK', player: me };
  }

  if (state.phase === 'drawn' && state.drawn) {
    const v = cardValue(state.drawn);
    if (worst && worst.value > v && (v <= 6 || worst.value - v >= 3)) {
      return { type: 'SWAP_DRAWN', player: me, slot: worst.slot };
    }
    if (unknown.length && v <= 4) return { type: 'SWAP_DRAWN', player: me, slot: unknown[0] };
    const powerPlan = planPower(state, me);
    return { type: 'DISCARD_DRAWN', player: me, usePower: powerPlan !== null };
  }

  if (state.phase === 'power') {
    const plan = planPower(state, me);
    if (plan) return plan;
    // Fallback (should not happen): pick a harmless legal target.
    switch (state.pendingPower) {
      case 'peek':
        return { type: 'USE_PEEK', player: me, slot: 0 };
      case 'spy':
        return { type: 'USE_SPY', player: me, target: { player: (me + 1) % state.players.length, slot: 0 } };
      default: {
        const opp = swappableOpponents(state, me)[0];
        return { type: 'USE_SWAP', player: me, ownSlot: worst?.slot ?? 0, target: { player: opp, slot: 0 } };
      }
    }
  }
  return null;
}
