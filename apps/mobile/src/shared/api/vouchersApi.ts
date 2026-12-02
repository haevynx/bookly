import type { VoucherItem, VoucherValidationResult } from '@bookly/shared-types';
import { apiRequest } from './httpClient';

export const vouchersApi = {
  listBranchVouchers(branchId: string) {
    return apiRequest<VoucherItem[]>(`/branches/${branchId}/vouchers`, {
      skipAuth: true,
    });
  },

  validateVoucher(payload: {
    branchId: string;
    code: string;
    subtotalAmount: number;
  }) {
    return apiRequest<VoucherValidationResult>('/vouchers/validate', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
  },
};
