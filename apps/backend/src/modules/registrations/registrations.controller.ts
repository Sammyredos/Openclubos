import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  Query,
  UseGuards,
  Request,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PaymentStatus, RegistrationStatus, UserRole } from '@prisma/client';
import { SkipClubGuard } from '../../common/guards/club.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { InvitePlayerDto } from './dto/invite-player.dto';
import { RegisterTournamentDto } from './dto/register-tournament.dto';
import { RegistrationsService } from './registrations.service';

@Controller('registrations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RegistrationsController {
  constructor(private readonly registrationsService: RegistrationsService) {}

  @Post()
  @SkipClubGuard()
  register(@Request() req: any, @Body() dto: RegisterTournamentDto) {
    const headerKey =
      req.headers?.['x-idempotency-key'] || req.headers?.['idempotency-key'];
    if (headerKey && !dto.idempotencyKey) {
      dto.idempotencyKey = String(headerKey);
    }
    const role = req.user?.role as UserRole;
    const isAdmin =
      role === UserRole.SUPER_ADMIN || role === UserRole.CLUB_ADMIN;
    const userId = isAdmin && dto.userId ? dto.userId : req.user.id;
    return this.registrationsService.register(userId, dto, isAdmin, req.user);
  }

  @Post('invite')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.CLUB_ADMIN,
    UserRole.STAFF,
    UserRole.MANAGER,
  )
  @SkipClubGuard()
  invitePlayer(@Request() req: any, @Body() dto: InvitePlayerDto) {
    return this.registrationsService.invitePlayer(dto, req.user);
  }

  @Get('my')
  getMyRegistrations(
    @Request() req: any,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.registrationsService.getMyRegistrations(
      req.user.id,
      skip,
      take,
    );
  }

  @Get('stats')
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN)
  getStats(@Request() req: any, @Query('clubId') clubId?: string) {
    const role = req.user?.role as UserRole | undefined;
    const userClubId = req.user?.clubId as string | undefined;
    const effectiveClubId = role === UserRole.CLUB_ADMIN ? userClubId : clubId;
    return this.registrationsService.getStats(effectiveClubId);
  }

  @Get()
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN)
  findAll(
    @Request() req: any,
    @Query('clubId') clubId?: string,
    @Query('organizerId') organizerId?: string,
    @Query('tournamentId') tournamentId?: string,
    @Query('q') q?: string,
    @Query('status') status?: RegistrationStatus,
    @Query('disqualified') disqualified?: string,
    @Query('paymentStatus') paymentStatus?: PaymentStatus,
    @Query('userId') userId?: string,
    @Query('excludeWaitlist') excludeWaitlist?: string,
    @Query('waitlistOnly') waitlistOnly?: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('orderBy') orderBy?: 'registeredAt' | 'updatedAt',
  ) {
    const role = req.user?.role as UserRole | undefined;
    const userClubId = req.user?.clubId as string | undefined;
    const effectiveClubId =
      role === UserRole.CLUB_ADMIN ? userClubId : (clubId ?? organizerId);
    return this.registrationsService.findAll({
      clubId: effectiveClubId,
      tournamentId,
      q,
      status,
      disqualified:
        disqualified === 'true'
          ? true
          : disqualified === 'false'
            ? false
            : undefined,
      paymentStatus,
      userId,
      excludeWaitlist: excludeWaitlist === 'true',
      waitlistOnly: waitlistOnly === 'true',
      skip,
      take,
      orderBy,
    });
  }

  @Patch(':id/status')
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN)
  async updateStatus(
    @Request() req: any,
    @Param('id') id: string,
    @Body('status') status: RegistrationStatus,
  ) {
    const registration = await this.registrationsService.findOne(id);
    const role = req.user?.role as UserRole;
    const userClubId = req.user?.clubId;

    if (
      role === UserRole.CLUB_ADMIN &&
      registration.tournament.clubId !== userClubId
    ) {
      throw new ForbiddenException(
        'You do not have access to this registration',
      );
    }
    return this.registrationsService.updateStatus(id, status);
  }

  @Patch(':id/strokes')
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN)
  async addStrokes(
    @Request() req: any,
    @Param('id') id: string,
    @Body('delta') delta: number,
    @Body('idempotencyKey') bodyIdempotencyKey?: string,
  ) {
    const registration = await this.registrationsService.findOne(id);
    const role = req.user?.role as UserRole;
    const userClubId = req.user?.clubId;

    if (
      role === UserRole.CLUB_ADMIN &&
      registration.tournament.clubId !== userClubId
    ) {
      throw new ForbiddenException(
        'You do not have access to this registration',
      );
    }
    const idempotencyKey =
      bodyIdempotencyKey ||
      req.headers?.['x-idempotency-key'] ||
      req.headers?.['idempotency-key'];
    return this.registrationsService.addStrokes(
      id,
      Number(delta),
      idempotencyKey ? String(idempotencyKey) : undefined,
    );
  }

  @Patch(':id/strokes/clear')
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN)
  async clearStrokes(@Request() req: any, @Param('id') id: string) {
    const registration = await this.registrationsService.findOne(id);
    const role = req.user?.role as UserRole;
    const userClubId = req.user?.clubId;

    if (
      role === UserRole.CLUB_ADMIN &&
      registration.tournament.clubId !== userClubId
    ) {
      throw new ForbiddenException(
        'You do not have access to this registration',
      );
    }
    return this.registrationsService.clearStrokes(id);
  }

  @Patch(':id/payment')
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN)
  async confirmPayment(
    @Request() req: any,
    @Param('id') id: string,
    @Body('paymentReference') paymentReference: string,
  ) {
    const registration = await this.registrationsService.findOne(id);
    const role = req.user?.role as UserRole;
    const userClubId = req.user?.clubId;

    if (
      role === UserRole.CLUB_ADMIN &&
      registration.tournament.clubId !== userClubId
    ) {
      throw new ForbiddenException(
        'You do not have access to this registration',
      );
    }
    return this.registrationsService.confirmPayment(id, paymentReference);
  }

  @Patch(':id/payment-override')
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN)
  async overridePaymentStatus(
    @Request() req: any,
    @Param('id') id: string,
    @Body('paymentStatus') paymentStatus: 'PAID' | 'UNPAID' | 'REFUNDED',
  ) {
    if (!['PAID', 'UNPAID', 'REFUNDED'].includes(String(paymentStatus))) {
      throw new BadRequestException(
        'Invalid paymentStatus. Must be PAID, UNPAID, or REFUNDED.',
      );
    }
    const role = req.user?.role as UserRole;
    if (role !== UserRole.SUPER_ADMIN) {
      const registration = await this.registrationsService.findOne(id);
      if (registration.tournament.clubId !== req.user?.clubId) {
        throw new ForbiddenException(
          'You do not have access to this registration',
        );
      }
      if (
        paymentStatus === 'REFUNDED' &&
        !registration.tournament.isRefundable
      ) {
        throw new ForbiddenException(
          'Registrations can only be marked as refunded when the tournament has a refundable entry fee.',
        );
      }
      if (paymentStatus !== 'REFUNDED' && paymentStatus !== 'UNPAID') {
        throw new ForbiddenException(
          'Organizers can only reset payment to Unpaid or mark Refunded on refundable tournaments.',
        );
      }
    }
    return this.registrationsService.overridePaymentStatus(id, paymentStatus);
  }

  @Delete(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN)
  async remove(@Request() req: any, @Param('id') id: string) {
    const registration = await this.registrationsService.findOne(id);
    const role = req.user?.role as UserRole;
    const userClubId = req.user?.clubId;

    if (
      role === UserRole.CLUB_ADMIN &&
      registration.tournament.clubId !== userClubId
    ) {
      throw new ForbiddenException(
        'You do not have access to this registration',
      );
    }
    return this.registrationsService.remove(id);
  }
}
