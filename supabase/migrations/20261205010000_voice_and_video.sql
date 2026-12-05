-- Keepsake guests can attach one photo, voice message (60s) or video (30s)
-- to their letter. A letter with media may have no written text.

-- ---------------------------------------------------------------------------
-- letters: photo_path becomes a general media attachment
-- ---------------------------------------------------------------------------

alter table public.letters rename column photo_path to media_path;
alter table public.letters
  add column media_kind text check (media_kind in ('photo', 'voice', 'video')),
  add column media_seconds numeric(5, 1) check (media_seconds is null or media_seconds between 0 and 600);

update public.letters set media_kind = 'photo' where media_path is not null and media_kind is null;

alter table public.letters drop constraint if exists letters_body_check;
alter table public.letters
  add constraint letters_body_length check (char_length(body) <= 5000),
  add constraint letters_has_content check (char_length(btrim(body)) > 0 or media_path is not null),
  add constraint letters_media_pair check ((media_path is null) = (media_kind is null));

-- Limits. Keep in sync with src/lib/media.ts.
create or replace function public.max_voice_seconds() returns integer
language sql immutable as $$ select 60 $$;
create or replace function public.max_video_seconds() returns integer
language sql immutable as $$ select 30 $$;

-- ---------------------------------------------------------------------------
-- get_public_event: photos_enabled -> media_enabled
-- ---------------------------------------------------------------------------

drop function if exists public.get_public_event(text);
create function public.get_public_event(p_slug text)
returns table (
  id uuid,
  slug text,
  couple_names text,
  event_date date,
  opens_at timestamptz,
  guest_note text,
  cover_path text,
  media_enabled boolean,
  accepting boolean
)
language sql stable security definer set search_path = public as $$
  select e.id, e.slug, e.couple_names, e.event_date, e.opens_at, e.guest_note, e.cover_path,
         e.plan = 'keepsake' as media_enabled,
         e.opens_at > now()
           and (e.plan = 'keepsake'
                or (select count(*) from public.letters l where l.event_id = e.id) < public.free_letter_limit())
           as accepting
  from public.events e
  where e.slug = lower(p_slug)
$$;

-- ---------------------------------------------------------------------------
-- submit_letter: accepts one optional attachment
-- ---------------------------------------------------------------------------

drop function if exists public.submit_letter(text, text, text, text);
create function public.submit_letter(
  p_slug text,
  p_guest_name text,
  p_body text,
  p_media_path text default null,
  p_media_kind text default null,
  p_media_seconds numeric default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_event public.events%rowtype;
  v_count integer;
  v_id uuid;
  v_body text := btrim(coalesce(p_body, ''));
begin
  select * into v_event from public.events where slug = lower(p_slug) for update;
  if not found then
    raise exception 'This event does not exist' using errcode = 'P0002';
  end if;
  if v_event.opens_at <= now() then
    raise exception 'These letters have already been opened, so new ones can''t be added'
      using errcode = '22023';
  end if;

  if (p_media_path is null) <> (p_media_kind is null) then
    raise exception 'Invalid attachment' using errcode = '22023';
  end if;
  if v_body = '' and p_media_path is null then
    raise exception 'Write a few words or add a message before sealing' using errcode = '22023';
  end if;

  if v_event.plan = 'free' then
    select count(*) into v_count from public.letters where event_id = v_event.id;
    if v_count >= public.free_letter_limit() then
      raise exception 'This event has reached its letter limit' using errcode = '22023';
    end if;
    if p_media_path is not null then
      raise exception 'Photos, voice and video are not enabled for this event' using errcode = '22023';
    end if;
  end if;

  if p_media_path is not null then
    if p_media_path not like v_event.id::text || '/%' then
      raise exception 'Invalid attachment' using errcode = '22023';
    end if;
    if p_media_kind not in ('photo', 'voice', 'video') then
      raise exception 'Invalid attachment' using errcode = '22023';
    end if;
    -- Allow a little slack for encoder rounding.
    if p_media_kind = 'voice' and coalesce(p_media_seconds, 0) > public.max_voice_seconds() + 2 then
      raise exception 'Voice messages can be up to % seconds', public.max_voice_seconds() using errcode = '22023';
    end if;
    if p_media_kind = 'video' and coalesce(p_media_seconds, 0) > public.max_video_seconds() + 2 then
      raise exception 'Videos can be up to % seconds', public.max_video_seconds() using errcode = '22023';
    end if;
  end if;

  insert into public.letters (event_id, guest_name, body, media_path, media_kind, media_seconds)
  values (v_event.id, btrim(p_guest_name), v_body, p_media_path,
          p_media_kind, case when p_media_kind = 'photo' then null else p_media_seconds end)
  returning id into v_id;

  return v_id;
end $$;

revoke all on function public.get_public_event(text) from public, anon, authenticated;
revoke all on function public.submit_letter(text, text, text, text, text, numeric) from public, anon, authenticated;
grant execute on function public.get_public_event(text) to anon, authenticated;
grant execute on function public.submit_letter(text, text, text, text, text, numeric) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage: letters bucket takes audio and video, up to 50 MB per file
-- ---------------------------------------------------------------------------

update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp',
      'audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/aac', 'audio/x-m4a',
      'video/webm', 'video/mp4', 'video/quicktime'
    ]
where id = 'letters';
