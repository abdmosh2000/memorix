import { useState, type FormEvent, type ReactNode } from 'react';
import type { PublicEvent } from '../lib/api';
import { coverUrl, friendlyError } from '../lib/api';
import { formatLong, isOpen, parseDateOnly } from '../lib/dates';
import { Envelope } from './Envelope';
import { Postmark } from './Postmark';
import { ErrorNotice } from './Status';

export interface LetterDraft {
  guestName: string;
  body: string;
  photo: File | null;
}

interface GuestBookProps {
  event: PublicEvent;
  /** Sends the letter. Throw to show an error. */
  onSeal: (draft: LetterDraft) => Promise<void>;
  /** Shown above the page, e.g. on the example page. */
  banner?: ReactNode;
  coverOverride?: string;
}

const MAX_LETTER = 5000;

export function GuestBook({ event, onSeal, banner, coverOverride }: GuestBookProps) {
  const [guestName, setGuestName] = useState('');
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [phase, setPhase] = useState<'writing' | 'sealing' | 'folding' | 'sealed'>('writing');
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const cover = coverOverride ?? coverUrl(event.cover_path);
  // Read the clock once per mount so rendering stays pure.
  const [now] = useState(() => Date.now());
  const opened = isOpen(event.opens_at, new Date(now));
  const weddingPassed = parseDateOnly(event.event_date).getTime() <= now;
  const nameMissing = guestName.trim().length === 0;
  const bodyMissing = body.trim().length === 0;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    setError(null);
    if (nameMissing || bodyMissing) return;
    setPhase('sealing');
    try {
      await onSeal({ guestName: guestName.trim(), body: body.trim(), photo });
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduceMotion) {
        setPhase('sealed');
      } else {
        setPhase('folding');
        window.setTimeout(() => setPhase('sealed'), 450);
      }
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    } catch (err) {
      setError(friendlyError(err));
      setPhase('writing');
    }
  }

  function writeAnother() {
    setGuestName('');
    setBody('');
    setPhoto(null);
    setTouched(false);
    setPhase('writing');
  }

  return (
    <div className="min-h-dvh pb-20">
      {banner}
      <header className="wrap max-w-2xl pt-10 text-center md:pt-14">
        {cover && (
          <img
            src={cover}
            alt=""
            className="mx-auto mb-8 aspect-[4/3] w-full max-w-md rounded object-cover shadow-letter"
          />
        )}
        <p className="text-ink-soft">Write a letter to</p>
        <h1 className="mt-1 text-step-5 md:text-step-6">{event.couple_names}</h1>
        <p className="mt-3 text-ink-soft">
          {weddingPassed ? 'Married' : 'Getting married on'} {formatLong(event.event_date)}
        </p>
      </header>

      <div className="wrap mt-10 max-w-2xl">
        {phase === 'sealed' ? (
          <div className="text-center" aria-live="polite">
            <div className="mx-auto max-w-sm">
              <Envelope to={`To ${event.couple_names}`} animateSeal className="shadow-letter" />
            </div>
            <h2 className="mt-10 text-step-4">Sealed</h2>
            <p className="mx-auto mt-3 max-w-md text-step-1 leading-snug text-ink-soft">
              {event.couple_names} will open your letter on {formatLong(event.opens_at)}. Until then, nobody
              can read it.
            </p>
            <button type="button" className="btn btn-line mt-8" onClick={writeAnother}>
              Write another letter
            </button>
          </div>
        ) : opened ? (
          <Closed title="These letters have been opened">
            {event.couple_names} opened their letters on {formatLong(event.opens_at)}, so new letters can’t be
            added.
          </Closed>
        ) : !event.accepting ? (
          <Closed title="This page is full">
            It has reached its letter limit. Let {event.couple_names} know: they can open it up to more
            letters.
          </Closed>
        ) : (
          <>
            {event.guest_note && (
              <blockquote className="mb-10 border-l-2 border-wax pl-5 text-step-1 leading-snug">
                <p>{event.guest_note}</p>
                <footer className="mt-2 text-step--1 text-ink-soft">{event.couple_names}</footer>
              </blockquote>
            )}

            <form
              onSubmit={onSubmit}
              noValidate
              className={`sheet p-5 md:p-8 ${phase === 'folding' ? 'animate-fold' : ''}`}
            >
              <label className="field">
                <span className="field-label">Your letter</span>
                <textarea
                  className="ruled min-h-[18rem] w-full resize-y rounded-sm border-[1.5px] border-rule text-step-0 outline-none focus:border-ink"
                  placeholder={`Dear ${event.couple_names.split(/\s*(?:&|and)\s*/i).join(' and ')},`}
                  value={body}
                  maxLength={MAX_LETTER}
                  onChange={(e) => setBody(e.target.value)}
                  aria-invalid={touched && bodyMissing}
                  aria-describedby="letter-help"
                />
                <span id="letter-help" className={touched && bodyMissing ? 'error-text text-step--1' : 'field-hint'}>
                  {touched && bodyMissing
                    ? 'Write a few words before sealing.'
                    : 'What do you hope for them? What should they remember about today?'}
                </span>
              </label>

              <label className="field mt-6">
                <span className="field-label">Signed</span>
                <input
                  className="input"
                  autoComplete="name"
                  placeholder="Your name"
                  value={guestName}
                  maxLength={80}
                  onChange={(e) => setGuestName(e.target.value)}
                  aria-invalid={touched && nameMissing}
                  aria-describedby={touched && nameMissing ? 'name-error' : undefined}
                />
                {touched && nameMissing && (
                  <span id="name-error" className="error-text text-step--1">
                    Add your name so they know who wrote it.
                  </span>
                )}
              </label>

              {event.photos_enabled && (
                <label className="field mt-6">
                  <span className="field-label">
                    Add a photo <span className="font-normal text-ink-soft">(optional)</span>
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="text-step--1 file:mr-4 file:rounded-full file:border-[1.5px] file:border-ink file:bg-transparent file:px-4 file:py-2 file:font-semibold file:text-ink"
                    onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
                  />
                </label>
              )}

              {error && (
                <div className="mt-6">
                  <ErrorNotice>{error}</ErrorNotice>
                </div>
              )}

              <div className="mt-8 flex flex-wrap items-center justify-between gap-5 border-t border-rule pt-6">
                <p className="max-w-xs text-step--1 text-ink-soft">
                  Once sealed, nobody can read this until {formatLong(event.opens_at)}.
                </p>
                <button type="submit" className="btn btn-wax" disabled={phase !== 'writing'}>
                  {phase === 'writing' ? 'Seal letter' : 'Sealing…'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>

      <div className="wrap mt-16 flex max-w-2xl justify-center text-ink/70">
        <Postmark date={event.opens_at} size={96} />
      </div>
    </div>
  );
}

function Closed({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="sheet p-8 text-center">
      <h2 className="text-step-3">{title}</h2>
      <p className="mx-auto mt-3 max-w-md text-ink-soft">{children}</p>
    </div>
  );
}
