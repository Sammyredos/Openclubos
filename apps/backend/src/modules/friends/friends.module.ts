import { Module } from '@nestjs/common';
import { CacheModule } from '../../common/cache/cache.module';
import { PrismaService } from '../../common/prisma.service';
import { FriendsController } from './friends.controller';
import { FriendsGateway } from './friends.gateway';
import { FriendsService } from './friends.service';

@Module({
  imports: [CacheModule],
  controllers: [FriendsController],
  providers: [FriendsService, FriendsGateway, PrismaService],
  exports: [FriendsService, FriendsGateway],
})
export class FriendsModule {}
