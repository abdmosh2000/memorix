import type { ReactNode } from 'react';

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="wrap py-24" role="status" aria-live="polite">
      <p className="text-ink-soft">{label}…</p>
    </div>
  );
}

export function ErrorNotice({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-md border border-wax/40 bg-wax-light/60 px-4 py-3 text-wax-deep">
      <p>{children}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-quiet mt-1 !text-wax-deep">
          Try again
        </button>
      )}
    </div>
  );
}
