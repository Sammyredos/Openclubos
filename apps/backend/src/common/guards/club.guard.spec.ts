import {
  ExecutionContext,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';
import { ClubGuard } from './club.guard';

type FakeRequest = {
  method: string;
  params: Record<string, string>;
  headers: Record<string, string>;
  cookies?: Record<string, string>;
  body?: any;
  user?: any;
};

function namedClass(name: string) {
  return { [name]: class {} }[name];
}

function createContext(
  controllerName: string,
  request: FakeRequest,
): ExecutionContext {
  const controller = namedClass(controllerName);
  return {
    getHandler: () => function handler() {},
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function req(partial: Partial<FakeRequest>): FakeRequest {
  return {
    method: 'GET',
    params: {},
    headers: { authorization: 'Bearer valid-token' },
    ...partial,
  };
}

describe('ClubGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let jwtService: { verify: jest.Mock };
  let prisma: any;
  let guard: ClubGuard;

  const clubAdmin = {
    sub: 'admin-1',
    email: 'a@club.com',
    role: 'CLUB_ADMIN',
    clubId: 'club-A',
  };

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
    jwtService = { verify: jest.fn().mockReturnValue(clubAdmin) };
    prisma = {
      tournament: { findUnique: jest.fn() },
      registration: { findUnique: jest.fn() },
      user: { findUnique: jest.fn() },
    };
    guard = new ClubGuard(
      reflector as unknown as Reflector,
      prisma,
      jwtService as unknown as JwtService,
    );
  });

  describe('bypass rules', () => {
    it('skips all checks when @SkipClubGuard() is applied', async () => {
      reflector.getAllAndOverride.mockReturnValue(true);
      const ctx = createContext(
        'TournamentsController',
        req({ params: { id: 't1' }, headers: {} }),
      );
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
      expect(jwtService.verify).not.toHaveBeenCalled();
    });

    it('ignores controllers that are not club-scoped', async () => {
      const ctx = createContext(
        'ScoresController',
        req({ params: { id: 'x' }, headers: {} }),
      );
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    });

    it('ignores non-POST requests without an :id param', async () => {
      const ctx = createContext(
        'TournamentsController',
        req({ method: 'GET', headers: {} }),
      );
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    });
  });

  describe('token handling', () => {
    it('rejects requests with no token', async () => {
      const ctx = createContext(
        'TournamentsController',
        req({ params: { id: 't1' }, headers: {} }),
      );
      await expect(guard.canActivate(ctx)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('rejects invalid or expired tokens', async () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('jwt expired');
      });
      const ctx = createContext(
        'TournamentsController',
        req({ params: { id: 't1' } }),
      );
      await expect(guard.canActivate(ctx)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('reads the token from the accessToken cookie', async () => {
      prisma.tournament.findUnique.mockResolvedValue({ clubId: 'club-A' });
      const ctx = createContext(
        'TournamentsController',
        req({
          params: { id: 't1' },
          headers: {},
          cookies: { accessToken: 'cookie-token' },
        }),
      );
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
      expect(jwtService.verify).toHaveBeenCalledWith('cookie-token');
    });

    it('reads the token from a raw Cookie header when cookie-parser has not run', async () => {
      prisma.tournament.findUnique.mockResolvedValue({ clubId: 'club-A' });
      const ctx = createContext(
        'TournamentsController',
        req({
          params: { id: 't1' },
          headers: { cookie: 'theme=dark; accessToken=raw-token' },
        }),
      );
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
      expect(jwtService.verify).toHaveBeenCalledWith('raw-token');
    });

    it('maps the STAFF role to PLAYER on the attached user', async () => {
      jwtService.verify.mockReturnValue({
        sub: 'u1',
        role: 'STAFF',
        clubId: 'club-A',
      });
      const request = req({ params: { id: 't1' } });
      await guard.canActivate(createContext('TournamentsController', request));
      expect(request.user.role).toBe('PLAYER');
    });
  });

  describe('non club-admin roles', () => {
    it('lets SUPER_ADMIN through without ownership lookups', async () => {
      jwtService.verify.mockReturnValue({ sub: 's1', role: 'SUPER_ADMIN' });
      const ctx = createContext(
        'TournamentsController',
        req({ params: { id: 't1' } }),
      );
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
      expect(prisma.tournament.findUnique).not.toHaveBeenCalled();
    });

    it('blocks MANAGER from reading or modifying another club on ClubsController and TournamentsController', async () => {
      jwtService.verify.mockReturnValue({
        sub: 'm1',
        role: 'MANAGER',
        clubId: 'club-A',
      });

      const otherClubCtx = createContext(
        'ClubsController',
        req({ method: 'GET', params: { id: 'club-B' } }),
      );
      await expect(guard.canActivate(otherClubCtx)).rejects.toThrow(
        ForbiddenException,
      );

      prisma.tournament.findUnique.mockResolvedValue({ clubId: 'club-B' });
      const otherTourneyCtx = createContext(
        'TournamentsController',
        req({ method: 'PATCH', params: { id: 't-other' } }),
      );
      await expect(guard.canActivate(otherTourneyCtx)).rejects.toThrow(
        ForbiddenException,
      );

      const ownClubCtx = createContext(
        'ClubsController',
        req({ method: 'GET', params: { id: 'club-A' } }),
      );
      await expect(guard.canActivate(ownClubCtx)).resolves.toBe(true);
    });
  });

  describe('CLUB_ADMIN POST (create)', () => {
    it('blocks creating resources for another club', async () => {
      const ctx = createContext(
        'TournamentsController',
        req({ method: 'POST', body: { clubId: 'club-B' } }),
      );
      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });

    it('allows creating resources for their own club', async () => {
      const ctx = createContext(
        'TournamentsController',
        req({ method: 'POST', body: { clubId: 'club-A' } }),
      );
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    });

    it('injects their clubId when the body omits it', async () => {
      const request = req({ method: 'POST', body: { name: 'Open' } });
      await guard.canActivate(createContext('TournamentsController', request));
      expect(request.body.clubId).toBe('club-A');
    });
  });

  describe('CLUB_ADMIN ownership on :id routes', () => {
    it('blocks access to another club tournament', async () => {
      prisma.tournament.findUnique.mockResolvedValue({ clubId: 'club-B' });
      const ctx = createContext(
        'TournamentsController',
        req({ method: 'PATCH', params: { id: 't1' } }),
      );
      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });

    it('allows access to their own tournament', async () => {
      prisma.tournament.findUnique.mockResolvedValue({ clubId: 'club-A' });
      const ctx = createContext(
        'TournamentsController',
        req({ method: 'PATCH', params: { id: 't1' } }),
      );
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    });

    it('blocks POST to an :id action route when resource belongs to another club', async () => {
      prisma.tournament.findUnique.mockResolvedValue({ clubId: 'club-B' });
      const ctx = createContext(
        'TournamentsController',
        req({ method: 'POST', params: { id: 't1' }, body: {} }),
      );
      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });

    it('allows POST to an :id action route when resource belongs to their own club', async () => {
      prisma.tournament.findUnique.mockResolvedValue({ clubId: 'club-A' });
      const ctx = createContext(
        'TournamentsController',
        req({ method: 'POST', params: { id: 't1' }, body: {} }),
      );
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    });

    it('blocks access to a registration in another club tournament', async () => {
      prisma.registration.findUnique.mockResolvedValue({
        tournament: { clubId: 'club-B' },
      });
      const ctx = createContext(
        'RegistrationsController',
        req({ params: { id: 'r1' } }),
      );
      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });

    it('blocks access to a member of another club', async () => {
      prisma.user.findUnique.mockResolvedValue({ clubId: 'club-B' });
      const ctx = createContext(
        'MembersController',
        req({ params: { id: 'm1' } }),
      );
      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });

    it('blocks access to a different club record', async () => {
      const ctx = createContext(
        'ClubsController',
        req({ params: { id: 'club-B' } }),
      );
      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });

    it('allows access to their own club record', async () => {
      const ctx = createContext(
        'ClubsController',
        req({ params: { id: 'club-A' } }),
      );
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    });

    it('returns 503 (not 200) when the ownership lookup fails', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => undefined);
      prisma.tournament.findUnique.mockRejectedValue(new Error('db down'));
      const ctx = createContext(
        'TournamentsController',
        req({ params: { id: 't1' } }),
      );
      await expect(guard.canActivate(ctx)).rejects.toThrow(
        ServiceUnavailableException,
      );
    });
  });
});
