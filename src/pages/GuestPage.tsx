import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPublicEvent, submitLetter, uploadLetterMedia, friendlyError, type PublicEvent } from '../lib/api';
import { MAX_UPLOAD_BYTES, type MediaKind } from '../lib/media';
import { shrinkImage } from '../lib/image';
import { GuestBook, type LetterDraft } from '../components/GuestBook';
import { ErrorNotice, Loading } from '../components/Status';
import { Wordmark } from '../components/Layout';

export function GuestPage() {
  const { slug = '' } = useParams();
  const [event, setEvent] = useState<PublicEvent | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    getPublicEvent(slug)
      .then(setEvent)
      .catch((err: unknown) => setError(friendlyError(err)));
  }, [slug]);

  useEffect(load, [load]);

  useEffect(() => {
    if (event) document.title = `Write to ${event.couple_names} · Memorix`;
  }, [event]);

  async function seal(draft: LetterDraft) {
    if (!event) return;
    let media: { path: string; kind: MediaKind; seconds: number | null } | null = null;
    if (draft.media && event.media_enabled) {
      const { kind, seconds } = draft.media;
      const file = kind === 'photo' ? await shrinkImage(draft.media.blob) : draft.media.blob;
      if (file.size > MAX_UPLOAD_BYTES) throw new Error('That file is too large to send. Try a shorter recording.');
      media = { path: await uploadLetterMedia(event.id, file), kind, seconds };
    }
    await submitLetter({ slug: event.slug, guestName: draft.guestName, body: draft.body, media });
  }

  if (error) {
    return (
      <div className="wrap max-w-2xl py-16">
        <ErrorNotice
          onRetry={() => {
            setError(null);
            load();
          }}
        >{error}</ErrorNotice>
      </div>
    );
  }
  if (event === undefined) return <Loading />;
  if (event === null) {
    return (
      <section className="wrap max-w-xl py-24 text-center">
        <h1 className="text-step-4">We can’t find this wedding page</h1>
        <p className="mt-4 text-ink-soft">
          Check the link on your table card, or scan the QR code again.
        </p>
      </section>
    );
  }

  return (
    <>
      <GuestBook event={event} onSeal={seal} />
      <footer className="wrap flex max-w-2xl justify-center pb-10 text-step--1 text-ink-soft">
        <p>
          Made with <Wordmark className="!text-step-0" />.{' '}
          <Link to="/">Make one for your wedding</Link>
        </p>
      </footer>
    </>
  );
}
