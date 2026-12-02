import { createDeck, type Card } from './cards';
import { powerForCard } from './powers';
import { shuffle } from './rng';
import { handTotal, isLegal } from './rules';
import {
  HAND_SIZE,
  HEIST_PENALTY,
  MATCH_LOSING_SCORE,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type Action,
  type GameState,
  type LogEvent,
  type Player,
  type RoundResult,
  type SlotRef,
} from './types';

const MAX_LOG = 200;

function addSeen(seen: string[][], viewer: number, ...ids: string[]): string[][] {
  const next = seen.slice();
  next[viewer] = Array.from(new Set([...seen[viewer], ...ids]));
  return next;
}

function addSeenAll(seen: string[][], ...ids: string[]): string[][] {
  return seen.map((_, i) => Array.from(new Set([...seen[i], ...ids])));
}

function forget(seen: string[][], ids: string[]): string[][] {
  const drop = new Set(ids);
  return seen.map((list) => list.filter((id) => !drop.has(id)));
}

function log(state: GameState, ...events: LogEvent[]): LogEvent[] {
  return [...state.log, ...events].slice(-MAX_LOG);
}

function replaceCard(players: Player[], ref: SlotRef, card: Card): Player[] {
  return players.map((p) =>
    p.id === ref.player ? { ...p, hand: p.hand.map((c, i) => (i === ref.slot ? card : c)) } : p,
  );
}

/** Build a fresh match (scores at 0) and deal round 1. */
export function createMatch(bots: number, seed: number, names?: string[]): GameState {
  const count = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, bots + 1));
  const players: Player[] = Array.from({ length: count }, (_, i) => ({
    id: i,
    name: names?.[i] ?? (i === 0 ? 'You' : `Bot ${i}`),
    isBot: i !== 0,
    hand: [],
    score: 0,
  }));
  const base: GameState = {
    players,
    deck: [],
    discard: [],
    phase: 'startPeek',
    round: 0,
    current: 0,
    drawn: null,
    pendingPower: null,
    heistCaller: null,
    seen: players.map(() => []),
    reveal: null,
    log: [],
    history: [],
    matchWinners: null,
    seed: seed >>> 0 || 1,
    counter: 0,
  };
  return dealRound(base);
}

/** Shuffle a full deck, deal 4 cards each, flip one to start the discard pile. */
export function dealRound(state: GameState): GameState {
  const round = state.round + 1;
  const [deck, seed] = shuffle(createDeck(), state.seed);
  const n = state.players.length;
  const hands: Card[][] = state.players.map(() => []);
  for (let r = 0; r < HAND_SIZE; r++) for (let p = 0; p < n; p++) hands[p].push(deck.shift()!);
  const top = deck.shift()!;
  const players = state.players.map((p, i) => ({ ...p, hand: hands[i] }));
  // Everyone privately looks at their two leftmost cards; the discard is public.
  const seen = players.map((p) => [p.hand[0].id, p.hand[1].id, top.id]);
  const starter = (round - 1) % n;
  const counter = state.counter + 1;
  return {
    ...state,
    players,
    deck,
    discard: [top],
    phase: 'startPeek',
    round,
    current: starter,
    drawn: null,
    pendingPower: null,
    heistCaller: null,
    seen,
    reveal: {
      id: counter,
      viewer: 0,
      slots: [
        { player: 0, slot: 0 },
        { player: 0, slot: 1 },
      ],
      reason: 'start',
    },
    log: [...state.log, { kind: 'roundStart' as const, round, starter }].slice(-MAX_LOG),
    seed,
    counter,
  };
}

/** If the deck is empty, shuffle the discard pile (except its top card) into a new deck. */
export function reshuffleIfNeeded(state: GameState): GameState {
  if (state.deck.length > 0 || state.discard.length <= 1) return state;
  const top = state.discard[state.discard.length - 1];
  const rest = state.discard.slice(0, -1);
  const [deck, seed] = shuffle(rest, state.seed);
  return {
    ...state,
    deck,
    discard: [top],
    seed,
    // Nobody knows where reshuffled cards are any more.
    seen: forget(
      state.seen,
      rest.map((c) => c.id),
    ),
    log: log(state, { kind: 'reshuffle', count: rest.length }),
  };
}

function scoreRound(state: GameState): GameState {
  const n = state.players.length;
  const totals = state.players.map((_, i) => handTotal(state, i));
  const best = Math.min(...totals);
  const winners = totals.flatMap((t, i) => (t === best ? [i] : []));
  const caller = state.heistCaller;
  const penalized = caller !== null && !winners.includes(caller) ? caller : null;
  const points = totals.map((t, i) => t + (i === penalized ? HEIST_PENALTY : 0));
  const result: RoundResult = { round: state.round, totals, winners, caller, penalized, points };
  const players = state.players.map((p, i) => ({ ...p, score: p.score + points[i] }));
  const events: LogEvent[] = [{ kind: 'roundEnd', result }];
  const scores = players.map((p) => p.score);
  let phase: GameState['phase'] = 'roundOver';
  let matchWinners: number[] | null = null;
  if (scores.some((s) => s >= MATCH_LOSING_SCORE)) {
    phase = 'matchOver';
    const low = Math.min(...scores);
    matchWinners = scores.flatMap((s, i) => (s === low ? [i] : []));
    const losers = scores.flatMap((s, i) => (s >= MATCH_LOSING_SCORE ? [i] : []));
    events.push({ kind: 'matchEnd', winners: matchWinners, losers });
  }
  // All cards are revealed at round end.
  const allIds = players.flatMap((p) => p.hand.map((c) => c.id));
  return {
    ...state,
    players,
    phase,
    matchWinners,
    history: [...state.history, result],
    seen: Array.from({ length: n }, (_, i) => Array.from(new Set([...state.seen[i], ...allIds]))),
    drawn: null,
    pendingPower: null,
    log: log(state, ...events),
  };
}

