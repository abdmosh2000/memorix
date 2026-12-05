import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <section className="wrap max-w-xl py-24">
      <h1 className="text-step-4">This page doesn’t exist</h1>
      <p className="mt-4 text-ink-soft">The link may be mistyped. If a guest sent it, check the table card.</p>
      <Link to="/" className="btn btn-line mt-8">
        Go to the home page
      </Link>
    </section>
  );
}

export function Privacy() {
  return (
    <section className="wrap max-w-2xl py-16">
      <h1 className="text-step-4">Privacy</h1>
      <div className="mt-8 grid gap-5 text-ink-soft">
        <p>
          <strong className="text-ink">What we keep.</strong> For couples: your email address and the
          details you add to your wedding page. For guests: the name, letter and any photo, voice message or video you seal.
          We don’t ask guests for an email address.
        </p>
        <p>
          <strong className="text-ink">Who can read letters.</strong> Only the couple, and only from the
          opening date they chose. Before then the app does not show letters to anyone.
        </p>
        <p>
          <strong className="text-ink">Payments.</strong> Card payments are handled by Stripe. We never see
          or store card numbers.
        </p>
        <p>
          <strong className="text-ink">Deleting.</strong> Couples can ask us to delete a wedding page and
          its letters at any time. Guests can ask the couple, or email us, to remove a letter.
        </p>
        <p>
          Questions: <a href="mailto:hello@memorix.fun">hello@memorix.fun</a>
        </p>
      </div>
    </section>
  );
}
