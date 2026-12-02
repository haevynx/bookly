import { VoucherDiscountType } from '@bookly/shared-types';

export interface VoucherDiscountInput {
  discountType: VoucherDiscountType;
  discountValue: number;
  maxDiscountAmount: number | null;
  minOrderAmount: number;
  subtotalAmount: number;
}

export function calculateVoucherDiscount(input: VoucherDiscountInput): number {
  if (input.subtotalAmount <= 0 || input.subtotalAmount < input.minOrderAmount) {
    return 0;
  }

  let rawDiscount = 0;
  if (input.discountType === VoucherDiscountType.PERCENTAGE) {
    rawDiscount = Math.floor((input.subtotalAmount * input.discountValue) / 100);
    if (
      input.maxDiscountAmount !== null &&
      rawDiscount > input.maxDiscountAmount
    ) {
      rawDiscount = input.maxDiscountAmount;
    }
  } else {
    rawDiscount = input.discountValue;
  }

  return Math.max(0, Math.min(rawDiscount, input.subtotalAmount));
}
