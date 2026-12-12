import { Module, forwardRef } from '@nestjs/common';
import { ScoresModule } from '../scores/scores.module';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';

@Module({
  imports: [forwardRef(() => ScoresModule)],
  controllers: [CoursesController],
  providers: [CoursesService],
  exports: [CoursesService],
})
export class CoursesModule {}
