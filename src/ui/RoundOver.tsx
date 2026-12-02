import { HEIST_PENALTY, MATCH_LOSING_SCORE, type GameState } from '../engine';
import { Card } from './Card';

interface Props {
  state: GameState;
  onNext: () => void;
  onPlayAgain: () => void;
}

const nameOf = (state: GameState, i: number) => (i === 0 ? 'You' : state.players[i].name);

export function RoundOver({ state, onNext, onPlayAgain }: Props) {
  const r = state.history[state.history.length - 1];
  const matchOver = state.phase === 'matchOver';
  const youWon = r.winners.includes(0);
  const matchWin = state.matchWinners?.includes(0);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Round results">
      <div className="overlay__panel">
        <h2 className="result-title">
          {matchOver
            ? matchWin
              ? '🏆 You won the match!'
              : `Match over — ${state.matchWinners!.map((i) => nameOf(state, i)).join(' & ')} won`
            : youWon
              ? '🎉 You won the round!'
              : `Round ${r.round}: ${r.winners.map((i) => nameOf(state, i)).join(' & ')} won`}
        </h2>
        {r.caller !== null && (
          <p className="muted">
            {nameOf(state, r.caller)} called HEIST
            {r.penalized !== null
              ? ` but didn't have the lowest total — +${HEIST_PENALTY} penalty!`
              : ` and ${r.caller === 0 ? 'were' : 'was'} right!`}
          </p>
        )}

        <div className="results">
          {state.players.map((p, i) => (
            <div key={p.id} className={`results__row ${r.winners.includes(i) ? 'results__row--win' : ''}`}>
              <div className="results__name">
                {r.winners.includes(i) ? '👑 ' : ''}
                {nameOf(state, i)}
              </div>
              <div className="results__cards">
                {p.hand.map((c) => (
                  <Card key={c.id} card={c} faceUp size="sm" />
                ))}
              </div>
              <div className="results__total">
                = <strong>{r.totals[i]}</strong>
                {r.penalized === i && <span className="penalty"> +{HEIST_PENALTY}</span>}
              </div>
            </div>
          ))}
        </div>

        <h3>
          Scoreboard <span className="muted small">(first to {MATCH_LOSING_SCORE} loses)</span>
        </h3>
        <div className="scoreboard-wrap">
          <table className="scoreboard">
            <thead>
              <tr>
                <th>Round</th>
                {state.players.map((p, i) => (
                  <th key={p.id}>{nameOf(state, i)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {state.history.map((h) => (
                <tr key={h.round}>
                  <td>{h.round}</td>
                  {h.points.map((pt, i) => (
                    <td key={i} className={h.penalized === i ? 'penalty' : ''}>
                      {pt > 0 ? `+${pt}` : pt}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>Total</th>
                {state.players.map((p) => (
                  <th key={p.id} className={p.score >= MATCH_LOSING_SCORE ? 'penalty' : ''}>
                    {p.score}
                  </th>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="overlay__actions">
          {matchOver ? (
            <button type="button" className="btn btn--primary btn--big" onClick={onPlayAgain} autoFocus>
              Play again
            </button>
          ) : (
            <button type="button" className="btn btn--primary btn--big" onClick={onNext} autoFocus>
              Next round →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
