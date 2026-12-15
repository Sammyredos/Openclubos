import { Global, Module } from '@nestjs/common';
import { ImageSecurityService } from '../../common/services/image-security.service';
import { UploadsController } from './uploads.controller';
import { UploadsService } from './uploads.service';

@Global()
@Module({
  controllers: [UploadsController],
  providers: [UploadsService, ImageSecurityService],
  exports: [UploadsService, ImageSecurityService],
})
export class UploadsModule {}
