import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PresignedUrlDto } from './dto/presigned-url.dto';
import { UploadsService } from './uploads.service';

@Controller('uploads')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Get('status')
  getStorageStatus() {
    return this.uploadsService.getStorageStatus();
  }

  @Post('presigned')
  async getPresignedUrl(@Body() dto: PresignedUrlDto) {
    return this.uploadsService.getPresignedUrl(
      dto.filename,
      dto.contentType,
      dto.category || 'uploads',
    );
  }

  @Post('image')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max raw image upload in RAM -> S3/R2
    }),
  )
  async uploadImage(
    @UploadedFile()
    file: { buffer?: Buffer; originalname?: string } | undefined,
    @Query('category') category?: string,
  ) {
    if (!file?.buffer) {
      throw new BadRequestException('Image file is required.');
    }
    return this.uploadsService.uploadVerifiedImage(
      file.buffer,
      file.originalname,
      category || 'uploads',
    );
  }

  @Post('document')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB max PDF/media in RAM -> S3/R2 (no VPS disk write)
    }),
  )
  async uploadDocumentOrMedia(
    @UploadedFile()
    file: { buffer?: Buffer; originalname?: string; mimetype?: string } | undefined,
    @Query('category') category?: string,
  ) {
    if (!file?.buffer || !file?.mimetype) {
      throw new BadRequestException('Document or media file is required.');
    }
    return this.uploadsService.uploadDocumentOrVideoBuffer(
      file.buffer,
      file.originalname || 'document',
      file.mimetype,
      category || 'documents',
    );
  }
}
