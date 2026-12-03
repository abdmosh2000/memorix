import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPublicEvent, submitLetter, uploadLetterPhoto, friendlyError, type PublicEvent } from '../lib/api';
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
    let photoPath: string | null = null;
    if (draft.photo && event.photos_enabled) {
      const small = await shrinkImage(draft.photo);
      photoPath = await uploadLetterPhoto(event.id, small);
    }
    await submitLetter({ slug: event.slug, guestName: draft.guestName, body: draft.body, photoPath });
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
