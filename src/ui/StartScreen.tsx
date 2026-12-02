import { makeCard } from '../engine';
import { Card } from './Card';
import { PERSONAS } from './personas';

interface StartScreenProps {
  bots: number;
  easyMode: boolean;
  onBots: (n: number) => void;
  onEasyMode: (v: boolean) => void;
  onContinue: () => void;
}

export function StartScreen({ bots, easyMode, onBots, onEasyMode, onContinue }: StartScreenProps) {
  return (
    <main className="screen start">
      <div className="start__hero">
        <div className="start__fan" aria-hidden>
          <Card card={makeCard(13, 'H')} faceUp size="md" />
          <Card size="md" />
          <Card card={makeCard(1, 'S')} faceUp size="md" />
        </div>
        <h1 className="start__title">HEIST</h1>
        <p className="start__tag">💰 Steal the low cards. Bluff your rivals. Call the HEIST. 🚨</p>
        <p className="lead">
          The memory + bluffing card game where the <strong>lowest total wins</strong>.
        </p>
      </div>

      <fieldset className="start__field">
        <legend>How many bots do you want to play against?</legend>
        <div className="segmented" role="radiogroup">
          {[1, 2, 3].map((n) => (
            <button
              type="button"
              key={n}
              role="radio"
              aria-checked={bots === n}
              className={bots === n ? 'segmented__btn segmented__btn--on' : 'segmented__btn'}
              onClick={() => onBots(n)}
            >
              {n} bot{n > 1 ? 's' : ''}
              <small>{n + 1} players</small>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="crew" aria-label="Your rivals">
        <span className="muted small">Your rivals tonight:</span>
        <div className="crew__list">
          {PERSONAS.slice(1, bots + 1).map((p) => (
            <span className="crew__member" key={p.name} style={{ borderColor: p.color }}>
              <span className="avatar" style={{ background: p.color }}>
                {p.avatar}
              </span>
              {p.name}
            </span>
          ))}
        </div>
      </div>

      <label className="toggle">
        <input type="checkbox" checked={easyMode} onChange={(e) => onEasyMode(e.target.checked)} />
        <span className="toggle__track" aria-hidden />
        <span>
          <strong>Easy mode</strong>
          <br />
          <small>Cards you've seen stay marked with their last-known value (only you see the marks).</small>
        </span>
      </label>

      <button type="button" className="btn btn--primary btn--big" onClick={onContinue}>
        Let's plan the heist →
      </button>
    </main>
  );
}
