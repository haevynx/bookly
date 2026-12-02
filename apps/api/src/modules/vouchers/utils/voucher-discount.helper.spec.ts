import { VoucherDiscountType } from '@bookly/shared-types';
import { calculateVoucherDiscount } from './voucher-discount.helper';

describe('calculateVoucherDiscount', () => {
  it('computes percentage discount with maxDiscountAmount cap', () => {
    expect(
      calculateVoucherDiscount({
        discountType: VoucherDiscountType.PERCENTAGE,
        discountValue: 20,
        maxDiscountAmount: 50_000,
        minOrderAmount: 100_000,
        subtotalAmount: 400_000,
      }),
    ).toBe(50_000);
  });

  it('computes percentage discount below cap accurately', () => {
    expect(
      calculateVoucherDiscount({
        discountType: VoucherDiscountType.PERCENTAGE,
        discountValue: 20,
        maxDiscountAmount: 50_000,
        minOrderAmount: 100_000,
        subtotalAmount: 150_000,
      }),
    ).toBe(30_000);
  });

  it('caps fixed discount at subtotalAmount so final total never goes negative', () => {
    expect(
      calculateVoucherDiscount({
        discountType: VoucherDiscountType.FIXED_AMOUNT,
        discountValue: 100_000,
        maxDiscountAmount: null,
        minOrderAmount: 0,
        subtotalAmount: 70_000,
      }),
    ).toBe(70_000);
  });

  it('returns 0 when subtotal is below minOrderAmount', () => {
    expect(
      calculateVoucherDiscount({
        discountType: VoucherDiscountType.FIXED_AMOUNT,
        discountValue: 30_000,
        maxDiscountAmount: null,
        minOrderAmount: 150_000,
        subtotalAmount: 120_000,
      }),
    ).toBe(0);
  });
});
