import { describe, expect, it } from 'vitest';
import { AVERAGE_CARD_VALUE, cardValue, createDeck } from './cards';
import { powerForCard } from './powers';
import { createMatch, reducer } from './reducer';
import { drawnPower, handTotal, isLegal } from './rules';
import { botDecide } from './bots';
import type { Action, GameState } from './types';
import { c, makeState } from './testUtils';

const run = (s: GameState, ...actions: Action[]) => actions.reduce(reducer, s);

describe('card values', () => {
  it('scores Ace=1, number cards at face value, J=11, Q=12', () => {
    expect(cardValue(c('AS'))).toBe(1);
    expect(cardValue(c('2H'))).toBe(2);
    expect(cardValue(c('10D'))).toBe(10);
    expect(cardValue(c('JC'))).toBe(11);
    expect(cardValue(c('QH'))).toBe(12);
  });

  it('scores black Kings at 13 and red Kings at -2', () => {
    expect(cardValue(c('KS'))).toBe(13);
    expect(cardValue(c('KC'))).toBe(13);
    expect(cardValue(c('KH'))).toBe(-2);
    expect(cardValue(c('KD'))).toBe(-2);
  });

  it('builds a standard 52-card deck with unique ids and no jokers', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map((d) => d.id)).size).toBe(52);
    expect(deck.reduce((s, d) => s + cardValue(d), 0)).toBe(334);
    expect(AVERAGE_CARD_VALUE).toBeCloseTo(334 / 52);
  });

  it('maps power cards 7–Q and nothing else', () => {
    expect(powerForCard(c('6S'))).toBeNull();
    expect(powerForCard(c('7S'))).toBe('peek');
    expect(powerForCard(c('8S'))).toBe('peek');
    expect(powerForCard(c('9S'))).toBe('spy');
    expect(powerForCard(c('10S'))).toBe('spy');
    expect(powerForCard(c('JS'))).toBe('blindSwap');
    expect(powerForCard(c('QS'))).toBe('seenSwap');
    expect(powerForCard(c('KS'))).toBeNull();
    expect(powerForCard(c('AS'))).toBeNull();
  });
});

describe('setup', () => {
  it('deals 4 cards to each of 2–4 players and starts a discard pile', () => {
    for (const bots of [1, 2, 3]) {
      const s = createMatch(bots, 7);
      expect(s.players).toHaveLength(bots + 1);
      s.players.forEach((p) => expect(p.hand).toHaveLength(4));
      expect(s.discard).toHaveLength(1);
      expect(s.deck).toHaveLength(52 - 4 * (bots + 1) - 1);
      expect(s.phase).toBe('startPeek');
    }
  });

  it('clamps player count to 2–4', () => {
    expect(createMatch(0, 1).players).toHaveLength(2);
    expect(createMatch(9, 1).players).toHaveLength(4);
  });

  it('lets each player know only their two leftmost cards (plus the discard)', () => {
    const s = createMatch(2, 3);
    s.players.forEach((p, i) => {
      expect(s.seen[i]).toContain(p.hand[0].id);
      expect(s.seen[i]).toContain(p.hand[1].id);
      expect(s.seen[i]).not.toContain(p.hand[2].id);
      expect(s.seen[i]).not.toContain(p.hand[3].id);
    });
    expect(s.reveal?.viewer).toBe(0);
    expect(s.reveal?.slots).toEqual([
      { player: 0, slot: 0 },
      { player: 0, slot: 1 },
    ]);
  });

  it('is deterministic for a given seed', () => {
    expect(createMatch(1, 99).players[0].hand).toEqual(createMatch(1, 99).players[0].hand);
  });
});

