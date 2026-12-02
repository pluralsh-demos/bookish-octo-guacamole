export type Suit = 'S' | 'H' | 'D' | 'C';
/** 1 = Ace, 11 = Jack, 12 = Queen, 13 = King */
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export interface Card {
  /** Stable unique id, e.g. "QH" or "10S". */
  id: string;
  rank: Rank;
  suit: Suit;
}

export const SUITS: readonly Suit[] = ['S', 'H', 'D', 'C'];
export const RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

export const SUIT_SYMBOL: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const SUIT_NAME: Record<Suit, string> = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' };

export function isRed(suit: Suit): boolean {
  return suit === 'H' || suit === 'D';
}

export function rankLabel(rank: Rank): string {
  switch (rank) {
    case 1:
      return 'A';
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
    default:
      return String(rank);
  }
}

export function rankName(rank: Rank): string {
  switch (rank) {
    case 1:
      return 'Ace';
    case 11:
      return 'Jack';
    case 12:
      return 'Queen';
    case 13:
      return 'King';
    default:
      return String(rank);
  }
}

export function makeCard(rank: Rank, suit: Suit): Card {
  return { id: `${rankLabel(rank)}${suit}`, rank, suit };
}

/** Points a card is worth. Ace = 1, 2–10 face value, J = 11, Q = 12, black K = 13, red K = −2. */
export function cardValue(card: Pick<Card, 'rank' | 'suit'>): number {
  if (card.rank === 13) return isRed(card.suit) ? -2 : 13;
  return card.rank;
}

/** Short human label like "Q♥" */
export function cardLabel(card: Card): string {
  return `${rankLabel(card.rank)}${SUIT_SYMBOL[card.suit]}`;
}

/** Friendly description like "the Q♥ (12)" */
export function describeCard(card: Card): string {
  return `${cardLabel(card)} (${cardValue(card)})`;
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) for (const rank of RANKS) deck.push(makeCard(rank, suit));
  return deck;
}

/** Average value of a card in a full deck — used by bots to estimate unknown cards. */
export const AVERAGE_CARD_VALUE = createDeck().reduce((s, c) => s + cardValue(c), 0) / 52;
