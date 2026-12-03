import { describe, expect, it } from 'vitest';
import { daysUntil, describeWait, firstAnniversary, formatPostmark, isOpen, parseDateOnly, toDateOnly } from './dates';
import { isValidSlug, slugify, withSuffix } from './slug';

describe('dates', () => {
  it('round-trips calendar dates without timezone drift', () => {
    expect(toDateOnly(parseDateOnly('2027-06-14'))).toBe('2027-06-14');
  });

  it('finds the first anniversary', () => {
    expect(firstAnniversary('2026-06-14')).toBe('2027-06-14');
  });

  it('rolls a leap-day wedding to 1 March', () => {
    expect(firstAnniversary('2028-02-29')).toBe('2029-03-01');
  });

  it('formats a postmark in capitals', () => {
    expect(formatPostmark('2027-06-14')).toBe('14 JUN 2027');
    expect(formatPostmark('2027-09-03')).toBe('3 SEP 2027');
  });

  it('counts days and never goes negative', () => {
    const now = new Date('2027-01-01T09:00:00Z');
    expect(daysUntil(new Date('2027-01-11T09:00:00Z'), now)).toBe(10);
    expect(daysUntil(new Date('2026-01-01T09:00:00Z'), now)).toBe(0);
  });

  it('describes the wait in plain words', () => {
    const now = new Date('2027-01-01T09:00:00Z');
    expect(describeWait('2027-01-01T08:00:00Z', now)).toBe('Opens today');
    expect(describeWait('2027-01-02T09:00:00Z', now)).toBe('Opens tomorrow');
    expect(describeWait('2027-01-21T09:00:00Z', now)).toBe('Opens in 20 days');
    expect(describeWait('2028-01-01T09:00:00Z', now)).toBe('Opens in 12 months');
  });

  it('knows when letters are open', () => {
    const now = new Date('2027-06-14T09:00:00Z');
    expect(isOpen('2027-06-14T08:59:00Z', now)).toBe(true);
    expect(isOpen('2027-06-14T09:01:00Z', now)).toBe(false);
  });
});

describe('slug', () => {
  it('turns names into a link', () => {
    expect(slugify('Sara & Omar')).toBe('sara-and-omar');
    expect(slugify('  Zoë  +  Léa!! ')).toBe('zoe-lea');
  });

  it('validates links the same way the database does', () => {
    expect(isValidSlug('sara-and-omar')).toBe(true);
    expect(isValidSlug('abc')).toBe(false);
    expect(isValidSlug('-sara')).toBe(false);
    expect(isValidSlug('sara--omar')).toBe(false);
    expect(isValidSlug('Sara')).toBe(false);
  });

  it('adds a valid suffix', () => {
    const s = withSuffix('sara-and-omar');
    expect(s).toMatch(/^sara-and-omar-[a-z0-9]{1,4}$/);
    expect(isValidSlug(s)).toBe(true);
  });
});