function endTurn(state: GameState): GameState {
  const base = { ...state, drawn: null, pendingPower: null };
  const next = (state.current + 1) % state.players.length;
  if (state.heistCaller !== null && next === state.heistCaller) return scoreRound(base);
  return { ...base, current: next, phase: 'turn' };
}

function newReveal(
  state: GameState,
  viewer: number,
  slots: SlotRef[],
  reason: NonNullable<GameState['reveal']>['reason'],
) {
  const counter = state.counter + 1;
  return { counter, reveal: { id: counter, viewer, slots, reason } };
}

/** The pure game reducer: (state, action) => state. Illegal actions return the state unchanged. */
export function reducer(state: GameState, action: Action): GameState {
  if (!isLegal(state, action)) return state;

  switch (action.type) {
    case 'NEW_MATCH':
      return createMatch(action.bots, action.seed, action.names);

    case 'BEGIN_PLAY':
      return { ...state, phase: 'turn', reveal: null };

    case 'NEXT_ROUND':
      return dealRound(state);

    case 'CALL_HEIST': {
      const s = { ...state, heistCaller: action.player, log: log(state, { kind: 'heist', player: action.player }) };
      return endTurn(s);
    }

    case 'DRAW_DECK': {
      const s = reshuffleIfNeeded(state);
      const [card, ...deck] = s.deck;
      return {
        ...s,
        deck,
        drawn: card,
        phase: 'drawn',
        seen: addSeen(s.seen, action.player, card.id),
        log: log(s, { kind: 'drawDeck', player: action.player, card }),
      };
    }

    case 'TAKE_DISCARD': {
      const card = state.discard[state.discard.length - 1];
      const replaced = state.players[action.player].hand[action.slot];
      const s: GameState = {
        ...state,
        players: replaceCard(state.players, { player: action.player, slot: action.slot }, card),
        discard: [...state.discard.slice(0, -1), replaced],
        // Both cards were face-up in public view.
        seen: addSeenAll(state.seen, card.id, replaced.id),
        log: log(state, { kind: 'takeDiscard', player: action.player, card, slot: action.slot, replaced }),
      };
      // Taking from the discard pile never grants a power.
      return endTurn(s);
    }

    case 'SWAP_DRAWN': {
      const card = state.drawn!;
      const replaced = state.players[action.player].hand[action.slot];
      const s: GameState = {
        ...state,
        players: replaceCard(state.players, { player: action.player, slot: action.slot }, card),
        discard: [...state.discard, replaced],
        seen: addSeenAll(state.seen, replaced.id),
        log: log(state, { kind: 'swapDrawn', player: action.player, card, slot: action.slot, replaced }),
      };
      return endTurn(s);
    }

    case 'DISCARD_DRAWN': {
      const card = state.drawn!;
      const power = action.usePower ? powerForCard(card) : null;
      const s: GameState = {
        ...state,
        drawn: null,
        discard: [...state.discard, card],
        seen: addSeenAll(state.seen, card.id),
        log: log(state, { kind: 'discardDrawn', player: action.player, card, power }),
      };
      if (power) return { ...s, phase: 'power', pendingPower: power };
      return endTurn(s);
    }

    case 'USE_PEEK': {
      const ref = { player: action.player, slot: action.slot };
      const card = state.players[action.player].hand[action.slot];
      const r = newReveal(state, action.player, [ref], 'peek');
      return endTurn({
        ...state,
        ...r,
        seen: addSeen(state.seen, action.player, card.id),
        log: log(state, { kind: 'peek', player: action.player, slot: action.slot }),
      });
    }

    case 'USE_SPY': {
      const card = state.players[action.target.player].hand[action.target.slot];
      const r = newReveal(state, action.player, [action.target], 'spy');
      return endTurn({
        ...state,
        ...r,
        seen: addSeen(state.seen, action.player, card.id),
        log: log(state, { kind: 'spy', player: action.player, target: action.target }),
      });
    }

    case 'USE_SWAP': {
      const power = state.pendingPower as 'blindSwap' | 'seenSwap';
      const own = { player: action.player, slot: action.ownSlot };
      const mine = state.players[own.player].hand[own.slot];
      const theirs = state.players[action.target.player].hand[action.target.slot];
      let players = replaceCard(state.players, own, theirs);
      players = replaceCard(players, action.target, mine);
      let s: GameState = {
        ...state,
        players,
        log: log(state, { kind: 'swap', player: action.player, power, ownSlot: own.slot, target: action.target }),
      };
      if (power === 'seenSwap') {
        s = {
          ...s,
          ...newReveal(state, action.player, [own], 'seenSwap'),
          seen: addSeen(s.seen, action.player, theirs.id),
        };
      }
      return endTurn(s);
    }
  }
}