describe('legal moves', () => {
  const s = makeState({
    hands: [
      ['AS', '2S', '3S', '4S'],
      ['5H', '6H', '7H', '8H'],
    ],
  });

  it('only the current player can act', () => {
    expect(isLegal(s, { type: 'DRAW_DECK', player: 1 })).toBe(false);
    expect(reducer(s, { type: 'DRAW_DECK', player: 1 })).toBe(s);
    expect(isLegal(s, { type: 'DRAW_DECK', player: 0 })).toBe(true);
  });

  it('at turn start allows draw, take discard, or HEIST — but not swap/discard of a drawn card', () => {
    expect(isLegal(s, { type: 'TAKE_DISCARD', player: 0, slot: 2 })).toBe(true);
    expect(isLegal(s, { type: 'CALL_HEIST', player: 0 })).toBe(true);
    expect(isLegal(s, { type: 'SWAP_DRAWN', player: 0, slot: 0 })).toBe(false);
    expect(isLegal(s, { type: 'DISCARD_DRAWN', player: 0, usePower: false })).toBe(false);
  });

  it('rejects out-of-range slots', () => {
    expect(isLegal(s, { type: 'TAKE_DISCARD', player: 0, slot: 4 })).toBe(false);
    expect(isLegal(s, { type: 'TAKE_DISCARD', player: 0, slot: -1 })).toBe(false);
  });

  it('after drawing you must swap or discard; HEIST is no longer allowed', () => {
    const d = reducer(s, { type: 'DRAW_DECK', player: 0 });
    expect(d.phase).toBe('drawn');
    expect(d.drawn?.id).toBe('5S');
    expect(isLegal(d, { type: 'CALL_HEIST', player: 0 })).toBe(false);
    expect(isLegal(d, { type: 'DRAW_DECK', player: 0 })).toBe(false);
    expect(isLegal(d, { type: 'TAKE_DISCARD', player: 0, slot: 0 })).toBe(false);
    expect(isLegal(d, { type: 'SWAP_DRAWN', player: 0, slot: 3 })).toBe(true);
  });

  it('only the drawer sees a deck draw', () => {
    const d = reducer(s, { type: 'DRAW_DECK', player: 0 });
    expect(d.seen[0]).toContain('5S');
    expect(d.seen[1]).not.toContain('5S');
  });

  it('swapping the drawn card puts the old card face-up on the discard pile and passes the turn', () => {
    const d = run(s, { type: 'DRAW_DECK', player: 0 }, { type: 'SWAP_DRAWN', player: 0, slot: 3 });
    expect(d.players[0].hand.map((x) => x.id)).toEqual(['AS', '2S', '3S', '5S']);
    expect(d.discard.at(-1)?.id).toBe('4S');
    expect(d.seen[1]).toContain('4S');
    expect(d.current).toBe(1);
    expect(d.phase).toBe('turn');
  });

  it('taking the discard swaps it into your hand and is public knowledge', () => {
    const d = reducer(s, { type: 'TAKE_DISCARD', player: 0, slot: 0 });
    expect(d.players[0].hand[0].id).toBe('2S');
    expect(d.discard.at(-1)?.id).toBe('AS');
    expect(d.seen[1]).toEqual(expect.arrayContaining(['2S', 'AS']));
    expect(d.current).toBe(1);
  });
});

