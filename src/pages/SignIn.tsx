import { useState, type FormEvent } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/authContext';
import { supabase, isConfigured } from '../lib/supabase';
import { friendlyError } from '../lib/api';
import { ErrorNotice } from '../components/Status';

function safeNext(raw: string | null): string {
  // Only allow same-site paths, never a full URL.
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return '/events';
}

export function SignIn() {
  const { session } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));

  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  if (session) return <Navigate to={next} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setState('sending');
    const { error: err } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}${next}` },
    });
    if (err) {
      setError(friendlyError(err));
      setState('idle');
      return;
    }
    setState('sent');
  }

  return (
    <section className="wrap max-w-lg py-16 md:py-24">
      {state === 'sent' ? (
        <div aria-live="polite">
          <h1 className="text-step-4">Check your inbox</h1>
          <p className="mt-4 text-step-1 leading-snug text-ink-soft">
            We sent a sign-in link to <strong className="text-ink">{email}</strong>. Open it on this device
            to continue.
          </p>
          <button type="button" className="btn-quiet mt-6" onClick={() => setState('idle')}>
            Use a different email
          </button>
        </div>
      ) : (
        <>
          <h1 className="text-step-4">Sign in</h1>
          <p className="mt-4 text-ink-soft">
            Enter your email and we’ll send you a link. No password to remember. New here? The same link
            creates your account.
          </p>
          <form onSubmit={onSubmit} className="mt-8 grid gap-5">
            <label className="field">
              <span className="field-label">Email</span>
              <input
                className="input"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            {!isConfigured && (
              <ErrorNotice>
                This copy of Memorix isn’t connected to a database yet. Add the Supabase settings to
                .env.local (see README).
              </ErrorNotice>
            )}
            {error && <ErrorNotice>{error}</ErrorNotice>}
            <button type="submit" className="btn btn-ink justify-self-start" disabled={state === 'sending'}>
              {state === 'sending' ? 'Sending link…' : 'Send sign-in link'}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
