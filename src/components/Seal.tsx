import { useId } from 'react';

interface SealProps {
  size?: number;
  initial?: string;
  className?: string;
  title?: string;
}

/** A wax seal with an irregular poured edge. */
export function Seal({ size = 72, initial = 'M', className = '', title }: SealProps) {
  const gradientId = `wax-${useId().replace(/:/g, '')}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <radialGradient id={gradientId} cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor="#B23A4B" />
          <stop offset="0.55" stopColor="#8A1C2C" />
          <stop offset="1" stopColor="#5E0F1B" />
        </radialGradient>
      </defs>
      <path
        fill={`url(#${gradientId})`}
        d="M50 4c7 0 10 6 16 7s14-2 18 4 0 12 3 18 10 9 9 17-8 10-10 16 2 14-4 18-12 0-18 3-9 9-14 9-10-6-16-8-13 2-17-4 0-12-3-18-10-9-10-16 8-10 10-16-2-14 4-18 12 0 17-3 9-7 15-7Z"
      />
      <circle cx="50" cy="50" r="29" fill="none" stroke="#5E0F1B" strokeWidth="3" opacity="0.75" />
      <circle cx="50" cy="50" r="25" fill="none" stroke="#C0505F" strokeWidth="1" opacity="0.5" />
      <text
        x="50"
        y="51"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="Gloock, serif"
        fontSize="34"
        fill="#F3E3E2"
        opacity="0.92"
      >
        {initial}
      </text>
    </svg>
  );
}
