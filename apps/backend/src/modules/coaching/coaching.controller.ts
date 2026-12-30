import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { SkipClubGuard } from '../../common/guards/club.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { CoachingService } from './coaching.service';

@Controller('coaching')
export class CoachingController {
  constructor(private readonly coachingService: CoachingService) {}

  // ── Public / Player Discovery ──

  @UseGuards(OptionalJwtAuthGuard)
  @Get('clubs')
  @Header('Cache-Control', 'public, max-age=30, stale-while-revalidate=60')
  listClubs(@Query('search') search?: string) {
    return this.coachingService.listClubsWithPros(search);
  }

  @Get('clubs/:clubId/logo')
  @SkipClubGuard()
  async getClubLogo(
    @Req() req: any,
    @Param('clubId') clubId: string,
    @Res() res: Response,
  ) {
    const logo = await this.coachingService.getClubLogo(clubId);
    if (!logo) return res.status(404).end();
    if (logo.redirectUrl) return res.redirect(302, logo.redirectUrl);
    if (logo.etag && req.headers?.['if-none-match'] === logo.etag) {
      return res.status(304).end();
    }
    if (logo.etag) res.setHeader('ETag', logo.etag);
    res.setHeader('Content-Type', logo.contentType || 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    return res.send(logo.buffer);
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
      packId?: string;
      callbackUrl?: string;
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

  @UseGuards(JwtAuthGuard)
  @Post('bookings/:id/reschedule/respond')
  respondToRescheduleProposal(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { accept: boolean },
  ) {
    return this.coachingService.respondToRescheduleProposal(id, req.user.id, body?.accept === true);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('bookings/:id/cancel')
  cancelBooking(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { reason?: string },
  ) {
    return this.coachingService.cancelBooking(id, req.user.id, body?.reason);
  }

  @UseGuards(JwtAuthGuard)
  @Post('bookings/:id/review')
  submitReview(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { rating: number; comment?: string },
  ) {
    return this.coachingService.submitBookingReview(
      req.user.id,
      id,
      body?.rating,
      body?.comment,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('bookings/:id/dispute')
  disputeBooking(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { reason: string },
  ) {
    return this.coachingService.disputeBooking(req.user.id, id, body?.reason);
  }

  @UseGuards(JwtAuthGuard)
  @Get('packs/me')
  getMyPacks(@Req() req: any) {
    return this.coachingService.getMyPacks(req.user.id);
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
      bufferMinutes?: number;
      maxPlayers?: number;
      sessionCount?: number;
      packValidityDays?: number | null;
      price: number;
      currency?: string;
      paymentMode?: 'ADVANCE' | 'ONSITE';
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
      bufferMinutes?: number;
      maxPlayers?: number;
      sessionCount?: number;
      packValidityDays?: number | null;
      price?: number;
      paymentMode?: 'ADVANCE' | 'ONSITE';
      isActive?: boolean;
    },
  ) {
    return this.coachingService.updateService(req.user.id, serviceId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post('pro/plan')
  subscribeProPlan(
    @Req() req: any,
    @Body() body: { planType: 'MONTHLY' | 'MID_YEARLY' | 'YEARLY' },
  ) {
    return this.coachingService.subscribeProPlan(req.user.id, body?.planType || 'MONTHLY');
  }

  @UseGuards(JwtAuthGuard)
  @Post('pro/plan/initialize')
  initializeProPlanPayment(
    @Req() req: any,
    @Body() body: { planType: 'MONTHLY' | 'MID_YEARLY' | 'YEARLY' },
  ) {
    return this.coachingService.initializeProPlanPayment(req.user.id, body?.planType || 'MONTHLY');
  }

  @UseGuards(JwtAuthGuard)
  @Post('pro/plan/verify')
  verifyProPlanPayment(
    @Req() req: any,
    @Body() body: { paymentReference: string },
  ) {
    return this.coachingService.verifyProPlanPayment(req.user.id, body?.paymentReference);
  }

  @UseGuards(JwtAuthGuard)
  @Post('pro/plan/redeem-coupon')
  redeemProPlanCoupon(
    @Req() req: any,
    @Body() body: { code: string },
  ) {
    return this.coachingService.redeemProPlanCoupon(req.user.id, body?.code);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('pro/profile')
  updateOwnProProfile(
    @Req() req: any,
    @Body()
    body: {
      proBio?: string;
      proSpecialties?: string[];
    },
  ) {
    return this.coachingService.updateOwnProProfile(req.user.id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('pro/students')
  listProStudents(@Req() req: any, @Query('search') search?: string) {
    return this.coachingService.listProStudents(req.user.id, search);
  }

  @UseGuards(JwtAuthGuard)
  @Post('pro/bookings/on-behalf')
  bookOnBehalfOfPlayer(
    @Req() req: any,
    @Body()
    body: {
      serviceId: string;
      scheduledStart: string;
      playerId?: string;
      newPlayer?: {
        firstName: string;
        lastName: string;
        email: string;
        phone?: string;
        gender?: 'MALE' | 'FEMALE';
        homeClub?: string;
      };
      notes?: string;
    },
  ) {
    return this.coachingService.bookOnBehalfOfPlayer(req.user.id, body);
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
    @Body() body?: { coachNotes?: string },
  ) {
    return this.coachingService.markBookingCompleted(req.user.id, bookingId, body?.coachNotes);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('pro/bookings/:bookingId/no-show')
  markBookingNoShow(
    @Req() req: any,
    @Param('bookingId') bookingId: string,
    @Body() body?: { reason?: string },
  ) {
    return this.coachingService.markBookingNoShow(req.user.id, bookingId, body?.reason);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('pro/bookings/:bookingId/notes')
  saveCoachNotes(
    @Req() req: any,
    @Param('bookingId') bookingId: string,
    @Body() body: { coachNotes: string },
  ) {
    return this.coachingService.saveCoachNotes(req.user.id, bookingId, body?.coachNotes || '');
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
      countryCode?: string;
      routingCode?: string;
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
      reference?: string;
    },
  ) {
    return this.coachingService.processAdminPayout(req.user, payoutId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/pros/:memberId/feature')
  toggleFeaturedPro(
    @Req() req: any,
    @Param('memberId') memberId: string,
    @Body() body: { featured: boolean; days?: number },
  ) {
    return this.coachingService.toggleFeaturedPro(
      req.user,
      memberId,
      Boolean(body?.featured),
      body?.days,
    );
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
      monthlyPlanPrice?: number;
      midYearlyPlanPrice?: number;
      yearlyPlanPrice?: number;
      flatBookingFee?: number;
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
  @Patch('admin/applications/:id/endorse')
  endorseProApplication(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { endorsed: boolean; notes?: string },
  ) {
    return this.coachingService.endorseProApplication(req.user, id, body);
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

  // ── SuperAdmin Pro Plan Coupons ──

  @UseGuards(JwtAuthGuard)
  @Get('admin/coupons')
  listAdminCoupons(@Req() req: any) {
    return this.coachingService.listAdminCoupons(req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/coupons')
  createAdminCoupon(
    @Req() req: any,
    @Body()
    body: {
      code?: string;
      validityMonths: number;
      maxUses?: number;
      expiresAt?: string | null;
      note?: string | null;
    },
  ) {
    return this.coachingService.createAdminCoupon(req.user, body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('admin/coupons/:id')
  updateAdminCoupon(
    @Req() req: any,
    @Param('id') id: string,
    @Body()
    body: {
      isActive?: boolean;
      maxUses?: number;
      expiresAt?: string | null;
      note?: string | null;
    },
  ) {
    return this.coachingService.updateAdminCoupon(req.user, id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('admin/coupons/:id')
  deleteAdminCoupon(@Req() req: any, @Param('id') id: string) {
    return this.coachingService.deleteAdminCoupon(req.user, id);
  }
}
