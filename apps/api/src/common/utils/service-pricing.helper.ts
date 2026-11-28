export interface ServicePricingInputs {
  basePriceAmount: number;
  baseDurationMinutes: number;
  branchPriceOverrideAmount?: number | null;
  branchDurationOverrideMinutes?: number | null;
  staffPriceOverrideAmount?: number | null;
  staffDurationOverrideMinutes?: number | null;
}

export interface EffectiveServicePricing {
  effectivePriceAmount: number;
  effectiveDurationMinutes: number;
}

/**
 * Resolves effective service price and duration using Bookly's approved 3-tier precedence:
 *   1. staff_services override (highest priority)
 *   2. branch_services override
 *   3. services base default (fallback)
 */
export function resolveEffectiveServicePricing(
  input: ServicePricingInputs,
): EffectiveServicePricing {
  const effectivePriceAmount =
    input.staffPriceOverrideAmount ??
    input.branchPriceOverrideAmount ??
    input.basePriceAmount;

  const effectiveDurationMinutes =
    input.staffDurationOverrideMinutes ??
    input.branchDurationOverrideMinutes ??
    input.baseDurationMinutes;

  return {
    effectivePriceAmount,
    effectiveDurationMinutes,
  };
}