describe('powers only from deck draws', () => {
  const hands = [
    ['AS', '2S', '3S', '4S'],
    ['5H', '6H', '7H', '8H'],
  ];

  it('offers no power when a non-power card is discarded', () => {
    const d = reducer(makeState({ hands, deck: ['5C'] }), { type: 'DRAW_DECK', player: 0 });
    expect(drawnPower(d)).toBeNull();
    expect(isLegal(d, { type: 'DISCARD_DRAWN', player: 0, usePower: true })).toBe(false);
  });

  it('taking a Queen from the discard pile never grants its power', () => {
    const s = makeState({ hands, discard: ['QC'] });
    const d = reducer(s, { type: 'TAKE_DISCARD', player: 0, slot: 3 });
    expect(d.phase).toBe('turn');
    expect(d.current).toBe(1);
    expect(d.pendingPower).toBeNull();
    expect(isLegal(d, { type: 'USE_SWAP', player: 0, ownSlot: 0, target: { player: 1, slot: 0 } })).toBe(false);
  });

  it('power is optional: discarding without it ends the turn', () => {
    const d = run(
      makeState({ hands, deck: ['9C'] }),
      { type: 'DRAW_DECK', player: 0 },
      { type: 'DISCARD_DRAWN', player: 0, usePower: false },
    );
    expect(d.phase).toBe('turn');
    expect(d.current).toBe(1);
  });

  it('7/8 Peek reveals one of your own cards to you only', () => {
    let d = run(
      makeState({ hands, deck: ['7C'] }),
      { type: 'DRAW_DECK', player: 0 },
      { type: 'DISCARD_DRAWN', player: 0, usePower: true },
    );
    expect(d.phase).toBe('power');
    expect(d.pendingPower).toBe('peek');
    expect(isLegal(d, { type: 'USE_SPY', player: 0, target: { player: 1, slot: 0 } })).toBe(false);
    d = reducer(d, { type: 'USE_PEEK', player: 0, slot: 2 });
    expect(d.seen[0]).toContain('3S');
    expect(d.seen[1]).not.toContain('3S');
    expect(d.reveal).toMatchObject({ viewer: 0, slots: [{ player: 0, slot: 2 }], reason: 'peek' });
    expect(d.current).toBe(1);
  });

  it("9/10 Spy reveals an opponent's card and cannot target yourself", () => {
    let d = run(
      makeState({ hands, deck: ['10C'] }),
      { type: 'DRAW_DECK', player: 0 },
      { type: 'DISCARD_DRAWN', player: 0, usePower: true },
    );
    expect(isLegal(d, { type: 'USE_SPY', player: 0, target: { player: 0, slot: 0 } })).toBe(false);
    d = reducer(d, { type: 'USE_SPY', player: 0, target: { player: 1, slot: 3 } });
    expect(d.seen[0]).toContain('8H');
    expect(d.seen[1]).not.toContain('8H');
  });

  it('Jack Blind Swap swaps cards without revealing them', () => {
    let d = run(
      makeState({ hands, deck: ['JC'] }),
      { type: 'DRAW_DECK', player: 0 },
      { type: 'DISCARD_DRAWN', player: 0, usePower: true },
    );
    d = reducer(d, { type: 'USE_SWAP', player: 0, ownSlot: 0, target: { player: 1, slot: 1 } });
    expect(d.players[0].hand[0].id).toBe('6H');
    expect(d.players[1].hand[1].id).toBe('AS');
    expect(d.seen[0]).not.toContain('6H');
    expect(d.reveal).toBeNull();
  });

  it('Queen Seen Swap swaps and lets you look at the card you received', () => {
    let d = run(
      makeState({ hands, deck: ['QD'] }),
      { type: 'DRAW_DECK', player: 0 },
      { type: 'DISCARD_DRAWN', player: 0, usePower: true },
    );
    d = reducer(d, { type: 'USE_SWAP', player: 0, ownSlot: 2, target: { player: 1, slot: 0 } });
    expect(d.players[0].hand[2].id).toBe('5H');
    expect(d.seen[0]).toContain('5H');
    expect(d.seen[1]).not.toContain('5H');
    expect(d.reveal).toMatchObject({ viewer: 0, slots: [{ player: 0, slot: 2 }], reason: 'seenSwap' });
  });
});

