import { Module } from '@nestjs/common';
import { PrismaModule } from '../../common/prisma.module';
import { RegistrationsModule } from '../registrations/registrations.module';
import { StripeController } from './stripe.controller';
import { StripeService } from './stripe.service';

@Module({
  imports: [PrismaModule, RegistrationsModule],
  controllers: [StripeController],
  providers: [StripeService],
  exports: [StripeService],
})
export class StripeModule {}
