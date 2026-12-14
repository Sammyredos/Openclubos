import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

const CAPACITOR_ORIGINS = [
  'https://localhost',
  'capacitor://localhost',
  'http://localhost',
];

const resolveCorsOrigin = () => {
  if (process.env.NODE_ENV !== 'production') {
    return true;
  }
  const origins = [
    ...(process.env.FRONTEND_URL || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    ...CAPACITOR_ORIGINS,
  ];
  return origins.length > 0 ? origins : false;
};

@WebSocketGateway({
  cors: {
    origin: resolveCorsOrigin(),
    credentials: true,
  },
})
export class LeaderboardGateway {
  @WebSocketServer()
  server: Server;

  @SubscribeMessage('joinTournament')
  handleJoinTournament(
    @ConnectedSocket() client: Socket,
    @MessageBody() tournamentId: string,
  ) {
    if (typeof tournamentId === 'string' && tournamentId.trim()) {
      client.join(`tournament:${tournamentId.trim()}`);
    }
    return { joined: tournamentId };
  }

  @SubscribeMessage('leaveTournament')
  handleLeaveTournament(
    @ConnectedSocket() client: Socket,
    @MessageBody() tournamentId: string,
  ) {
    if (typeof tournamentId === 'string' && tournamentId.trim()) {
      client.leave(`tournament:${tournamentId.trim()}`);
    }
    return { left: tournamentId };
  }

  broadcastLeaderboardUpdate(tournamentId: string, data: any) {
    if (this.server) {
      this.server
        .to(`tournament:${tournamentId}`)
        .emit(`leaderboard:${tournamentId}`, data);
    }
  }

  broadcastScoreUpdate(tournamentId: string, data: any) {
    if (this.server) {
      const room = `tournament:${tournamentId}`;
      this.server.to(room).emit(`scores:${tournamentId}`, data);
      this.server.to(room).emit(`leaderboard:${tournamentId}`, data);
    }
  }

  broadcastGroupingsUpdate(tournamentId: string, day: number) {
    if (this.server) {
      const payload = { tournamentId, day, updatedAt: new Date().toISOString() };
      this.server.emit('groupings:updated', payload);
      this.server
        .to(`tournament:${tournamentId}`)
        .emit(`groupings:${tournamentId}`, payload);
    }
  }

  broadcastCoursesUpdate(payload: { action: 'create' | 'update' | 'delete'; courseId?: string }) {
    if (this.server) {
      this.server.emit('courses:updated', {
        ...payload,
        updatedAt: new Date().toISOString(),
      });
    }
  }
}
