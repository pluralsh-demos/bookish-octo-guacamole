import { cardValue, isRed, rankLabel, SUIT_SYMBOL, type Card as CardT } from '../engine';

export interface CardProps {
  card?: CardT | null;
  /** Show the face. If false, the back is shown. */
  faceUp?: boolean;
  /** Easy mode: last-known value marked on a face-down card. */
  knownValue?: number | null;
  onClick?: () => void;
  selected?: boolean;
  highlight?: boolean;
  dimmed?: boolean;
  protectedCard?: boolean;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  slotNumber?: number;
}

/** A playing card drawn with CSS only — no image assets. */
export function Card({
  card,
  faceUp = false,
  knownValue,
  onClick,
  selected,
  highlight,
  dimmed,
  protectedCard,
  size = 'md',
  label,
  slotNumber,
}: CardProps) {
  const showFace = faceUp && card;
  const classes = [
    'card',
    `card--${size}`,
    showFace ? 'card--face' : 'card--back',
    showFace && isRed(card.suit) ? 'card--red' : '',
    onClick ? 'card--clickable' : '',
    selected ? 'card--selected' : '',
    highlight ? 'card--highlight' : '',
    dimmed ? 'card--dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const aria =
    label ??
    (showFace
      ? `${rankLabel(card.rank)} of ${SUIT_SYMBOL[card.suit]}, worth ${cardValue(card)}`
      : knownValue != null
        ? `Face-down card, you remember it is worth ${knownValue}`
        : 'Face-down card');

  const content = showFace ? (
    <>
      <span className="card__corner card__corner--tl">
        {rankLabel(card.rank)}
        <br />
        {SUIT_SYMBOL[card.suit]}
      </span>
      <span className="card__pip">{SUIT_SYMBOL[card.suit]}</span>
      <span className="card__value" title="Points">
        {cardValue(card)}
      </span>
    </>
  ) : (
    <>
      <span className="card__monogram">$</span>
      {knownValue != null && (
        <span className="card__known" title="Last value you saw">
          {knownValue}
        </span>
      )}
    </>
  );

  const extras = (
    <>
      {slotNumber != null && <span className="card__slot">#{slotNumber}</span>}
      {protectedCard && (
        <span className="card__shield" title="Protected: HEIST caller">
          🛡️
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" className={classes} onClick={onClick} aria-label={aria}>
        {content}
        {extras}
      </button>
    );
  }
  return (
    <div className={classes} role="img" aria-label={aria}>
      {content}
      {extras}
    </div>
  );
}
