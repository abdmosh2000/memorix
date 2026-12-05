import { describe, expect, it } from 'vitest';
import { baseType, extensionFor, formatSeconds, isAllowedType } from './media';

describe('media helpers', () => {
  it('formats durations', () => {
    expect(formatSeconds(0)).toBe('0:00');
    expect(formatSeconds(9.6)).toBe('0:10');
    expect(formatSeconds(60)).toBe('1:00');
    expect(formatSeconds(75)).toBe('1:15');
  });

  it('strips codec parameters so Storage accepts the type', () => {
    expect(baseType('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(baseType('Video/MP4; codecs="avc1"')).toBe('video/mp4');
  });

  it('picks file extensions for recordings and phone uploads', () => {
    expect(extensionFor('audio/webm;codecs=opus')).toBe('webm');
    expect(extensionFor('audio/mp4')).toBe('m4a');
    expect(extensionFor('video/quicktime')).toBe('mov');
    expect(extensionFor('application/pdf')).toBe('bin');
  });

  it('only allows types the storage bucket accepts', () => {
    expect(isAllowedType('video/mp4')).toBe(true);
    expect(isAllowedType('image/heic')).toBe(false);
  });
});
