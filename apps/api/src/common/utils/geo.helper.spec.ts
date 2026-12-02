import { calculateDistanceKm, toNumberOrNull } from './geo.helper';

describe('geo.helper', () => {
  it('returns 0 km for identical coordinates', () => {
    expect(calculateDistanceKm(10.7731, 106.7009, 10.7731, 106.7009)).toBe(0);
  });

  it('computes accurate Haversine distance between District 1 and District 7 in HCMC', () => {
    // 123 Le Loi (Q1) -> 45 Nguyen Thi Thap (Q7) is ~3.7 km straight line
    const dist = calculateDistanceKm(10.7731, 106.7009, 10.7396, 106.7042);
    expect(dist).toBeGreaterThanOrEqual(3.5);
    expect(dist).toBeLessThanOrEqual(4.0);
  });

  it('converts Decimal-like values and nulls safely', () => {
    expect(toNumberOrNull('10.773100')).toBe(10.7731);
    expect(toNumberOrNull(null)).toBeNull();
    expect(toNumberOrNull(undefined)).toBeNull();
    expect(toNumberOrNull('invalid')).toBeNull();
  });
});
