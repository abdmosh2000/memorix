-- Behaviour tests for the sealing rules. Every check raises on failure.
\set ON_ERROR_STOP on
set client_min_messages = notice;

insert into auth.users values
  ('11111111-1111-1111-1111-111111111111', 'couple@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'stranger@example.com');

-- Helper to assert that a statement fails.
create or replace function pg_temp.expect_error(p_sql text, p_label text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    raise notice 'ok  - % (%)', p_label, sqlerrm;
    return;
  end;
  raise exception 'FAIL - % should have been rejected', p_label;
end $$;
grant execute on function pg_temp.expect_error(text, text) to anon, authenticated;

-- ---------------------------------------------------------------- couple
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);

insert into public.events (owner_id, slug, couple_names, event_date, opens_at)
values ('11111111-1111-1111-1111-111111111111', 'sara-and-omar', 'Sara & Omar',
        current_date, now() + interval '1 year');

select pg_temp.expect_error(
  $q$insert into public.events (owner_id, slug, couple_names, event_date, opens_at, plan)
     values ('11111111-1111-1111-1111-111111111111', 'free-upgrade', 'X & Y', current_date,
             now() + interval '1 year', 'keepsake')$q$,
  'couple cannot create a paid event');

select pg_temp.expect_error(
  $q$insert into public.events (owner_id, slug, couple_names, event_date, opens_at)
     values ('22222222-2222-2222-2222-222222222222', 'someone-else', 'X & Y', current_date,
             now() + interval '1 year')$q$,
  'couple cannot create an event for someone else');

select pg_temp.expect_error(
  $q$update public.events set plan = 'keepsake' where slug = 'sara-and-omar'$q$,
  'couple cannot upgrade themselves');

-- ---------------------------------------------------------------- guests
reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);

do $$
declare r record;
begin
  select * into r from public.get_public_event('Sara-And-Omar');
  if r.couple_names <> 'Sara & Omar' or not r.accepting or r.media_enabled then
    raise exception 'FAIL - public event shape wrong: %', r;
  end if;
  raise notice 'ok  - guests can see the public event page';
end $$;

select public.submit_letter('sara-and-omar', 'Aunt Mona', 'Be kind to each other.');

select pg_temp.expect_error($q$select * from public.letters$q$, 'guests cannot read letters');
select pg_temp.expect_error($q$select * from public.events$q$, 'guests cannot read events table');
select pg_temp.expect_error(
  $q$insert into public.letters (event_id, guest_name, body)
     select id, 'x', 'y' from public.get_public_event('sara-and-omar')$q$,
  'guests cannot insert letters directly');
select pg_temp.expect_error(
  $q$select public.submit_letter('sara-and-omar', 'Cousin', 'hi',
       (select id::text || '/v.webm' from public.get_public_event('sara-and-omar')), 'voice', 10)$q$,
  'free events reject voice, video and photos');
select pg_temp.expect_error(
  $q$select public.submit_letter('sara-and-omar', 'Cousin', '   ')$q$,
  'an empty letter with no attachment is rejected');
select pg_temp.expect_error(
  $q$select public.submit_letter('sara-and-omar', '   ', 'hi')$q$,
  'blank guest name is rejected');
select pg_temp.expect_error(
  $q$select public.submit_letter('no-such-wedding', 'A', 'hi')$q$,
  'unknown event is rejected');
select pg_temp.expect_error(
  $q$insert into storage.objects (bucket_id, name)
     select 'letters', id::text || '/a.jpg' from public.get_public_event('sara-and-omar')$q$,
  'guests cannot upload photos to a free event');

-- Fill to the free limit.
select public.submit_letter('sara-and-omar', 'Guest ' || g, 'Congratulations!')
from generate_series(2, 25) g;

do $$
begin
  if (select accepting from public.get_public_event('sara-and-omar')) then
    raise exception 'FAIL - full free event still accepting';
  end if;
  raise notice 'ok  - full free event stops accepting';
end $$;
select pg_temp.expect_error(
  $q$select public.submit_letter('sara-and-omar', 'Guest 26', 'one too many')$q$,
  'free limit of 25 is enforced');

-- ---------------------------------------------------------------- couple, still sealed
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);

do $$
begin
  if (select count(*) from public.letters) <> 0 then
    raise exception 'FAIL - couple can read sealed letters';
  end if;
  if public.sealed_letter_count((select id from public.events where slug = 'sara-and-omar')) <> 25 then
    raise exception 'FAIL - sealed count wrong';
  end if;
  raise notice 'ok  - couple sees 25 sealed letters but cannot read them';
end $$;

select pg_temp.expect_error(
  $q$update public.events set opens_at = now() + interval '1 day' where slug = 'sara-and-omar'$q$,
  'couple cannot pull the opening date earlier once letters exist');

