import { useEffect, useMemo, useState, type CSSProperties, type Dispatch, type ReactNode } from 'react';
import {
  botDecide,
  canCallHeist,
  cardLabel,
  cardValue,
  describeCard,
  describeEvent,
  drawnPower,
  isLegal,
  isSwappableTarget,
  POWERS,
  powerForCard,
  type Action,
  type GameState,
  type LogEvent,
  type SlotRef,
} from '../engine';
import { Card } from './Card';
import { Legend } from './Legend';
import { botBubbles, PERSONAS } from './personas';
import { RoundOver } from './RoundOver';
import { isMuted, setMuted, sfx } from './sound';
import { ScoreTable, Standings } from './Standings';

export const HUMAN = 0;
export const BOT_STEP_MS = 1000;
const START_PEEK_MS = 5000;
const REVEAL_MS = 3000;
const ALARM_MS = 1600;
const SPLASH_MS = 1400;

type Pick = null | 'takeDiscard' | 'swapDrawn';

interface GameProps {
  state: GameState;
  dispatch: Dispatch<Action>;
  easyMode: boolean;
  onRules: () => void;
  onQuit: () => void;
  onPlayAgain: () => void;
  paused: boolean;
}

/** Card positions touched by an event — used to highlight what just happened. */
function touched(e: LogEvent | undefined): SlotRef[] {
  if (!e) return [];
  switch (e.kind) {
    case 'takeDiscard':
    case 'swapDrawn':
    case 'peek':
      return [{ player: e.player, slot: e.slot }];
    case 'spy':
      return [e.target];
    case 'swap':
      return [{ player: e.player, slot: e.ownSlot }, e.target];
    default:
      return [];
  }
}

function playFor(e: LogEvent | undefined) {
  if (!e) return;
  switch (e.kind) {
    case 'roundStart':
      return sfx.deal();
    case 'drawDeck':
      return sfx.draw();
    case 'takeDiscard':
    case 'swapDrawn':
    case 'swap':
      return sfx.swap();
    case 'discardDrawn':
      return e.power ? sfx.power() : sfx.discard();
    case 'peek':
    case 'spy':
      return sfx.flip();
    case 'heist':
      return sfx.heist();
    case 'roundEnd':
      return e.result.winners.includes(HUMAN) ? sfx.win() : sfx.lose();
    default:
      return;
  }
}

const same = (a: SlotRef, b: SlotRef) => a.player === b.player && a.slot === b.slot;

