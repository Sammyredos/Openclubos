import { Module, forwardRef } from '@nestjs/common';
import { PrismaModule } from '../../common/prisma.module';
import { FriendsModule } from '../friends/friends.module';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { LeaderboardGateway } from './leaderboard.gateway';
import { ScoresController } from './scores.controller';
import { ScoresService } from './scores.service';

@Module({
  imports: [PrismaModule, FriendsModule, NotificationsModule, forwardRef(() => JobsModule)],
  controllers: [ScoresController],
  providers: [ScoresService, LeaderboardGateway],
  exports: [ScoresService, LeaderboardGateway],
})
export class ScoresModule {}
