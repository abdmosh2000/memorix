import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { friendlyError, getMyEvent, guestLink, type EventRow } from '../lib/api';
import { formatLong } from '../lib/dates';
import { QrCode } from '../components/QrCode';
import { Seal } from '../components/Seal';
import { ErrorNotice, Loading } from '../components/Status';

/** An A6 table card (two per A4 sheet, cut along the middle). */
export function PrintCard() {
  const { id = '' } = useParams();
  const [event, setEvent] = useState<EventRow | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMyEvent(id)
      .then(setEvent)
      .catch((err: unknown) => setError(friendlyError(err)));
  }, [id]);

  if (error) {
    return (
      <div className="wrap py-16">
        <ErrorNotice>{error}</ErrorNotice>
      </div>
    );
  }
  if (event === undefined) return <Loading />;
  if (event === null) return <div className="wrap py-16">We can’t find that wedding.</div>;

  const link = guestLink(event.slug);

  const card = (
    <div className="print-break flex aspect-[105/148] w-full max-w-[24rem] flex-col items-center justify-between bg-card px-8 py-10 text-center shadow-letter print:shadow-none">
      <Seal size={48} />
      <div>
        <p className="text-ink-soft">Write a letter to</p>
        <p className="mt-1 font-display text-step-4 leading-tight">{event.couple_names}</p>
      </div>
      <QrCode value={link} size={150} />
      <div>
        <p className="font-semibold">Scan with your phone camera</p>
        <p className="mt-1 text-step--1 text-ink-soft">
          Your letter stays sealed until {formatLong(event.opens_at)}.
        </p>
        <p className="mt-3 break-all text-step--1 text-ink-faint">{link.replace(/^https?:\/\//, '')}</p>
      </div>
    </div>
  );

  return (
    <section className="wrap py-10">
      <div className="no-print mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to={`/events/${event.id}`} className="text-step--1 text-ink-soft">
            Back to {event.couple_names}
          </Link>
          <h1 className="mt-2 text-step-4">Table card</h1>
          <p className="mt-2 text-ink-soft">
            Prints two A6 cards on one A4 sheet. Print on thick paper and cut along the middle.
          </p>
        </div>
        <button type="button" className="btn btn-wax" onClick={() => window.print()}>
          Print cards
        </button>
      </div>
      <div className="flex flex-wrap justify-center gap-8 print:gap-[10mm]">
        {card}
        <div className="hidden print:flex print:w-full print:max-w-[24rem]">{card}</div>
      </div>
    </section>
  );
}
