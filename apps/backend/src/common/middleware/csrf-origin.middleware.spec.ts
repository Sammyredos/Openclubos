import { ForbiddenException } from '@nestjs/common';
import { CsrfOriginMiddleware } from './csrf-origin.middleware';

describe('CsrfOriginMiddleware', () => {
  const middleware = new CsrfOriginMiddleware();
  const origEnv = { ...process.env };

  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    process.env.FRONTEND_URL = 'https://app.openclubos.com,https://tv.openclubos.com';
  });

  afterAll(() => {
    process.env = origEnv;
  });

  it('blocks cross-site cookie-authenticated POST in production', () => {
    const next = jest.fn();
    const req: any = {
      method: 'POST',
      originalUrl: '/api/tournaments',
      headers: { origin: 'https://evil-attacker.com' },
      cookies: { accessToken: 'jwt-cookie' },
    };

    expect(() => middleware.use(req, {} as any, next)).toThrow(ForbiddenException);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows cookie-authenticated POST from an allowlisted FRONTEND_URL origin', () => {
    const next = jest.fn();
    const req: any = {
      method: 'POST',
      originalUrl: '/api/tournaments',
      headers: { origin: 'https://app.openclubos.com' },
      cookies: { accessToken: 'jwt-cookie' },
    };

    middleware.use(req, {} as any, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('allows Bearer-authenticated mobile/API POST regardless of origin', () => {
    const next = jest.fn();
    const req: any = {
      method: 'POST',
      originalUrl: '/api/scores',
      headers: { authorization: 'Bearer some-jwt-token' },
      cookies: { accessToken: 'stale-cookie' },
    };

    middleware.use(req, {} as any, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('allows signed payment webhooks through without origin header', () => {
    const next = jest.fn();
    const req: any = {
      method: 'POST',
      originalUrl: '/api/webhooks/payments/paystack',
      headers: {},
      cookies: { accessToken: 'ignored' },
    };

    middleware.use(req, {} as any, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('allows safe GET requests through', () => {
    const next = jest.fn();
    const req: any = {
      method: 'GET',
      originalUrl: '/api/tournaments',
      headers: { origin: 'https://anything.com' },
      cookies: { accessToken: 'jwt-cookie' },
    };

    middleware.use(req, {} as any, next);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
