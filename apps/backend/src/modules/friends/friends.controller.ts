import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ValidationPipe,
} from '@nestjs/common';
import { SkipClubGuard } from '../../common/guards/club.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { FriendsService } from './friends.service';

@Controller('friends')
@UseGuards(JwtAuthGuard)
@SkipClubGuard()
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  @Get('resolve')
  async resolveGolfer(@Query('query') query: string) {
    return this.friendsService.resolveUserPublic(query);
  }

  @Post('request')
  async sendRequest(
    @Body(
      new ValidationPipe({
        whitelist: false,
        forbidNonWhitelisted: false,
        transform: false,
      }),
    )
    dto: any,
    @Request() req: any,
  ) {
    return this.friendsService.sendRequest(dto, req.user);
  }

  @Post('qr-connect')
  async qrConnect(
    @Body(
      new ValidationPipe({
        whitelist: false,
        forbidNonWhitelisted: false,
        transform: false,
      }),
    )
    dto: any,
    @Request() req: any,
  ) {
    return this.friendsService.qrConnect(dto, req.user);
  }

  @Get('requests')
  async getRequests(@Request() req: any) {
    return this.friendsService.getRequests(req.user);
  }

  @Post('respond')
  async respondToRequest(
    @Body(
      new ValidationPipe({
        whitelist: false,
        forbidNonWhitelisted: false,
        transform: false,
      }),
    )
    dto: any,
    @Request() req: any,
  ) {
    return this.friendsService.respondToRequest(dto, req.user);
  }

  @Post('cancel')
  async cancelRequest(
    @Body(
      new ValidationPipe({
        whitelist: false,
        forbidNonWhitelisted: false,
        transform: false,
      }),
    )
    dto: any,
    @Request() req: any,
  ) {
    const targetId = dto.targetUserId || dto.receiverId || dto.targetId;
    return this.friendsService.cancelRequest(targetId, req.user);
  }

  @Delete('request/:targetId')
  async cancelRequestByParam(
    @Param('targetId') targetId: string,
    @Request() req: any,
  ) {
    return this.friendsService.cancelRequest(targetId, req.user);
  }

  @Get('blocked')
  async getBlockedUsers(@Request() req: any) {
    return this.friendsService.getBlockedUsers(req.user);
  }

  @Post('block/:targetId')
  async blockUser(@Param('targetId') targetId: string, @Request() req: any) {
    return this.friendsService.blockUser(targetId, req.user);
  }

  @Delete('block/:targetId')
  async unblockUser(@Param('targetId') targetId: string, @Request() req: any) {
    return this.friendsService.unblockUser(targetId, req.user);
  }

  @Post('messages')
  async sendMessage(
    @Body(
      new ValidationPipe({
        whitelist: false,
        forbidNonWhitelisted: false,
        transform: false,
      }),
    )
    dto: any,
    @Request() req: any,
  ) {
    return this.friendsService.sendMessage(dto, req.user);
  }

  @Get('messages/unread')
  async getUnreadMessages(@Request() req: any) {
    return this.friendsService.getUnreadMessages(req.user);
  }

  @Post('messages/mark-read')
  async markMessagesRead(
    @Body(
      new ValidationPipe({
        whitelist: false,
        forbidNonWhitelisted: false,
        transform: false,
      }),
    )
    dto: any,
    @Request() req: any,
  ) {
    const friendId = dto.friendId || dto.senderId || dto.targetUserId;
    return this.friendsService.markMessagesRead(friendId, req.user);
  }

  @Get('messages/:friendId')
  async getMessages(@Param('friendId') friendId: string, @Request() req: any) {
    return this.friendsService.getMessages(friendId, req.user);
  }

  @Delete(':targetId')
  async removeFriend(@Param('targetId') targetId: string, @Request() req: any) {
    return this.friendsService.removeFriend(targetId, req.user);
  }

  @Get('online')
  async getOnlineUsers(@Request() req: any) {
    return this.friendsService.getOnlineUsers(req.user);
  }

  @Get()
  async getFriends(@Request() req: any) {
    return this.friendsService.getFriends(req.user);
  }
}
