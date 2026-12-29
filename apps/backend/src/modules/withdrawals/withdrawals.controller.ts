import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole, WithdrawalStatus } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ApproveWithdrawalDto } from './dto/approve-withdrawal.dto';
import {
  CreateBankAccountDto,
  UpdateBankAccountDto,
} from './dto/bank-account.dto';
import { RejectWithdrawalDto } from './dto/reject-withdrawal.dto';
import { RequestWithdrawalDto } from './dto/request-withdrawal.dto';
import { ResolveAccountDto } from './dto/resolve-account.dto';
import { WithdrawalsService } from './withdrawals.service';

@ApiTags('Withdrawals & Wallets')
@ApiBearerAuth('JWT-auth')
@Controller('withdrawals')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WithdrawalsController {
  constructor(private readonly withdrawalsService: WithdrawalsService) { }

  @Get('wallet')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.CLUB_ADMIN,
    UserRole.MANAGER,
    UserRole.STAFF,
  )
  async getWallet(@Request() req: any, @Query('clubId') clubId?: string) {
    const role = req.user?.role as UserRole;
    const userClubId = req.user?.clubId;

    const targetClubId =
      role === UserRole.SUPER_ADMIN ? clubId || userClubId : userClubId;
    if (!targetClubId) {
      // Super admin without specific club: return aggregated stats view
      const stats = await this.withdrawalsService.getAdminStats();
      return {
        balance: stats.totalActiveHold,
        availableBalance: stats.totalActiveHold,
        lockedBalance: stats.pendingAmount,
        pendingBalance: stats.pendingAmount,
        totalWithdrawn: stats.totalDisbursed,
        totalRevenue:
          stats.totalActiveHold + stats.pendingAmount + stats.totalDisbursed,
        currency: 'NGN',
      };
    }

    return this.withdrawalsService.getWallet(targetClubId);
  }

  @Get('admin/stats')
  @Roles(UserRole.SUPER_ADMIN)
  getAdminStats() {
    return this.withdrawalsService.getAdminStats();
  }

  @Get('admin/transactions')
  @Roles(UserRole.SUPER_ADMIN)
  getAdminPlatformTransactions() {
    return this.withdrawalsService.getAdminPlatformTransactions();
  }

  @Get('my')
  @Roles(UserRole.CLUB_ADMIN, UserRole.MANAGER, UserRole.STAFF)
  getMyWithdrawals(
    @Request() req: any,
    @Query('status') status?: WithdrawalStatus,
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    const clubId = this.resolveScopedClubId(req, undefined, true)!;
    return this.withdrawalsService.getMyWithdrawals(clubId, {
      status,
      take: take ? parseInt(take, 10) : undefined,
      skip: skip ? parseInt(skip, 10) : undefined,
    });
  }

  @Get('all')
  @Roles(UserRole.SUPER_ADMIN)
  getAllWithdrawals(
    @Query('status') status?: WithdrawalStatus,
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    return this.withdrawalsService.getAllWithdrawals({
      status,
      take: take ? parseInt(take, 10) : undefined,
      skip: skip ? parseInt(skip, 10) : undefined,
    });
  }

  @Post('request')
  @Roles(UserRole.CLUB_ADMIN, UserRole.MANAGER)
  requestWithdrawal(@Request() req: any, @Body() dto: RequestWithdrawalDto) {
    const headerKey =
      req.headers?.['x-idempotency-key'] || req.headers?.['idempotency-key'];
    if (headerKey && !dto.idempotencyKey) {
      dto.idempotencyKey = String(headerKey);
    }
    const clubId = this.resolveScopedClubId(req, undefined, true)!;
    return this.withdrawalsService.requestWithdrawal(req.user.id, clubId, dto);
  }

  @Post(':id/approve')
  @Roles(UserRole.SUPER_ADMIN)
  approveWithdrawal(
    @Request() req: any,
    @Param('id') id: string,
    @Body() dto: ApproveWithdrawalDto,
  ) {
    const headerKey =
      req.headers?.['x-idempotency-key'] || req.headers?.['idempotency-key'];
    if (headerKey && !dto.idempotencyKey) {
      dto.idempotencyKey = String(headerKey);
    }
    return this.withdrawalsService.approveWithdrawal(req.user.id, id, dto);
  }

  @Post(':id/reject')
  @Roles(UserRole.SUPER_ADMIN)
  rejectWithdrawal(
    @Request() req: any,
    @Param('id') id: string,
    @Body() dto: RejectWithdrawalDto,
  ) {
    return this.withdrawalsService.rejectWithdrawal(req.user.id, id, dto);
  }

  private resolveScopedClubId(
    req: any,
    requestedClubId: string | undefined,
    requireClubId: boolean,
  ): string | undefined {
    const role = req.user?.role as UserRole | undefined;
    const userClubId = req.user?.clubId as string | undefined;

    if (role === UserRole.SUPER_ADMIN) {
      const effectiveClubId = requestedClubId || userClubId;
      if (requireClubId && !effectiveClubId) {
        throw new BadRequestException('clubId is required');
      }
      return effectiveClubId;
    }

    if (!userClubId) {
      throw new ForbiddenException(
        'You must be associated with a club to access club withdrawals',
      );
    }

    if (requestedClubId && requestedClubId !== userClubId) {
      throw new ForbiddenException(
        'You cannot access bank accounts for another club',
      );
    }

    return userClubId;
  }

  @Get('bank-accounts')
  @Roles(UserRole.CLUB_ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  getBankAccounts(@Request() req: any, @Query('clubId') clubId?: string) {
    const effectiveClubId = this.resolveScopedClubId(req, clubId, false);
    return this.withdrawalsService.getBankAccounts(effectiveClubId);
  }

  @Post('bank-accounts')
  @Roles(UserRole.CLUB_ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  createBankAccount(
    @Request() req: any,
    @Body() dto: CreateBankAccountDto & { clubId?: string },
  ) {
    const effectiveClubId = this.resolveScopedClubId(req, dto.clubId, true)!;
    return this.withdrawalsService.createBankAccount(effectiveClubId, dto);
  }

  @Patch('bank-accounts/:id')
  @Roles(UserRole.CLUB_ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  updateBankAccount(
    @Request() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateBankAccountDto & { clubId?: string },
  ) {
    const effectiveClubId = this.resolveScopedClubId(req, dto.clubId, true)!;
    return this.withdrawalsService.updateBankAccount(effectiveClubId, id, dto);
  }

  @Delete('bank-accounts/:id')
  @Roles(UserRole.CLUB_ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  deleteBankAccount(
    @Request() req: any,
    @Param('id') id: string,
    @Query('clubId') queryClubId?: string,
  ) {
    const effectiveClubId = this.resolveScopedClubId(req, queryClubId, true)!;
    return this.withdrawalsService.deleteBankAccount(effectiveClubId, id);
  }

  @Get('banks')
  getNigerianBanks(@Query('country') country?: string) {
    return this.withdrawalsService.getBanksByCountry(country);
  }

  @Post('resolve-account')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.CLUB_ADMIN,
    UserRole.MANAGER,
    UserRole.STAFF,
    UserRole.PLAYER,
  )
  resolveAccount(@Request() req: any, @Body() dto: ResolveAccountDto) {
    const isPlayer = req.user?.role === UserRole.PLAYER;
    const effectiveClubId = isPlayer
      ? undefined
      : this.resolveScopedClubId(req, undefined, false);
    return this.withdrawalsService.resolveAccount(dto, effectiveClubId, {
      userId: req.user?.id,
      role: req.user?.role,
    });
  }
}
