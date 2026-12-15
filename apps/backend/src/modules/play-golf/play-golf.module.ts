import { forwardRef, Module } from '@nestjs/common';
import { PrismaModule } from '../../common/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { FriendsModule } from '../friends/friends.module';
import { PlayGolfController } from './play-golf.controller';
import { PlayGolfService } from './play-golf.service';

@Module({
  imports: [PrismaModule, NotificationsModule, forwardRef(() => FriendsModule)],
  controllers: [PlayGolfController],
  providers: [PlayGolfService],
  exports: [PlayGolfService],
})
export class PlayGolfModule {}
