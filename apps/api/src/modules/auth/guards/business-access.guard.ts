import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { BusinessMemberRole } from '@bookly/shared-types';
import { isUUID } from 'class-validator';
import { PrismaService } from '../../../database/prisma.service';
import { BUSINESS_ROLES_KEY } from '../decorators/business-roles.decorator';
import type { AuthenticatedRequest } from '../types/authenticated-user.type';

/**
 * Tier-2 RBAC Guard (Tenant Isolation).
 * Verifies that the authenticated user is an active member of :businessId with one of the
 * required BusinessMemberRoles, and enforces branch-level scoping for STAFF members.
 */
@Injectable()
export class BusinessAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<
      BusinessMemberRole[]
    >(BUSINESS_ROLES_KEY, [context.getHandler(), context.getClass()]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;
    const rawBusinessId = request.params?.businessId;
    const rawBranchId = request.params?.branchId;
    const businessId =
      typeof rawBusinessId === 'string' ? rawBusinessId : undefined;
    const branchId = typeof rawBranchId === 'string' ? rawBranchId : undefined;

    if (!user || !businessId) {
      throw new ForbiddenException({
        code: 'TENANT_ACCESS_DENIED',
        message: 'Business context is required to access this resource',
      });
    }

    if (!isUUID(businessId) || (branchId && !isUUID(branchId))) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid UUID route parameter',
      });
    }

    const membership = await this.prisma.businessMember.findFirst({
      where: {
        businessId,
        userId: user.id,
        isActive: true,
        business: {
          deletedAt: null,
        },
      },
      select: {
        id: true,
        businessId: true,
        role: true,
        branchId: true,
      },
    });

    if (!membership) {
      throw new ForbiddenException({
        code: 'TENANT_ACCESS_DENIED',
        message: 'You do not have access to this business',
      });
    }

    const role = membership.role as BusinessMemberRole;
    if (!requiredRoles.includes(role)) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Your role in this business cannot perform this action',
      });
    }

    // Branch scoping for STAFF accounts assigned to a specific branch
    if (
      role === BusinessMemberRole.STAFF &&
      membership.branchId &&
      branchId &&
      membership.branchId !== branchId
    ) {
      throw new ForbiddenException({
        code: 'TENANT_ACCESS_DENIED',
        message: 'You do not have access to this branch',
      });
    }

    request.businessMembership = {
      id: membership.id,
      businessId: membership.businessId,
      role,
      branchId: membership.branchId,
    };

    return true;
  }
}
