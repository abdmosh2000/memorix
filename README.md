# Memorix

Wedding guest letters, sealed until your anniversary.

Couples make a page and print a QR table card. Guests scan it, write a letter on their phone (and on
Keepsake, add a photo, a voice message or a short video) and press **Seal**. Nobody can read the letters, the couple included, until the opening date the couple
chose. On that morning Memorix emails the couple and the letters open.

- **Free:** up to 25 letters, text only
- **Keepsake:** one payment per wedding (default £39), unlimited letters, plus one photo, voice
  message (up to 60s) or video (up to 30s) per letter, recorded right in the browser

## Stack

| Part | Tech |
| --- | --- |
| Frontend | Vite, React 18, TypeScript, Tailwind CSS v4, React Router |
| Database and auth | Supabase (Postgres, row level security, magic-link sign in, Storage) |
| Payments | Stripe Checkout, confirmed by a signed webhook |
| Email | Resend (opening-day email), plus Supabase Auth emails |
| Hosting | Any static host (Vercel and Netlify configs included) |

## How the seal is enforced

The rule lives in the database (`supabase/migrations/20261203000000_init.sql`), not the UI:

- Guests can only write through `submit_letter()`. They can never select from `letters`.
- The couple can select letters only when `opens_at <= now()` (RLS policy).
- Once a letter exists, `opens_at` can only move later (trigger).
- `plan` can't be changed by users (column grants). Only the Stripe webhook, using the service
  role, sets it to `keepsake`, and only after Stripe confirms the payment.
- Photos, voice and video live in a private bucket (50 MB per file). Guests can upload only to
  Keepsake events that haven't opened; couples can read them only after opening. Voice and video
  lengths are checked again in `submit_letter()`.

`supabase/tests/sealing_test.sql` checks 30 of these rules against a real Postgres.

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in your Supabase URL and anon key
npm run dev
```

The landing page and `/example` work without a database.

## Checks

```bash
npm run check      # typecheck, lint, unit tests, production build
npm run test:db    # migration + sealing tests (needs psql/createdb pointed at a local Postgres)
```

## Set up production

### 1. Supabase

1. Create a project at supabase.com.
2. Apply every file in `supabase/migrations/` **in filename order**, either with the CLI:
   ```bash
   npx supabase link --project-ref YOUR_REF
   npx supabase db push
   ```
   or by pasting each file into the SQL Editor and running it.
3. **Authentication → URL configuration:** set Site URL to `https://memorix.fun` and add
   `https://memorix.fun/**` to redirect URLs.
4. **Authentication → SMTP:** use Resend's SMTP so sign-in emails aren't rate-limited.

### 2. Stripe

1. Create a product "Memorix Keepsake" with a one-time price (e.g. £39). Copy the price ID.
2. Add a webhook endpoint:
   `https://YOUR_REF.supabase.co/functions/v1/stripe-webhook`
   with the events `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
   Copy the signing secret.

### 3. Edge functions

```bash
supabase secrets set \
  SITE_URL=https://memorix.fun \
  STRIPE_SECRET_KEY=sk_live_... \
  STRIPE_PRICE_ID=price_... \
  STRIPE_WEBHOOK_SECRET=whsec_... \
  RESEND_API_KEY=re_... \
  EMAIL_FROM="Memorix <letters@memorix.fun>" \
  CRON_SECRET=$(openssl rand -hex 32)

supabase functions deploy create-checkout
supabase functions deploy stripe-webhook --no-verify-jwt
supabase functions deploy open-letters --no-verify-jwt
```

### 4. Opening-day email (daily schedule)

In the SQL editor, enable `pg_cron` and `pg_net`, then schedule `open-letters` hourly:

```sql
select cron.schedule(
  'open-letters', '5 * * * *',
  $$ select net.http_post(
       url := 'https://YOUR_REF.supabase.co/functions/v1/open-letters',
       headers := jsonb_build_object('Authorization', 'Bearer YOUR_CRON_SECRET')
     ) $$
);
```

### 5. Frontend

Deploy to Vercel or Netlify with these environment variables:

```
VITE_SUPABASE_URL=https://YOUR_REF.supabase.co
VITE_SUPABASE_ANON_KEY=...
VITE_KEEPSAKE_PRICE=£39
```

Build command `npm run build`, output folder `dist`.

## Project layout

```
src/
  lib/             Supabase client, data access, dates, slugs, image resizing
  components/      Postmark, Seal, Envelope, GuestBook, QR code, layout
  components/event Couple's event page: sealed view, opened letters, settings
  pages/           Landing, sign in, dashboard, new event, event, table card, guest page, example
supabase/
  migrations/      Schema, row level security, functions, storage policies
  functions/       create-checkout, stripe-webhook, open-letters
  tests/           Sealing tests against a local Postgres
```

## Storage and cost

A 30-second video recorded on the page is about 10 MB; a one-minute voice message about 1 MB. A
wedding with 100 guests where a third leave a video uses roughly 0.4 GB. The Supabase free plan has
1 GB of storage in total, so move to Supabase Pro (100 GB included) before selling Keepsake to real
couples.

## Known limits

- Deleting a wedding removes its letters but leaves uploaded photo files in Storage. Clean these up
  from the dashboard if needed.
- Guest uploads are limited to 5 MB images and to paid events that haven't opened, but there is no
  per-guest rate limit. Add one (e.g. Cloudflare Turnstile) if spam appears.
