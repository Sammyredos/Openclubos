import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { MiniTournamentFormat, PlayGolfHolesMode } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PlayGolfService } from './play-golf.service';

@Controller('play-golf')
export class PlayGolfController {
  constructor(private readonly playGolfService: PlayGolfService) {}

  @Get('courses')
  listCourses(@Query('search') search?: string) {
    return this.playGolfService.listCourses(search);
  }

  @UseGuards(JwtAuthGuard)
  @Get('friends-playing')
  listFriendsPlayingNow(@Req() req: any) {
    return this.playGolfService.listFriendsPlayingNow(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('friends-playing/:sessionId')
  getFriendSessionLive(
    @Req() req: any,
    @Param('sessionId') sessionId: string,
    @Query('userId') targetUserId?: string,
  ) {
    return this.playGolfService.getFriendSessionLive(req.user.id, sessionId, targetUserId);
  }

  // ── Casual Rounds (Normal Game) ──

  @UseGuards(JwtAuthGuard)
  @Get('rounds/my')
  listMyCasualRounds(@Req() req: any) {
    return this.playGolfService.listMyCasualRounds(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('rounds')
  startCasualRound(
    @Req() req: any,
    @Body() body: { courseId: string; holesMode?: PlayGolfHolesMode },
  ) {
    return this.playGolfService.startCasualRound(req.user.id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('rounds/:id')
  getCasualRound(@Req() req: any, @Param('id') id: string) {
    return this.playGolfService.getCasualRound(req.user.id, id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('rounds/:id/score')
  updateCasualRoundScore(
    @Req() req: any,
    @Param('id') id: string,
    @Body()
    body: {
      holeNumber: number;
      strokes: number;
      putts?: number;
      fairway?: 'LEFT' | 'HIT' | 'RIGHT' | null;
      gir?: boolean | null;
    },
  ) {
    return this.playGolfService.updateCasualRoundScore(req.user.id, id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('rounds/:id/complete')
  completeCasualRound(@Req() req: any, @Param('id') id: string) {
    return this.playGolfService.completeCasualRound(req.user.id, id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('rounds/:id/abandon')
  abandonCasualRound(@Req() req: any, @Param('id') id: string) {
    return this.playGolfService.abandonCasualRound(req.user.id, id);
  }

  // ── Mini Tournaments (Max 80 Players, 6-Char Join Code, Optional Schedule) ──

  @UseGuards(JwtAuthGuard)
  @Get('mini-tournaments/my')
  listMyMiniTournaments(@Req() req: any) {
    return this.playGolfService.listMyMiniTournaments(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('mini-tournaments/lookup/:code')
  lookupMiniTournament(@Param('code') code: string) {
    return this.playGolfService.lookupMiniTournamentByCode(code);
  }

  @UseGuards(JwtAuthGuard)
  @Post('mini-tournaments')
  createMiniTournament(
    @Req() req: any,
    @Body()
    body: {
      name: string;
      courseId: string;
      holesMode?: PlayGolfHolesMode;
      format?: MiniTournamentFormat;
      maxPlayers?: number;
      scheduledAt?: string | null;
    },
  ) {
    return this.playGolfService.createMiniTournament(req.user.id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('mini-tournaments/:id')
  updateMiniTournament(
    @Req() req: any,
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      courseId?: string;
      holesMode?: PlayGolfHolesMode;
      format?: MiniTournamentFormat;
      maxPlayers?: number;
      scheduledAt?: string | null;
    },
  ) {
    return this.playGolfService.updateMiniTournament(req.user.id, id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('mini-tournaments/:id/cancel')
  cancelOrLeaveMiniTournament(@Req() req: any, @Param('id') id: string) {
    return this.playGolfService.cancelOrLeaveMiniTournament(req.user.id, id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('mini-tournaments/join')
  joinMiniTournament(
    @Req() req: any,
    @Body() body: { joinCode: string; forfeitCurrent?: boolean },
  ) {
    return this.playGolfService.joinMiniTournament(req.user.id, body.joinCode, {
      forfeitCurrent: Boolean(body?.forfeitCurrent),
    });
  }

  @UseGuards(JwtAuthGuard)
  @Get('mini-tournaments/:id')
  getMiniTournament(@Req() req: any, @Param('id') id: string) {
    return this.playGolfService.getMiniTournament(req.user.id, id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('mini-tournaments/:id/start')
  startMiniTournament(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body?: { forfeitCurrent?: boolean },
  ) {
    return this.playGolfService.startMiniTournament(req.user.id, id, {
      forfeitCurrent: Boolean(body?.forfeitCurrent),
    });
  }

  @UseGuards(JwtAuthGuard)
  @Patch('mini-tournaments/:id/score')
  updateMiniTournamentScore(
    @Req() req: any,
    @Param('id') id: string,
    @Body()
    body: {
      holeNumber: number;
      strokes: number;
      putts?: number;
      fairway?: 'LEFT' | 'HIT' | 'RIGHT' | null;
      gir?: boolean | null;
    },
  ) {
    return this.playGolfService.updateMiniTournamentScore(req.user.id, id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('mini-tournaments/:id/complete')
  completeMiniTournament(@Req() req: any, @Param('id') id: string) {
    return this.playGolfService.completeMiniTournament(req.user.id, id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('mini-tournaments/:id/participants/:participantUserId/officiate')
  officiateMiniParticipant(
    @Req() req: any,
    @Param('id') id: string,
    @Param('participantUserId') participantUserId: string,
    @Body()
    body: {
      action: 'ADD_PENALTY' | 'CLEAR_PENALTY' | 'DISQUALIFY' | 'FORFEIT' | 'REINSTATE';
      strokes?: number;
      reason?: string;
    },
  ) {
    return this.playGolfService.officiateMiniParticipant(
      req.user.id,
      id,
      participantUserId,
      body,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Delete('mini-tournaments/:id/leave')
  leaveMiniTournament(@Req() req: any, @Param('id') id: string) {
    return this.playGolfService.leaveMiniTournament(req.user.id, id);
  }
}
