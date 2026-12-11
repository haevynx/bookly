import type {
  BusinessMemberRole,
  PlatformRole,
  UserMembershipSummary,
  UserProfile,
} from '@bookly/shared-types';

interface PrismaUserForSerialization {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  hairType?: string | null;
  styleNote?: string | null;
  allergyNote?: string | null;
  platformRole: string;
  isActive: boolean;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  businessMemberships?: Array<{
    id: string;
    businessId: string;
    role: string;
    branchId: string | null;
    business: {
      name: string;
    };
  }>;
}

export function serializeUserProfile(
  user: PrismaUserForSerialization,
  includeMemberships = false,
): UserProfile {
  const base: UserProfile = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    hairType: user.hairType ?? null,
    styleNote: user.styleNote ?? null,
    allergyNote: user.allergyNote ?? null,
    platformRole: user.platformRole as PlatformRole,
    isActive: user.isActive,
    emailVerifiedAt: user.emailVerifiedAt
      ? user.emailVerifiedAt.toISOString()
      : null,
    createdAt: user.createdAt.toISOString(),
  };

  if (includeMemberships) {
    const memberships: UserMembershipSummary[] = (
      user.businessMemberships ?? []
    ).map((m) => ({
      id: m.id,
      businessId: m.businessId,
      businessName: m.business.name,
      role: m.role as BusinessMemberRole,
      branchId: m.branchId,
    }));

    return { ...base, memberships };
  }

  return base;
}
