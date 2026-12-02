import { POWERS } from '../engine';

/** Always-visible compact legend of card values and powers. */
export function Legend() {
  return (
    <aside className="legend" aria-label="Card values and powers">
      <div className="legend__row">
        <span className="chip">A=1</span>
        <span className="chip">2–10 = face</span>
        <span className="chip">J=11</span>
        <span className="chip">Q=12</span>
        <span className="chip">K♠♣=13</span>
        <span className="chip chip--good">
          K<span className="red">♥♦</span>=−2
        </span>
      </div>
      <div className="legend__row">
        {Object.values(POWERS).map((p) => (
          <span className="chip chip--power" key={p.kind} title={p.short}>
            {p.icon} {p.cards}: {p.name}
          </span>
        ))}
      </div>
    </aside>
  );
}
