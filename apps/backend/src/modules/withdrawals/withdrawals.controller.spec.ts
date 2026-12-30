import { GUARDS_METADATA } from '@nestjs/common/constants';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ROLES_KEY } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { WithdrawalsController } from './withdrawals.controller';
import { WithdrawalsService } from './withdrawals.service';

describe('WithdrawalsController (Tenant & Role Scoping)', () => {
  let controller: WithdrawalsController;

  const mockWithdrawalsService = {
    getWallet: jest.fn(),
    getAdminStats: jest.fn(),
    getMyWithdrawals: jest.fn(),
    getAllWithdrawals: jest.fn(),
    requestWithdrawal: jest.fn(),
    approveWithdrawal: jest.fn(),
    rejectWithdrawal: jest.fn(),
    getBankAccounts: jest.fn(),
    createBankAccount: jest.fn(),
    updateBankAccount: jest.fn(),
    deleteBankAccount: jest.fn(),
    getNigerianBanks: jest.fn(),
    resolveAccount: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WithdrawalsController],
      providers: [
        { provide: WithdrawalsService, useValue: mockWithdrawalsService },
      ],
    }).compile();

    controller = module.get<WithdrawalsController>(WithdrawalsController);
  });

  it('restricts resolveAccount to staff/admin roles and protects class with JwtAuthGuard & RolesGuard', () => {
    const classGuards =
      Reflect.getMetadata(GUARDS_METADATA, WithdrawalsController) || [];
    expect(classGuards).toContain(JwtAuthGuard);
    expect(classGuards).toContain(RolesGuard);

    const resolveRoles = Reflect.getMetadata(
      ROLES_KEY,
      WithdrawalsController.prototype.resolveAccount,
    );
    expect(resolveRoles).toEqual([
      UserRole.SUPER_ADMIN,
      UserRole.CLUB_ADMIN,
      UserRole.MANAGER,
      UserRole.STAFF,
      UserRole.PLAYER,
    ]);
  });

  it('blocks non-SUPER_ADMIN without clubId or targeting another club on bank accounts', () => {
    const homelessManager = {
      user: { id: 'mgr-1', role: UserRole.MANAGER, clubId: undefined },
    };

    expect(() => controller.getBankAccounts(homelessManager, 'club-victim')).toThrow(
      ForbiddenException,
    );
    expect(() =>
      controller.createBankAccount(homelessManager, {
        clubId: 'club-victim',
        bankName: 'GTBank',
        accountNumber: '0123456789',
        accountName: 'Attacker',
      }),
    ).toThrow(ForbiddenException);
    expect(() =>
      controller.deleteBankAccount(homelessManager, 'bank-1', 'club-victim'),
    ).toThrow(ForbiddenException);

    const clubAdminA = {
      user: { id: 'admin-1', role: UserRole.CLUB_ADMIN, clubId: 'club-A' },
    };
    expect(() =>
      controller.updateBankAccount(clubAdminA, 'bank-1', {
        clubId: 'club-B',
        isDefault: true,
      }),
    ).toThrow(ForbiddenException);
    expect(() =>
      controller.deleteBankAccount(clubAdminA, 'bank-1', 'club-B'),
    ).toThrow(ForbiddenException);
  });

  it('allows SUPER_ADMIN to manage requested clubId and pins resolveAccount to req.user.clubId', () => {
    const superAdmin = {
      user: { id: 'super-1', role: UserRole.SUPER_ADMIN },
    };
    controller.createBankAccount(superAdmin, {
      clubId: 'club-target',
      bankName: 'GTBank',
      accountNumber: '0123456789',
      accountName: 'Target Club',
    });
    expect(mockWithdrawalsService.createBankAccount).toHaveBeenCalledWith(
      'club-target',
      expect.objectContaining({ bankName: 'GTBank' }),
    );

    expect(() =>
      controller.createBankAccount(superAdmin, {
        bankName: 'GTBank',
        accountNumber: '0123456789',
        accountName: 'No Club',
      }),
    ).toThrow(BadRequestException);

    const clubAdmin = {
      user: { id: 'admin-a', role: UserRole.CLUB_ADMIN, clubId: 'club-A' },
    };
    controller.resolveAccount(clubAdmin, {
      accountNumber: '0123456789',
      bankCode: '058',
    });
    expect(mockWithdrawalsService.resolveAccount).toHaveBeenCalledWith(
      { accountNumber: '0123456789', bankCode: '058' },
      'club-A',
      { role: UserRole.CLUB_ADMIN, userId: 'admin-a' },
    );
  });
});

