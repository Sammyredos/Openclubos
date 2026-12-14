import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { CoachingService } from './coaching.service';

@Controller('coaching')
export class CoachingController {
  constructor(private readonly coachingService: CoachingService) {}

  // ── Public / Player Discovery ──

  @UseGuards(OptionalJwtAuthGuard)
  @Get('clubs')
  listClubs(@Query('search') search?: string) {
    return this.coachingService.listClubsWithPros(search);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get('clubs/:clubId/pros')
  listClubPros(
    @Param('clubId') clubId: string,
    @Query('specialty') specialty?: string,
  ) {
    return this.coachingService.listClubPros(clubId, specialty);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get('pros/:proId')
  getProProfile(@Param('proId') proId: string) {
    return this.coachingService.getProProfile(proId);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get('pros/:proId/slots')
  getAvailableSlots(
    @Param('proId') proId: string,
    @Query('serviceId') serviceId: string,
    @Query('date') date: string,
  ) {
    return this.coachingService.getAvailableSlots(proId, serviceId, date);
  }

  @Get('pros/:proId/unavailable-dates')
  getUnavailableDates(
    @Param('proId') proId: string,
    @Query('days') days?: string,
  ) {
    return this.coachingService.getUnavailableDates(proId, days ? Number(days) : 30);
  }

  // ── Authenticated Player Bookings ──

  @UseGuards(JwtAuthGuard)
  @Post('bookings')
  createBooking(
    @Req() req: any,
    @Body()
    body: {
      serviceId: string;
      scheduledStart: string;
      notes?: string;
    },
  ) {
    return this.coachingService.createBooking(req.user.id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post('bookings/:id/verify-payment')
  verifyPayment(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { paymentReference?: string },
  ) {
    return this.coachingService.verifyBookingPayment(
      id,
      req.user.id,
      body?.paymentReference,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get('bookings/me')
  getMyBookings(@Req() req: any) {
    return this.coachingService.getMyPlayerBookings(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('bookings/:id/reschedule')
  rescheduleBooking(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { scheduledStart: string },
  ) {
    return this.coachingService.rescheduleBooking(
      id,
      req.user.id,
      body.scheduledStart,
    );
  }

  // ── Verified Pro Studio Endpoints ──

  @UseGuards(JwtAuthGuard)
  @Get('pro/dashboard')
  getProDashboard(@Req() req: any) {
    return this.coachingService.getProDashboard(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('pro/services')
  createService(
    @Req() req: any,
    @Body()
    body: {
      title: string;
      description?: string;
      category?: string;
      durationMinutes: number;
      price: number;
      currency?: string;
    },
  ) {
    return this.coachingService.createService(req.user.id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('pro/services/:serviceId')
  updateService(
    @Req() req: any,
    @Param('serviceId') serviceId: string,
    @Body()
    body: {
      title?: string;
      description?: string;
      category?: string;
      durationMinutes?: number;
      price?: number;
      isActive?: boolean;
    },
  ) {
    return this.coachingService.updateService(req.user.id, serviceId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Put('pro/availability')
  upsertAvailability(
    @Req() req: any,
    @Body()
    body: {
      slots: Array<{
        dayOfWeek: number;
        startTime: string;
        endTime: string;
        isActive: boolean;
      }>;
    },
  ) {
    return this.coachingService.upsertAvailability(req.user.id, body.slots);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('pro/bookings/:bookingId/complete')
  markBookingCompleted(
    @Req() req: any,
    @Param('bookingId') bookingId: string,
  ) {
    return this.coachingService.markBookingCompleted(req.user.id, bookingId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('pro/blocked-slots')
  createBlockedSlot(
    @Req() req: any,
    @Body()
    body: {
      startDate: string;
      endDate?: string;
      fullDay?: boolean;
      startTime?: string;
      endTime?: string;
      reason?: string;
    },
  ) {
    return this.coachingService.createBlockedSlot(req.user.id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('pro/blocked-slots/:slotId')
  deleteBlockedSlot(@Req() req: any, @Param('slotId') slotId: string) {
    return this.coachingService.deleteBlockedSlot(req.user.id, slotId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('pro/payouts')
  getProPayouts(@Req() req: any) {
    return this.coachingService.getProPayoutsAndTransactions(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('pro/payouts')
  requestProPayout(
    @Req() req: any,
    @Body()
    body: {
      amount: number;
      bankName: string;
      accountNumber: string;
      accountName: string;
      idempotencyKey?: string;
    },
  ) {
    return this.coachingService.requestProPayout(req.user.id, body);
  }

  // ── Admin (Club Admin & Super Admin) Endpoints ──

  @UseGuards(JwtAuthGuard)
  @Get('admin/overview')
  getAdminOverview(
    @Req() req: any,
    @Query('clubId') clubId?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.coachingService.listAdminOverview(req.user, {
      clubId,
      status,
      search,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/pros/:memberId/verify')
  verifyProStatus(
    @Req() req: any,
    @Param('memberId') memberId: string,
    @Body()
    body: {
      isVerifiedPro: boolean;
      proBio?: string;
      proSpecialties?: string[];
      proExperienceYears?: number | null;
      proTourId?: string | null;
    },
  ) {
    return this.coachingService.verifyProStatus(memberId, body, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/pros/:memberId/details')
  getAdminProDetails(
    @Req() req: any,
    @Param('memberId') memberId: string,
  ) {
    return this.coachingService.getAdminProDetails(req.user, memberId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/payouts')
  getAdminPayouts(
    @Req() req: any,
    @Query('clubId') clubId?: string,
    @Query('status') status?: string,
  ) {
    return this.coachingService.listAdminPayoutsAndTransactions(req.user, {
      clubId,
      status,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/payouts/:payoutId')
  processAdminPayout(
    @Req() req: any,
    @Param('payoutId') payoutId: string,
    @Body()
    body: {
      status: 'APPROVED' | 'PAID' | 'REJECTED';
      adminNotes?: string;
    },
  ) {
    return this.coachingService.processAdminPayout(req.user, payoutId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('config')
  getConfig() {
    return this.coachingService.getPlatformConfig();
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/config')
  updateConfig(
    @Req() req: any,
    @Body()
    body: {
      platformFeePercent?: number;
      rescheduleCutoffHours?: number;
      maxReschedules?: number;
    },
  ) {
    return this.coachingService.updatePlatformConfig(req.user, body);
  }

  // ── Pro Coaching Applications (Player → Super Admin ONLY) ──

  @UseGuards(JwtAuthGuard)
  @Get('applications/me')
  getMyProApplication(@Req() req: any) {
    return this.coachingService.getMyProApplication(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('applications')
  submitProApplication(
    @Req() req: any,
    @Body()
    body: {
      clubName?: string;
      proTourId?: string;
      experienceYears?: number;
      specialties?: string[];
      bio: string;
      certifications?: string;
      idDocumentUrl?: string;
      idDocumentName?: string;
      proCertificateUrl?: string;
      proCertificateName?: string;
    },
  ) {
    return this.coachingService.submitProApplication(req.user.id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/applications')
  listAdminProApplications(@Req() req: any, @Query('status') status?: string) {
    return this.coachingService.listAdminProApplications(req.user, status);
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/applications/:id')
  getAdminProApplicationById(@Req() req: any, @Param('id') id: string) {
    return this.coachingService.getAdminProApplicationById(req.user, id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/applications/:id/review')
  reviewAdminProApplication(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { status: 'APPROVED' | 'REJECTED'; reviewNotes?: string },
  ) {
    return this.coachingService.reviewAdminProApplication(req.user, id, body);
  }
}
