import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../common/prisma.service';
import { SubscriptionsService } from './subscriptions.service';

describe('SubscriptionsService', () => {
  let service: SubscriptionsService;

  const mockPrisma = {
    subscriptionPlan: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    subscription: {
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<SubscriptionsService>(SubscriptionsService);
  });

  it('rejects negative or invalid plan amounts on create and update', async () => {
    await expect(
      service.create({ name: 'Free Hack', amount: -50 }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.create({ name: 'Invalid', amount: 'not-a-number' }),
    ).rejects.toThrow(BadRequestException);
    expect(mockPrisma.subscriptionPlan.create).not.toHaveBeenCalled();

    mockPrisma.subscriptionPlan.findUnique.mockResolvedValue({
      id: 'plan-1',
      name: 'Pro',
      description: 'Desc',
      amount: 10000,
      currency: 'NGN',
      billingCycle: 'MONTHLY',
      targetAudience: 'ORGANIZER',
      features: [],
      isActive: true,
    });

    await expect(service.update('plan-1', { amount: -1 })).rejects.toThrow(
      BadRequestException,
    );
    expect(mockPrisma.subscriptionPlan.update).not.toHaveBeenCalled();
  });

  it('creates and updates plans cleanly with valid amounts', async () => {
    mockPrisma.subscriptionPlan.create.mockResolvedValue({
      id: 'plan-1',
      name: 'Pro',
      amount: 15000,
    });
    const created = await service.create({
      name: 'Pro',
      amount: 15000,
      billingCycle: 'MONTHLY',
    });
    expect(created.amount).toBe(15000);

    mockPrisma.subscriptionPlan.findUnique.mockResolvedValueOnce(null);
    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });
});

