import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

function createContext(user?: any): ExecutionContext {
  return {
    getHandler: () => function handler() {},
    getClass: () => class TestController {},
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    guard = new RolesGuard(reflector as unknown as Reflector);
  });

  it('allows access when the route declares no required roles', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(createContext({ role: 'PLAYER' }))).toBe(true);
  });

  it('allows access when the user has one of the required roles', () => {
    reflector.getAllAndOverride.mockReturnValue(['SUPER_ADMIN', 'CLUB_ADMIN']);
    expect(guard.canActivate(createContext({ role: 'CLUB_ADMIN' }))).toBe(true);
  });

  it('denies access when the user role is not in the required list', () => {
    reflector.getAllAndOverride.mockReturnValue(['SUPER_ADMIN']);
    expect(guard.canActivate(createContext({ role: 'PLAYER' }))).toBe(false);
  });

  it('denies access when roles are required but no user is attached', () => {
    reflector.getAllAndOverride.mockReturnValue(['SUPER_ADMIN']);
    expect(guard.canActivate(createContext(undefined))).toBe(false);
  });

  it('denies access when the user has no role at all', () => {
    reflector.getAllAndOverride.mockReturnValue(['PLAYER']);
    expect(guard.canActivate(createContext({}))).toBe(false);
  });
});
