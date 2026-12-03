// Runs on a schedule (see README). Emails each couple when their letters open.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { requireEnv } from '../_shared/cors.ts';

const admin = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false },
});

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );
}

Deno.serve(async (req) => {
  // Only the scheduler, which knows CRON_SECRET, may trigger this.
  const auth = req.headers.get('Authorization') ?? '';
  if (auth !== `Bearer ${requireEnv('CRON_SECRET')}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const siteUrl = requireEnv('SITE_URL').replace(/\/$/, '');
  const from = requireEnv('EMAIL_FROM');
  const resendKey = requireEnv('RESEND_API_KEY');

  const { data: due, error } = await admin
    .from('events')
    .select('id, owner_id, couple_names')
    .lte('opens_at', new Date().toISOString())
    .is('opened_notified_at', null)
    .limit(100);
  if (error) return new Response(error.message, { status: 500 });

  let sent = 0;
  for (const event of due ?? []) {
    const { data: owner } = await admin.auth.admin.getUserById(event.owner_id);
    const email = owner?.user?.email;
    if (email) {
      const link = `${siteUrl}/events/${event.id}`;
      const names = escapeHtml(event.couple_names);
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to: email,
          subject: 'Your wedding letters are open',
          html: `<p>${names},</p>
<p>The letters your guests wrote on your wedding day are open now.</p>
<p><a href="${link}">Read your letters</a></p>
<p>Memorix</p>`,
        }),
      });
      if (!res.ok) {
        console.error('Resend failed for', event.id, await res.text());
        continue; // Leave unmarked so the next run retries.
      }
      sent += 1;
    }
    await admin
      .from('events')
      .update({ opened_notified_at: new Date().toISOString() })
      .eq('id', event.id);
  }

  return new Response(JSON.stringify({ checked: due?.length ?? 0, sent }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
