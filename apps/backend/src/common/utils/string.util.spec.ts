import { toTitleCase } from './string.util';

describe('string.util - toTitleCase', () => {
  it('returns empty string for null, undefined, or empty inputs', () => {
    expect(toTitleCase(null)).toBe('');
    expect(toTitleCase(undefined)).toBe('');
    expect(toTitleCase('')).toBe('');
    expect(toTitleCase('   ')).toBe('');
  });

  it('correctly title cases all-caps user entries', () => {
    expect(toTitleCase('MICCOM CLASSIC 2026')).toBe('Miccom Classic 2026');
    expect(toTitleCase('LAGOS OPEN CHAMPIONSHIP')).toBe(
      'Lagos Open Championship',
    );
  });

  it('preserves standard golf acronyms and financial symbols in uppercase', () => {
    expect(toTitleCase('pga tour championship')).toBe('PGA Tour Championship');
    expect(toTitleCase('lpga summer classic')).toBe('LPGA Summer Classic');
    expect(toTitleCase('the usga open tournament')).toBe(
      'The USGA Open Tournament',
    );
    expect(toTitleCase('r&a masters')).toBe('R&A Masters');
    expect(toTitleCase('ghin handicap challenge')).toBe(
      'GHIN Handicap Challenge',
    );
    expect(toTitleCase('ngn prize purse')).toBe('NGN Prize Purse');
    expect(toTitleCase('usd invitational')).toBe('USD Invitational');
  });

  it('preserves Roman numerals in uppercase', () => {
    expect(toTitleCase('memorial tournament iii')).toBe(
      'Memorial Tournament III',
    );
    expect(toTitleCase('annual club trophy xiv')).toBe(
      'Annual Club Trophy XIV',
    );
    expect(toTitleCase('ikoyi open i')).toBe('Ikoyi Open I');
  });

  it('keeps minor words lowercase unless at beginning or end', () => {
    expect(toTitleCase('battle of the kings')).toBe('Battle of the Kings');
    expect(toTitleCase('road to glory')).toBe('Road to Glory');
    expect(toTitleCase('the road to the masters')).toBe(
      'The Road to the Masters',
    );
    expect(toTitleCase('in and out of the bunker')).toBe(
      'In and Out of the Bunker',
    );
  });

  it('correctly handles ordinal suffixes (1st, 2nd, 3rd, 4th, etc.)', () => {
    expect(toTitleCase('1ST ANNUAL TOURNAMENT')).toBe('1st Annual Tournament');
    expect(toTitleCase('2ND ROUND QUALIFIER')).toBe('2nd Round Qualifier');
    expect(toTitleCase('the 150th open')).toBe('The 150th Open');
  });

  it('handles hyphenated words and apostrophes correctly', () => {
    expect(toTitleCase("PRESIDENT'S CUP")).toBe("President's Cup");
    expect(toTitleCase("MEN'S CLUB CHAMPIONSHIP")).toBe(
      "Men's Club Championship",
    );
    expect(toTitleCase('MID-AMATEUR TOURNAMENT')).toBe(
      'Mid-Amateur Tournament',
    );
    expect(toTitleCase('FOUR-BALL STROKE PLAY')).toBe('Four-Ball Stroke Play');
  });
});