describe('HEIST final-turn flow', () => {
  const hands = [
    ['AS', '2S', '3S', 'KH'], // 4
    ['5H', '6H', '7H', '8H'], // 26
    ['9C', '10C', 'JC', 'QC'], // 42
  ];

  it('gives every other player exactly one more turn, then ends the round', () => {
    let s = makeState({ hands, deck: ['4D', '4C', '5D', '5C'] });
    s = reducer(s, { type: 'CALL_HEIST', player: 0 });
    expect(s.heistCaller).toBe(0);
    expect(s.current).toBe(1);
    expect(s.phase).toBe('turn');
    expect(isLegal(s, { type: 'CALL_HEIST', player: 1 })).toBe(false);
    s = run(s, { type: 'DRAW_DECK', player: 1 }, { type: 'DISCARD_DRAWN', player: 1, usePower: false });
    expect(s.current).toBe(2);
    expect(s.phase).toBe('turn');
    s = run(s, { type: 'DRAW_DECK', player: 2 }, { type: 'DISCARD_DRAWN', player: 2, usePower: false });
    expect(s.phase).toBe('roundOver');
  });

  it('works when a player in the middle calls', () => {
    let s = makeState({ hands, current: 1 });
    s = reducer(s, { type: 'CALL_HEIST', player: 1 });
    s = reducer(s, { type: 'TAKE_DISCARD', player: 2, slot: 0 });
    expect(s.current).toBe(0);
    expect(s.phase).toBe('turn');
    s = reducer(s, { type: 'TAKE_DISCARD', player: 0, slot: 0 });
    expect(s.phase).toBe('roundOver');
  });

  it("protects the caller's cards from Jack/Queen swaps", () => {
    let s = makeState({ hands, deck: ['JD', 'QD'] });
    s = reducer(s, { type: 'CALL_HEIST', player: 0 });
    s = run(s, { type: 'DRAW_DECK', player: 1 }, { type: 'DISCARD_DRAWN', player: 1, usePower: true });
    expect(s.pendingPower).toBe('blindSwap');
    expect(isLegal(s, { type: 'USE_SWAP', player: 1, ownSlot: 0, target: { player: 0, slot: 0 } })).toBe(false);
    expect(reducer(s, { type: 'USE_SWAP', player: 1, ownSlot: 0, target: { player: 0, slot: 0 } })).toBe(s);
    expect(isLegal(s, { type: 'USE_SWAP', player: 1, ownSlot: 0, target: { player: 2, slot: 0 } })).toBe(true);
  });

  it('does not offer a swap power when the only opponent is the protected caller', () => {
    let s = makeState({ hands: hands.slice(0, 2), deck: ['QD'] });
    s = reducer(s, { type: 'CALL_HEIST', player: 0 });
    s = reducer(s, { type: 'DRAW_DECK', player: 1 });
    expect(drawnPower(s)).toBeNull();
    expect(isLegal(s, { type: 'DISCARD_DRAWN', player: 1, usePower: true })).toBe(false);
  });

  it('reveals all cards at the end of the round', () => {
    let s = makeState({ hands: hands.slice(0, 2) });
    s = run(s, { type: 'CALL_HEIST', player: 0 }, { type: 'TAKE_DISCARD', player: 1, slot: 0 });
    for (const p of s.players) for (const card of p.hand) expect(s.seen[0]).toContain(card.id);
  });
});

