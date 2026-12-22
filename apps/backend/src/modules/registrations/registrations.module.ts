import { Module } from '@nestjs/common';
import { CoachingModule } from '../coaching/coaching.module';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SpotlightAdsModule } from '../spotlight-ads/spotlight-ads.module';
import { PaymentWebhooksController } from './payment-webhooks.controller';
import { PublicRegistrationsController } from './public-registrations.controller';
import { RegistrationsController } from './registrations.controller';
import { RegistrationsService } from './registrations.service';

@Module({
  imports: [JobsModule, NotificationsModule, CoachingModule, SpotlightAdsModule],
  controllers: [
    RegistrationsController,
    PublicRegistrationsController,
    PaymentWebhooksController,
  ],
  providers: [RegistrationsService],
  exports: [RegistrationsService],
})
export class RegistrationsModule {}
