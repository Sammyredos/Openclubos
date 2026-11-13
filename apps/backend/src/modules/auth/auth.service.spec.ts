import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { CacheService } from '../../common/cache/cache.service';
import { PrismaService } from '../../common/prisma.service';
import { EmailService } from '../email/email.service';
import { JobsService } from '../jobs/jobs.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prismaService: any;
  let jwtService: any;
  let jobsService: any;
  let cacheService: any;
  let emailService: any;

  beforeEach(async () => {
    const mockPrismaService: any = {
      user: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      club: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn((callback: (tx: any) => any) =>
        callback(mockPrismaService),
      ),
    };

    const mockJwtService = {
      sign: jest.fn().mockReturnValue('mock-jwt-token'),
      verify: jest.fn(),
      decode: jest.fn(),
    };

    const mockJobsService = {
      queueEmail: jest.fn().mockResolvedValue(undefined),
    };

    const mockCacheService = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };

    const mockEmailService = {
      sendEmailVerificationOtp: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: JobsService, useValue: mockJobsService },
        { provide: CacheService, useValue: mockCacheService },
        { provide: EmailService, useValue: mockEmailService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prismaService = module.get<PrismaService>(PrismaService);
    jwtService = module.get<JwtService>(JwtService);
    jobsService = module.get<JobsService>(JobsService);
    cacheService = module.get<CacheService>(CacheService);
    emailService = module.get<EmailService>(EmailService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('register', () => {
    it('should throw ConflictException if user email already exists', async () => {
      prismaService.user.findFirst.mockResolvedValueOnce({
        id: '1',
        email: 'test@example.com',
      });

      await expect(
        service.register({
          email: 'test@example.com',
          password: 'Password123!',
          name: 'John Doe',
          gender: 'MALE' as any,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException if phone number is already registered', async () => {
      prismaService.user.findFirst
        .mockResolvedValueOnce(null) // email not taken
        .mockResolvedValueOnce({ id: '2', phone: '+2348012345678' }); // phone taken

      await expect(
        service.register({
          email: 'newuser@example.com',
          password: 'Password123!',
          name: 'John Doe',
          phone: '+2348012345678',
          gender: 'MALE' as any,
        }),
      ).rejects.toThrow(
        'This phone number is already registered to another account',
      );
    });

    it('should stage pending registration and send OTP without writing unverified user to DB', async () => {
      prismaService.user.findFirst.mockResolvedValue(null);

      const result = await service.register({
        email: 'john@example.com',
        password: 'Password123!',
        name: 'John Doe',
        gender: 'MALE',
      });

      expect(result.email).toBe('john@example.com');
      expect(result.firstName).toBe('John');
      expect(result.message).toContain('Verification code sent to email');
      // User is staged in cache, NOT created in PostgreSQL user table yet!
      expect(prismaService.user.create).not.toHaveBeenCalled();
      expect(cacheService.set).toHaveBeenCalled();
    });
  });

  describe('verifyEmail', () => {
    it('throws BadRequestException if OTP code is expired', async () => {
      cacheService.get.mockResolvedValue({
        email: 'expired@example.com',
        otpCode: '123456',
        expiresAt: new Date(Date.now() - 1000).toISOString(),
      });

      await expect(
        service.verifyEmail('123456', 'expired@example.com'),
      ).rejects.toThrow(BadRequestException);
    });

    it('creates active user in database and logs them in upon valid OTP verification', async () => {
      const mockHashedPassword = await bcrypt.hash(
        'SecureTestPassword123!',
        10,
      );
      const pendingData = {
        email: 'verified@example.com',
        firstName: 'Jane',
        lastName: 'Doe',
        password: mockHashedPassword,
        otpCode: '654321',
        expiresAt: new Date(Date.now() + 60000).toISOString(),
        role: 'PLAYER',
        handicap: 14,
      };

      cacheService.get.mockResolvedValue(pendingData);
      prismaService.user.findFirst.mockResolvedValue(null); // not existing yet

      const createdUser = {
        id: 'u-verified-1',
        email: 'verified@example.com',
        firstName: 'Jane',
        lastName: 'Doe',
        role: 'PLAYER',
        emailVerified: true,
        handicap: 14,
      };
      prismaService.user.create.mockResolvedValue(createdUser);

      const session = await service.verifyEmail(
        '654321',
        'verified@example.com',
      );

      expect(prismaService.user.create).toHaveBeenCalled();
      expect(session).toHaveProperty('accessToken');
      expect(session.user.email).toBe('verified@example.com');
    });

    it('rejects already-verified account login attempts without a valid token', async () => {
      cacheService.get.mockResolvedValue(null);
      prismaService.user.findFirst.mockResolvedValue(null);

      await expect(
        service.verifyEmail('000000', 'admin@example.com'),
      ).rejects.toThrow(BadRequestException);
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('rejects empty or whitespace verification tokens', async () => {
      await expect(
        service.verifyEmail('   ', 'admin@example.com'),
      ).rejects.toThrow(BadRequestException);
      expect(jwtService.sign).not.toHaveBeenCalled();
    });
  });

  describe('validateUser credentials & lockout', () => {
    it('throws UnauthorizedException if account is locked due to 5 failed attempts', async () => {
      cacheService.get.mockImplementationOnce(async (key: string) => {
        if (key.includes(':lockout')) return '1';
        return null;
      });

      await expect(
        service.validateUser('test@example.com', 'somePass'),
      ).rejects.toThrow('ACCOUNT_LOCKED_15_MIN');
    });

    it('increments failed counter and throws INVALID_CREDENTIALS on wrong password', async () => {
      const hashed = await bcrypt.hash('CorrectPass123!', 10);
      prismaService.user.findFirst.mockResolvedValue({
        id: 'u-1',
        email: 'test@example.com',
        password: hashed,
        emailVerified: true,
        status: 'ACTIVE',
        deletedAt: null,
      });

      cacheService.get.mockImplementation(async (key: string) => {
        if (key.includes(':lockout')) return null;
        if (key.includes(':failed')) return '0';
        return null;
      });

      await expect(
        service.validateUser('test@example.com', 'WrongPass'),
      ).rejects.toThrow('INVALID_CREDENTIALS');
      expect(cacheService.set).toHaveBeenCalledWith(
        expect.stringContaining('auth:failed:test@example.com'),
        '1',
        3600,
      );
    });

    it('starts lockout at 1 minute (60s) on 1st 5-strike failure and increments progressively on repeat lockouts', async () => {
      const hashed = await bcrypt.hash('CorrectPass123!', 10);
      prismaService.user.findFirst.mockResolvedValue({
        id: 'u-1',
        email: 'progressive@example.com',
        password: hashed,
        emailVerified: true,
        status: 'ACTIVE',
        deletedAt: null,
      });

      // 1st lockout (failedAttempts = 4 -> 5, tier = 0 -> 60s)
      cacheService.get.mockImplementation(async (key: string) => {
        if (key.includes(':lockout:')) return null;
        if (key.includes(':failed:')) return '4';
        if (key.includes(':lockout_tier:')) return '0';
        return null;
      });

      try {
        await service.validateUser('progressive@example.com', 'WrongPass');
        fail('Expected lockout exception');
      } catch (err: any) {
        const res = err.getResponse();
        expect(res.retryAfterSeconds).toBe(60);
        expect(res.lockoutTier).toBe(1);
      }

      // 2nd lockout (failedAttempts = 4 -> 5, tier = 1 -> 180s)
      cacheService.get.mockImplementation(async (key: string) => {
        if (key.includes(':lockout:')) return null;
        if (key.includes(':failed:')) return '4';
        if (key.includes(':lockout_tier:')) return '1';
        return null;
      });

      try {
        await service.validateUser('progressive@example.com', 'WrongPass');
        fail('Expected 2nd tier lockout exception');
      } catch (err: any) {
        const res = err.getResponse();
        expect(res.retryAfterSeconds).toBe(180);
        expect(res.lockoutTier).toBe(2);
      }
    });

    it('returns user without password on correct credentials', async () => {
      const password = 'CorrectPass123!';
      const hashed = await bcrypt.hash(password, 10);
      prismaService.user.findFirst.mockResolvedValue({
        id: 'u-1',
        email: 'test@example.com',
        password: hashed,
        emailVerified: true,
        status: 'ACTIVE',
        deletedAt: null,
      });

      const user = await service.validateUser('test@example.com', password);

      expect(user).toBeDefined();
      expect(user.id).toBe('u-1');
      expect(user.password).toBeUndefined();
      expect(cacheService.del).toHaveBeenCalledWith(
        expect.stringContaining('auth:failed:test@example.com'),
      );
    });
  });

  describe('login', () => {
    it('returns signed accessToken, refreshToken and formatted user payload', async () => {
      const user = {
        id: 'u-100',
        email: 'alex@example.com',
        role: 'PLAYER',
        firstName: 'Alex',
        lastName: 'Wright',
        handicap: 5.4,
      };

      const result = await service.login(user);

      expect(jwtService.sign).toHaveBeenCalled();
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.name).toBe('Alex Wright');
      expect(result.user.handicap).toBe(5.4);
    });
  });
});