describe('scoring', () => {
  const finish = (s: GameState) => {
    // caller = 0, then each other player discards a drawn card.
    s = reducer(s, { type: 'CALL_HEIST', player: 0 });
    while (s.phase === 'turn') {
      s = run(
        s,
        { type: 'DRAW_DECK', player: s.current },
        { type: 'DISCARD_DRAWN', player: s.current, usePower: false },
      );
    }
    return s;
  };

  it('computes totals with red Kings negative', () => {
    const s = makeState({
      hands: [
        ['KH', 'KD', 'AS', 'AC'],
        ['KS', 'KC', '2S', '2C'],
      ],
    });
    expect(handTotal(s, 0)).toBe(-2);
    expect(handTotal(s, 1)).toBe(30);
  });

  it('caller with the lowest total gets no penalty; everyone adds their total', () => {
    const s = finish(
      makeState({
        hands: [
          ['AS', '2S', '3S', 'KH'],
          ['5H', '6H', '7H', '8H'],
        ],
        deck: ['4D', '4C'],
      }),
    );
    const r = s.history.at(-1)!;
    expect(r.totals).toEqual([4, 26]);
    expect(r.winners).toEqual([0]);
    expect(r.penalized).toBeNull();
    expect(s.players.map((p) => p.score)).toEqual([4, 26]);
  });

  it('caller without the lowest total gets +10', () => {
    const s = finish(
      makeState({
        hands: [
          ['5H', '6H', '7H', '8H'],
          ['AS', '2S', '3S', 'KH'],
        ],
        deck: ['4D', '4C'],
      }),
    );
    const r = s.history.at(-1)!;
    expect(r.winners).toEqual([1]);
    expect(r.penalized).toBe(0);
    expect(r.points).toEqual([36, 4]);
    expect(s.players[0].score).toBe(36);
  });

  it('a tie for lowest shares the win and spares the caller', () => {
    const s = finish(
      makeState({
        hands: [
          ['AS', '2S', '3S', '4S'],
          ['AH', '2H', '3H', '4H'],
          ['9C', '9D', '9H', '9S'],
        ],
        deck: ['5D', '6D', '7D'],
      }),
    );
    const r = s.history.at(-1)!;
    expect(r.winners).toEqual([0, 1]);
    expect(r.penalized).toBeNull();
  });

  it('accumulates across rounds and ends the match at 100 — lowest score wins', () => {
    let s = makeState({
      hands: [
        ['AS', '2S', '3S', '4S'],
        ['QH', 'QD', 'QS', 'QC'],
      ],
      deck: ['5D'],
      scores: [10, 60],
    });
    s = finish(s);
    expect(s.players.map((p) => p.score)).toEqual([20, 108]);
    expect(s.phase).toBe('matchOver');
    expect(s.matchWinners).toEqual([0]);
    expect(isLegal(s, { type: 'NEXT_ROUND' })).toBe(false);
  });

  it('continues to another round when nobody reached 100, keeping scores', () => {
    let s = finish(
      makeState({
        hands: [
          ['AS', '2S', '3S', '4S'],
          ['5H', '6H', '7H', '8H'],
        ],
        deck: ['4D'],
      }),
    );
    expect(s.phase).toBe('roundOver');
    s = reducer(s, { type: 'NEXT_ROUND' });
    expect(s.phase).toBe('startPeek');
    expect(s.round).toBe(2);
    expect(s.heistCaller).toBeNull();
    expect(s.players.map((p) => p.score)).toEqual([10, 26]);
    expect(s.players.every((p) => p.hand.length === 4)).toBe(true);
    expect(s.current).toBe(1); // starting player rotates
  });

  it('"Play again" (NEW_MATCH) resets scores', () => {
    const s = reducer(
      makeState({
        hands: [
          ['AS', '2S', '3S', '4S'],
          ['5H', '6H', '7H', '8H'],
        ],
        scores: [50, 120],
      }),
      {
        type: 'NEW_MATCH',
        bots: 2,
        seed: 5,
      },
    );
    expect(s.players).toHaveLength(3);
    expect(s.players.every((p) => p.score === 0)).toBe(true);
    expect(s.round).toBe(1);
  });
});

describe('deck reshuffle', () => {
  it('shuffles the discard pile (except the top card) into a new deck when the deck is empty', () => {
    let s = makeState({
      hands: [
        ['AS', '2S', '3S', '4S'],
        ['5H', '6H', '7H', '8H'],
      ],
      deck: [],
      discard: ['9D', '10D', 'JD', '6C'],
    });
    s = {
      ...s,
      seen: [
        ['9D', '10D', 'JD', '6C'],
        ['9D', '10D', 'JD', '6C'],
      ],
    };
    s = reducer(s, { type: 'DRAW_DECK', player: 0 });
    expect(s.phase).toBe('drawn');
    expect(s.discard.map((x) => x.id)).toEqual(['6C']);
    expect(s.deck).toHaveLength(2);
    const all = [s.drawn!.id, ...s.deck.map((x) => x.id)].sort();
    expect(all).toEqual(['10D', '9D', 'JD'].sort());
    // Reshuffled cards are forgotten (except by the drawer for the one just drawn).
    expect(s.seen[1]).toEqual(['6C']);
    expect(s.log.some((e) => e.kind === 'reshuffle')).toBe(true);
  });

  it('cannot draw if the deck is empty and the discard pile has only its top card', () => {
    const s = makeState({
      hands: [
        ['AS', '2S', '3S', '4S'],
        ['5H', '6H', '7H', '8H'],
      ],
      deck: [],
      discard: ['6C'],
    });
    expect(isLegal(s, { type: 'DRAW_DECK', player: 0 })).toBe(false);
    expect(isLegal(s, { type: 'TAKE_DISCARD', player: 0, slot: 0 })).toBe(true);
  });
});

