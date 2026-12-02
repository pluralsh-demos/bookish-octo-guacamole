import type { Card } from './cards';
import type { PowerKind } from './powers';

export const HAND_SIZE = 4;
export const MATCH_LOSING_SCORE = 100;
export const HEIST_PENALTY = 10;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

/** Position of a card on the table: player index + slot (0..3, left to right). */
export interface SlotRef {
  player: number;
  slot: number;
}

export interface Player {
  id: number;
  name: string;
  isBot: boolean;
  hand: Card[];
  /** Cumulative match score. */
  score: number;
}

export type Phase =
  /** Everyone is memorising their two leftmost cards. */
  | 'startPeek'
  /** Current player picks: draw deck, take discard, or call HEIST. */
  | 'turn'
  /** Current player holds a card drawn from the deck. */
  | 'drawn'
  /** Current player discarded a power card and must resolve its power. */
  | 'power'
  | 'roundOver'
  | 'matchOver';

/** A temporary private look at some cards ("Peek", "Spy", "Seen Swap", start-of-round). */
export interface Reveal {
  id: number;
  viewer: number;
  slots: SlotRef[];
  reason: 'start' | PowerKind;
}

export interface RoundResult {
  round: number;
  totals: number[];
  winners: number[];
  caller: number | null;
  penalized: number | null;
  points: number[];
}

/** Structured log events. Formatting is done per viewer (see log.ts). */
export type LogEvent =
  | { kind: 'roundStart'; round: number; starter: number }
  | { kind: 'drawDeck'; player: number; card: Card }
  | { kind: 'takeDiscard'; player: number; card: Card; slot: number; replaced: Card }
  | { kind: 'swapDrawn'; player: number; card: Card; slot: number; replaced: Card }
  | { kind: 'discardDrawn'; player: number; card: Card; power: PowerKind | null }
  | { kind: 'peek'; player: number; slot: number }
  | { kind: 'spy'; player: number; target: SlotRef }
  | { kind: 'swap'; player: number; power: 'blindSwap' | 'seenSwap'; ownSlot: number; target: SlotRef }
  | { kind: 'heist'; player: number }
  | { kind: 'reshuffle'; count: number }
  | { kind: 'roundEnd'; result: RoundResult }
  | { kind: 'matchEnd'; winners: number[]; losers: number[] };

export interface GameState {
  players: Player[];
  deck: Card[];
  /** Discard pile; the LAST element is the top (face-up) card. */
  discard: Card[];
  phase: Phase;
  round: number;
  current: number;
  /** Card drawn from the deck by the current player (phase 'drawn'). */
  drawn: Card | null;
  /** Power waiting to be resolved (phase 'power'). */
  pendingPower: PowerKind | null;
  heistCaller: number | null;
  /**
   * Knowledge: for each player, the ids of cards they have legitimately seen.
   * Card movements on the table are public, so knowing a card id means knowing
   * where it is. Bots may ONLY use this (plus public info) to decide.
   */
  seen: string[][];
  reveal: Reveal | null;
  log: LogEvent[];
  history: RoundResult[];
  matchWinners: number[] | null;
  seed: number;
  /** Monotonic counter used for reveal ids. */
  counter: number;
}

export type Action =
  | { type: 'NEW_MATCH'; bots: number; seed: number; names?: string[] }
  | { type: 'BEGIN_PLAY' }
  | { type: 'DRAW_DECK'; player: number }
  | { type: 'TAKE_DISCARD'; player: number; slot: number }
  | { type: 'SWAP_DRAWN'; player: number; slot: number }
  | { type: 'DISCARD_DRAWN'; player: number; usePower: boolean }
  | { type: 'USE_PEEK'; player: number; slot: number }
  | { type: 'USE_SPY'; player: number; target: SlotRef }
  | { type: 'USE_SWAP'; player: number; ownSlot: number; target: SlotRef }
  | { type: 'CALL_HEIST'; player: number }
  | { type: 'NEXT_ROUND' };
