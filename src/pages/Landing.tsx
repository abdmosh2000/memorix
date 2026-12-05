import { Link } from 'react-router-dom';
import { Envelope } from '../components/Envelope';
import { Postmark } from '../components/Postmark';
import { PLANS } from '../lib/plans';
import { useAuth } from '../lib/authContext';

const STEPS = [
  {
    title: 'Make your page',
    body: 'Add your names, the wedding date and the day you want to open the letters. It takes two minutes.',
  },
  {
    title: 'Put a card on each table',
    body: 'Print the table card with its QR code. Guests scan it with their phone camera. There is nothing to install.',
  },
  {
    title: 'Guests write, and it’s sealed',
    body: 'Each letter, voice message or video is sealed the moment it’s sent. You see how many are waiting, never what they say.',
  },
  {
    title: 'Open them on your anniversary',
    body: 'We email you that morning. Read and listen together, print the letters and download every recording.',
  },
];

const FAQ = [
  {
    q: 'Do guests need an account or an app?',
    a: 'No. They scan the QR code, write, and press Seal. Guests who couldn’t make it can use the same link from anywhere.',
  },
  {
    q: 'Can we peek early?',
    a: 'No, and that’s the point. The opening date is checked by the database itself, so there is no button or setting that shows a letter before that morning.',
  },
  {
    q: 'Can we change the opening date?',
    a: 'Yes. Before any letters arrive you can set any date after the wedding. Once a letter is sealed, the date can only move later, never earlier.',
  },
  {
    q: 'Can guests leave a voice message or video?',
    a: 'Yes, on Keepsake. They record it right on the page: up to a minute of voice or 30 seconds of video. Nothing to install, and you can download every one after opening.',
  },
  {
    q: 'What if a letter goes too far?',
    a: 'After opening you can hide any letter. Hidden letters stay out of your printed set.',
  },
  {
    q: 'Until when can guests write?',
    a: 'Right up to the opening date. Plenty of the best letters come the week after, once the dancing has worn off.',
  },
];

function oneYearFromNow(): Date {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d;
}

export function Landing() {
  const { session } = useAuth();
  const startHref = session ? '/events/new' : '/sign-in?next=%2Fevents%2Fnew';

  return (
    <>
      {/* Hero */}
      <section className="wrap grid items-center gap-14 pb-20 pt-10 md:grid-cols-[1.1fr_1fr] md:pt-16">
        <div>
          <h1 className="text-step-5 md:text-step-6">
            Your guests write tonight. You read it on your first anniversary.
          </h1>
          <p className="measure mt-6 text-step-1 leading-snug text-ink-soft">
            Put a QR card on every table. Guests leave you a letter, a voice message or a short video
            from their phone, and it’s sealed straight away. Nobody can open them, not even you, until
            the morning you choose.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link to={startHref} className="btn btn-wax">
              Create your wedding page
            </Link>
            <Link to="/example" className="btn-quiet">
              See what guests see
            </Link>
          </div>
          <p className="mt-5 text-step--1 text-ink-faint">Free for up to 25 letters. No card needed.</p>
        </div>

        <div className="relative mx-auto w-full max-w-md md:max-w-none" aria-hidden="true">
          <div className="absolute inset-0 translate-x-5 translate-y-6 rotate-[5deg]">
            <div className="h-full w-full rounded bg-card shadow-letter" />
          </div>
          <div className="absolute inset-0 -translate-x-3 translate-y-3 -rotate-[4deg]">
            <div className="h-full w-full rounded bg-card shadow-letter" />
          </div>
          <Envelope to="To Sara & Omar" animateSeal className="relative rotate-[-1deg] shadow-letter" />
          <Postmark
            date={oneYearFromNow()}
            size={118}
            className="absolute -right-2 -top-14 rotate-[-9deg] text-ink/80 md:-right-10"
          />
        </div>
      </section>

      {/* How it works: a real sequence, so it's numbered. */}
      <section className="border-y border-rule bg-paper-deep/50 py-20">
        <div className="wrap">
          <h2 className="text-step-4">How it works</h2>
          <ol className="relative mt-12 grid gap-10 md:grid-cols-4 md:gap-8">
            <div
              className="absolute left-[1.15rem] top-5 bottom-5 border-l-2 border-dashed border-ink/25 md:left-5 md:right-5 md:top-[1.15rem] md:bottom-auto md:border-l-0 md:border-t-2"
              aria-hidden="true"
            />
            {STEPS.map((step, i) => (
              <li key={step.title} className="relative grid grid-cols-[2.5rem_1fr] gap-4 md:block">
                <span className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink bg-paper font-display text-step-1">
                  {i + 1}
                </span>
                <div className="md:mt-5">
                  <h3 className="text-step-2">{step.title}</h3>
                  <p className="mt-2 text-ink-soft">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* The promise */}
      <section className="wrap grid gap-10 py-24 md:grid-cols-[1fr_1.2fr] md:items-center">
        <Postmark date={oneYearFromNow()} ring="Sealed until" size={170} className="text-wax" />
        <div className="measure">
          <h2 className="text-step-4">Most guest books are read on the drive home. These can’t be.</h2>
          <p className="mt-5 text-step-1 leading-snug text-ink-soft">
            The opening date isn’t a reminder. It’s a lock. Until that morning the letters can’t be read
            by you, by other guests, or by anyone who finds the link. A year later, you get the whole
            room back.
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="border-t border-rule py-20" aria-labelledby="pricing">
        <div className="wrap">
          <h2 id="pricing" className="text-step-4">
            Pay once per wedding, or not at all
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`sheet p-8 ${plan.id === 'keepsake' ? 'outline outline-2 outline-wax' : ''}`}
              >
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-step-3">{plan.name}</h3>
                  <p>
                    <span className="font-display text-step-3">{plan.price}</span>{' '}
                    <span className="text-step--1 text-ink-soft">{plan.priceNote}</span>
                  </p>
                </div>
                <ul className="mt-6 grid gap-2.5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex gap-3">
                      <svg viewBox="0 0 16 16" className="mt-1.5 h-4 w-4 flex-none text-wax" aria-hidden="true">
                        <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2" />
                      </svg>
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-6 text-ink-soft">
            Start free. Upgrade any time before the letters open and nothing you already have changes.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="wrap py-16" aria-labelledby="faq">
        <h2 id="faq" className="text-step-4">
          Questions couples ask
        </h2>
        <div className="mt-8 max-w-3xl divide-y divide-rule border-y border-rule">
          {FAQ.map((item) => (
            <details key={item.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-step-1 font-semibold [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  className="font-display text-step-2 leading-none text-wax transition-transform group-open:rotate-45"
                  aria-hidden="true"
                >
                  +
                </span>
              </summary>
              <p className="measure mt-3 text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-14">
          <Link to={startHref} className="btn btn-wax">
            Create your wedding page
          </Link>
        </div>
      </section>
    </>
  );
}
