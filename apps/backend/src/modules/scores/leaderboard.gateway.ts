import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';

const resolveCorsOrigin = () => {
  if (process.env.NODE_ENV !== 'production') {
    return true;
  }
  const origins = (process.env.FRONTEND_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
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

  broadcastLeaderboardUpdate(tournamentId: string, data: any) {
    if (this.server) {
      this.server.emit(`leaderboard:${tournamentId}`, data);
    }
  }

  broadcastScoreUpdate(tournamentId: string, data: any) {
    if (this.server) {
      this.server.emit(`scores:${tournamentId}`, data);
      this.server.emit(`leaderboard:${tournamentId}`, data);
    }
  }
}
