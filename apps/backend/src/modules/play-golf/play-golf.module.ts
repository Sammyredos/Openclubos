import { Module } from '@nestjs/common';
import { PrismaModule } from '../../common/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PlayGolfController } from './play-golf.controller';
import { PlayGolfService } from './play-golf.service';

@Module({
  imports: [PrismaModule, NotificationsModule],
  controllers: [PlayGolfController],
  providers: [PlayGolfService],
  exports: [PlayGolfService],
})
export class PlayGolfModule {}
