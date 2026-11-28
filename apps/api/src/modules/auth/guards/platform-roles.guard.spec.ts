import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PlatformRole } from '@bookly/shared-types';
import { PlatformRolesGuard } from './platform-roles.guard';

function createMockContext(platformRole?: PlatformRole): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({
        user: platformRole ? { id: 'u-1', platformRole } : undefined,
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('PlatformRolesGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let guard: PlatformRolesGuard;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    guard = new PlatformRolesGuard(reflector as unknown as Reflector);
  });

  it('allows access when no platform roles metadata is set', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(createMockContext(PlatformRole.USER))).toBe(true);
  });

  it('allows SYSTEM_ADMIN when SYSTEM_ADMIN role is required', () => {
    reflector.getAllAndOverride.mockReturnValue([PlatformRole.SYSTEM_ADMIN]);
    expect(
      guard.canActivate(createMockContext(PlatformRole.SYSTEM_ADMIN)),
    ).toBe(true);
  });

  it('rejects regular USER on SYSTEM_ADMIN route with ForbiddenException', () => {
    reflector.getAllAndOverride.mockReturnValue([PlatformRole.SYSTEM_ADMIN]);
    expect(() =>
      guard.canActivate(createMockContext(PlatformRole.USER)),
    ).toThrow(ForbiddenException);
  });
});
