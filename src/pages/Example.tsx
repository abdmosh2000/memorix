import { Link } from 'react-router-dom';
import { GuestBook } from '../components/GuestBook';
import type { PublicEvent } from '../lib/api';
import { toDateOnly } from '../lib/dates';

function exampleEvent(): PublicEvent {
  const wedding = new Date();
  const opens = new Date(wedding.getFullYear() + 1, wedding.getMonth(), wedding.getDate(), 9);
  return {
    id: 'example',
    slug: 'example',
    couple_names: 'Sara & Omar',
    event_date: toDateOnly(wedding),
    opens_at: opens.toISOString(),
    guest_note:
      'Thank you for being here. Tell us something we’ll want to remember a year from now. We won’t read it until then, promise.',
    cover_path: null,
    photos_enabled: true,
    accepting: true,
  };
}

/** The guest page with sample data. Nothing is sent. */
export function Example() {
  return (
    <GuestBook
      event={exampleEvent()}
      onSeal={() => new Promise((resolve) => setTimeout(resolve, 500))}
      banner={
        <div className="bg-ink text-card">
          <div className="wrap flex flex-wrap items-center justify-between gap-3 py-3 text-step--1">
            <p>This is an example of the page your guests see. Letters written here aren’t sent.</p>
            <Link to="/" className="font-semibold text-card">
              Back to Memorix
            </Link>
          </div>
        </div>
      }
    />
  );
}