update public.events set opens_at = opens_at + interval '1 day' where slug = 'sara-and-omar';
do $$ begin raise notice 'ok  - couple can move the opening date later'; end $$;

-- ---------------------------------------------------------------- stranger
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$
begin
  if exists (select 1 from public.events) then
    raise exception 'FAIL - stranger sees another couple''s event';
  end if;
  if public.sealed_letter_count((select id from public.get_public_event('sara-and-omar'))) <> 0 then
    raise exception 'FAIL - stranger sees letter count';
  end if;
  raise notice 'ok  - strangers see nothing';
end $$;

-- ---------------------------------------------------------------- webhook upgrades
reset role;
set role service_role;
insert into public.payments (stripe_session_id, event_id, amount_total, currency)
select 'cs_test_1', id, 3900, 'gbp' from public.events where slug = 'sara-and-omar';
update public.events set plan = 'keepsake' where slug = 'sara-and-omar';
do $$ begin raise notice 'ok  - webhook role can record payments and upgrade events'; end $$;

reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
insert into storage.objects (bucket_id, name)
select 'letters', id::text || '/photo.jpg' from public.get_public_event('sara-and-omar');
select public.submit_letter('sara-and-omar', 'Guest 26', 'Now unlimited, with a photo',
  (select id::text || '/photo.jpg' from public.get_public_event('sara-and-omar')), 'photo');
select public.submit_letter('sara-and-omar', 'Uncle Sami', '',
  (select id::text || '/voice.webm' from public.get_public_event('sara-and-omar')), 'voice', 58.4);
select public.submit_letter('sara-and-omar', 'Dina', 'Watch this!',
  (select id::text || '/clip.mp4' from public.get_public_event('sara-and-omar')), 'video', 29.9);
do $$ begin raise notice 'ok  - keepsake events accept photo, voice and video and go past 25'; end $$;
do $$ begin
  if (select media_enabled from public.get_public_event('sara-and-omar')) is not true then
    raise exception 'FAIL - keepsake should report media_enabled';
  end if;
end $$;
select pg_temp.expect_error(
  $q$select public.submit_letter('sara-and-omar', 'Sneaky', 'hi', 'other-event/photo.jpg', 'photo')$q$,
  'attachment path must belong to this event');
select pg_temp.expect_error(
  $q$select public.submit_letter('sara-and-omar', 'Long', '',
       (select id::text || '/long.webm' from public.get_public_event('sara-and-omar')), 'voice', 95)$q$,
  'voice messages over 60 seconds are rejected');
select pg_temp.expect_error(
  $q$select public.submit_letter('sara-and-omar', 'Long', '',
       (select id::text || '/long.mp4' from public.get_public_event('sara-and-omar')), 'video', 45)$q$,
  'videos over 30 seconds are rejected');
select pg_temp.expect_error(
  $q$select public.submit_letter('sara-and-omar', 'Odd', 'hi',
       (select id::text || '/x.bin' from public.get_public_event('sara-and-omar')), 'hologram')$q$,
  'unknown attachment kinds are rejected');
select pg_temp.expect_error(
  $q$select public.submit_letter('sara-and-omar', 'Odd', 'hi',
       (select id::text || '/x.jpg' from public.get_public_event('sara-and-omar')))$q$,
  'an attachment needs a kind');

-- ---------------------------------------------------------------- opening day
reset role;
-- Simulate the date arriving (bypassing the trigger as an admin would not normally do).
alter table public.events disable trigger events_guard_update;
update public.events set opens_at = now() - interval '1 minute', event_date = current_date - 400
where slug = 'sara-and-omar';
alter table public.events enable trigger events_guard_update;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
do $$
begin
  if (select count(*) from public.letters) <> 28 then
    raise exception 'FAIL - couple cannot read opened letters';
  end if;
  if (select count(*) from public.letters where media_kind in ('voice', 'video')) <> 2 then
    raise exception 'FAIL - voice and video letters missing';
  end if;
  raise notice 'ok  - couple reads all 28 letters, including voice and video, once opened';
end $$;
do $$
begin
  if (select count(*) from storage.objects where bucket_id = 'letters') <> 1 then
    raise exception 'FAIL - couple cannot read opened photos';
  end if;
  raise notice 'ok  - couple can read opened photos';
end $$;
update public.letters set hidden = true where guest_name = 'Guest 2';
select pg_temp.expect_error(
  $q$update public.letters set body = 'edited' where guest_name = 'Guest 3'$q$,
  'couple cannot rewrite a guest''s letter');
select pg_temp.expect_error(
  $q$update public.events set opens_at = now() + interval '1 year' where slug = 'sara-and-omar'$q$,
  'opened events cannot be re-sealed');

reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.expect_error(
  $q$select public.submit_letter('sara-and-omar', 'Late', 'too late')$q$,
  'no new letters after opening');

reset role;
do $$ begin raise notice 'ALL SEALING TESTS PASSED'; end $$;
