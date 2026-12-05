import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  MAX_UPLOAD_BYTES,
  MAX_VIDEO_SECONDS,
  MAX_VOICE_SECONDS,
  canRecord,
  formatSeconds,
  readDuration,
  type MediaAttachment,
  type MediaKind,
} from '../lib/media';
import { useRecorder } from '../lib/useRecorder';

/** An object URL for a blob that is revoked when the blob changes or the component unmounts. */
function useObjectUrl(blob: Blob | null | undefined): string | null {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  return url;
}

const fileButton =
  'text-step--1 file:mr-4 file:rounded-full file:border-[1.5px] file:border-ink file:bg-transparent file:px-4 file:py-2 file:font-semibold file:text-ink';

const KINDS: { kind: MediaKind; label: string; icon: string }[] = [
  {
    kind: 'photo',
    label: 'Photo',
    icon: 'M4 8h3l2-3h6l2 3h3v11H4Z M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  },
  {
    kind: 'voice',
    label: 'Voice message',
    icon: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Z M6 11a6 6 0 0 0 12 0 M12 17v4',
  },
  {
    kind: 'video',
    label: 'Video',
    icon: 'M3 7h12v10H3Z M15 11l6-3.5v9L15 13',
  },
];

export function Attachment({
  value,
  onChange,
  disabled,
}: {
  value: MediaAttachment | null;
  onChange: (value: MediaAttachment | null) => void;
  disabled?: boolean;
}) {
  const [kind, setKind] = useState<MediaKind | null>(value?.kind ?? null);

  function choose(next: MediaKind) {
    if (next === kind) return;
    onChange(null);
    setKind(next);
  }

  return (
    <fieldset className="mt-6" disabled={disabled}>
      <legend className="field-label">
        Add a photo, voice message or video <span className="font-normal text-ink-soft">(optional)</span>
      </legend>
      <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Attachment type">
        {KINDS.map((k) => {
          const active = kind === k.kind;
          return (
            <button
              key={k.kind}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => choose(k.kind)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] px-4 font-semibold transition-colors ${
                active ? 'border-ink bg-ink text-card' : 'border-rule bg-card text-ink hover:border-ink'
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <path d={k.icon} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              </svg>
              {k.label}
            </button>
          );
        })}
      </div>

      {kind && (
        <div className="mt-4 rounded-md border-[1.5px] border-dashed border-rule p-4 md:p-5">
          {kind === 'photo' && <PhotoPicker value={value} onChange={onChange} />}
          {kind === 'voice' && <MediaRecorderPanel key="voice" kind="voice" value={value} onChange={onChange} />}
          {kind === 'video' && <MediaRecorderPanel key="video" kind="video" value={value} onChange={onChange} />}
          <button
            type="button"
            className="btn-quiet mt-3 text-step--1"
            onClick={() => {
              onChange(null);
              setKind(null);
            }}
          >
            {value ? 'Remove' : 'Cancel'}
          </button>
        </div>
      )}
    </fieldset>
  );
}

function PhotoPicker({
  value,
  onChange,
}: {
  value: MediaAttachment | null;
  onChange: (value: MediaAttachment | null) => void;
}) {
  const preview = useObjectUrl(value?.kind === 'photo' ? value.blob : null);
  return (
    <div className="grid gap-3">
      {preview && <img src={preview} alt="Your photo" className="max-h-72 w-auto rounded-sm object-contain" />}
      <input
        type="file"
        accept="image/*"
        className={fileButton}
        aria-label="Choose a photo"
        onChange={(e) => {
          const file = e.target.files?.[0];
          onChange(file ? { kind: 'photo', blob: file, seconds: null } : null);
        }}
      />
    </div>
  );
}

function MediaRecorderPanel({
  kind,
  value,
  onChange,
}: {
  kind: 'voice' | 'video';
  value: MediaAttachment | null;
  onChange: (value: MediaAttachment | null) => void;
}) {
  const max = kind === 'voice' ? MAX_VOICE_SECONDS : MAX_VIDEO_SECONDS;
  const rec = useRecorder(kind, max);
  const [fileError, setFileError] = useState<string | null>(null);
  const liveRef = useRef<HTMLVideoElement>(null);
  const preview = useObjectUrl(value?.kind === kind ? value.blob : null);
  const recordingSupported = canRecord();

  // Hand finished recordings to the form.
  useEffect(() => {
    if (rec.result) onChange({ kind, blob: rec.result.blob, seconds: rec.result.seconds });
  }, [rec.result, kind, onChange]);

  // Live camera preview while recording a video.
  useEffect(() => {
    if (liveRef.current) liveRef.current.srcObject = rec.stream;
  }, [rec.stream]);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    setFileError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setFileError(
        kind === 'video'
          ? 'That video is too large. Record one here instead, it keeps the file small.'
          : 'That file is too large. Record your message here instead.',
      );
      return;
    }
    try {
      const seconds = await readDuration(file, kind);
      if (seconds > max + 0.5) {
        setFileError(`That one is ${formatSeconds(seconds)} long. Keep it to ${formatSeconds(max)} or less.`);
        return;
      }
      onChange({ kind, blob: file, seconds });
    } catch {
      setFileError('This file can’t be played here. Try recording instead.');
    }
  }

  function again() {
    onChange(null);
    rec.reset();
  }

  const noun = kind === 'voice' ? 'voice message' : 'video';
  const accept = kind === 'voice' ? 'audio/*' : 'video/*';

  // A finished recording or chosen file.
  if (value?.kind === kind && preview) {
    return (
      <div className="grid gap-3">
        {kind === 'voice' ? (
          <audio controls src={preview} className="w-full" />
        ) : (
          <video controls playsInline src={preview} className="max-h-80 w-full rounded-sm bg-ink" />
        )}
        <p className="text-step--1 text-ink-soft">
          {value.seconds ? `${formatSeconds(value.seconds)} long. ` : ''}It will be sealed with your letter.
        </p>
        <div>
          <button type="button" className="btn btn-line !min-h-10 !py-2" onClick={again}>
            Record again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {kind === 'video' && (rec.status === 'ready' || rec.status === 'recording') && (
        <video
          ref={liveRef}
          autoPlay
          muted
          playsInline
          className="aspect-video w-full rounded-sm bg-ink object-cover [transform:scaleX(-1)]"
        />
      )}

      {rec.status === 'recording' ? (
        <div className="grid gap-3" aria-live="polite">
          <div className="flex items-center gap-3">
            <span className="h-3 w-3 animate-pulse rounded-full bg-wax motion-reduce:animate-none" aria-hidden="true" />
            <span className="font-semibold tabular-nums">
              {formatSeconds(rec.elapsed)} / {formatSeconds(max)}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-paper-deep" aria-hidden="true">
            <div className="h-full bg-wax" style={{ width: `${Math.min(100, (rec.elapsed / max) * 100)}%` }} />
          </div>
          <div>
            <button type="button" className="btn btn-ink !min-h-10 !py-2" onClick={rec.stop}>
              Stop recording
            </button>
          </div>
        </div>
      ) : recordingSupported && rec.status !== 'denied' ? (
        <div className="flex flex-wrap items-center gap-4">
          {kind === 'video' && rec.status !== 'ready' ? (
            <button type="button" className="btn btn-wax !min-h-10 !py-2" onClick={() => void rec.prepare()}>
              {rec.status === 'asking' ? 'Opening camera…' : 'Turn on camera'}
            </button>
          ) : (
            <button type="button" className="btn btn-wax !min-h-10 !py-2" onClick={() => void rec.start()}>
              {rec.status === 'asking' ? 'Opening microphone…' : `Start recording`}
            </button>
          )}
          <span className="text-step--1 text-ink-soft">Up to {formatSeconds(max)}. It stops by itself.</span>
        </div>
      ) : null}

      {rec.status === 'denied' && (
        <p className="error-text text-step--1">
          {kind === 'voice' ? 'Microphone' : 'Camera'} access is blocked. Allow it in your browser settings, or
          choose a {noun} from your phone below.
        </p>
      )}
      {rec.status === 'error' && (
        <p className="error-text text-step--1">
          We couldn’t start the {kind === 'voice' ? 'microphone' : 'camera'}. Choose a {noun} from your phone
          below instead.
        </p>
      )}

      <label className="field">
        <span className="text-step--1 text-ink-soft">
          {recordingSupported ? `Or choose a ${noun} from your phone` : `Choose a ${noun} from your phone`}
        </span>
        <input type="file" accept={accept} className={fileButton} onChange={(e) => void onFile(e)} />
      </label>
      {fileError && <p className="error-text text-step--1">{fileError}</p>}
    </div>
  );
}
