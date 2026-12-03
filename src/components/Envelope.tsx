import { Seal } from './Seal';

/** A sealed envelope, drawn in ink on card. Used in the hero and on confirmation. */
export function Envelope({
  to,
  className = '',
  animateSeal = false,
}: {
  to: string;
  className?: string;
  animateSeal?: boolean;
}) {
  return (
    <div className={`relative aspect-[1.55] w-full ${className}`}>
      <svg viewBox="0 0 310 200" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect x="1" y="1" width="308" height="198" rx="4" fill="#FAFAF6" stroke="#C3C9BD" />
        <path d="M1 5 155 118 309 5" fill="none" stroke="#C3C9BD" strokeWidth="1.2" />
        <path d="M1 199 120 95M309 199 190 95" fill="none" stroke="#DDE1D8" strokeWidth="1" />
      </svg>
      <p className="absolute bottom-[12%] left-[8%] font-display text-[clamp(1rem,2.6vw,1.4rem)] leading-tight text-ink">
        {to}
      </p>
      <div className="absolute left-1/2 top-[59%] -translate-x-1/2 -translate-y-1/2">
        <Seal size={64} className={animateSeal ? 'animate-press' : ''} />
      </div>
    </div>
  );
}
