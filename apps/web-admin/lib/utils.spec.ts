import {
  formatCurrency,
  formatNumber,
  formatTournamentFee,
  formatTeeTime,
  getCurrencySymbol,
} from './utils';

describe('web-admin lib/utils', () => {
  describe('formatNumber', () => {
    it('formats values under 10m with standard comma separation', () => {
      expect(formatNumber(1500)).toBe('1,500');
      expect(formatNumber(500000)).toBe('500,000');
      expect(formatNumber(9999999)).toBe('9,999,999');
    });

    it('formats 10m+ with lowercase "m"', () => {
      expect(formatNumber(10000000)).toBe('10m');
      expect(formatNumber(15500000)).toBe('15.5m');
    });

    it('formats 1b+ with lowercase "b"', () => {
      expect(formatNumber(1000000000)).toBe('1b');
      expect(formatNumber(2500000000)).toBe('2.5b');
    });

    it('handles negative numbers and strings gracefully', () => {
      expect(formatNumber(-20000000)).toBe('-20m');
      expect(formatNumber('45,000')).toBe('45,000');
    });
  });

  describe('formatCurrency', () => {
    it('formats NGN currency by default with symbol ₦ and comma separation', () => {
      expect(formatCurrency(5000)).toBe('₦5,000');
      expect(formatCurrency(250000)).toBe('₦250,000');
    });

    it('formats other currencies (USD, GBP, EUR) properly', () => {
      expect(formatCurrency(100, 'USD')).toBe('$100');
      expect(formatCurrency(500, 'GBP')).toBe('£500');
      expect(formatCurrency(250, 'EUR')).toBe('€250');
    });

    it('formats large currency figures above 9,999,999 with lowercase m and b', () => {
      expect(formatCurrency(15000000, 'NGN')).toBe('₦15m');
      expect(formatCurrency(1200000000, 'NGN')).toBe('₦1.2b');
      expect(formatCurrency(50000000, 'USD')).toBe('$50m');
    });

    it('never includes unnecessary .00 on whole numbers', () => {
      expect(formatCurrency(1000)).not.toContain('.00');
      expect(formatCurrency(1000)).toBe('₦1,000');
    });
  });

  describe('formatTournamentFee', () => {
    it('returns "FREE" for zero, null, undefined, or requiresPayment: false', () => {
      expect(formatTournamentFee(0)).toBe('FREE');
      expect(formatTournamentFee(null)).toBe('FREE');
      expect(formatTournamentFee(undefined)).toBe('FREE');
      expect(formatTournamentFee(50000, 'NGN', { requiresPayment: false })).toBe('FREE');
    });

    it('returns formatted fee with currency symbol for paid tournaments', () => {
      expect(formatTournamentFee(150000, 'NGN')).toBe('₦150,000');
      expect(formatTournamentFee('75000', 'NGN')).toBe('₦75,000');
    });
  });

  describe('formatTeeTime', () => {
    it('returns "TBA" for missing or empty times', () => {
      expect(formatTeeTime(null)).toBe('TBA');
      expect(formatTeeTime('')).toBe('TBA');
    });

    it('parses standard 24h or 12h time strings', () => {
      expect(formatTeeTime('08:30')).toBe('08:30 AM');
      expect(formatTeeTime('14:15')).toBe('02:15 PM');
      expect(formatTeeTime('07:00 AM')).toBe('07:00 AM');
    });
  });
});
