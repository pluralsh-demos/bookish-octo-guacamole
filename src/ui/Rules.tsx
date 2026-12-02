import { makeCard, POWERS, type Rank, type Suit } from '../engine';
import { Card } from './Card';

const VALUE_ROWS: { rank: Rank; suit: Suit; text: string }[] = [
  { rank: 1, suit: 'S', text: 'Ace = 1' },
  { rank: 5, suit: 'D', text: '2–10 = face value' },
  { rank: 11, suit: 'C', text: 'Jack = 11' },
  { rank: 12, suit: 'H', text: 'Queen = 12' },
  { rank: 13, suit: 'S', text: 'Black King (♠ ♣) = 13' },
  { rank: 13, suit: 'H', text: 'Red King (♥ ♦) = −2  ⭐ best card!' },
];

const POWER_EXAMPLE: Record<string, [Rank, Suit]> = {
  peek: [7, 'C'],
  spy: [9, 'D'],
  blindSwap: [11, 'S'],
  seenSwap: [12, 'H'],
};

interface RulesProps {
  onClose: () => void;
  closeLabel: string;
  overlay?: boolean;
}

export function Rules({ onClose, closeLabel, overlay }: RulesProps) {
  const body = (
    <div className="rules">
      <header className="rules__header">
        <h1>🃏 How to play Heist</h1>
        <p className="lead">
          A memory + bluffing card game. <strong>Goal: finish each round with the LOWEST total</strong> of your 4
          face-down cards.
        </p>
      </header>

      <section>
        <h2>1. What cards are worth</h2>
        <div className="value-grid">
          {VALUE_ROWS.map((r) => (
            <div className="value-grid__item" key={r.text}>
              <Card card={makeCard(r.rank, r.suit)} faceUp size="sm" />
              <span>{r.text}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>2. Setup</h2>
        <ul>
          <li>
            Everyone gets <strong>4 face-down cards</strong> in a row.
          </li>
          <li>
            At the start you see your <strong>two leftmost cards for 5 seconds</strong>. Remember them!
          </li>
          <li>One card is turned face-up to start the discard pile.</li>
        </ul>
      </section>

      <section>
        <h2>3. On your turn, do ONE thing</h2>
        <div className="option-grid">
          <div className="option">
            <h3>A) Draw from the deck 🂠</h3>
            <p>Only you see it. Then either:</p>
            <ul>
              <li>
                <strong>Swap</strong> it with one of your cards (your old card goes face-up on the discard pile), or
              </li>
              <li>
                <strong>Discard</strong> it. If it's a power card (7–Q) you <em>may</em> use its power.
              </li>
            </ul>
          </div>
          <div className="option">
            <h3>B) Take the top discard</h3>
            <p>Swap it with one of your cards. (Discard-pile cards never give a power.)</p>
          </div>
          <div className="option option--heist">
            <h3>or C) Call HEIST! 🚨</h3>
            <p>At the start of your turn, instead of drawing. See below.</p>
          </div>
        </div>
      </section>

      <section>
        <h2>4. Power cards (only when drawn from the deck and discarded)</h2>
        <div className="power-grid">
          {Object.values(POWERS).map((p) => {
            const [rank, suit] = POWER_EXAMPLE[p.kind];
            return (
              <div className="power" key={p.kind}>
                <Card card={makeCard(rank, suit)} faceUp size="sm" />
                <div>
                  <h3>
                    {p.icon} {p.cards} — {p.name}
                  </h3>
                  <p>{p.short}</p>
                </div>
              </div>
            );
          })}
        </div>
        <p className="muted">Peeked cards are shown for 3 seconds, then flip back face-down.</p>
      </section>

      <section>
        <h2>5. Calling HEIST! 🚨</h2>
        <ul>
          <li>Think you have the lowest total? Call HEIST at the start of your turn.</li>
          <li>
            Every other player gets <strong>exactly one more turn</strong>. Your cards are 🛡️ protected — Jacks and
            Queens can't swap them.
          </li>
          <li>Then all cards are revealed. Lowest total wins the round (ties share the win).</li>
          <li>
            ⚠️ If the caller is <strong>not</strong> the lowest (or tied lowest), they get <strong>+10 penalty</strong>.
          </li>
          <li>
            Everyone adds their round total to their score. <strong>First to 100 points LOSES</strong> — the lowest
            score at that moment wins the match.
          </li>
        </ul>
      </section>

      <section className="example">
        <h2>6. Quick example</h2>
        <div className="example__hand">
          {(
            [
              [3, 'S'],
              [13, 'D'],
              [12, 'C'],
              [5, 'H'],
            ] as [Rank, Suit][]
          ).map(([rank, suit], i) => (
            <Card key={i} card={makeCard(rank, suit)} faceUp={i < 2} size="sm" />
          ))}
        </div>
        <p>
          You remember your first two: <strong>3</strong> and a red King <strong>(−2)</strong>. You draw a{' '}
          <strong>2</strong> from the deck and swap it with your 3rd card — out goes a Queen (12)! Next turn you draw a{' '}
          <strong>7</strong>, discard it and <em>Peek</em> at your 4th card: a 5. Your total is 3 − 2 + 2 + 5 ={' '}
          <strong>8</strong>. That's low — time to call <strong>HEIST!</strong>
        </p>
      </section>

      <div className="rules__footer">
        <button type="button" className="btn btn--primary btn--big" onClick={onClose} autoFocus>
          {closeLabel}
        </button>
      </div>
    </div>
  );

  if (!overlay) return <main className="screen">{body}</main>;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Rules">
      <div className="overlay__panel overlay__panel--wide">{body}</div>
    </div>
  );
}
