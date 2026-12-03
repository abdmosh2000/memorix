-- Memorix: wedding guest letters that stay sealed until the couple's chosen date.
--
-- The sealing rule lives in the database, not the UI:
--   * guests can only write letters through submit_letter(), never read them;
--   * the couple can read letters only once opens_at has passed;
--   * opens_at can never be moved earlier once a letter exists;
--   * the plan can only be changed by the Stripe webhook (service role).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.events (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null references auth.users (id) on delete cascade,
  slug               text not null unique
                       check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 4 and 60),
  couple_names       text not null check (char_length(btrim(couple_names)) between 2 and 80),
  event_date         date not null,
  opens_at           timestamptz not null,
  guest_note         text check (guest_note is null or char_length(guest_note) <= 400),
  cover_path         text,
  plan               text not null default 'free' check (plan in ('free', 'keepsake')),
  opened_notified_at timestamptz,
  created_at         timestamptz not null default now(),
  constraint opens_after_event check (opens_at > (event_date::timestamp at time zone 'UTC'))
);

create index events_owner_idx on public.events (owner_id);
create index events_due_idx on public.events (opens_at) where opened_notified_at is null;

create table public.letters (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  guest_name  text not null check (char_length(btrim(guest_name)) between 1 and 80),
  body        text not null check (char_length(btrim(body)) between 1 and 5000),
  photo_path  text,
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);

create index letters_event_idx on public.letters (event_id, created_at);

create table public.payments (
  stripe_session_id text primary key,
  event_id          uuid not null references public.events (id) on delete cascade,
  amount_total      integer,
  currency          text,
  created_at        timestamptz not null default now()
);

-- Free plan limit. Keep in sync with src/lib/plans.ts.
create or replace function public.free_letter_limit() returns integer
language sql immutable as $$ select 25 $$;

-- ---------------------------------------------------------------------------
-- Integrity triggers
-- ---------------------------------------------------------------------------

-- Owners may move the opening date later, but never earlier once letters exist,
-- and never into the past.
create or replace function public.guard_event_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.opens_at is distinct from old.opens_at then
    if new.opens_at <= now() then
      raise exception 'The opening date must be in the future' using errcode = '22023';
    end if;
    if new.opens_at < old.opens_at
       and exists (select 1 from public.letters l where l.event_id = old.id) then
      raise exception 'Letters are already sealed: the opening date can only move later'
        using errcode = '22023';
    end if;
  end if;
  if old.opens_at <= now() and new.opens_at is distinct from old.opens_at then
    raise exception 'This event has already opened' using errcode = '22023';
  end if;
  return new;
end $$;

create trigger events_guard_update
  before update on public.events
  for each row execute function public.guard_event_update();

create or replace function public.guard_event_insert() returns trigger
language plpgsql as $$
begin
  if new.opens_at <= now() then
    raise exception 'The opening date must be in the future' using errcode = '22023';
  end if;
  return new;
end $$;

create trigger events_guard_insert
  before insert on public.events
  for each row execute function public.guard_event_insert();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.events   enable row level security;
alter table public.letters  enable row level security;
alter table public.payments enable row level security;

-- Events: owners manage their own. Guests never touch the table directly.
create policy "owners read their events" on public.events
  for select to authenticated using (owner_id = auth.uid());

create policy "owners create events" on public.events
  for insert to authenticated with check (owner_id = auth.uid() and plan = 'free');

create policy "owners update their events" on public.events
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "owners delete their events" on public.events
  for delete to authenticated using (owner_id = auth.uid());

-- Column-level grants: owners cannot touch plan, owner_id, slug or notification state.
revoke all on public.events from anon, authenticated;
grant select, delete on public.events to authenticated;
grant insert (owner_id, slug, couple_names, event_date, opens_at, guest_note, cover_path)
  on public.events to authenticated;
grant update (couple_names, event_date, opens_at, guest_note, cover_path)
  on public.events to authenticated;

-- Letters: readable by the owner only after the opening date.
create policy "owners read opened letters" on public.letters
  for select to authenticated using (
    exists (
      select 1 from public.events e
      where e.id = letters.event_id
        and e.owner_id = auth.uid()
        and e.opens_at <= now()
    )
  );

create policy "owners hide opened letters" on public.letters
  for update to authenticated using (
    exists (
      select 1 from public.events e
      where e.id = letters.event_id
        and e.owner_id = auth.uid()
        and e.opens_at <= now()
    )
  );

revoke all on public.letters from anon, authenticated;
grant select on public.letters to authenticated;
grant update (hidden) on public.letters to authenticated;

-- Payments are written by the webhook only.
revoke all on public.payments from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Functions callable from the browser
-- ---------------------------------------------------------------------------

