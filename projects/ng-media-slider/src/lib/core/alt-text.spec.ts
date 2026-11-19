import { resolveAltTitle } from './alt-text';

describe('resolveAltTitle', () => {
  it('uses both values when present', () => {
    expect(resolveAltTitle({ alt: 'A', title: 'T' })).toEqual({ alt: 'A', title: 'T' });
  });

  it('falls back to each other by default (v16 behaviour)', () => {
    expect(resolveAltTitle({ title: 'T' })).toEqual({ alt: 'T', title: 'T' });
    expect(resolveAltTitle({ alt: 'A' })).toEqual({ alt: 'A', title: 'A' });
  });

  it('keeps values as given when fallback is off (v10 behaviour)', () => {
    expect(resolveAltTitle({ title: 'T' }, false)).toEqual({ alt: '', title: 'T' });
  });

  it('returns empty strings for a missing item or blank values', () => {
    expect(resolveAltTitle(undefined)).toEqual({ alt: '', title: '' });
    expect(resolveAltTitle({ alt: '  ', title: '' })).toEqual({ alt: '', title: '' });
  });
});