describe('bots', () => {
  const rand = () => 0.5;

  it('only ever produce legal actions and can finish full matches', () => {
    for (let seed = 1; seed <= 30; seed++) {
      let s = createMatch(3, seed);
      let steps = 0;
      while (s.phase !== 'matchOver' && steps < 20000) {
        if (s.phase === 'startPeek') s = reducer(s, { type: 'BEGIN_PLAY' });
        else if (s.phase === 'roundOver') s = reducer(s, { type: 'NEXT_ROUND' });
        else {
          const a = botDecide(s, s.current, rand)!;
          expect(a).not.toBeNull();
          expect(isLegal(s, a)).toBe(true);
          s = reducer(s, a);
        }
        steps++;
      }
      expect(s.phase).toBe('matchOver');
    }
  });

  it('do not use information they have not seen', () => {
    // Bot 1 holds high known cards; the human's low cards are unknown to it.
    let s = makeState({
      hands: [
        ['AS', 'AH', 'AD', 'AC'],
        ['KS', 'KC', 'QS', 'QC'],
      ],
      deck: ['QD'],
      discard: ['9S'],
      current: 1,
    });
    s = { ...s, seen: [[], ['KS', 'KC', 'QS', 'QC', '9S']] };
    s = reducer(s, botDecide(s, 1, rand)!); // draws the Queen
    expect(s.drawn?.id).toBe('QD');
    const discard = botDecide(s, 1, rand)!;
    expect(discard).toEqual({ type: 'DISCARD_DRAWN', player: 1, usePower: true });
    s = reducer(s, discard);
    const swap = botDecide(s, 1, rand)!;
    // It dumps a known 13 onto an UNKNOWN card — it can't know the human holds Aces.
    expect(swap).toMatchObject({ type: 'USE_SWAP', player: 1, target: { player: 0, slot: 0 } });
    expect(cardValue(s.players[1].hand[(swap as { ownSlot: number }).ownSlot])).toBe(13);
  });

  it('take a known low card from an opponent with a Queen', () => {
    let s = makeState({
      hands: [
        ['AS', '9H', '9D', '9C'],
        ['KS', '5C', '5S', '5D'],
      ],
      deck: ['QD'],
      discard: ['8S'],
      current: 1,
    });
    s = { ...s, seen: [[], ['KS', '5C', '5S', '5D', 'AS', '8S']] };
    s = run(s, { type: 'DRAW_DECK', player: 1 }, { type: 'DISCARD_DRAWN', player: 1, usePower: true });
    expect(botDecide(s, 1, rand)).toEqual({ type: 'USE_SWAP', player: 1, ownSlot: 0, target: { player: 0, slot: 0 } });
  });

  it('call HEIST when their known total is low', () => {
    const s = {
      ...makeState({
        hands: [
          ['9S', '9H', '9D', '9C'],
          ['AS', 'KH', '2S', '3S'],
        ],
        current: 1,
      }),
    };
    const known = { ...s, seen: [[], ['AS', 'KH', '2S', '3S']] };
    expect(botDecide(known, 1, rand)).toEqual({ type: 'CALL_HEIST', player: 1 });
    // ...but not when they don't know their cards.
    expect(botDecide(s, 1, rand)?.type).not.toBe('CALL_HEIST');
  });

  it('keep a low drawn card and discard a high one', () => {
    let s = makeState({
      hands: [
        ['9S', '9H', '9D', '9C'],
        ['AS', 'JC', '2S', '3S'],
      ],
      deck: ['2D'],
      discard: ['QS'],
      current: 1,
    });
    s = { ...s, seen: [[], ['AS', 'JC', '2S', '3S', 'QS']] };
    s = reducer(s, { type: 'DRAW_DECK', player: 1 });
    expect(botDecide(s, 1, rand)).toEqual({ type: 'SWAP_DRAWN', player: 1, slot: 1 });
    let t = makeState({
      hands: [
        ['9S', '9H', '9D', '9C'],
        ['AS', '4C', '2S', '3S'],
      ],
      deck: ['KS'],
      current: 1,
    });
    t = { ...t, seen: [[], ['AS', '4C', '2S', '3S']] };
    t = reducer(t, { type: 'DRAW_DECK', player: 1 });
    expect(botDecide(t, 1, rand)).toMatchObject({ type: 'DISCARD_DRAWN', usePower: false });
  });
});