export function Game({ state, dispatch, easyMode, onRules, onQuit, onPlayAgain, paused }: GameProps) {
  const [pick, setPick] = useState<Pick>(null);
  const [ownSwapSlot, setOwnSwapSlot] = useState<number | null>(null);
  const [expiredReveal, setExpiredReveal] = useState<number | null>(null);
  const [alarmDone, setAlarmDone] = useState(-1);
  const [splashDone, setSplashDone] = useState(-1);
  const [muted, setMutedState] = useState(isMuted());

  const me = state.players[HUMAN];
  const current = state.players[state.current];
  const myTurn = state.current === HUMAN && ['turn', 'drawn', 'power'].includes(state.phase);
  const roundDone = state.phase === 'roundOver' || state.phase === 'matchOver';
  const inPlay = ['turn', 'drawn', 'power'].includes(state.phase);
  const reveal =
    state.reveal && state.reveal.viewer === HUMAN && expiredReveal !== state.reveal.id ? state.reveal : null;
  const seen = useMemo(() => new Set(state.seen[HUMAN]), [state.seen]);
  const logLen = state.log.length;
  const lastEvent = state.log[logLen - 1];
  const highlights = touched(lastEvent);
  const alarm = lastEvent?.kind === 'heist' && alarmDone !== logLen;
  const splash = state.phase === 'startPeek' && splashDone !== state.round;
  const bubbles = useMemo(
    () => botBubbles(lastEvent, logLen, state.players.length),
    [lastEvent, logLen, state.players.length],
  );
  const attacked =
    (lastEvent?.kind === 'swap' || lastEvent?.kind === 'spy') &&
    lastEvent.target.player === HUMAN &&
    lastEvent.player !== HUMAN;

  // Sound for every new event.
  useEffect(() => {
    playFor(lastEvent);
  }, [logLen, lastEvent]);

  // HEIST alarm overlay.
  useEffect(() => {
    if (lastEvent?.kind !== 'heist') return;
    const t = setTimeout(() => setAlarmDone(logLen), ALARM_MS);
    return () => clearTimeout(t);
  }, [lastEvent, logLen]);

  // "Round N" splash.
  useEffect(() => {
    if (state.phase !== 'startPeek') return;
    const round = state.round;
    const t = setTimeout(() => setSplashDone(round), SPLASH_MS);
    return () => clearTimeout(t);
  }, [state.phase, state.round]);

  // Hide private reveals after their timeout.
  useEffect(() => {
    const r = state.reveal;
    if (!r || r.viewer !== HUMAN || r.reason === 'start') return;
    const t = setTimeout(() => setExpiredReveal(r.id), REVEAL_MS);
    return () => clearTimeout(t);
  }, [state.reveal]);

  // Start-of-round memorisation: 5 seconds, then play begins.
  useEffect(() => {
    if (state.phase !== 'startPeek' || paused) return;
    const t = setTimeout(() => dispatch({ type: 'BEGIN_PLAY' }), START_PEEK_MS);
    return () => clearTimeout(t);
  }, [state.phase, state.round, dispatch, paused]);

  // Bots take one step about every second. They wait while you look at a revealed card or the alarm rings.
  useEffect(() => {
    if (paused || !current?.isBot || !['turn', 'drawn', 'power'].includes(state.phase) || reveal || alarm) return;
    const t = setTimeout(() => {
      const action = botDecide(state, state.current);
      if (action) dispatch(action);
    }, BOT_STEP_MS);
    return () => clearTimeout(t);
  }, [state, current, dispatch, paused, reveal, alarm]);

  const isRevealed = (ref: SlotRef) => roundDone || (reveal?.slots.some((s) => same(s, ref)) ?? false);

  const act = (a: Action) => {
    if (!isLegal(state, a)) return;
    setPick(null);
    setOwnSwapSlot(null);
    dispatch(a);
  };

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
    if (muted) sfx.click();
  };

  // --- what can be clicked right now ---------------------------------------------------
  const power = myTurn && state.phase === 'power' ? state.pendingPower : null;
  const swapPower = power === 'blindSwap' || power === 'seenSwap';

  const ownClick = (slot: number): (() => void) | undefined => {
    if (!myTurn) return undefined;
    if (pick === 'takeDiscard') return () => act({ type: 'TAKE_DISCARD', player: HUMAN, slot });
    if (pick === 'swapDrawn') return () => act({ type: 'SWAP_DRAWN', player: HUMAN, slot });
    if (power === 'peek') return () => act({ type: 'USE_PEEK', player: HUMAN, slot });
    if (swapPower)
      return () => {
        sfx.click();
        setOwnSwapSlot(slot);
      };
    return undefined;
  };

  const oppClick = (ref: SlotRef): (() => void) | undefined => {
    if (power === 'spy') return () => act({ type: 'USE_SPY', player: HUMAN, target: ref });
    if (swapPower && ownSwapSlot !== null && isSwappableTarget(state, HUMAN, ref)) {
      return () => act({ type: 'USE_SWAP', player: HUMAN, ownSlot: ownSwapSlot, target: ref });
    }
    return undefined;
  };

  const renderSlot = (ref: SlotRef, onClick?: () => void, size: 'sm' | 'md' | 'lg' = 'md') => {
    const card = state.players[ref.player].hand[ref.slot];
    const faceUp = isRevealed(ref);
    const known = easyMode && seen.has(card.id) ? cardValue(card) : null;
    const dealDelay = (ref.slot * state.players.length + ref.player) * 0.07;
    return (
      <span key={`r${state.round}-${ref.slot}`} className="deal" style={{ '--d': `${dealDelay}s` } as CSSProperties}>
        <Card
          key={`${card.id}-${faceUp ? 'up' : 'down'}`}
          card={card}
          faceUp={faceUp}
          knownValue={known}
          onClick={onClick}
          size={size}
          slotNumber={ref.slot + 1}
          selected={ref.player === HUMAN && ownSwapSlot === ref.slot && swapPower}
          highlight={!roundDone && highlights.some((h) => same(h, ref))}
          protectedCard={!roundDone && state.heistCaller === ref.player}
        />
      </span>
    );
  };

  // --- instruction + actions ------------------------------------------------------------
  const top = state.discard[state.discard.length - 1];
  const under = state.discard.slice(-3, -1);
  const drawn = state.drawn;
  const drawnP = drawn ? powerForCard(drawn) : null;
  const usablePower = drawnPower(state);

  let instruction: ReactNode;
  let buttons: ReactNode = null;

  if (state.phase === 'startPeek') {
    instruction = '🧠 Memorise your two leftmost cards! They flip back in 5 seconds…';
    buttons = (
      <button type="button" className="btn" onClick={() => dispatch({ type: 'BEGIN_PLAY' })}>
        I've got them — start playing
      </button>
    );
  } else if (roundDone) {
    instruction = 'Round over — all cards revealed.';
  } else if (!myTurn) {
    const who = (
      <>
        {PERSONAS[state.current].avatar} {current.name}
      </>
    );
    instruction = (
      <>
        {state.phase === 'drawn' ? (
          <>{who} is deciding what to do with their card</>
        ) : state.phase === 'power' ? (
          <>
            {who} is using {POWERS[state.pendingPower!].icon} {POWERS[state.pendingPower!].name}
          </>
        ) : (
          <>{who} is thinking</>
        )}
        <span className="dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
      </>
    );
  } else if (pick === 'takeDiscard') {
    instruction = `👇 Click one of YOUR cards to swap with the ${cardLabel(top)}. Your old card goes on the discard pile.`;
    buttons = (
      <button type="button" className="btn" onClick={() => setPick(null)}>
        Cancel
      </button>
    );
  } else if (pick === 'swapDrawn') {
    instruction = `👇 Click one of YOUR cards to replace with the ${cardLabel(drawn!)}.`;
    buttons = (
      <button type="button" className="btn" onClick={() => setPick(null)}>
        Cancel
      </button>
    );
  } else if (state.phase === 'turn') {
    instruction =
      state.heistCaller !== null
        ? `⏳ Your FINAL turn — ${state.players[state.heistCaller].name} called HEIST! Pick one action.`
        : '✨ Your turn! Pick ONE action.';
    buttons = (
      <>
        {isLegal(state, { type: 'DRAW_DECK', player: HUMAN }) && (
          <button type="button" className="btn btn--primary" onClick={() => act({ type: 'DRAW_DECK', player: HUMAN })}>
            🂠 Draw a card from the deck
          </button>
        )}
        {top && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              sfx.click();
              setPick('takeDiscard');
            }}
          >
            Take the {cardLabel(top)} ({cardValue(top)}) from the discard pile
          </button>
        )}
        {canCallHeist(state, HUMAN) && (
          <button
            type="button"
            className="btn btn--danger btn--heist"
            onClick={() => act({ type: 'CALL_HEIST', player: HUMAN })}
          >
            🚨 Call HEIST! (I think my total is lowest)
          </button>
        )}
      </>
    );
  } else if (state.phase === 'drawn' && drawn) {
    instruction = `You drew the ${describeCard(drawn)}. Keep it or discard it?`;
    buttons = (
      <>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => {
            sfx.click();
            setPick('swapDrawn');
          }}
        >
          Swap with one of your cards
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => act({ type: 'DISCARD_DRAWN', player: HUMAN, usePower: false })}
        >
          Discard{drawnP ? ' (no power)' : ''}
        </button>
        {usablePower && (
          <button
            type="button"
            className="btn btn--power"
            onClick={() => act({ type: 'DISCARD_DRAWN', player: HUMAN, usePower: true })}
          >
            {POWERS[usablePower].icon} Discard & use {POWERS[usablePower].name} power
          </button>
        )}
      </>
    );
  } else if (power) {
    const p = POWERS[power];
    instruction =
      power === 'peek'
        ? `${p.icon} Peek: click one of YOUR cards to look at it.`
        : power === 'spy'
          ? `${p.icon} Spy: click any OPPONENT's card to look at it.`
          : ownSwapSlot === null
            ? `${p.icon} ${p.name}: first click one of YOUR cards to give away.`
            : `${p.icon} ${p.name}: now click an OPPONENT's card to swap with your card #${ownSwapSlot + 1}.`;
  } else {
    instruction = '';
  }

  const opponents = state.players.filter((p) => p.id !== HUMAN);
  const recentLog = state.log.slice(-40).reverse();
  const tickerText = lastEvent ? describeEvent(lastEvent, HUMAN, state.players) : '';

  return (
    <div className={`game ${alarm ? 'game--alarm' : ''}`}>
      <header className="topbar">
        <div className="topbar__title">
          <span className="logo">💰 HEIST</span>
        </div>
        <div className="topbar__actions">
          <button
            type="button"
            className="btn btn--small btn--icon"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            title={muted ? 'Sound off' : 'Sound on'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button type="button" className="btn btn--small" onClick={onRules}>
            📖 Rules
          </button>
          <button type="button" className="btn btn--small btn--ghost" onClick={onQuit}>
            New game
          </button>
        </div>
      </header>

      <Standings state={state} />

      {state.heistCaller !== null && !roundDone && (
        <div className="banner banner--heist" role="status">
          🚨 {state.heistCaller === HUMAN ? 'You' : state.players[state.heistCaller].name} called HEIST! Everyone else
          gets one last turn. 🛡️ The caller's cards can't be swapped.
        </div>
      )}

      <div className="game__main">
        <div className="table">
          <section className={`opponents opponents--${opponents.length}`}>
            {opponents.map((p) => {
              const active = state.current === p.id && inPlay;
              return (
                <div
                  key={p.id}
                  className={`seat ${active ? 'seat--active' : ''} ${state.heistCaller === p.id ? 'seat--caller' : ''}`}
                  style={{ '--seat-color': PERSONAS[p.id].color } as CSSProperties}
                >
                  {bubbles[p.id] && (
                    <div className="bubble" key={logLen}>
                      {bubbles[p.id]}
                    </div>
                  )}
                  <div className="seat__name">
                    <span className={`avatar ${active ? 'avatar--active' : ''}`}>{PERSONAS[p.id].avatar}</span>
                    {p.name}
                    {active && <span className="seat__turn">their turn</span>}
                  </div>
                  <div className="hand hand--small">
                    {p.hand.map((_, slot) =>
                      renderSlot({ player: p.id, slot }, oppClick({ player: p.id, slot }), 'sm'),
                    )}
                  </div>
                </div>
              );
            })}
          </section>

          <section className="table-center">
            <div className="pile">
              <div className="deck-stack">
                <Card size="md" label={`Deck, ${state.deck.length} cards`} />
              </div>
              <span className="pile__label">Deck ({state.deck.length})</span>
            </div>
            {drawn && !roundDone && (
              <div className="pile pile--drawn" key={`drawn-${logLen}`}>
                <Card card={drawn} faceUp={state.current === HUMAN} size="md" highlight />
                <span className="pile__label">
                  {state.current === HUMAN ? 'You drew' : `${PERSONAS[state.current].avatar} drew`}
                </span>
              </div>
            )}
            <div className="pile">
              <div className="discard-stack">
                {under.map((c, i) => (
                  <span key={c.id} className={`discard-under discard-under--${i}`}>
                    <Card card={c} faceUp size="md" />
                  </span>
                ))}
                {top ? (
                  <Card key={top.id} card={top} faceUp size="md" />
                ) : (
                  <div className="card card--md card--empty" />
                )}
              </div>
              <span className="pile__label">Discard pile</span>
            </div>
            {tickerText && !roundDone && (
              <div className="ticker" key={logLen} aria-hidden>
                {tickerText}
              </div>
            )}
          </section>

          <section
            className={`seat seat--me ${myTurn ? 'seat--active' : ''} ${state.heistCaller === HUMAN ? 'seat--caller' : ''} ${attacked ? 'seat--attacked' : ''}`}
          >
            {myTurn && <div className="your-turn">YOUR TURN</div>}
            <div className="seat__name">
              <span className="avatar avatar--me">{PERSONAS[HUMAN].avatar}</span> You
            </div>
            <div className="hand">
              {me.hand.map((_, slot) => renderSlot({ player: HUMAN, slot }, ownClick(slot), 'lg'))}
            </div>
            {reveal && reveal.reason !== 'start' && (
              <div className="reveal-note" role="status">
                👀 {POWERS[reveal.reason].name}: showing for 3 seconds…
              </div>
            )}
          </section>
        </div>

        {myTurn && state.phase === 'drawn' && drawnP && (
          <div className="callout" role="note">
            <div className="callout__icon">{POWERS[drawnP].icon}</div>
            <div>
              <strong>
                Power card! {POWERS[drawnP].cards} = {POWERS[drawnP].name}
              </strong>
              <p>
                {POWERS[drawnP].explain} You only get this power if you <em>discard</em> this card — it's optional.
              </p>
              {!usablePower && (
                <p className="callout__warn">
                  Not available right now: the only opponent is the HEIST caller, whose cards are protected.
                </p>
              )}
            </div>
          </div>
        )}

        <section className={`actions ${myTurn ? 'actions--mine' : ''}`} aria-live="polite">
          <p className="actions__instruction">{instruction}</p>
          <div className="actions__buttons">{buttons}</div>
          {state.phase === 'startPeek' && <div className="timer" key={state.round} />}
        </section>
      </div>

      <div className="game__side">
        <ScoreTable state={state} />
        <Legend />
        <section className="log" aria-label="Action log">
          <h2>📜 What's happening</h2>
          <ol>
            {recentLog.map((e, i) => (
              <li key={state.log.length - i} className={i === 0 ? 'log__latest' : ''}>
                {describeEvent(e, HUMAN, state.players)}
              </li>
            ))}
          </ol>
        </section>
      </div>

      {splash && (
        <div className="splash" aria-hidden>
          <div className="splash__text">
            Round {state.round}
            <small>Deal! 🃏</small>
          </div>
        </div>
      )}
      {alarm && lastEvent?.kind === 'heist' && (
        <div className="alarm" aria-hidden>
          <div className="alarm__text">
            🚨 HEIST! 🚨
            <small>{lastEvent.player === HUMAN ? 'You' : state.players[lastEvent.player].name} called it</small>
          </div>
        </div>
      )}
      {roundDone && (
        <RoundOver state={state} onNext={() => dispatch({ type: 'NEXT_ROUND' })} onPlayAgain={onPlayAgain} />
      )}
    </div>
  );
}
