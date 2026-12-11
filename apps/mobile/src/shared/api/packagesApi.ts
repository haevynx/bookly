import type {
  CustomerPackageItem,
  ServicePackageItem,
} from '@bookly/shared-types';
import { apiRequest } from './httpClient';

export const packagesApi = {
  listBranchPackages(branchId: string) {
    return apiRequest<ServicePackageItem[]>(`/branches/${branchId}/packages`, {
      skipAuth: true,
    });
  },

  listMyPackages(params?: { businessId?: string; usableOnly?: boolean }) {
    const parts = [
      ...(params?.businessId ? [`businessId=${params.businessId}`] : []),
      ...(params?.usableOnly ? ['usableOnly=true'] : []),
    ];
    const qs = parts.length > 0 ? `?${parts.join('&')}` : '';
    return apiRequest<CustomerPackageItem[]>(`/packages/me${qs}`);
  },

  claimPackage(packageId: string) {
    return apiRequest<CustomerPackageItem>(`/packages/${packageId}/claim`, {
      method: 'POST',
    });
  },
};
