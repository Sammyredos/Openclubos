import * as crypto from 'crypto';
import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { PaymentWebhooksController } from './payment-webhooks.controller';

describe('PaymentWebhooksController', () => {
  const mockRegistrationsService = {
    processPaymentWebhook: jest.fn(),
  };

  let controller: PaymentWebhooksController;
  const origEnv = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new PaymentWebhooksController(mockRegistrationsService as any);
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_paystack_secret';
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_stripe_secret';
    process.env.FLUTTERWAVE_WEBHOOK_HASH = 'flw_test_hash_secret';
  });

  afterAll(() => {
    process.env = origEnv;
  });

  describe('Paystack webhook', () => {
    it('accepts valid HMAC-SHA512 signature and processes charge.success', async () => {
      const payload = {
        event: 'charge.success',
        data: {
          id: 998877,
          reference: 'PSK_REF_123',
          metadata: { registrationId: 'reg-1' },
        },
      };
      const rawBody = Buffer.from(JSON.stringify(payload), 'utf8');
      const sig = crypto
        .createHmac('sha512', process.env.PAYSTACK_SECRET_KEY!)
        .update(rawBody)
        .digest('hex');

      mockRegistrationsService.processPaymentWebhook.mockResolvedValue({
        deduplicated: false,
      });

      const res = await controller.handlePaystackWebhook(
        { rawBody },
        sig,
        payload,
      );

      expect(res).toEqual({ deduplicated: false });
      expect(mockRegistrationsService.processPaymentWebhook).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: 'PAYSTACK',
          eventId: '998877',
          registrationId: 'reg-1',
          paymentReference: 'PSK_REF_123',
        }),
      );
    });

    it('rejects invalid signature with 401', async () => {
      const payload = { event: 'charge.success', data: {} };
      const rawBody = Buffer.from(JSON.stringify(payload), 'utf8');

      await expect(
        controller.handlePaystackWebhook({ rawBody }, 'bad_sig', payload),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockRegistrationsService.processPaymentWebhook).not.toHaveBeenCalled();
    });

    it('fails closed with 503 when PAYSTACK_SECRET_KEY is not configured', async () => {
      delete process.env.PAYSTACK_SECRET_KEY;
      await expect(
        controller.handlePaystackWebhook({ rawBody: Buffer.from('{}') }, 'abc', {}),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });

  describe('Stripe webhook', () => {
    it('accepts valid HMAC-SHA256 signature within 5-minute window', async () => {
      const payload = {
        id: 'evt_123',
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_456',
            metadata: { registrationId: 'reg-2' },
          },
        },
      };
      const rawBody = Buffer.from(JSON.stringify(payload), 'utf8');
      const ts = Math.floor(Date.now() / 1000);
      const sig = crypto
        .createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET!)
        .update(`${ts}.${rawBody.toString('utf8')}`)
        .digest('hex');

      mockRegistrationsService.processPaymentWebhook.mockResolvedValue({
        deduplicated: false,
      });

      await controller.handleStripeWebhook(
        { rawBody },
        `t=${ts},v1=${sig}`,
        payload,
      );

      expect(mockRegistrationsService.processPaymentWebhook).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: 'STRIPE',
          eventId: 'evt_123',
          registrationId: 'reg-2',
          paymentReference: 'pi_456',
        }),
      );
    });

    it('rejects replayed Stripe webhook older than 5 minutes', async () => {
      const rawBody = Buffer.from('{}', 'utf8');
      const oldTs = Math.floor(Date.now() / 1000) - 600;
      const sig = crypto
        .createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET!)
        .update(`${oldTs}.{}`)
        .digest('hex');

      await expect(
        controller.handleStripeWebhook({ rawBody }, `t=${oldTs},v1=${sig}`, {}),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('Flutterwave webhook', () => {
    it('accepts valid verif-hash and processes charge.completed', async () => {
      const payload = {
        event: 'charge.completed',
        data: {
          id: 555,
          status: 'successful',
          tx_ref: 'FLW_REF_99',
          meta: { registrationId: 'reg-3' },
        },
      };
      mockRegistrationsService.processPaymentWebhook.mockResolvedValue({
        deduplicated: false,
      });

      await controller.handleFlutterwaveWebhook(
        process.env.FLUTTERWAVE_WEBHOOK_HASH,
        payload,
      );

      expect(mockRegistrationsService.processPaymentWebhook).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: 'FLUTTERWAVE',
          eventId: '555',
          registrationId: 'reg-3',
          paymentReference: 'FLW_REF_99',
        }),
      );
    });

    it('rejects wrong verif-hash with 401', async () => {
      await expect(
        controller.handleFlutterwaveWebhook('wrong_hash', {}),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
