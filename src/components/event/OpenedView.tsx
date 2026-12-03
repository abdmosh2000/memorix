import { useCallback, useEffect, useState } from 'react';
import { friendlyError, letterPhotoUrls, listLetters, setLetterHidden, type EventRow, type Letter } from '../../lib/api';
import { formatLong } from '../../lib/dates';
import { ErrorNotice, Loading } from '../Status';

export function OpenedView({ event }: { event: EventRow }) {
  const [letters, setLetters] = useState<Letter[] | null>(null);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);

  const load = useCallback(
    () =>
      listLetters(event.id)
        .then(async (rows) => {
          const paths = rows.map((l) => l.photo_path).filter((p): p is string => Boolean(p));
          const urls = await letterPhotoUrls(paths);
          setPhotos(urls);
          setLetters(rows);
        })
        .catch((err: unknown) => setError(friendlyError(err))),
    [event.id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleHidden(letter: Letter) {
    const hidden = !letter.hidden;
    setLetters((prev) => prev?.map((l) => (l.id === letter.id ? { ...l, hidden } : l)) ?? null);
    try {
      await setLetterHidden(letter.id, hidden);
    } catch (err) {
      setLetters((prev) => prev?.map((l) => (l.id === letter.id ? { ...l, hidden: !hidden } : l)) ?? null);
      setError(friendlyError(err));
    }
  }

  if (error && !letters) return <ErrorNotice
        onRetry={() => {
          setError(null);
          void load();
        }}
      >{error}</ErrorNotice>;
  if (!letters) return <Loading label="Opening your letters" />;

  const hiddenCount = letters.filter((l) => l.hidden).length;
  const visible = letters.filter((l) => showHidden || !l.hidden);

  return (
    <div className="mt-10">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <p className="text-step-1">
          {letters.length === 0
            ? `Your page opened on ${formatLong(event.opens_at)}, but no letters were written.`
            : `${letters.length} ${letters.length === 1 ? 'letter' : 'letters'}, opened ${formatLong(event.opens_at)}.`}
        </p>
        {letters.length > 0 && (
          <div className="flex flex-wrap items-center gap-5">
            {hiddenCount > 0 && (
              <label className="flex items-center gap-2 text-ink-soft">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-wax"
                  checked={showHidden}
                  onChange={(e) => setShowHidden(e.target.checked)}
                />
                Show {hiddenCount} hidden
              </label>
            )}
            <button type="button" className="btn btn-ink" onClick={() => window.print()}>
              Print letters
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="no-print mt-6">
          <ErrorNotice>{error}</ErrorNotice>
        </div>
      )}

      <div className="mt-8 columns-1 gap-6 md:columns-2 xl:columns-3">
        {visible.map((letter) => (
          <article
            key={letter.id}
            className={`sheet print-break mb-6 break-inside-avoid p-6 md:p-7 ${
              letter.hidden ? 'no-print opacity-50' : ''
            }`}
          >
            {letter.photo_path && photos[letter.photo_path] && (
              <img
                src={photos[letter.photo_path]}
                alt={`Photo from ${letter.guest_name}`}
                className="mb-5 w-full rounded-sm"
                loading="lazy"
              />
            )}
            <p className="whitespace-pre-line leading-relaxed">{letter.body}</p>
            <footer className="mt-5 flex items-end justify-between gap-4">
              <p className="font-display text-step-1">{letter.guest_name}</p>
              <button
                type="button"
                className="btn-quiet no-print text-step--1"
                onClick={() => void toggleHidden(letter)}
              >
                {letter.hidden ? 'Show' : 'Hide'}
              </button>
            </footer>
          </article>
        ))}
      </div>
    </div>
  );
}
