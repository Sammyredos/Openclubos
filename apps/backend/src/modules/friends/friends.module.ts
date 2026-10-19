import { Module } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { FriendsController } from './friends.controller';
import { FriendsGateway } from './friends.gateway';
import { FriendsService } from './friends.service';

@Module({
  controllers: [FriendsController],
  providers: [FriendsService, FriendsGateway, PrismaService],
  exports: [FriendsService, FriendsGateway],
})
export class FriendsModule {}
