import 'package:flutter_test/flutter_test.dart';
import 'package:openclubos_mobile/core/formatters.dart';

void main() {
  group('Mobile App Core Formatters', () {
    test('toTitleCase converts strings to title case while preserving acronyms', () {
      expect(toTitleCase('pga tour championship'), 'PGA Tour Championship');
      expect(toTitleCase('annual usga open'), 'Annual USGA Open');
      expect(toTitleCase('junior golf tournament'), 'Junior Golf Tournament');
      expect(toTitleCase(''), '');
      expect(toTitleCase(null), '');
    });

    test('getCurrencySymbol returns correct symbol for standard currencies', () {
      expect(getCurrencySymbol('NGN'), '₦');
      expect(getCurrencySymbol('USD'), '\$');
      expect(getCurrencySymbol('EUR'), '€');
      expect(getCurrencySymbol('GBP'), '£');
      expect(getCurrencySymbol(null), '₦');
    });

    test('formatTournamentFee handles paid and free tournament fees', () {
      expect(formatTournamentFee(0), 'Free');
      expect(formatTournamentFee('0.00'), 'Free');
      expect(formatTournamentFee(null), 'Free');
      expect(formatTournamentFee(50000, currency: 'NGN'), '₦50,000');
      expect(formatTournamentFee(150, currency: 'USD'), '\$150');
      expect(formatTournamentFee(25000, requiresPayment: false), 'Free');
    });

    test('getOrdinalSuffix returns proper English ordinals', () {
      expect(getOrdinalSuffix(1), 'st');
      expect(getOrdinalSuffix(2), 'nd');
      expect(getOrdinalSuffix(3), 'rd');
      expect(getOrdinalSuffix(4), 'th');
      expect(getOrdinalSuffix(11), 'th');
      expect(getOrdinalSuffix(12), 'th');
      expect(getOrdinalSuffix(13), 'th');
      expect(getOrdinalSuffix(21), 'st');
      expect(getOrdinalSuffix(22), 'nd');
      expect(getOrdinalSuffix(23), 'rd');
      expect(getOrdinalSuffix(31), 'st');
    });

    test('formatDateWithOrdinal formats dates with month and ordinal day', () {
      expect(formatDateWithOrdinal('2026-05-15'), 'May 15th, 2026');
      expect(formatDateWithOrdinal('2026-10-01'), 'Oct 1st, 2026');
      expect(formatDateWithOrdinal('2026-12-22'), 'Dec 22nd, 2026');
      expect(formatDateWithOrdinal('TBD'), 'TBD');
      expect(formatDateWithOrdinal(null), '');
    });

    test('formatHandicap formats WHS Handicap Index to 1 decimal place', () {
      expect(formatHandicap(12), '12.0');
      expect(formatHandicap('12.00'), '12.0');
      expect(formatHandicap(14.4), '14.4');
      expect(formatHandicap(0), '0.0');
      expect(formatHandicap('0.00'), '0.0');
      expect(formatHandicap('+2.4'), '+2.4');
      expect(formatHandicap(-1.5), '+1.5');
      expect(formatHandicap(null), '0.0');
      expect(formatHandicap(null, fallback: '36.0'), '36.0');
    });

    test('formatPlayerName prepends PRO. prefix for professional golfers', () {
      expect(formatPlayerName('Bofik Nigeria', {'isPro': true}), 'PRO. Bofik Nigeria');
      expect(formatPlayerName('Bofik Nigeria', {'classification': 'PROFESSIONAL'}), 'PRO. Bofik Nigeria');
      expect(formatPlayerName('PRO. Bofik Nigeria', {'isPro': true}), 'PRO. Bofik Nigeria');
      expect(formatPlayerName('Jane Doe', {'classification': 'AMATEUR', 'isPro': false}), 'Jane Doe');
    });
  });
}
