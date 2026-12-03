import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listMyEvents, friendlyError, type EventRow } from '../lib/api';
import { describeWait, formatLong, isOpen } from '../lib/dates';
import { ErrorNotice, Loading } from '../components/Status';
import { Seal } from '../components/Seal';

export function Dashboard() {
  const [events, setEvents] = useState<EventRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    listMyEvents()
      .then(setEvents)
      .catch((err: unknown) => setError(friendlyError(err)));
  }, []);

  useEffect(load, [load]);

  if (error) {
    return (
      <div className="wrap py-16">
        <ErrorNotice
          onRetry={() => {
            setError(null);
            load();
          }}
        >{error}</ErrorNotice>
      </div>
    );
  }
  if (!events) return <Loading label="Loading your weddings" />;

  return (
    <section className="wrap py-12 md:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-step-4">Your weddings</h1>
        {events.length > 0 && (
          <Link to="/events/new" className="btn btn-wax">
            Create a wedding page
          </Link>
        )}
      </div>

      {events.length === 0 ? (
        <div className="sheet mt-10 flex flex-col items-start gap-5 p-8 md:flex-row md:items-center md:p-10">
          <Seal size={84} />
          <div className="flex-1">
            <h2 className="text-step-3">Make the page your guests will write on</h2>
            <p className="measure mt-2 text-ink-soft">
              You’ll get a link and a printable QR card. Letters stay sealed until the date you pick.
            </p>
          </div>
          <Link to="/events/new" className="btn btn-wax">
            Create a wedding page
          </Link>
        </div>
      ) : (
        <ul className="mt-10 grid gap-4">
          {events.map((ev) => {
            const opened = isOpen(ev.opens_at);
            return (
              <li key={ev.id}>
                <Link
                  to={`/events/${ev.id}`}
                  className="sheet group flex flex-wrap items-center justify-between gap-4 p-6 no-underline hover:outline hover:outline-2 hover:outline-ink/20"
                >
                  <div>
                    <h2 className="text-step-3 group-hover:underline group-hover:underline-offset-4">
                      {ev.couple_names}
                    </h2>
                    <p className="mt-1 text-ink-soft">Wedding on {formatLong(ev.event_date)}</p>
                  </div>
                  <p className={`font-semibold ${opened ? 'text-wax' : 'text-ink'}`}>
                    {opened ? 'Letters are open' : describeWait(ev.opens_at)}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
