import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/authContext';
import { supabase } from '../lib/supabase';

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <Link to="/" className={`font-display text-step-2 leading-none no-underline ${className}`}>
      Memorix
    </Link>
  );
}

export function SiteHeader() {
  const { session } = useAuth();
  const navigate = useNavigate();

  async function signOut() {
    await supabase.auth.signOut();
    navigate('/');
  }

  return (
    <header className="no-print">
      <div className="wrap flex items-center justify-between gap-4 py-5">
        <Wordmark />
        <nav className="flex items-center gap-5 text-[0.95rem] font-medium">
          {session ? (
            <>
              <NavLink to="/events" className="no-underline hover:underline underline-offset-4">
                Your weddings
              </NavLink>
              <button type="button" onClick={signOut} className="btn-quiet">
                Sign out
              </button>
            </>
          ) : (
            <Link to="/sign-in" className="no-underline hover:underline underline-offset-4">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="no-print mt-24 border-t border-rule">
      <div className="wrap flex flex-wrap items-center justify-between gap-4 py-8 text-step--1 text-ink-soft">
        <p>Memorix keeps your guests’ letters sealed until the day you choose.</p>
        <nav className="flex gap-5">
          <Link to="/example">Example page</Link>
          <Link to="/privacy">Privacy</Link>
          <a href="mailto:hello@memorix.fun">hello@memorix.fun</a>
        </nav>
      </div>
    </footer>
  );
}

export function SiteLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
