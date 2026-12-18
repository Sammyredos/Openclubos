import { Module, forwardRef } from '@nestjs/common';
import { PrismaModule } from '../../common/prisma.module';
import { FriendsModule } from '../friends/friends.module';
import { JobsModule } from '../jobs/jobs.module';
import { LeaderboardGateway } from './leaderboard.gateway';
import { LeaderboardGrpcController } from './scores-grpc.controller';
import { ScoresController } from './scores.controller';
import { ScoresService } from './scores.service';

@Module({
  imports: [PrismaModule, FriendsModule, forwardRef(() => JobsModule)],
  controllers: [ScoresController, LeaderboardGrpcController],
  providers: [ScoresService, LeaderboardGateway],
  exports: [ScoresService, LeaderboardGateway],
})
export class ScoresModule {}
