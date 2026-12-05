/** Keep in sync with max_voice_seconds() / max_video_seconds() in the migrations. */
export const MAX_VOICE_SECONDS = 60;
export const MAX_VIDEO_SECONDS = 30;
/** Storage bucket limit is 50 MB; leave headroom. */
export const MAX_UPLOAD_BYTES = 48 * 1024 * 1024;

export type MediaKind = 'photo' | 'voice' | 'video';

export interface MediaAttachment {
  kind: MediaKind;
  blob: Blob;
  /** Seconds, for voice and video. */
  seconds: number | null;
}

const VOICE_TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];
const VIDEO_TYPES = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/mp4', 'video/webm'];

/** The best recording format this browser supports, or undefined to let it choose. */
export function pickRecorderType(kind: 'voice' | 'video'): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const list = kind === 'voice' ? VOICE_TYPES : VIDEO_TYPES;
  return list.find((t) => MediaRecorder.isTypeSupported(t));
}

export function canRecord(): boolean {
  return typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
}

/** "audio/webm;codecs=opus" -> "audio/webm" (Storage matches on the bare type). */
export function baseType(mime: string): string {
  return mime.split(';')[0]?.trim().toLowerCase() ?? '';
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/aac': 'aac',
  'video/webm': 'webm',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
};

export function extensionFor(mime: string): string {
  return EXTENSIONS[baseType(mime)] ?? 'bin';
}

export function isAllowedType(mime: string): boolean {
  return baseType(mime) in EXTENSIONS;
}

/** 75 -> "1:15" */
export function formatSeconds(total: number): string {
  const s = Math.max(0, Math.round(total));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Reads the duration of an audio or video file. Some recorders report Infinity until seeked. */
export function readDuration(blob: Blob, kind: 'voice' | 'video'): Promise<number> {
  return new Promise((resolve, reject) => {
    const el = document.createElement(kind === 'voice' ? 'audio' : 'video');
    const url = URL.createObjectURL(blob);
    const done = (value: number | Error) => {
      URL.revokeObjectURL(url);
      el.removeAttribute('src');
      if (value instanceof Error) reject(value);
      else resolve(value);
    };
    el.preload = 'metadata';
    el.onloadedmetadata = () => {
      if (Number.isFinite(el.duration)) return done(el.duration);
      // Chrome's webm recordings: seek far ahead to make it compute the length.
      el.ontimeupdate = () => {
        el.ontimeupdate = null;
        done(Number.isFinite(el.duration) ? el.duration : 0);
      };
      el.currentTime = 1e7;
    };
    el.onerror = () => done(new Error('Could not read this file'));
    el.src = url;
  });
}
