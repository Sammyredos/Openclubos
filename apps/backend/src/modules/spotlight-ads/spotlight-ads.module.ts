import { Module } from '@nestjs/common';
import { PrismaModule } from '../../common/prisma.module';
import { CacheModule } from '../../common/cache/cache.module';
import { SpotlightAdsController } from './spotlight-ads.controller';
import { SpotlightAdsService } from './spotlight-ads.service';

@Module({
  imports: [PrismaModule, CacheModule],
  controllers: [SpotlightAdsController],
  providers: [SpotlightAdsService],
  exports: [SpotlightAdsService],
})
export class SpotlightAdsModule {}
