import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { BusinessMemberRole, PlatformRole } from '@bookly/shared-types';
import type { PrismaService } from '../../../database/prisma.service';
import { BusinessAccessGuard } from './business-access.guard';

const BIZ_A = '11111111-1111-4111-8111-111111111111';
const BIZ_OTHER = '22222222-2222-4222-8222-222222222222';
const BRANCH_1 = '33333333-3333-4333-8333-333333333333';
const BRANCH_2 = '44444444-4444-4444-8444-444444444444';

function createMockContext(params: Record<string, string>, userId = 'user-1') {
  const request: Record<string, unknown> = {
    user: { id: userId, platformRole: PlatformRole.USER },
    params,
  };

  const context = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;

  return { context, request };
}

describe('BusinessAccessGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let prisma: { businessMember: { findFirst: jest.Mock } };
  let guard: BusinessAccessGuard;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    prisma = {
      businessMember: {
        findFirst: jest.fn(),
      },
    };
    guard = new BusinessAccessGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
    );
  });

  it('skips check when no business roles are required', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    const { context } = createMockContext({});

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(prisma.businessMember.findFirst).not.toHaveBeenCalled();
  });

  it('rejects malformed non-UUID businessId before querying database', async () => {
    reflector.getAllAndOverride.mockReturnValue([BusinessMemberRole.OWNER]);
    const { context } = createMockContext({ businessId: 'not-a-uuid' });

    await expect(guard.canActivate(context)).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.businessMember.findFirst).not.toHaveBeenCalled();
  });

  it('allows OWNER across any branch of their business and attaches membership', async () => {
    reflector.getAllAndOverride.mockReturnValue([BusinessMemberRole.OWNER]);
    prisma.businessMember.findFirst.mockResolvedValue({
      id: 'mem-1',
      businessId: BIZ_A,
      role: BusinessMemberRole.OWNER,
      branchId: null,
    });

    const { context, request } = createMockContext({
      businessId: BIZ_A,
      branchId: BRANCH_2,
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.businessMembership).toEqual({
      id: 'mem-1',
      businessId: BIZ_A,
      role: BusinessMemberRole.OWNER,
      branchId: null,
    });
  });

  it('blocks cross-tenant access when user is not a member of target business', async () => {
    reflector.getAllAndOverride.mockReturnValue([
      BusinessMemberRole.OWNER,
      BusinessMemberRole.STAFF,
    ]);
    prisma.businessMember.findFirst.mockResolvedValue(null);

    const { context } = createMockContext({ businessId: BIZ_OTHER });

    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('blocks STAFF from accessing OWNER-only endpoints', async () => {
    reflector.getAllAndOverride.mockReturnValue([BusinessMemberRole.OWNER]);
    prisma.businessMember.findFirst.mockResolvedValue({
      id: 'mem-2',
      businessId: BIZ_A,
      role: BusinessMemberRole.STAFF,
      branchId: BRANCH_1,
    });

    const { context } = createMockContext({ businessId: BIZ_A });

    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('blocks STAFF from accessing another branch outside their assigned branchId', async () => {
    reflector.getAllAndOverride.mockReturnValue([
      BusinessMemberRole.OWNER,
      BusinessMemberRole.STAFF,
    ]);
    prisma.businessMember.findFirst.mockResolvedValue({
      id: 'mem-2',
      businessId: BIZ_A,
      role: BusinessMemberRole.STAFF,
      branchId: BRANCH_1,
    });

    const { context } = createMockContext({
      businessId: BIZ_A,
      branchId: BRANCH_2,
    });

    await expect(guard.canActivate(context)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows STAFF to access their own assigned branch', async () => {
    reflector.getAllAndOverride.mockReturnValue([
      BusinessMemberRole.OWNER,
      BusinessMemberRole.STAFF,
    ]);
    prisma.businessMember.findFirst.mockResolvedValue({
      id: 'mem-2',
      businessId: BIZ_A,
      role: BusinessMemberRole.STAFF,
      branchId: BRANCH_1,
    });

    const { context } = createMockContext({
      businessId: BIZ_A,
      branchId: BRANCH_1,
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
});