-- What a guest sees on the event page. No owner details, no letters.
create or replace function public.get_public_event(p_slug text)
returns table (
  id uuid,
  slug text,
  couple_names text,
  event_date date,
  opens_at timestamptz,
  guest_note text,
  cover_path text,
  photos_enabled boolean,
  accepting boolean
)
language sql stable security definer set search_path = public as $$
  select e.id, e.slug, e.couple_names, e.event_date, e.opens_at, e.guest_note, e.cover_path,
         e.plan = 'keepsake' as photos_enabled,
         e.opens_at > now()
           and (e.plan = 'keepsake'
                or (select count(*) from public.letters l where l.event_id = e.id) < public.free_letter_limit())
           as accepting
  from public.events e
  where e.slug = lower(p_slug)
$$;

-- Guests write a letter. Validates everything server-side.
create or replace function public.submit_letter(
  p_slug text,
  p_guest_name text,
  p_body text,
  p_photo_path text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_event public.events%rowtype;
  v_count integer;
  v_id uuid;
begin
  select * into v_event from public.events where slug = lower(p_slug) for update;
  if not found then
    raise exception 'This event does not exist' using errcode = 'P0002';
  end if;
  if v_event.opens_at <= now() then
    raise exception 'These letters have already been opened, so new ones can''t be added'
      using errcode = '22023';
  end if;

  if v_event.plan = 'free' then
    select count(*) into v_count from public.letters where event_id = v_event.id;
    if v_count >= public.free_letter_limit() then
      raise exception 'This event has reached its letter limit' using errcode = '22023';
    end if;
    if p_photo_path is not null then
      raise exception 'Photos are not enabled for this event' using errcode = '22023';
    end if;
  end if;

  if p_photo_path is not null and p_photo_path not like v_event.id::text || '/%' then
    raise exception 'Invalid photo' using errcode = '22023';
  end if;

  insert into public.letters (event_id, guest_name, body, photo_path)
  values (v_event.id, btrim(p_guest_name), btrim(p_body), p_photo_path)
  returning id into v_id;

  return v_id;
end $$;

-- Owners can see how many letters are waiting, without seeing them.
create or replace function public.sealed_letter_count(p_event_id uuid)
returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::integer
  from public.letters l
  join public.events e on e.id = l.event_id
  where l.event_id = p_event_id and e.owner_id = auth.uid()
$$;

-- Is a slug free? Lets the create form check before submitting.
create or replace function public.slug_available(p_slug text)
returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.events where slug = lower(p_slug))
$$;

revoke all on function public.get_public_event(text) from public, anon, authenticated;
revoke all on function public.submit_letter(text, text, text, text) from public, anon, authenticated;
revoke all on function public.sealed_letter_count(uuid) from public, anon, authenticated;
revoke all on function public.slug_available(text) from public, anon, authenticated;
revoke all on function public.guard_event_update() from public, anon, authenticated;
grant execute on function public.get_public_event(text) to anon, authenticated;
grant execute on function public.submit_letter(text, text, text, text) to anon, authenticated;
grant execute on function public.sealed_letter_count(uuid) to authenticated;
grant execute on function public.slug_available(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------
-- covers:  public bucket, files under <owner uid>/...
-- letters: private bucket, files under <event id>/...; guests may upload only
--          to keepsake events that haven't opened; owners may read once opened.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('covers',  'covers',  true,  5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('letters', 'letters', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create or replace function public.can_upload_letter_photo(p_name text)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.events e
    where e.id::text = split_part(p_name, '/', 1)
      and e.plan = 'keepsake'
      and e.opens_at > now()
  )
$$;

create or replace function public.can_read_letter_photo(p_name text)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.events e
    where e.id::text = split_part(p_name, '/', 1)
      and e.owner_id = auth.uid()
      and e.opens_at <= now()
  )
$$;

revoke all on function public.can_upload_letter_photo(text) from public, anon, authenticated;
revoke all on function public.can_read_letter_photo(text) from public, anon, authenticated;
grant execute on function public.can_upload_letter_photo(text) to anon, authenticated;
grant execute on function public.can_read_letter_photo(text) to authenticated;

create policy "guests upload letter photos" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'letters' and public.can_upload_letter_photo(name));

create policy "owners read opened letter photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'letters' and public.can_read_letter_photo(name));

create policy "owners upload covers" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'covers' and split_part(name, '/', 1) = auth.uid()::text);

create policy "owners replace covers" on storage.objects
  for update to authenticated
  using (bucket_id = 'covers' and split_part(name, '/', 1) = auth.uid()::text);

create policy "owners delete covers" on storage.objects
  for delete to authenticated
  using (bucket_id = 'covers' and split_part(name, '/', 1) = auth.uid()::text);

revoke all on function public.guard_event_insert() from public, anon, authenticated;
revoke all on function public.free_letter_limit() from anon, authenticated;
grant execute on function public.free_letter_limit() to anon, authenticated;
