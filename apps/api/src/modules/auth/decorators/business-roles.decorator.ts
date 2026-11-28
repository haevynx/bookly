import { SetMetadata } from '@nestjs/common';
import type { BusinessMemberRole } from '@bookly/shared-types';

export const BUSINESS_ROLES_KEY = 'businessRoles';
export const RequireBusinessRoles = (...roles: BusinessMemberRole[]) =>
  SetMetadata(BUSINESS_ROLES_KEY, roles);
