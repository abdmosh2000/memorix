import { useState } from 'react';
import { Link } from 'react-router-dom';
import { guestLink, startCheckout, friendlyError, type EventRow } from '../../lib/api';
import { describeWait } from '../../lib/dates';
import { FREE_LETTER_LIMIT, KEEPSAKE_PRICE } from '../../lib/plans';
import { Postmark } from '../Postmark';
import { QrCode } from '../QrCode';
import { Seal } from '../Seal';
import { ErrorNotice } from '../Status';
import { EventSettings } from './EventSettings';

export function SealedView({
  event,
  count,
  onChange,
}: {
  event: EventRow;
  count: number;
  onChange: (event: EventRow) => void;
}) {
  const link = guestLink(event.slug);
  const [copied, setCopied] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [startingCheckout, setStartingCheckout] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link', link);
    }
  }

  async function upgrade() {
    setCheckoutError(null);
    setStartingCheckout(true);
    try {
      window.location.assign(await startCheckout(event.id));
    } catch (err) {
      setCheckoutError(friendlyError(err));
      setStartingCheckout(false);
    }
  }

  const shownSeals = Math.min(count, 14);
  const isFree = event.plan === 'free';
  const used = Math.min(count, FREE_LETTER_LIMIT);

  return (
    <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.25fr_1fr]">
      {/* Waiting letters */}
      <div className="sheet p-6 md:p-10">
        <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
          <Postmark date={event.opens_at} size={130} className="text-ink" />
          <div>
            <p className="font-display text-step-6 leading-none">{count}</p>
            <p className="mt-2 text-step-1">{count === 1 ? 'letter sealed' : 'letters sealed'}</p>
          </div>
        </div>

        {count > 0 ? (
          <div className="mt-8 flex flex-wrap items-center gap-1.5" aria-hidden="true">
            {Array.from({ length: shownSeals }, (_, i) => (
              <Seal key={i} size={34} />
            ))}
            {count > shownSeals && <span className="ml-2 text-ink-soft">+{count - shownSeals}</span>}
          </div>
        ) : (
          <p className="measure mt-8 text-ink-soft">
            No letters yet. Put the table card out on the day, or send the link to anyone who can’t be
            there.
          </p>
        )}
        <p className="mt-8 border-t border-rule pt-5 text-ink-soft">
          {describeWait(event.opens_at)}. You can’t read them before then, and neither can anyone else.
        </p>
      </div>

      {/* Sharing */}
      <div className="grid content-start gap-8">
        <div className="sheet p-6 md:p-8">
          <h2 className="text-step-2">Where guests write</h2>
          <div className="mt-5 flex flex-wrap items-start gap-6">
            <QrCode value={link} size={132} className="rounded-sm bg-card" />
            <div className="min-w-0 flex-1">
              <p className="break-all font-semibold">{link.replace(/^https?:\/\//, '')}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" className="btn btn-ink !min-h-10 !py-2" onClick={copy}>
                  {copied ? 'Link copied' : 'Copy link'}
                </button>
                <Link to={`/events/${event.id}/card`} className="btn btn-line !min-h-10 !py-2">
                  Print table card
                </Link>
              </div>
              <a href={link} target="_blank" rel="noreferrer" className="btn-quiet mt-2 inline-block">
                Open the guest page
              </a>
            </div>
          </div>
        </div>

        <div className="sheet p-6 md:p-8">
          {isFree ? (
            <>
              <h2 className="text-step-2">Free plan</h2>
              <p className="mt-2 text-ink-soft">
                {used} of {FREE_LETTER_LIMIT} letters used. Text only.
              </p>
              <div
                className="mt-4 h-2 overflow-hidden rounded-full bg-paper-deep"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={FREE_LETTER_LIMIT}
                aria-valuenow={used}
                aria-label="Letters used"
              >
                <div className="h-full bg-wax" style={{ width: `${(used / FREE_LETTER_LIMIT) * 100}%` }} />
              </div>
              <p className="mt-5">Keepsake gives you unlimited letters and lets guests add a photo.</p>
              {checkoutError && (
                <div className="mt-4">
                  <ErrorNotice>{checkoutError}</ErrorNotice>
                </div>
              )}
              <button type="button" className="btn btn-wax mt-5" onClick={upgrade} disabled={startingCheckout}>
                {startingCheckout ? 'Opening checkout…' : `Upgrade for ${KEEPSAKE_PRICE}`}
              </button>
              <p className="mt-2 text-step--1 text-ink-soft">One payment for this wedding. Secure checkout by Stripe.</p>
            </>
          ) : (
            <>
              <h2 className="text-step-2">Keepsake</h2>
              <p className="mt-2 text-ink-soft">Unlimited letters. Guests can add a photo.</p>
            </>
          )}
        </div>
      </div>

      <div className="lg:col-span-2">
        <EventSettings event={event} hasLetters={count > 0} onSaved={onChange} />
      </div>
    </div>
  );
}
