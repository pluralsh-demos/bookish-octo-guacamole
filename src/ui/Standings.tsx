import { MATCH_LOSING_SCORE, type GameState } from '../engine';
import { PERSONAS } from './personas';

/** Always-visible match standings: score + progress toward the losing line. */
export function Standings({ state }: { state: GameState }) {
  const low = Math.min(...state.players.map((p) => p.score));
  const anyScore = state.players.some((p) => p.score !== 0);
  return (
    <section className="standings" aria-label="Match standings">
      <div className="standings__head">
        <span className="standings__round">Round {state.round}</span>
        <span className="muted small">💀 First to {MATCH_LOSING_SCORE} loses · lowest score wins</span>
      </div>
      <div className="standings__list">
        {state.players.map((p, i) => {
          const pct = Math.max(0, Math.min(100, (p.score / MATCH_LOSING_SCORE) * 100));
          const danger = pct >= 75 ? 'danger' : pct >= 50 ? 'warn' : 'ok';
          return (
            <div
              key={p.id}
              className={`standing ${state.current === i && ['turn', 'drawn', 'power'].includes(state.phase) ? 'standing--turn' : ''}`}
            >
              <span className="standing__avatar" style={{ background: PERSONAS[i].color }}>
                {PERSONAS[i].avatar}
              </span>
              <div className="standing__body">
                <div className="standing__top">
                  <span className="standing__name">
                    {anyScore && p.score === low && '👑 '}
                    {i === 0 ? 'You' : p.name}
                  </span>
                  <span className="standing__score">{p.score}</span>
                </div>
                <div className="bar">
                  <div className={`bar__fill bar__fill--${danger}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Round-by-round scoreboard. */
export function ScoreTable({ state }: { state: GameState }) {
  return (
    <section className="scorecard" aria-label="Scoreboard">
      <h2>📋 Scoreboard</h2>
      {state.history.length === 0 ? (
        <p className="muted small">
          No rounds finished yet. After each round everyone adds their card total; the HEIST caller gets +10 if they
          weren't lowest. Rounds continue until someone hits {MATCH_LOSING_SCORE}.
        </p>
      ) : (
        <div className="scoreboard-wrap">
          <table className="scoreboard">
            <thead>
              <tr>
                <th>#</th>
                {state.players.map((p, i) => (
                  <th key={p.id} title={p.name}>
                    {PERSONAS[i].avatar}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {state.history.map((h) => (
                <tr key={h.round}>
                  <td className="muted">{h.round}</td>
                  {h.points.map((pt, i) => (
                    <td
                      key={i}
                      className={[h.penalized === i ? 'penalty' : '', h.winners.includes(i) ? 'win' : ''].join(' ')}
                    >
                      {h.winners.includes(i) && '👑'}
                      {pt > 0 ? `+${pt}` : pt}
                      {h.caller === i && <span title="Called HEIST">🚨</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>Σ</th>
                {state.players.map((p) => (
                  <th key={p.id} className={p.score >= MATCH_LOSING_SCORE ? 'penalty' : ''}>
                    {p.score}
                  </th>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
