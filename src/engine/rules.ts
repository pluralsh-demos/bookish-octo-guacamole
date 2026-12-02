import { cardValue } from './cards';
import { powerForCard, type PowerKind } from './powers';
import { HAND_SIZE, type Action, type GameState, type SlotRef } from './types';

const isSlot = (slot: number) => Number.isInteger(slot) && slot >= 0 && slot < HAND_SIZE;

export function handTotal(state: GameState, player: number): number {
  return state.players[player].hand.reduce((s, c) => s + cardValue(c), 0);
}

export function isYourTurn(state: GameState, player: number): boolean {
  return state.current === player && ['turn', 'drawn', 'power'].includes(state.phase);
}

/** Cards that can still come from the deck (deck + reshufflable discard pile). */
export function drawableCount(state: GameState): number {
  return state.deck.length + Math.max(0, state.discard.length - 1);
}

/** Is `target` an opponent card that Jack/Queen may swap with? The HEIST caller is protected. */
export function isSwappableTarget(state: GameState, player: number, target: SlotRef): boolean {
  return (
    target.player !== player &&
    target.player >= 0 &&
    target.player < state.players.length &&
    target.player !== state.heistCaller &&
    isSlot(target.slot)
  );
}

export function swappableOpponents(state: GameState, player: number): number[] {
  return state.players.map((p) => p.id).filter((id) => id !== player && id !== state.heistCaller);
}

/** Can `player` use `power` right now (are there valid targets)? */
export function powerUsable(state: GameState, player: number, power: PowerKind): boolean {
  switch (power) {
    case 'peek':
      return true;
    case 'spy':
      return state.players.length > 1;
    case 'blindSwap':
    case 'seenSwap':
      return swappableOpponents(state, player).length > 0;
  }
}

/** Power available if the currently drawn (deck) card is discarded, or null. */
export function drawnPower(state: GameState): PowerKind | null {
  if (state.phase !== 'drawn' || !state.drawn) return null;
  const power = powerForCard(state.drawn);
  return power && powerUsable(state, state.current, power) ? power : null;
}

export function canCallHeist(state: GameState, player: number): boolean {
  return state.phase === 'turn' && state.current === player && state.heistCaller === null;
}

/** Single source of truth for whether an action is allowed. The reducer ignores illegal actions. */
export function isLegal(state: GameState, action: Action): boolean {
  switch (action.type) {
    case 'NEW_MATCH':
      return true;
    case 'BEGIN_PLAY':
      return state.phase === 'startPeek';
    case 'NEXT_ROUND':
      return state.phase === 'roundOver';
    default:
      break;
  }
  if (action.player !== state.current) return false;
  switch (action.type) {
    case 'CALL_HEIST':
      return canCallHeist(state, action.player);
    case 'DRAW_DECK':
      return state.phase === 'turn' && drawableCount(state) > 0;
    case 'TAKE_DISCARD':
      return state.phase === 'turn' && state.discard.length > 0 && isSlot(action.slot);
    case 'SWAP_DRAWN':
      return state.phase === 'drawn' && isSlot(action.slot);
    case 'DISCARD_DRAWN':
      return state.phase === 'drawn' && (!action.usePower || drawnPower(state) !== null);
    case 'USE_PEEK':
      return state.phase === 'power' && state.pendingPower === 'peek' && isSlot(action.slot);
    case 'USE_SPY':
      return (
        state.phase === 'power' &&
        state.pendingPower === 'spy' &&
        action.target.player !== action.player &&
        action.target.player >= 0 &&
        action.target.player < state.players.length &&
        isSlot(action.target.slot)
      );
    case 'USE_SWAP':
      return (
        state.phase === 'power' &&
        (state.pendingPower === 'blindSwap' || state.pendingPower === 'seenSwap') &&
        isSlot(action.ownSlot) &&
        isSwappableTarget(state, action.player, action.target)
      );
  }
}
