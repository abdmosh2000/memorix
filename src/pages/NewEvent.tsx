import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/authContext';
import { createEvent, friendlyError, slugAvailable } from '../lib/api';
import { firstAnniversary, formatLong, opensAtFromDate, parseDateOnly, toDateOnly } from '../lib/dates';
import { isValidSlug, slugify, withSuffix } from '../lib/slug';
import { ErrorNotice } from '../components/Status';

type OpenChoice = 'first' | 'fifth' | 'custom';

function nthAnniversary(wedding: string, years: number): string {
  const d = parseDateOnly(wedding);
  return toDateOnly(new Date(d.getFullYear() + years, d.getMonth(), d.getDate()));
}

export function NewEvent() {
  const { session } = useAuth();
  const navigate = useNavigate();

  const [names, setNames] = useState('');
  const [weddingDate, setWeddingDate] = useState('');
  const [choice, setChoice] = useState<OpenChoice>('first');
  const [customDate, setCustomDate] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const effectiveSlug = slugEdited ? slug : slugify(names);
  const opensDay =
    !weddingDate
      ? ''
      : choice === 'first'
        ? firstAnniversary(weddingDate)
        : choice === 'fifth'
          ? nthAnniversary(weddingDate, 5)
          : customDate;

  function validate(): Record<string, string> {
    const out: Record<string, string> = {};
    if (names.trim().length < 2) out.names = 'Add both of your names, like “Sara & Omar”.';
    if (!weddingDate) out.weddingDate = 'Add your wedding date.';
    if (!opensDay) {
      out.opensDay = 'Pick the day the letters open.';
    } else if (weddingDate && opensDay <= weddingDate) {
      out.opensDay = 'The letters have to open after the wedding.';
    } else if (opensAtFromDate(opensDay).getTime() <= Date.now()) {
      out.opensDay = 'Pick a day in the future.';
    }
    if (!isValidSlug(effectiveSlug)) {
      out.slug = 'Use at least 4 letters or numbers, with dashes between words.';
    }
    return out;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0 || !session) return;

    setSaving(true);
    try {
      if (!(await slugAvailable(effectiveSlug))) {
        const suggestion = withSuffix(effectiveSlug);
        setSlug(suggestion);
        setSlugEdited(true);
        setErrors({ slug: `That link is taken. We’ve suggested ${suggestion} instead.` });
        setSaving(false);
        return;
      }
      const event = await createEvent({
        owner_id: session.user.id,
        slug: effectiveSlug,
        couple_names: names.trim(),
        event_date: weddingDate,
        opens_at: opensAtFromDate(opensDay).toISOString(),
        guest_note: note.trim() || null,
      });
      navigate(`/events/${event.id}?created=1`, { replace: true });
    } catch (err) {
      setFormError(friendlyError(err));
      setSaving(false);
    }
  }

  const host = window.location.host;

  return (
    <section className="wrap max-w-2xl py-12 md:py-16">
      <h1 className="text-step-4">Create your wedding page</h1>
      <p className="mt-3 text-ink-soft">You can change everything here later except the link.</p>

      <form onSubmit={onSubmit} noValidate className="mt-10 grid gap-8">
        <label className="field">
          <span className="field-label">Your names</span>
          <input
            className="input"
            placeholder="Sara & Omar"
            value={names}
            maxLength={80}
            onChange={(e) => setNames(e.target.value)}
            aria-invalid={Boolean(errors.names)}
            aria-describedby={errors.names ? 'names-error' : undefined}
          />
          {errors.names && (
            <span id="names-error" className="error-text text-step--1">
              {errors.names}
            </span>
          )}
        </label>

        <label className="field max-w-xs">
          <span className="field-label">Wedding date</span>
          <input
            type="date"
            className="input"
            value={weddingDate}
            onChange={(e) => setWeddingDate(e.target.value)}
            aria-invalid={Boolean(errors.weddingDate)}
            aria-describedby={errors.weddingDate ? 'wedding-error' : undefined}
          />
          {errors.weddingDate && (
            <span id="wedding-error" className="error-text text-step--1">
              {errors.weddingDate}
            </span>
          )}
        </label>

        <fieldset className="grid gap-3" aria-describedby={errors.opensDay ? 'opens-error' : undefined}>
          <legend className="field-label mb-1">When should the letters open?</legend>
          {(
            [
              ['first', 'On your first anniversary'],
              ['fifth', 'On your fifth anniversary'],
              ['custom', 'On a date I choose'],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-3">
              <input
                type="radio"
                name="opens"
                value={value}
                checked={choice === value}
                onChange={() => setChoice(value)}
                className="h-5 w-5 accent-wax"
              />
              <span>
                {label}
                {weddingDate && value !== 'custom' && (
                  <span className="text-ink-soft">
                    {' '}
                    ({formatLong(value === 'first' ? firstAnniversary(weddingDate) : nthAnniversary(weddingDate, 5))})
                  </span>
                )}
              </span>
            </label>
          ))}
          {choice === 'custom' && (
            <input
              type="date"
              className="input ml-8 max-w-xs"
              aria-label="Opening date"
              value={customDate}
              min={weddingDate || undefined}
              onChange={(e) => setCustomDate(e.target.value)}
            />
          )}
          <span className="field-hint">Letters open at 9am on that day, and we email you.</span>
          {errors.opensDay && (
            <span id="opens-error" className="error-text text-step--1">
              {errors.opensDay}
            </span>
          )}
        </fieldset>

        <label className="field">
          <span className="field-label">Your guests’ link</span>
          <div className="flex items-stretch overflow-hidden rounded-md border-[1.5px] border-rule bg-card focus-within:border-ink">
            <span className="flex items-center whitespace-nowrap bg-paper-deep/60 px-3 text-ink-soft">
              {host}/w/
            </span>
            <input
              className="min-h-12 w-full bg-transparent px-3 outline-none"
              value={effectiveSlug}
              maxLength={60}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-{2,}/g, '-'));
              }}
              aria-invalid={Boolean(errors.slug)}
              aria-describedby={errors.slug ? 'slug-error' : undefined}
            />
          </div>
          {errors.slug && (
            <span id="slug-error" className="error-text text-step--1">
              {errors.slug}
            </span>
          )}
        </label>

        <label className="field">
          <span className="field-label">
            A note for your guests <span className="font-normal text-ink-soft">(optional)</span>
          </span>
          <textarea
            className="input min-h-28"
            maxLength={400}
            placeholder="Tell us something we’ll want to remember in a year."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <span className="field-hint">Shown at the top of the page guests write on.</span>
        </label>

        {formError && <ErrorNotice>{formError}</ErrorNotice>}

        <div>
          <button type="submit" className="btn btn-wax" disabled={saving}>
            {saving ? 'Creating page…' : 'Create page'}
          </button>
        </div>
      </form>
    </section>
  );
}
