// Receives Stripe events. Verifies the signature, then upgrades the event.
// Deploy with --no-verify-jwt: Stripe does not send a Supabase JWT.
import Stripe from 'npm:stripe@17';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { requireEnv } from '../_shared/cors.ts';

const stripe = new Stripe(requireEnv('STRIPE_SECRET_KEY'));
const cryptoProvider = Stripe.createSubtleCryptoProvider();

const admin = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false },
});

Deno.serve(async (req) => {
  const signature = req.headers.get('Stripe-Signature');
  if (!signature) return new Response('Missing signature', { status: 400 });

  const payload = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      payload,
      signature,
      requireEnv('STRIPE_WEBHOOK_SECRET'),
      undefined,
      cryptoProvider,
    );
  } catch (err) {
    console.error('Bad webhook signature', err);
    return new Response('Invalid signature', { status: 400 });
  }

  if (
    event.type === 'checkout.session.completed' ||
    event.type === 'checkout.session.async_payment_succeeded'
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    const eventId = session.metadata?.event_id;

    if (session.payment_status !== 'paid' || !eventId) {
      return new Response('Ignored', { status: 200 });
    }

    // Idempotent: the primary key on stripe_session_id stops double processing.
    const { error: paymentError } = await admin.from('payments').upsert(
      {
        stripe_session_id: session.id,
        event_id: eventId,
        amount_total: session.amount_total,
        currency: session.currency,
      },
      { onConflict: 'stripe_session_id', ignoreDuplicates: true },
    );
    if (paymentError) {
      console.error('Could not record payment', paymentError);
      return new Response('Retry', { status: 500 });
    }

    const { error: upgradeError } = await admin
      .from('events')
      .update({ plan: 'keepsake' })
      .eq('id', eventId);
    if (upgradeError) {
      console.error('Could not upgrade event', upgradeError);
      return new Response('Retry', { status: 500 });
    }
  }

  return new Response('ok', { status: 200 });
});
