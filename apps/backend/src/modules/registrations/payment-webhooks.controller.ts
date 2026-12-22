import * as crypto from 'crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  Optional,
  Post,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipClubGuard } from '../../common/guards/club.guard';
import { CoachingService } from '../coaching/coaching.service';
import { SpotlightAdsService } from '../spotlight-ads/spotlight-ads.service';
import { RegistrationsService } from './registrations.service';

const STRIPE_TOLERANCE_SECONDS = 300; // 5-minute replay-attack window

function timingSafeHexEqual(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

@ApiTags('Payment Webhooks')
@Controller('webhooks/payments')
@SkipClubGuard()
export class PaymentWebhooksController {
  private readonly logger = new Logger(PaymentWebhooksController.name);

  constructor(
    private readonly registrationsService: RegistrationsService,
    @Optional() private readonly coachingService?: CoachingService,
    @Optional() private readonly spotlightAdsService?: SpotlightAdsService,
  ) {}

  @Post('paystack')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Paystack HMAC-SHA512 signed payment webhook' })
  async handlePaystackWebhook(
    @Req() req: any,
    @Headers('x-paystack-signature') signature: string | undefined,
    @Body() body: Record<string, any>,
  ) {
    const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (!secret) {
      this.logger.error('Paystack webhook rejected: PAYSTACK_SECRET_KEY not configured');
      throw new ServiceUnavailableException('Paystack webhook secret is not configured');
    }
    if (!signature) {
      throw new UnauthorizedException('Missing x-paystack-signature header');
    }

    const rawBody: Buffer = Buffer.isBuffer(req.rawBody)
      ? req.rawBody
      : Buffer.from(JSON.stringify(body ?? {}), 'utf8');

    const expectedSig = crypto
      .createHmac('sha512', secret)
      .update(rawBody)
      .digest('hex');

    if (!timingSafeHexEqual(expectedSig, signature.trim())) {
      this.logger.warn('Rejected Paystack webhook with invalid HMAC signature');
      throw new UnauthorizedException('Invalid Paystack webhook signature');
    }

    const eventType = String(body?.event || '');
    if (eventType !== 'charge.success') {
      return { received: true, ignored: true, event: eventType };
    }

    const data = body?.data || {};
    const reference = String(data.reference || '').trim();
    const metadataType = String(data.metadata?.type || '').toUpperCase();
    const coachingBookingId = String(
      data.metadata?.bookingId || data.metadata?.booking_id || '',
    ).trim();

    // Route Pro Coaching Plans (OC_PROPLAN_...) to CoachingService
    if (
      this.coachingService &&
      (metadataType === 'PRO_COACHING_PLAN' || reference.startsWith('OC_PROPLAN_'))
    ) {
      return this.coachingService.confirmProPlanFromWebhook({
        reference,
        amountKobo: Number(data.amount ?? 0),
      });
    }

    // Route Organizer Spotlight Sponsorships (OC_SPOT_...) to SpotlightAdsService
    if (
      this.spotlightAdsService &&
      (metadataType === 'SPOTLIGHT_SPONSORSHIP' || reference.startsWith('OC_SPOT_'))
    ) {
      return this.spotlightAdsService.confirmSponsorshipFromWebhook({
        reference,
        amountKobo: Number(data.amount ?? 0),
      });
    }

    // Route Pro Coaching bookings to CoachingService (idempotent confirmation even if client closed tab)
    if (
      this.coachingService &&
      (metadataType === 'COACHING_BOOKING' ||
        coachingBookingId ||
        reference.startsWith('OC_COACH_'))
    ) {
      return this.coachingService.confirmBookingFromWebhook({
        reference,
        bookingId: coachingBookingId || undefined,
        amountKobo: Number(data.amount ?? 0),
      });
    }

    const registrationId = String(
      data.metadata?.registrationId || data.metadata?.registration_id || '',
    ).trim();
    const eventId = String(data.id || reference || '').trim();

    if (!registrationId || !reference || !eventId) {
      throw new BadRequestException(
        'Missing registrationId or payment reference in Paystack webhook payload',
      );
    }

    return this.registrationsService.processPaymentWebhook({
      provider: 'PAYSTACK',
      eventId,
      type: eventType,
      registrationId,
      paymentReference: reference,
      payload: body,
    });
  }

  @Post('stripe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Stripe HMAC-SHA256 signed payment webhook' })
  async handleStripeWebhook(
    @Req() req: any,
    @Headers('stripe-signature') signatureHeader: string | undefined,
    @Body() body: Record<string, any>,
  ) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!secret) {
      this.logger.error('Stripe webhook rejected: STRIPE_WEBHOOK_SECRET not configured');
      throw new ServiceUnavailableException('Stripe webhook secret is not configured');
    }
    if (!signatureHeader) {
      throw new UnauthorizedException('Missing stripe-signature header');
    }

    const parts = signatureHeader.split(',').map((p) => p.trim());
    const timestampPart = parts.find((p) => p.startsWith('t='));
    const v1Parts = parts
      .filter((p) => p.startsWith('v1='))
      .map((p) => p.slice(3));

    const timestamp = timestampPart ? Number(timestampPart.slice(2)) : NaN;
    if (!Number.isFinite(timestamp) || v1Parts.length === 0) {
      throw new UnauthorizedException('Malformed stripe-signature header');
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSeconds - timestamp) > STRIPE_TOLERANCE_SECONDS) {
      throw new UnauthorizedException('Stripe webhook timestamp outside allowed tolerance');
    }

    const rawBodyStr = Buffer.isBuffer(req.rawBody)
      ? req.rawBody.toString('utf8')
      : JSON.stringify(body ?? {});
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(`${timestamp}.${rawBodyStr}`)
      .digest('hex');

    const isValid = v1Parts.some((sig) => timingSafeHexEqual(expectedSig, sig));
    if (!isValid) {
      this.logger.warn('Rejected Stripe webhook with invalid HMAC signature');
      throw new UnauthorizedException('Invalid Stripe webhook signature');
    }

    const eventType = String(body?.type || '');
    if (
      eventType !== 'checkout.session.completed' &&
      eventType !== 'payment_intent.succeeded'
    ) {
      return { received: true, ignored: true, event: eventType };
    }

    const obj = body?.data?.object || {};
    const registrationId = String(
      obj.metadata?.registrationId || obj.client_reference_id || '',
    ).trim();
    const paymentReference = String(
      obj.payment_intent || obj.id || '',
    ).trim();
    const eventId = String(body?.id || paymentReference || '').trim();

    if (!registrationId || !paymentReference || !eventId) {
      throw new BadRequestException(
        'Missing registrationId or paymentReference in Stripe webhook payload',
      );
    }

    return this.registrationsService.processPaymentWebhook({
      provider: 'STRIPE',
      eventId,
      type: eventType,
      registrationId,
      paymentReference,
      payload: body,
    });
  }

  @Post('flutterwave')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Flutterwave verif-hash signed payment webhook' })
  async handleFlutterwaveWebhook(
    @Headers('verif-hash') verifHash: string | undefined,
    @Body() body: Record<string, any>,
  ) {
    const secretHash = process.env.FLUTTERWAVE_WEBHOOK_HASH?.trim();
    if (!secretHash) {
      this.logger.error(
        'Flutterwave webhook rejected: FLUTTERWAVE_WEBHOOK_HASH not configured',
      );
      throw new ServiceUnavailableException(
        'Flutterwave webhook hash is not configured',
      );
    }
    if (!verifHash || !timingSafeHexEqual(secretHash, verifHash.trim())) {
      this.logger.warn('Rejected Flutterwave webhook with invalid verif-hash');
      throw new UnauthorizedException('Invalid Flutterwave webhook signature');
    }

    const eventType = String(body?.event || '');
    const data = body?.data || {};
    if (
      eventType !== 'charge.completed' ||
      String(data.status || '').toLowerCase() !== 'successful'
    ) {
      return { received: true, ignored: true, event: eventType };
    }

    const registrationId = String(
      data.meta?.registrationId || body?.meta_data?.registrationId || '',
    ).trim();
    const paymentReference = String(
      data.tx_ref || data.flw_ref || data.id || '',
    ).trim();
    const eventId = String(data.id || paymentReference || '').trim();

    if (!registrationId || !paymentReference || !eventId) {
      throw new BadRequestException(
        'Missing registrationId or tx_ref in Flutterwave webhook payload',
      );
    }

    return this.registrationsService.processPaymentWebhook({
      provider: 'FLUTTERWAVE',
      eventId,
      type: eventType,
      registrationId,
      paymentReference,
      payload: body,
    });
  }
}
