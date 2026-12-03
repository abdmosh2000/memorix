// Starts a Stripe Checkout session that upgrades one event to Keepsake.
// The plan is NOT changed here: only the verified webhook does that.
import Stripe from 'npm:stripe@17';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, json, requireEnv } from '../_shared/cors.ts';

const stripe = new Stripe(requireEnv('STRIPE_SECRET_KEY'));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Sign in to upgrade this event' }, 401);

    // Query as the signed-in user so row level security proves ownership.
    const supabase = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_ANON_KEY'), {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) return json({ error: 'Sign in to upgrade this event' }, 401);

    const { eventId } = (await req.json()) as { eventId?: string };
    if (!eventId) return json({ error: 'Missing eventId' }, 400);

    const { data: event, error } = await supabase
      .from('events')
      .select('id, slug, couple_names, plan, opens_at')
      .eq('id', eventId)
      .maybeSingle();

    if (error) throw error;
    if (!event) return json({ error: 'Event not found' }, 404);
    if (event.plan === 'keepsake') return json({ error: 'This event is already a Keepsake' }, 409);
    if (new Date(event.opens_at) <= new Date()) {
      return json({ error: 'This event has already opened' }, 409);
    }

    const siteUrl = requireEnv('SITE_URL').replace(/\/$/, '');
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ price: requireEnv('STRIPE_PRICE_ID'), quantity: 1 }],
      customer_email: userData.user.email,
      client_reference_id: event.id,
      metadata: { event_id: event.id },
      payment_intent_data: { metadata: { event_id: event.id } },
      success_url: `${siteUrl}/events/${event.id}?upgraded=1`,
      cancel_url: `${siteUrl}/events/${event.id}`,
    });

    return json({ url: session.url });
  } catch (err) {
    console.error('create-checkout failed', err);
    return json({ error: 'Could not start checkout. Try again in a minute.' }, 500);
  }
});
