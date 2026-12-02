import { makeCard, type Card, type Rank, type Suit } from './cards';
import { createMatch } from './reducer';
import type { GameState } from './types';

/** Parse "QH", "10S", "AD", "KC" into a Card. */
export function c(id: string): Card {
  const suit = id.slice(-1) as Suit;
  const r = id.slice(0, -1);
  const rank = (r === 'A' ? 1 : r === 'J' ? 11 : r === 'Q' ? 12 : r === 'K' ? 13 : Number(r)) as Rank;
  return makeCard(rank, suit);
}

/** A match in phase 'turn' with fully specified hands/deck/discard. */
export function makeState(opts: {
  hands: string[][];
  deck?: string[];
  discard?: string[];
  current?: number;
  scores?: number[];
}): GameState {
  const base = createMatch(opts.hands.length - 1, 42);
  return {
    ...base,
    phase: 'turn',
    reveal: null,
    current: opts.current ?? 0,
    players: base.players.map((p, i) => ({
      ...p,
      hand: opts.hands[i].map(c),
      score: opts.scores?.[i] ?? 0,
    })),
    deck: (opts.deck ?? ['5S', '6S', '7S']).map(c),
    discard: (opts.discard ?? ['2S']).map(c),
    seen: opts.hands.map(() => []),
    log: [],
  };
}
