import { useCallback, useEffect, useRef, useState } from 'react';
import { pickRecorderType } from './media';

export type RecorderStatus = 'idle' | 'asking' | 'ready' | 'recording' | 'done' | 'denied' | 'error';

export interface RecorderResult {
  blob: Blob;
  seconds: number;
}

/**
 * Records voice or video in the browser with MediaRecorder.
 * Stops automatically at maxSeconds. Video is kept small (720p, ~2.5 Mbps)
 * so a 30-second clip is about 10 MB.
 */
export function useRecorder(kind: 'voice' | 'video', maxSeconds: number) {
  const [status, setStatus] = useState<RecorderStatus>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<RecorderResult | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  /** Ask for the mic/camera. For video this shows a live preview before recording. */
  const prepare = useCallback(async () => {
    setStatus('asking');
    try {
      const media = await navigator.mediaDevices.getUserMedia(
        kind === 'voice'
          ? { audio: { echoCancellation: true, noiseSuppression: true } }
          : {
              audio: true,
              video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
            },
      );
      streamRef.current = media;
      setStream(media);
      setStatus('ready');
      return media;
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      setStatus(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'error');
      return null;
    }
  }, [kind]);

  const stop = useCallback(() => {
    clearTimer();
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') rec.stop();
  }, [clearTimer]);

  const start = useCallback(async () => {
    const media = streamRef.current ?? (await prepare());
    if (!media) return;

    const mimeType = pickRecorderType(kind);
    const rec = new MediaRecorder(media, {
      ...(mimeType ? { mimeType } : {}),
      audioBitsPerSecond: 96_000,
      ...(kind === 'video' ? { videoBitsPerSecond: 2_500_000 } : {}),
    });
    chunksRef.current = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    rec.onstop = () => {
      const seconds = Math.min(maxSeconds, (performance.now() - startedAtRef.current) / 1000);
      const type = rec.mimeType || mimeType || (kind === 'voice' ? 'audio/webm' : 'video/webm');
      setResult({ blob: new Blob(chunksRef.current, { type }), seconds });
      setStatus('done');
      stopTracks();
    };

    recorderRef.current = rec;
    startedAtRef.current = performance.now();
    setElapsed(0);
    rec.start(1000);
    setStatus('recording');
    timerRef.current = window.setInterval(() => {
      const secs = (performance.now() - startedAtRef.current) / 1000;
      setElapsed(secs);
      if (secs >= maxSeconds) stop();
    }, 200);
  }, [kind, maxSeconds, prepare, stop, stopTracks]);

  const reset = useCallback(() => {
    clearTimer();
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.onstop = null;
      rec.stop();
    }
    recorderRef.current = null;
    stopTracks();
    setResult(null);
    setElapsed(0);
    setStatus('idle');
  }, [clearTimer, stopTracks]);

  // Release the camera/mic if the guest leaves mid-recording.
  useEffect(
    () => () => {
      clearTimer();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    [clearTimer],
  );

  return { status, elapsed, result, stream, prepare, start, stop, reset };
}
