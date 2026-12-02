import { createHmac, timingSafeEqual } from 'crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PaymentStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { RegistrationsService } from '../registrations/registrations.service';

export const STRIPE_SUPPORTED_CURRENCIES = ['USD', 'GBP', 'EUR', 'AED', 'NGN'] as const;

@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private readonly apiBase = 'https://api.stripe.com/v1';

  constructor(
    private readonly prisma: PrismaService,
    private readonly registrationsService: RegistrationsService,
  ) {}

  private getSecretKey(): string | null {
    const key = process.env.STRIPE_SECRET_KEY?.trim();
    return key ? key : null;
  }

  private getWebhookSecret(): string | null {
    const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    return secret ? secret : null;
  }

  getStatus() {
    return {
      configured: Boolean(this.getSecretKey()),
      webhookConfigured: Boolean(this.getWebhookSecret()),
      supportedCurrencies: [...STRIPE_SUPPORTED_CURRENCIES],
    };
  }

  async createRegistrationCheckoutSession(params: {
    registrationId: string;
    successUrl: string;
    cancelUrl: string;
    actorUserId?: string;
    actorRole?: string;
  }) {
    const secretKey = this.getSecretKey();
    if (!secretKey) {
      throw new ServiceUnavailableException(
        'Stripe is not configured yet. Add STRIPE_SECRET_KEY to enable international card payments (USD, GBP, EUR, AED).',
      );
    }

    const registration = await this.prisma.registration.findUnique({
      where: { id: params.registrationId },
      include: {
        user: { select: { id: true, email: true, firstName: true, lastName: true } },
        tournament: {
          select: {
            id: true,
            name: true,
            entryFee: true,
            currency: true,
            clubId: true,
          },
        },
      },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    if (
      params.actorUserId &&
      params.actorRole !== 'SUPER_ADMIN' &&
      params.actorRole !== 'CLUB_ADMIN' &&
      registration.userId !== params.actorUserId
    ) {
      throw new ForbiddenException('You can only pay for your own registration');
    }

    if (registration.paymentStatus === PaymentStatus.PAID) {
      throw new BadRequestException('This registration is already paid.');
    }

    const amountMajor = Number(registration.tournament.entryFee || 0);
    if (!Number.isFinite(amountMajor) || amountMajor <= 0) {
      throw new BadRequestException('This tournament does not have a payable entry fee.');
    }

    const currency = (registration.tournament.currency || 'USD').toUpperCase();
    const amountMinor = Math.round(amountMajor * 100);

    const form = new URLSearchParams();
    form.set('mode', 'payment');
    form.set('success_url', params.successUrl);
    form.set('cancel_url', params.cancelUrl);
    form.set('line_items[0][quantity]', '1');
    form.set('line_items[0][price_data][currency]', currency.toLowerCase());
    form.set('line_items[0][price_data][unit_amount]', String(amountMinor));
    form.set(
      'line_items[0][price_data][product_data][name]',
      `${registration.tournament.name} — Tournament Entry Fee`,
    );
    form.set('metadata[registrationId]', registration.id);
    form.set('metadata[tournamentId]', registration.tournament.id);
    form.set('metadata[userId]', registration.userId);
    if (registration.user?.email && !registration.user.email.endsWith('@phone.openclub.os')) {
      form.set('customer_email', registration.user.email);
    }

    const response = await fetch(`${this.apiBase}/checkout/sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });

    const data: any = await response.json().catch(() => null);
    if (!response.ok || !data?.id || !data?.url) {
      this.logger.error(
        `Stripe checkout session failed: ${data?.error?.message || response.statusText}`,
      );
      throw new BadRequestException(
        data?.error?.message || 'Unable to create Stripe checkout session.',
      );
    }

    return {
      sessionId: data.id as string,
      url: data.url as string,
      currency,
      amount: amountMajor,
    };
  }

  verifyWebhookSignature(rawBody: Buffer, signatureHeader: string): void {
    const webhookSecret = this.getWebhookSecret();
    if (!webhookSecret) {
      throw new ServiceUnavailableException('STRIPE_WEBHOOK_SECRET is not configured.');
    }
    if (!signatureHeader || !rawBody) {
      throw new BadRequestException('Missing Stripe webhook signature or payload.');
    }

    const parts = signatureHeader.split(',').map((p) => p.trim());
    const timestampPart = parts.find((p) => p.startsWith('t='));
    const v1Parts = parts
      .filter((p) => p.startsWith('v1='))
      .map((p) => p.slice(3));

    if (!timestampPart || v1Parts.length === 0) {
      throw new BadRequestException('Invalid Stripe-Signature header format.');
    }

    const timestamp = Number(timestampPart.slice(2));
    if (!Number.isFinite(timestamp)) {
      throw new BadRequestException('Invalid Stripe-Signature timestamp.');
    }

    // 5-minute replay protection window
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSeconds - timestamp) > 300) {
      throw new BadRequestException('Stripe webhook timestamp outside tolerance window.');
    }

    const signedPayload = `${timestamp}.${rawBody.toString('utf8')}`;
    const expectedSig = createHmac('sha256', webhookSecret)
      .update(signedPayload, 'utf8')
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    const matched = v1Parts.some((sig) => {
      const candidateBuf = Buffer.from(sig, 'utf8');
      return (
        candidateBuf.length === expectedBuf.length &&
        timingSafeEqual(candidateBuf, expectedBuf)
      );
    });

    if (!matched) {
      throw new BadRequestException('Invalid Stripe webhook signature.');
    }
  }

  async handleWebhookEvent(event: { type?: string; data?: { object?: any } }) {
    const eventType = event?.type;
    const obj = event?.data?.object;

    if (eventType === 'checkout.session.completed' && obj) {
      const registrationId = obj?.metadata?.registrationId as string | undefined;
      const isPaid = obj?.payment_status === 'paid';
      if (registrationId && isPaid) {
        const reference = `STRIPE_${obj.id || Date.now()}`;
        await this.registrationsService.confirmPayment(registrationId, reference);
        this.logger.log(
          `Confirmed Stripe payment ${reference} for registration ${registrationId}`,
        );
      }
    }

    return { received: true };
  }
}
