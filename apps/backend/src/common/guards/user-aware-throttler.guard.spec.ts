import { UserAwareThrottlerGuard } from './user-aware-throttler.guard';

describe('UserAwareThrottlerGuard', () => {
  let guard: UserAwareThrottlerGuard;

  beforeEach(() => {
    guard = new UserAwareThrottlerGuard(
      {} as any,
      {} as any,
      {} as any,
    );
  });

  it('scopes login and auth requests by IP + normalized email so one user never blocks another user', async () => {
    const reqUserA = {
      ip: '127.0.0.1',
      body: { email: '  PlayerOne@Example.com ' },
    };
    const reqUserB = {
      ip: '127.0.0.1',
      body: { email: 'playertwo@example.com' },
    };

    const trackerA = await (guard as any).getTracker(reqUserA);
    const trackerB = await (guard as any).getTracker(reqUserB);

    expect(trackerA).toBe('127.0.0.1:email:playerone@example.com');
    expect(trackerB).toBe('127.0.0.1:email:playertwo@example.com');
    expect(trackerA).not.toBe(trackerB);
  });

  it('scopes authenticated requests by user ID', async () => {
    const req = {
      ip: '127.0.0.1',
      user: { id: 'user-uuid-123' },
    };

    const tracker = await (guard as any).getTracker(req);
    expect(tracker).toBe('user:user-uuid-123');
  });

  it('falls back to IP tracker when neither user nor email is present', async () => {
    const req = {
      ips: ['203.0.113.10'],
      body: {},
    };

    const tracker = await (guard as any).getTracker(req);
    expect(tracker).toBe('ip:203.0.113.10');
  });
});

