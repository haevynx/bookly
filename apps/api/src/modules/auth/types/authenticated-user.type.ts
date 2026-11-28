import type { BusinessMemberRole, PlatformRole } from '@bookly/shared-types';
import type { RequestWithId } from '../../../common/middleware/request-id.middleware';

export interface JwtAccessPayload {
  sub: string;
  role: PlatformRole;
  type: 'access';
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  platformRole: PlatformRole;
}

export interface RequestBusinessMembership {
  id: string;
  businessId: string;
  role: BusinessMemberRole;
  branchId: string | null;
}

export interface AuthenticatedRequest extends RequestWithId {
  user: AuthenticatedUser;
  businessMembership?: RequestBusinessMembership;
}
