import type { CSSProperties } from 'react';
import { HEIST_PENALTY, MATCH_LOSING_SCORE, type GameState } from '../engine';
import { Card } from './Card';
import { Confetti } from './Confetti';
import { PERSONAS } from './personas';
import { ScoreTable } from './Standings';
import { useCountUp } from './useCountUp';

interface Props {
  state: GameState;
  onNext: () => void;
  onPlayAgain: () => void;
}

const nameOf = (state: GameState, i: number) => (i === 0 ? 'You' : state.players[i].name);

function Total({ value, delay }: { value: number; delay: number }) {
  return <>{useCountUp(value, 700, 0, delay)}</>;
}

function ScoreBar({ before, after, delay }: { before: number; after: number; delay: number }) {
  const shown = useCountUp(after, 900, before, delay);
  const pct = Math.max(0, Math.min(100, (shown / MATCH_LOSING_SCORE) * 100));
  const danger = pct >= 75 ? 'danger' : pct >= 50 ? 'warn' : 'ok';
  return (
    <div className="results__bar">
      <div className="bar bar--big">
        <div className={`bar__fill bar__fill--${danger}`} style={{ width: `${pct}%` }} />
        <div className="bar__line" title="100 = you lose" />
      </div>
      <span className="results__score">{shown}</span>
    </div>
  );
}

export function RoundOver({ state, onNext, onPlayAgain }: Props) {
  const r = state.history[state.history.length - 1];
  const matchOver = state.phase === 'matchOver';
  const youWon = r.winners.includes(0);
  const matchWin = state.matchWinners?.includes(0) ?? false;
  const celebrate = matchOver ? matchWin : youWon;
  const n = state.players.length;
  const ranking = state.players.map((p, i) => ({ i, score: p.score })).sort((a, b) => a.score - b.score);
  const medals = ['🥇', '🥈', '🥉', '4️⃣'];
  const cardsDone = (n * 4 * 0.12 + 0.3) * 1000;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Round results">
      {celebrate && <Confetti count={matchOver ? 140 : 80} />}
      <div className={`overlay__panel results-panel ${celebrate ? 'results-panel--win' : ''}`}>
        <div className="results__badge">{matchOver ? (matchWin ? '🏆' : '💀') : youWon ? '🎉' : '😤'}</div>
        <h2 className="result-title">
          {matchOver
            ? matchWin
              ? 'You won the match!'
              : `${state.matchWinners!.map((i) => nameOf(state, i)).join(' & ')} won the match`
            : youWon
              ? `You won round ${r.round}!`
              : `Round ${r.round}: ${r.winners.map((i) => nameOf(state, i)).join(' & ')} won`}
        </h2>
        {r.caller !== null && (
          <p className={`results__caller ${r.penalized !== null ? 'results__caller--bad' : 'results__caller--good'}`}>
            🚨 {nameOf(state, r.caller)} called HEIST
            {r.penalized !== null
              ? ` but didn't have the lowest total — +${HEIST_PENALTY} penalty!`
              : ` and ${r.caller === 0 ? 'were' : 'was'} right! 😎`}
          </p>
        )}

        <div className="results">
          {state.players.map((p, i) => (
            <div
              key={p.id}
              className={`results__row ${r.winners.includes(i) ? 'results__row--win' : ''}`}
              style={{ '--seat-color': PERSONAS[i].color } as CSSProperties}
            >
              <div className="results__name">
                <span className="avatar">{PERSONAS[i].avatar}</span>
                <span>
                  {r.winners.includes(i) ? '👑 ' : ''}
                  {nameOf(state, i)}
                </span>
              </div>
              <div className="results__cards">
                {p.hand.map((c, slot) => (
                  <span
                    key={c.id}
                    className="reveal-card"
                    style={{ animationDelay: `${(slot * n + i) * 0.12}s` } as CSSProperties}
                  >
                    <Card card={c} faceUp size="sm" />
                  </span>
                ))}
              </div>
              <div className="results__total">
                = <strong>{<Total value={r.totals[i]} delay={cardsDone - 400} />}</strong>
                {r.penalized === i && <span className="penalty pop"> +{HEIST_PENALTY}</span>}
              </div>
            </div>
          ))}
        </div>

        <h3 className="results__subhead">
          {matchOver ? 'Final standings' : 'Match standings'}{' '}
          <span className="muted small">(💀 first to {MATCH_LOSING_SCORE} loses)</span>
        </h3>
        <div className="results__standings">
          {(matchOver ? ranking : state.players.map((p, i) => ({ i, score: p.score }))).map(({ i }, rank) => (
            <div className="results__standing" key={i}>
              <span className="results__who">
                {matchOver && medals[rank]} {PERSONAS[i].avatar} {nameOf(state, i)}
                <span className="results__delta">{r.points[i] >= 0 ? `+${r.points[i]}` : r.points[i]}</span>
              </span>
              <ScoreBar
                before={state.players[i].score - r.points[i]}
                after={state.players[i].score}
                delay={cardsDone}
              />
            </div>
          ))}
        </div>

        <details className="results__history">
          <summary>Round-by-round scoreboard ({state.history.length} rounds)</summary>
          <ScoreTable state={state} />
        </details>

        <div className="overlay__actions">
          {matchOver ? (
            <button type="button" className="btn btn--primary btn--big" onClick={onPlayAgain} autoFocus>
              🔁 Play again
            </button>
          ) : (
            <button type="button" className="btn btn--primary btn--big btn--glow" onClick={onNext} autoFocus>
              Deal round {r.round + 1} →
            </button>
          )}
        </div>
        {!matchOver && (
          <p className="muted small center">Nobody has reached {MATCH_LOSING_SCORE} yet — the heist continues!</p>
        )}
      </div>
    </div>
  );
}
