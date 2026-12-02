import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SkipClubGuard } from '../../common/guards/club.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { StripeService } from './stripe.service';

@ApiTags('Stripe Payments')
@Controller()
export class StripeController {
  constructor(private readonly stripeService: StripeService) {}

  @Get('stripe/status')
  @SkipClubGuard()
  getStatus() {
    return this.stripeService.getStatus();
  }

  @Post('stripe/checkout/registration')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @SkipClubGuard()
  async createRegistrationCheckout(
    @Request() req: any,
    @Body()
    body: {
      registrationId: string;
      successUrl?: string;
      cancelUrl?: string;
    },
  ) {
    if (!body?.registrationId) {
      throw new BadRequestException('registrationId is required.');
    }
    const frontendBase =
      (process.env.FRONTEND_URL || 'http://localhost:3000').split(',')[0].trim();
    const successUrl =
      body.successUrl || `${frontendBase}/payment/success?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = body.cancelUrl || `${frontendBase}/payment/cancel`;

    return this.stripeService.createRegistrationCheckoutSession({
      registrationId: body.registrationId,
      successUrl,
      cancelUrl,
      actorUserId: req.user?.id,
      actorRole: req.user?.role,
    });
  }

  @Post('webhooks/stripe')
  @SkipClubGuard()
  @HttpCode(HttpStatus.OK)
  async handleWebhook(
    @Req() req: any,
    @Headers('stripe-signature') signature: string,
    @Body() body: any,
  ) {
    const rawBody: Buffer = req.rawBody;
    this.stripeService.verifyWebhookSignature(rawBody, signature);
    return this.stripeService.handleWebhookEvent(body);
  }
}
