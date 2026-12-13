import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { SkipClubGuard } from '../../common/guards/club.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
@SkipClubGuard()
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async getNotifications(@Request() req: any, @Query() query: any) {
    return this.notificationsService.getUserNotifications(req.user?.id, query);
  }

  @Post('send')
  async sendNotification(@Body() dto: any, @Request() req: any) {
    return this.notificationsService.createNotification(dto, req.user);
  }

  @Patch(':id/read')
  async markAsRead(@Param('id') id: string, @Request() req: any) {
    return this.notificationsService.markAsRead(id, req.user?.id);
  }

  @Post('mark-all-read')
  async markAllAsRead(@Request() req: any) {
    return this.notificationsService.markAllAsRead(req.user?.id);
  }

  @Post('device-token')
  async saveDeviceToken(@Body() dto: any, @Request() req: any) {
    return this.notificationsService.saveDeviceToken(dto, req.user?.id);
  }

  @Delete('device-token')
  async removeDeviceToken(@Body() dto: any, @Request() req: any) {
    return this.notificationsService.removeDeviceToken(dto, req.user?.id);
  }
}
