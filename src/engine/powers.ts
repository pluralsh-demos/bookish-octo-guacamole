import type { Card } from './cards';

/**
 * Power registry. Adding a new power (e.g. a future Joker "swap up to 4 cards")
 * means: add a kind here, map a card to it in `powerForCard`, describe it in
 * POWERS, and handle its action in the reducer.
 */
export type PowerKind = 'peek' | 'spy' | 'blindSwap' | 'seenSwap';

export interface PowerInfo {
  kind: PowerKind;
  name: string;
  icon: string;
  cards: string;
  short: string;
  explain: string;
  /** Does using this power require choosing an opponent's card that may be swapped? */
  swapsWithOpponent: boolean;
}

export const POWERS: Record<PowerKind, PowerInfo> = {
  peek: {
    kind: 'peek',
    name: 'Peek',
    icon: '👁️',
    cards: '7 or 8',
    short: 'Look at one of your own cards.',
    explain: 'Pick one of YOUR face-down cards. You will see it for 3 seconds, then it flips back.',
    swapsWithOpponent: false,
  },
  spy: {
    kind: 'spy',
    name: 'Spy',
    icon: '🕵️',
    cards: '9 or 10',
    short: "Look at one opponent's card.",
    explain: 'Pick one card belonging to an OPPONENT. Only you see it, for 3 seconds.',
    swapsWithOpponent: false,
  },
  blindSwap: {
    kind: 'blindSwap',
    name: 'Blind Swap',
    icon: '🔀',
    cards: 'Jack',
    short: 'Swap one of your cards with an opponent card, unseen.',
    explain: "Pick one of your cards, then one opponent's card. They trade places. Nobody looks at either card.",
    swapsWithOpponent: true,
  },
  seenSwap: {
    kind: 'seenSwap',
    name: 'Seen Swap',
    icon: '👑',
    cards: 'Queen',
    short: 'Swap one of your cards with an opponent card, then look at the one you got.',
    explain:
      "Pick one of your cards, then one opponent's card. They trade places, and you get to look at the card you received.",
    swapsWithOpponent: true,
  },
};

/** Which power (if any) a card drawn from the DECK grants when discarded. */
export function powerForCard(card: Pick<Card, 'rank'>): PowerKind | null {
  switch (card.rank) {
    case 7:
    case 8:
      return 'peek';
    case 9:
    case 10:
      return 'spy';
    case 11:
      return 'blindSwap';
    case 12:
      return 'seenSwap';
    default:
      return null;
  }
}
