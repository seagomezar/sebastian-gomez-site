import { formatDate, formatDateLong } from '../../lib/formatDate';

describe('lib/formatDate', () => {
  describe('formatDate', () => {
    it('formats ISO timestamps in Spanish by default using UTC', () => {
      expect(formatDate('2026-12-10T00:00:00Z')).toBe('10 dic 2026');
      expect(formatDate('2026-12-10T23:59:59Z', 'es')).toBe('10 dic 2026');
    });

    it('formats ISO timestamps in English using UTC', () => {
      expect(formatDate('2026-12-10T00:00:00Z', 'en')).toBe('Dec 10, 2026');
      expect(formatDate('2026-12-10T23:59:59Z', 'en-US')).toBe('Dec 10, 2026');
    });

    it('accepts Date objects and numeric timestamps (including epoch 0)', () => {
      const date = new Date(Date.UTC(2025, 0, 5, 12, 0, 0));
      expect(formatDate(date, 'en')).toBe('Jan 5, 2025');
      expect(formatDate(Date.UTC(2025, 0, 5), 'es')).toBe('5 ene 2025');
      expect(formatDate(0, 'en')).toBe('Jan 1, 1970');
    });

    it('prevents timezone drift around midnight boundaries via UTC', () => {
      expect(formatDate('2026-03-01T00:30:00.000Z', 'en')).toBe('Mar 1, 2026');
      expect(formatDate('2026-03-01T23:30:00.000Z', 'en')).toBe('Mar 1, 2026');
    });

    it('returns empty string safely for invalid, null, undefined, or non-date inputs', () => {
      expect(formatDate(null)).toBe('');
      expect(formatDate(undefined)).toBe('');
      expect(formatDate('')).toBe('');
      expect(formatDate('   ')).toBe('');
      expect(formatDate('not-a-date')).toBe('');
      expect(formatDate(new Date('invalid'))).toBe('');
      expect(formatDate(NaN)).toBe('');
      expect(formatDate(Infinity)).toBe('');
      expect(formatDate(false)).toBe('');
      expect(formatDate(true)).toBe('');
      expect(formatDate({})).toBe('');
    });

    it('falls back gracefully when locale is invalid or empty', () => {
      expect(formatDate('2026-12-10T00:00:00Z', '')).toBe('10 dic 2026');
      expect(formatDate('2026-12-10T00:00:00Z', 'invalid_locale_###')).toBe('10 dic 2026');
    });
  });

  describe('formatDateLong', () => {
    it('formats full month dates in Spanish and English using UTC', () => {
      expect(formatDateLong('2026-12-10T00:00:00Z')).toBe('10 de diciembre de 2026');
      expect(formatDateLong('2026-12-10T00:00:00Z', 'es')).toBe('10 de diciembre de 2026');
      expect(formatDateLong('2026-12-10T00:00:00Z', 'en')).toBe('December 10, 2026');
    });

    it('returns empty string safely on invalid input', () => {
      expect(formatDateLong(null, 'en')).toBe('');
      expect(formatDateLong('invalid', 'es')).toBe('');
    });
  });
});
