import { useId } from 'react';
import { formatPostmark } from '../lib/dates';

interface PostmarkProps {
  date: Date | string;
  /** Text that runs around the ring. */
  ring?: string;
  size?: number;
  className?: string;
  /** Show the wavy cancellation lines to the right. */
  waves?: boolean;
}

/**
 * A circular date postmark. Used wherever the opening date matters.
 * Postmarks are set in capitals on real mail, so this is the one place we use them.
 */
export function Postmark({ date, ring = 'Sealed by Memorix', size = 150, className = '', waves = true }: PostmarkProps) {
  const id = useId().replace(/:/g, '');
  const label = formatPostmark(date);
  const [day, month, year] = label.split(' ');
  const width = waves ? size * 2.1 : size;

  return (
    <svg
      viewBox={`0 0 ${waves ? 210 : 100} 100`}
      width={width}
      height={size}
      className={className}
      role="img"
      aria-label={`Opens ${label}`}
    >
      <g fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.92">
        <circle cx="50" cy="50" r="46" />
        <circle cx="50" cy="50" r="33" />
        {waves &&
          [30, 42, 54, 66].map((y) => (
            <path
              key={y}
              d={`M100 ${y} q 7 -6 14 0 t 14 0 t 14 0 t 14 0 t 14 0 t 14 0 t 14 0 t 14 0`}
            />
          ))}
      </g>
      <defs>
        <path id={`ring-${id}`} d="M50 50 m -39.5 0 a 39.5 39.5 0 1 1 79 0 a 39.5 39.5 0 1 1 -79 0" />
      </defs>
      <text fontSize="7.6" letterSpacing="1.3" fill="currentColor" fontFamily="var(--font-sans)" fontWeight="600">
        <textPath href={`#ring-${id}`} startOffset="25%" textAnchor="middle">
          {ring.toUpperCase()}
        </textPath>
      </text>
      <text x="50" y="40" textAnchor="middle" fontSize="8" letterSpacing="1.4" fill="currentColor" fontWeight="600">
        OPENS
      </text>
      <text x="50" y="57" textAnchor="middle" fontSize="17" fill="currentColor" fontFamily="var(--font-display)">
        {day} {month}
      </text>
      <text x="50" y="70" textAnchor="middle" fontSize="10" letterSpacing="2" fill="currentColor" fontWeight="600">
        {year}
      </text>
    </svg>
  );
}
