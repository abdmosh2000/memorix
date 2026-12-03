import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { friendlyError, getMyEvent, sealedLetterCount, type EventRow } from '../lib/api';
import { formatLong, isOpen } from '../lib/dates';
import { ErrorNotice, Loading } from '../components/Status';
import { SealedView } from '../components/event/SealedView';
import { OpenedView } from '../components/event/OpenedView';

export function EventPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const [event, setEvent] = useState<EventRow | null | undefined>(undefined);
  const [count, setCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const justCreated = params.get('created') === '1';
  const justUpgraded = params.get('upgraded') === '1';

  const load = useCallback(
    (): Promise<EventRow | null> =>
      getMyEvent(id)
        .then(async (ev) => {
          const letters = ev ? await sealedLetterCount(ev.id) : 0;
          setEvent(ev);
          setCount(letters);
          return ev;
        })
        .catch((err: unknown) => {
          setError(friendlyError(err));
          return null;
        }),
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // After Stripe checkout, the webhook can take a few seconds. Poll briefly.
  useEffect(() => {
    if (!justUpgraded || event?.plan === 'keepsake') return;
    let tries = 0;
    const timer = window.setInterval(async () => {
      tries += 1;
      const ev = await load();
      if (ev?.plan === 'keepsake' || tries >= 10) window.clearInterval(timer);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [justUpgraded, event?.plan, load]);

  function dismissNotice() {
    params.delete('created');
    params.delete('upgraded');
    setParams(params, { replace: true });
  }

  if (error) {
    return (
      <div className="wrap py-16">
        <ErrorNotice
          onRetry={() => {
            setError(null);
            void load();
          }}
        >{error}</ErrorNotice>
      </div>
    );
  }
  if (event === undefined) return <Loading />;
  if (event === null) {
    return (
      <section className="wrap py-24">
        <h1 className="text-step-4">We can’t find that wedding</h1>
        <p className="mt-4 text-ink-soft">It may belong to a different account.</p>
        <Link to="/events" className="btn btn-line mt-8">
          Back to your weddings
        </Link>
      </section>
    );
  }

  const opened = isOpen(event.opens_at);
  const notice = justUpgraded
    ? event.plan === 'keepsake'
      ? 'Payment received. Unlimited letters and photos are on.'
      : 'Payment received. Switching on Keepsake, this takes a few seconds…'
    : justCreated
      ? 'Your page is ready. Print the table card or send the link to guests who can’t be there.'
      : null;

  return (
    <section className="wrap py-10 md:py-14">
      <nav className="no-print text-step--1">
        <Link to="/events" className="text-ink-soft">
          Your weddings
        </Link>
      </nav>
      <header className="mt-3">
        <h1 className="text-step-5">{event.couple_names}</h1>
        <p className="mt-2 text-ink-soft">Wedding on {formatLong(event.event_date)}</p>
      </header>

      {notice && (
        <div
          role="status"
          className="no-print mt-8 flex flex-wrap items-center justify-between gap-3 rounded-md bg-ink px-5 py-4 text-card"
        >
          <p>{notice}</p>
          <button type="button" onClick={dismissNotice} className="font-semibold underline underline-offset-4">
            Dismiss
          </button>
        </div>
      )}

      {opened ? (
        <OpenedView event={event} />
      ) : (
        <SealedView event={event} count={count} onChange={setEvent} />
      )}
    </section>
  );
}
