import { useMemo, type CSSProperties } from 'react';

const COLORS = ['#f2c14e', '#ff5c8a', '#4cc9f0', '#80ed99', '#c77dff', '#ff8a3d'];

/** CSS-only confetti burst. */
export function Confetti({ count = 80 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: (i * 37) % 100,
        delay: ((i * 13) % 20) / 20,
        dur: 2.2 + ((i * 7) % 10) / 6,
        color: COLORS[i % COLORS.length],
        rot: (i * 47) % 360,
        drift: ((i * 29) % 40) - 20,
      })),
    [count],
  );
  return (
    <div className="confetti" aria-hidden>
      {pieces.map((p, i) => (
        <i
          key={i}
          style={
            {
              left: `${p.left}%`,
              background: p.color,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.dur}s`,
              '--rot': `${p.rot}deg`,
              '--drift': `${p.drift}vw`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
