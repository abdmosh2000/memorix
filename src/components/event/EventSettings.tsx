import { useState, type FormEvent } from 'react';
import { coverUrl, friendlyError, updateEvent, uploadCover, type EventRow } from '../../lib/api';
import { opensAtFromDate, toDateOnly } from '../../lib/dates';
import { shrinkImage } from '../../lib/image';
import { ErrorNotice } from '../Status';

export function EventSettings({
  event,
  hasLetters,
  onSaved,
}: {
  event: EventRow;
  hasLetters: boolean;
  onSaved: (event: EventRow) => void;
}) {
  const currentOpensDay = toDateOnly(new Date(event.opens_at));
  const [names, setNames] = useState(event.couple_names);
  const [weddingDate, setWeddingDate] = useState(event.event_date);
  const [opensDay, setOpensDay] = useState(currentOpensDay);
  const [note, setNote] = useState(event.guest_note ?? '');
  const [cover, setCover] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);

    if (names.trim().length < 2) return setError('Add both of your names.');
    if (opensDay <= weddingDate) return setError('The letters have to open after the wedding.');
    if (hasLetters && opensDay < currentOpensDay) {
      return setError('Letters are already sealed, so the opening date can only move later.');
    }

    setSaving(true);
    try {
      let cover_path = event.cover_path;
      if (cover) cover_path = await uploadCover(event.owner_id, await shrinkImage(cover, 1600));
      const updated = await updateEvent(event.id, {
        couple_names: names.trim(),
        event_date: weddingDate,
        guest_note: note.trim() || null,
        cover_path,
        ...(opensDay !== currentOpensDay ? { opens_at: opensAtFromDate(opensDay).toISOString() } : {}),
      });
      onSaved(updated);
      setCover(null);
      setSaved(true);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  const currentCover = coverUrl(event.cover_path);

  return (
    <details className="sheet no-print group p-6 md:p-8">
      <summary className="flex cursor-pointer list-none items-center justify-between text-step-2 font-display [&::-webkit-details-marker]:hidden">
        Edit page details
        <span className="text-wax transition-transform group-open:rotate-45" aria-hidden="true">
          +
        </span>
      </summary>
      <form onSubmit={onSubmit} className="mt-6 grid gap-6 md:grid-cols-2">
        <label className="field">
          <span className="field-label">Your names</span>
          <input className="input" value={names} maxLength={80} onChange={(e) => setNames(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Wedding date</span>
          <input type="date" className="input" value={weddingDate} onChange={(e) => setWeddingDate(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Opening day</span>
          <input
            type="date"
            className="input"
            value={opensDay}
            min={hasLetters ? currentOpensDay : undefined}
            onChange={(e) => setOpensDay(e.target.value)}
          />
          <span className="field-hint">
            {hasLetters ? 'Letters are sealed, so this can only move later.' : 'Letters open at 9am that day.'}
          </span>
        </label>
        <label className="field">
          <span className="field-label">Cover photo</span>
          {currentCover && !cover && (
            <img src={currentCover} alt="Current cover" className="h-20 w-28 rounded-sm object-cover" />
          )}
          <input
            type="file"
            accept="image/*"
            className="text-step--1 file:mr-4 file:rounded-full file:border-[1.5px] file:border-ink file:bg-transparent file:px-4 file:py-2 file:font-semibold file:text-ink"
            onChange={(e) => setCover(e.target.files?.[0] ?? null)}
          />
        </label>
        <label className="field md:col-span-2">
          <span className="field-label">Note for your guests</span>
          <textarea className="input min-h-24" maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        {error && (
          <div className="md:col-span-2">
            <ErrorNotice>{error}</ErrorNotice>
          </div>
        )}
        <div className="flex items-center gap-4 md:col-span-2">
          <button type="submit" className="btn btn-ink" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          {saved && (
            <p role="status" className="text-ink-soft">
              Changes saved
            </p>
          )}
        </div>
      </form>
    </details>
  );
}
