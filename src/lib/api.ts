import { supabase } from './supabase';
import type { Plan } from './plans';
import { baseType, extensionFor, type MediaKind } from './media';

export interface EventRow {
  id: string;
  owner_id: string;
  slug: string;
  couple_names: string;
  event_date: string;
  opens_at: string;
  guest_note: string | null;
  cover_path: string | null;
  plan: Plan;
  created_at: string;
}

export interface PublicEvent {
  id: string;
  slug: string;
  couple_names: string;
  event_date: string;
  opens_at: string;
  guest_note: string | null;
  cover_path: string | null;
  media_enabled: boolean;
  accepting: boolean;
}

export interface Letter {
  id: string;
  event_id: string;
  guest_name: string;
  body: string;
  media_path: string | null;
  media_kind: MediaKind | null;
  media_seconds: number | null;
  hidden: boolean;
  created_at: string;
}

const EVENT_COLUMNS =
  'id, owner_id, slug, couple_names, event_date, opens_at, guest_note, cover_path, plan, created_at';

/** Turns a Supabase/Postgres error into a sentence a person can act on. */
export function friendlyError(error: unknown): string {
  const message =
    typeof error === 'object' && error && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error);
  if (/duplicate key.*slug/i.test(message)) return 'That link is already taken. Try another.';
  if (/Failed to fetch|NetworkError/i.test(message)) {
    return 'No connection. Check your internet and try again.';
  }
  if (/JWT|not authenticated/i.test(message)) return 'Your session has ended. Sign in again.';
  return message || 'Something went wrong. Try again.';
}

export function guestLink(slug: string): string {
  return `${window.location.origin}/w/${slug}`;
}

export function coverUrl(path: string | null): string | null {
  if (!path) return null;
  return supabase.storage.from('covers').getPublicUrl(path).data.publicUrl;
}

export async function listMyEvents(): Promise<EventRow[]> {
  const { data, error } = await supabase
    .from('events')
    .select(EVENT_COLUMNS)
    .order('event_date', { ascending: false });
  if (error) throw error;
  return data as EventRow[];
}

export async function getMyEvent(id: string): Promise<EventRow | null> {
  const { data, error } = await supabase.from('events').select(EVENT_COLUMNS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as EventRow | null;
}

export interface NewEventInput {
  owner_id: string;
  slug: string;
  couple_names: string;
  event_date: string;
  opens_at: string;
  guest_note: string | null;
}

export async function createEvent(input: NewEventInput): Promise<EventRow> {
  const { data, error } = await supabase.from('events').insert(input).select(EVENT_COLUMNS).single();
  if (error) throw error;
  return data as EventRow;
}

export type EventPatch = Partial<
  Pick<EventRow, 'couple_names' | 'event_date' | 'opens_at' | 'guest_note' | 'cover_path'>
>;

export async function updateEvent(id: string, patch: EventPatch): Promise<EventRow> {
  const { data, error } = await supabase
    .from('events')
    .update(patch)
    .eq('id', id)
    .select(EVENT_COLUMNS)
    .single();
  if (error) throw error;
  return data as EventRow;
}

export async function slugAvailable(slug: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('slug_available', { p_slug: slug });
  if (error) throw error;
  return Boolean(data);
}

export async function sealedLetterCount(eventId: string): Promise<number> {
  const { data, error } = await supabase.rpc('sealed_letter_count', { p_event_id: eventId });
  if (error) throw error;
  return Number(data ?? 0);
}

export async function listLetters(eventId: string): Promise<Letter[]> {
  const { data, error } = await supabase
    .from('letters')
    .select('id, event_id, guest_name, body, media_path, media_kind, media_seconds, hidden, created_at')
    .eq('event_id', eventId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data as Letter[];
}

export async function setLetterHidden(id: string, hidden: boolean): Promise<void> {
  const { error } = await supabase.from('letters').update({ hidden }).eq('id', id);
  if (error) throw error;
}

/** Signed URLs for opened letter photos, voice and video, keyed by storage path. */
export async function letterMediaUrls(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await supabase.storage.from('letters').createSignedUrls(paths, 60 * 60);
  if (error) throw error;
  const out: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  }
  return out;
}

export async function getPublicEvent(slug: string): Promise<PublicEvent | null> {
  const { data, error } = await supabase.rpc('get_public_event', { p_slug: slug });
  if (error) throw error;
  const rows = data as PublicEvent[] | null;
  return rows?.[0] ?? null;
}

/** Uploads a guest's photo, voice message or video. Returns its storage path. */
export async function uploadLetterMedia(eventId: string, file: Blob): Promise<string> {
  const contentType = baseType(file.type) || 'application/octet-stream';
  const path = `${eventId}/${crypto.randomUUID()}.${extensionFor(contentType)}`;
  // Re-wrap so the upload carries the bare type ("audio/webm", not "audio/webm;codecs=opus").
  const body = new Blob([file], { type: contentType });
  const { error } = await supabase.storage
    .from('letters')
    .upload(path, body, { contentType, upsert: false, cacheControl: '31536000' });
  if (error) throw error;
  return path;
}

export async function submitLetter(input: {
  slug: string;
  guestName: string;
  body: string;
  media: { path: string; kind: MediaKind; seconds: number | null } | null;
}): Promise<void> {
  const { error } = await supabase.rpc('submit_letter', {
    p_slug: input.slug,
    p_guest_name: input.guestName,
    p_body: input.body,
    p_media_path: input.media?.path ?? null,
    p_media_kind: input.media?.kind ?? null,
    p_media_seconds: input.media?.seconds != null ? Math.round(input.media.seconds * 10) / 10 : null,
  });
  if (error) throw error;
}

export async function uploadCover(ownerId: string, photo: Blob): Promise<string> {
  const path = `${ownerId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from('covers')
    .upload(path, photo, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

export async function startCheckout(eventId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ url?: string; error?: string }>(
    'create-checkout',
    { body: { eventId } },
  );
  if (error) throw error;
  if (!data?.url) throw new Error(data?.error ?? 'Could not start checkout');
  return data.url;
}
