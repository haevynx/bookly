import { resolveEffectiveServicePricing } from './service-pricing.helper';

describe('resolveEffectiveServicePricing (3-tier precedence)', () => {
  it('falls back to base service price and duration when no overrides exist', () => {
    expect(
      resolveEffectiveServicePricing({
        basePriceAmount: 100_000,
        baseDurationMinutes: 30,
      }),
    ).toEqual({
      effectivePriceAmount: 100_000,
      effectiveDurationMinutes: 30,
    });
  });

  it('prefers branch_services override over base service defaults', () => {
    expect(
      resolveEffectiveServicePricing({
        basePriceAmount: 100_000,
        baseDurationMinutes: 30,
        branchPriceOverrideAmount: 130_000,
        branchDurationOverrideMinutes: 35,
      }),
    ).toEqual({
      effectivePriceAmount: 130_000,
      effectiveDurationMinutes: 35,
    });
  });

  it('prefers staff_services override over branch_services and base defaults', () => {
    expect(
      resolveEffectiveServicePricing({
        basePriceAmount: 100_000,
        baseDurationMinutes: 30,
        branchPriceOverrideAmount: 130_000,
        branchDurationOverrideMinutes: 35,
        staffPriceOverrideAmount: 180_000,
        staffDurationOverrideMinutes: 45,
      }),
    ).toEqual({
      effectivePriceAmount: 180_000,
      effectiveDurationMinutes: 45,
    });
  });

  it('mixes overrides independently per field (e.g. staff duration + branch price)', () => {
    expect(
      resolveEffectiveServicePricing({
        basePriceAmount: 100_000,
        baseDurationMinutes: 30,
        branchPriceOverrideAmount: 120_000,
        branchDurationOverrideMinutes: null,
        staffPriceOverrideAmount: null,
        staffDurationOverrideMinutes: 40,
      }),
    ).toEqual({
      effectivePriceAmount: 120_000,
      effectiveDurationMinutes: 40,
    });
  });

  it('respects explicit zero price override (free promo/consultation service)', () => {
    expect(
      resolveEffectiveServicePricing({
        basePriceAmount: 50_000,
        baseDurationMinutes: 15,
        branchPriceOverrideAmount: 0,
      }),
    ).toEqual({
      effectivePriceAmount: 0,
      effectiveDurationMinutes: 15,
    });
  });
});
