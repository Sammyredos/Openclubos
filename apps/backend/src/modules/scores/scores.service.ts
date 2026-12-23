import * as crypto from 'crypto';
import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
  Logger,
  Optional,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  FriendshipStatus,
  ScoreStatus,
  TournamentStatus,
  UserRole,
  RegistrationStatus,
} from '@prisma/client';
import { createClient, RedisClientType } from 'redis';
import { PrismaService } from '../../common/prisma.service';
import { FriendsGateway } from '../friends/friends.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import { JobsService } from '../jobs/jobs.service';
import {
  calculateCourseHandicap,
  calculatePlayingHandicap,
  getStrokesReceivedOnHole,
  calculateAdjustedGrossScore,
  calculateScoreDifferential,
  calculateHandicapIndex,
  calculateExceptionalScoreReduction,
  calculatePlayingConditionsAdjustment,
  isQualifyingWHSFormat,
  resolveAutoTeeBox,
  resolveSilentPlayingHandicap,
} from '../../common/utils/handicap.util';
import { CreateScoreDto } from './dto/create-score.dto';
import { OverrideScoreDto } from './dto/override-score.dto';
import { LeaderboardGateway } from './leaderboard.gateway';

const MAX_PAGE_SIZE = 10000;

export interface ScoreActorUser {
  id?: string;
  userId?: string;
  role?: UserRole | string;
  clubId?: string | null;
}

@Injectable()
export class ScoresService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ScoresService.name);
  private redisClient: RedisClientType;
  private readonly scorecardLocks = new Map<string, Promise<any>>();

  constructor(
    private prisma: PrismaService,
    private jobsService: JobsService,
    private leaderboardGateway: LeaderboardGateway,
    private configService: ConfigService,
    @Optional() private friendsGateway?: FriendsGateway,
    @Optional() private notificationsService?: NotificationsService,
  ) { }

  private resolveActorUserId(user?: ScoreActorUser | null): string | undefined {
    return user?.id || user?.userId;
  }

  private validateScoreBounds(
    strokes: number,
    putts?: number | null,
    points?: number | null,
  ) {
    if (!Number.isInteger(strokes) || strokes < 1 || strokes > 30) {
      throw new BadRequestException('Strokes must be an integer between 1 and 30');
    }
    if (putts !== undefined && putts !== null) {
      if (!Number.isInteger(putts) || putts < 0 || putts > 20) {
        throw new BadRequestException('Putts must be an integer between 0 and 20');
      }
      if (putts > strokes) {
        throw new BadRequestException('Putts cannot exceed total strokes');
      }
    }
    if (points !== undefined && points !== null) {
      if (!Number.isInteger(points) || points < 0 || points > 10) {
        throw new BadRequestException(
          'Stableford points must be an integer between 0 and 10',
        );
      }
    }
  }

  private assertClubAdminTenantAccess(
    currentUser: ScoreActorUser,
    ownerClubId?: string | null,
  ) {
    if (currentUser?.role === UserRole.CLUB_ADMIN) {
      if (
        !currentUser.clubId ||
        !ownerClubId ||
        currentUser.clubId !== ownerClubId
      ) {
        throw new ForbiddenException(
          'You do not have permission to manage scores for another club',
        );
      }
    }
  }

  private async withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.scorecardLocks.get(key) || Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = previous.then(() => current);
    this.scorecardLocks.set(key, tail);

    await previous;
    try {
      return await fn();
    } finally {
      release();
      if (this.scorecardLocks.get(key) === tail) {
        this.scorecardLocks.delete(key);
      }
    }
  }

  async onModuleInit() {
    const cacheUrl =
      this.configService.get<string>('CACHE_REDIS_URL') ||
      this.configService.get<string>('REDIS_URL') ||
      'redis://localhost:6379';

    try {
      this.redisClient = createClient({
        url: cacheUrl,
        socket: {
          reconnectStrategy: (retries) => Math.min(retries * 100, 3000),
        },
      });
      this.redisClient.on('error', (err) => {
        this.logger.warn(
          `Redis Cache client warning in ScoresService: ${err.message}`,
        );
      });
      await this.redisClient.connect();
      this.logger.log(
        'ScoresService connected to Redis Cache for Leaderboard derived state.',
      );
    } catch (err: any) {
      this.logger.error(
        `ScoresService failed to connect to Redis: ${err.message}`,
      );
    }
  }

  async onModuleDestroy() {
    if (this.redisClient && this.redisClient.isOpen) {
      await this.redisClient.quit();
    }
  }

  async upsertScore(createScoreDto: CreateScoreDto, currentUser: ScoreActorUser) {
    const actorUserId = this.resolveActorUserId(currentUser);
    if (!actorUserId) {
      throw new UnauthorizedException('Authentication required');
    }

    const { userId, holeId, groupId, strokes, putts, points } = createScoreDto;
    const targetUserId = userId || actorUserId;

    // Validation: Only admin can enter score for another player
    if (
      targetUserId !== actorUserId &&
      currentUser.role !== UserRole.SUPER_ADMIN &&
      currentUser.role !== UserRole.CLUB_ADMIN
    ) {
      throw new ForbiddenException('You can only enter your own scores');
    }

    this.validateScoreBounds(strokes, putts, points);

    const lockKey = `scorecard:${targetUserId}:${groupId || 'nogroup'}`;
    return this.withLock(lockKey, async () => {
      let tournamentId = 'unassigned';
      let expectedCourseId: string | null = null;
      if (groupId) {
        const group = await this.prisma.group.findUnique({
          where: { id: groupId },
          select: {
            id: true,
            tournamentId: true,
            tournament: {
              select: { id: true, clubId: true, courseId: true },
            },
          },
        });
        if (!group) throw new NotFoundException('Group not found');
        tournamentId = group.tournamentId;
        expectedCourseId = group.tournament?.courseId || null;

        this.assertClubAdminTenantAccess(currentUser, group.tournament?.clubId);

        const registration = await this.prisma.registration.findUnique({
          where: {
            userId_tournamentId: {
              userId: targetUserId,
              tournamentId: group.tournamentId,
            },
          },
          select: { id: true, status: true },
        });

        if (!registration) {
          throw new ForbiddenException(
            'Player is not registered for this tournament',
          );
        }

        if (String(registration.status) === 'DISQUALIFIED') {
          throw new ForbiddenException(
            'Player is disqualified for this tournament',
          );
        }
        if (String(registration.status) === 'NO_RETURN') {
          throw new ForbiddenException(
            'Your tournament round was closed as No Return (NR) and can no longer be scored.',
          );
        }

        const isAdmin =
          currentUser.role === UserRole.SUPER_ADMIN ||
          currentUser.role === UserRole.CLUB_ADMIN;
        if (!isAdmin && registration.status !== RegistrationStatus.APPROVED) {
          throw new ForbiddenException(
            'Player registration is not approved for scoring',
          );
        }

        if (!isAdmin) {
          const groupMembership = await this.prisma.groupPlayer.findFirst({
            where: {
              groupId,
              registrationId: registration.id,
            },
            select: { id: true },
          });
          if (!groupMembership) {
            throw new ForbiddenException('Player is not assigned to this group');
          }
        }
      } else if (
        currentUser.role === UserRole.CLUB_ADMIN &&
        targetUserId !== actorUserId
      ) {
        const targetUser = await this.prisma.user.findUnique({
          where: { id: targetUserId },
          select: { clubId: true },
        });
        this.assertClubAdminTenantAccess(currentUser, targetUser?.clubId);
      }

      // Check if score already exists and its status
      const existingScore = await this.prisma.score.findFirst({
        where: {
          userId: targetUserId,
          holeId,
          groupId: groupId || null,
        },
      });

      // Fetch hole details for sequence number and tournament reference
      const hole = await this.prisma.hole.findUnique({
        where: { id: holeId },
        include: { course: true },
      });
      if (!hole) throw new NotFoundException('Hole not found');

      if (expectedCourseId && hole.courseId !== expectedCourseId) {
        throw new BadRequestException(
          'Hole does not belong to the tournament course',
        );
      }

      // Idempotent short-circuit: if the exact same score payload is retried (e.g. spotty course network
      // or offline queue flush), return the existing record without mutating recordedAt or integrityHash,
      // preserving the SHA-256 cryptographic chain for any subsequent holes.
      if (existingScore) {
        const isIdenticalPayload =
          existingScore.strokes === strokes &&
          (existingScore.putts ?? null) === (putts ?? null) &&
          (existingScore.points ?? null) === (points ?? null);

        if (isIdenticalPayload) {
          return existingScore;
        }

        // If confirmed or locked, only admin can edit to a different value
        if (
          existingScore.status !== ScoreStatus.ENTERED &&
          currentUser.role !== UserRole.SUPER_ADMIN &&
          currentUser.role !== UserRole.CLUB_ADMIN
        ) {
          throw new ForbiddenException(
            'This score is locked and cannot be modified',
          );
        }
      }

      const holeNumber = hole.number;

      // Determine previous hole's integrity hash
      let previousHash = 'GENESIS';
      if (holeNumber > 1) {
        const prevHole = await this.prisma.hole.findFirst({
          where: { courseId: hole.courseId, number: holeNumber - 1 },
        });
        if (prevHole) {
          const prevScore = await this.prisma.score.findFirst({
            where: {
              userId: targetUserId,
              holeId: prevHole.id,
              groupId: groupId || null,
            },
          });
          if (prevScore?.integrityHash) {
            previousHash = prevScore.integrityHash;
          }
        }
      }

      const recordedAt = new Date();
      const markerId = existingScore?.markerId ?? null;
      const integrityHash = this.calculateScoreHash({
        tournamentId,
        userId: targetUserId,
        holeNumber,
        strokes,
        putts,
        points,
        markerId,
        recordedAt,
        previousHash,
      });

      if (existingScore) {
        const updatedScore = await this.prisma.score.update({
          where: { id: existingScore.id },
          data: {
            strokes,
            putts,
            points,
            recordedAt,
            integrityHash,
            previousHash,
            sequenceNumber: holeNumber,
          },
        });

        await this.rechainSubsequentScores(
          tournamentId,
          targetUserId,
          groupId || null,
          holeNumber,
          integrityHash,
        );

        if (groupId) {
          await this.reconcileLeaderboard(tournamentId);
        }
        await this.recalculateAndPersistUserHandicap(targetUserId);
        if (tournamentId) {
          void this.broadcastTournamentPlayingStatus(targetUserId, tournamentId, groupId || null, holeNumber);
        }
        return updatedScore;
      }

      const newScore = await this.prisma.score.create({
        data: {
          strokes,
          putts,
          points,
          userId: targetUserId,
          holeId,
          groupId,
          status: ScoreStatus.ENTERED,
          recordedAt,
          integrityHash,
          previousHash,
          sequenceNumber: holeNumber,
        },
      });

      await this.rechainSubsequentScores(
        tournamentId,
        targetUserId,
        groupId || null,
        holeNumber,
        integrityHash,
      );

      if (groupId) {
        await this.reconcileLeaderboard(tournamentId);
      }
      await this.recalculateAndPersistUserHandicap(targetUserId);
      if (tournamentId) {
        void this.broadcastTournamentPlayingStatus(targetUserId, tournamentId, groupId || null, holeNumber);
      }

      return newScore;
    });
  }

  /**
   * Broadcasts real-time "On the Course" status to accepted friends whenever a golfer
   * posts or updates a hole score in an ongoing Discover Tournament.
   */
  private async broadcastTournamentPlayingStatus(
    userId: string,
    tournamentId: string,
    groupId: string | null,
    holeNumber: number,
  ) {
    if (!this.friendsGateway) return;
    try {
      const [player, tournament, friendships, scores] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            clubId: true,
            liveScorecardVisibility: true,
          },
        }),
        this.prisma.tournament.findUnique({
          where: { id: tournamentId },
          select: {
            id: true,
            name: true,
            status: true,
            holes: true,
            course: { select: { name: true } },
          },
        }),
        this.prisma.friendship.findMany({
          where: {
            status: FriendshipStatus.ACCEPTED,
            OR: [{ senderId: userId }, { receiverId: userId }],
          },
          select: { senderId: true, receiverId: true },
        }),
        this.prisma.score.findMany({
          where: {
            userId,
            ...(groupId ? { groupId } : { group: { tournamentId } }),
          },
          select: {
            strokes: true,
            hole: { select: { number: true, par: true } },
            group: { select: { day: true } },
          },
        }),
      ]);

      if (!player || !tournament || tournament.status !== TournamentStatus.ONGOING) return;
      const vis = String(player.liveScorecardVisibility || 'FRIENDS').toUpperCase();
      if (vis === 'PRIVATE') return;

      const candidateIds = Array.from(
        new Set(
          friendships
            .map((f) => (f.senderId === userId ? f.receiverId : f.senderId))
            .filter((id) => id && id !== userId),
        ),
      );
      if (candidateIds.length === 0) return;

      let recipients = candidateIds;
      if (vis === 'CLUB') {
        if (!player.clubId) return;
        const clubFriends = await this.prisma.user.findMany({
          where: { id: { in: candidateIds }, clubId: player.clubId },
          select: { id: true },
        });
        recipients = clubFriends.map((u) => u.id);
        if (recipients.length === 0) return;
      }

      // Scope scores to the current round/day so multi-day tournaments emit accurate per-round Thru/Gross
      let roundScores = scores;
      let currentRoundDay = 1;
      if (!groupId && scores.length > 0) {
        currentRoundDay = Math.max(...scores.map((s) => Number(s.group?.day ?? 1)));
        const byHole = new Map<number, (typeof scores)[number]>();
        for (const s of scores) {
          if (Number(s.group?.day ?? 1) === currentRoundDay && !byHole.has(s.hole.number)) {
            byHole.set(s.hole.number, s);
          }
        }
        roundScores = Array.from(byHole.values());
      } else if (scores.length > 0) {
        currentRoundDay = Number(scores[0]?.group?.day ?? 1);
      }

      const thru = roundScores.length;
      const gross = roundScores.reduce((sum, s) => sum + (Number(s.strokes) || 0), 0);
      const parSum = roundScores.reduce((sum, s) => sum + (Number(s.hole?.par) || 4), 0);
      const diff = thru > 0 ? gross - parSum : 0;
      const toPar = thru === 0 ? 'E' : diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;
      const totalHoles = Math.max(9, Number(tournament.holes) || 18);
      const fullName =
        `${player.firstName || ''} ${player.lastName || ''}`.trim() || 'Golfer';

      this.friendsGateway.emitFriendPlayingStatus(recipients, {
        friendId: player.id,
        name: fullName,
        tournamentId: tournament.id,
        tournamentName: tournament.name,
        holeNumber,
        thru,
        score: toPar,
        gross,
        isPlaying: thru < totalHoles,
      });

      // Fire custom tee-off sound alert strictly once per round day when the golfer logs their first hole
      if (thru === 1 && this.notificationsService) {
        void this.notificationsService
          .notifyFriendsTeeOff({
            playerId: player.id,
            mode: 'tournament',
            sessionId: tournament.id,
            venueOrEventName: tournament.name,
            roundDay: currentRoundDay,
          })
          .then((res) => {
            if (res && this.friendsGateway) {
              this.friendsGateway.emitFriendTeedOff(res.recipientIds, {
                friendId: player.id,
                name: res.playerName,
                mode: 'tournament',
                sessionId: tournament.id,
                venueOrEventName: tournament.name,
                roundDay: currentRoundDay,
                title: res.title,
                body: res.body,
                sound: 'tee_off',
                timestamp: new Date().toISOString(),
              });
            }
          })
          .catch(() => {});
      }
    } catch {
      // Non-blocking presence broadcast
    }
  }

  /**
   * Re-chains subsequent holes on a player's scorecard when an earlier hole is legitimately
   * corrected or arrives out-of-order from an offline sync queue, keeping the SHA-256 chain valid.
   */
  private async rechainSubsequentScores(
    tournamentId: string,
    userId: string,
    groupId: string | null,
    modifiedHoleNumber: number,
    modifiedHoleIntegrityHash: string,
  ) {
    const allScores = await this.prisma.score.findMany({
      where: {
        userId,
        groupId: groupId || undefined,
      },
      include: {
        hole: true,
      },
      orderBy: {
        hole: { number: 'asc' },
      },
    });

    if (!Array.isArray(allScores) || allScores.length === 0) {
      return;
    }

    const subsequentScores = allScores.filter(
      (s) => s.hole && s.hole.number > modifiedHoleNumber,
    );
    if (subsequentScores.length === 0) {
      return;
    }

    let runningPrevHash = modifiedHoleIntegrityHash;
    let prevHoleNum = modifiedHoleNumber;

    for (const subScore of subsequentScores) {
      const holeNum = subScore.hole.number;
      // Only link directly if consecutive or continuing the scorecard sequence
      const expectedPrevHash =
        holeNum === prevHoleNum + 1
          ? runningPrevHash
          : subScore.previousHash || runningPrevHash;

      const recomputedHash = this.calculateScoreHash({
        tournamentId,
        userId,
        holeNumber: holeNum,
        strokes: subScore.strokes,
        putts: subScore.putts,
        points: subScore.points,
        markerId: subScore.markerId,
        recordedAt: subScore.recordedAt,
        previousHash: expectedPrevHash,
      });

      if (
        subScore.previousHash !== expectedPrevHash ||
        subScore.integrityHash !== recomputedHash
      ) {
        await this.prisma.score.update({
          where: { id: subScore.id },
          data: {
            previousHash: expectedPrevHash,
            integrityHash: recomputedHash,
          },
        });
      }

      runningPrevHash = recomputedHash;
      prevHoleNum = holeNum;
    }
  }

  calculateScoreHash(data: {
    tournamentId: string;
    userId: string;
    holeNumber: number;
    strokes: number;
    putts?: number | null;
    points?: number | null;
    markerId?: string | null;
    recordedAt: Date | string;
    previousHash: string;
  }): string {
    const recordedAtIso = new Date(data.recordedAt).toISOString();
    const payload = `${data.tournamentId}:${data.userId}:${data.holeNumber}:${data.strokes}:${data.putts ?? 0}:${data.points ?? 0}:${data.markerId || 'self'}:${recordedAtIso}:${data.previousHash}`;
    return crypto.createHash('sha256').update(payload).digest('hex');
  }

  async verifyScorecard(
    tournamentId: string,
    userId: string,
    groupId?: string,
  ) {
    const scores = await this.prisma.score.findMany({
      where: {
        userId,
        ...(groupId ? { groupId } : { group: { tournamentId } }),
      },
      include: {
        hole: true,
      },
      orderBy: {
        hole: { number: 'asc' },
      },
    });

    if (scores.length === 0) {
      return {
        valid: true,
        tamperedAtHole: null,
        totalHolesVerified: 0,
        message: 'No scores recorded yet',
      };
    }

    let expectedPrevHash = 'GENESIS';
    let verifiedCount = 0;

    for (const score of scores) {
      const holeNumber = score.hole.number;
      const computedHash = this.calculateScoreHash({
        tournamentId,
        userId,
        holeNumber,
        strokes: score.strokes,
        putts: score.putts,
        points: score.points,
        markerId: score.markerId,
        recordedAt: score.recordedAt,
        previousHash: expectedPrevHash,
      });

      if (score.previousHash && score.previousHash !== expectedPrevHash) {
        this.logger.warn(
          `Cryptographic chain broken at hole ${holeNumber} for user ${userId}. Expected ${expectedPrevHash}, found ${score.previousHash}`,
        );
        return {
          valid: false,
          tamperedAtHole: holeNumber,
          reason: `Broken cryptographic chain link at hole ${holeNumber}`,
          totalHolesVerified: verifiedCount,
        };
      }

      if (score.integrityHash && score.integrityHash !== computedHash) {
        this.logger.warn(
          `Score payload hash mismatch at hole ${holeNumber} for user ${userId}. Expected ${computedHash}, stored ${score.integrityHash}`,
        );
        return {
          valid: false,
          tamperedAtHole: holeNumber,
          reason: `Data tampering detected at hole ${holeNumber}`,
          totalHolesVerified: verifiedCount,
        };
      }

      expectedPrevHash = score.integrityHash || computedHash;
      verifiedCount++;
    }

    return {
      valid: true,
      tamperedAtHole: null,
      totalHolesVerified: verifiedCount,
      finalIntegrityHash: expectedPrevHash,
    };
  }

  async confirmScore(id: string, markerUser: any) {
    const markerId = this.resolveActorUserId(markerUser);
    if (!markerId) {
      throw new UnauthorizedException('Authentication required');
    }

    return this.withLock(`score-confirm:${id}`, async () => {
      const score = await this.prisma.score.findUnique({
        where: { id },
        include: {
          group: {
            include: {
              tournament: { select: { id: true, clubId: true } },
            },
          },
          hole: { select: { number: true } },
          user: { select: { clubId: true } },
        },
      });

      if (!score) {
        throw new NotFoundException('Score not found');
      }

      // Validation: Marker must never be the player themselves
      if (score.userId === markerId) {
        throw new BadRequestException('You cannot confirm your own score');
      }

      if (markerUser.role === UserRole.SUPER_ADMIN) {
        // Super admin may attest any score other than their own
      } else if (markerUser.role === UserRole.CLUB_ADMIN) {
        const ownerClubId = score.group?.tournament?.clubId ?? score.user?.clubId;
        this.assertClubAdminTenantAccess(markerUser, ownerClubId);
      } else {
        if (!score.groupId) {
          throw new ForbiddenException(
            'Score must belong to a tournament group for marker confirmation',
          );
        }
        const markerMembership = await this.prisma.groupPlayer.findFirst({
          where: {
            groupId: score.groupId,
            registration: {
              userId: markerId,
              status: { not: RegistrationStatus.DISQUALIFIED },
            },
          },
          select: { id: true },
        });
        if (!markerMembership) {
          throw new ForbiddenException(
            'Only a playing partner in the same group can confirm this score',
          );
        }
      }

      // Idempotent short-circuit: if already confirmed or locked, return without sending duplicate emails
      if (
        score.status === ScoreStatus.CONFIRMED ||
        score.status === ScoreStatus.LOCKED
      ) {
        return score;
      }

      const scorecardLockKey = `scorecard:${score.userId}:${score.groupId || 'nogroup'}`;
      return this.withLock(scorecardLockKey, async () => {
        const tournamentId = score.group?.tournamentId || 'unassigned';
        const holeNumber = score.hole?.number || score.sequenceNumber || 1;
        const previousHash = score.previousHash || 'GENESIS';
        const updatedIntegrityHash = score.recordedAt
          ? this.calculateScoreHash({
            tournamentId,
            userId: score.userId,
            holeNumber,
            strokes: score.strokes,
            putts: score.putts,
            points: score.points,
            markerId,
            recordedAt: score.recordedAt,
            previousHash,
          })
          : score.integrityHash;

        const updated = await this.prisma.score.update({
          where: { id },
          data: {
            status: ScoreStatus.CONFIRMED,
            markerId,
            confirmedAt: new Date(),
            ...(updatedIntegrityHash
              ? { integrityHash: updatedIntegrityHash }
              : {}),
          },
        });

        if (updatedIntegrityHash) {
          await this.rechainSubsequentScores(
            tournamentId,
            score.userId,
            score.groupId || null,
            holeNumber,
            updatedIntegrityHash,
          );
        }

        // Queue score confirmed email to the player
        const player = await this.prisma.user.findUnique({
          where: { id: score.userId },
          select: { email: true, firstName: true },
        });
        if (player?.email) {
          this.jobsService
            .queueEmail('SCORE_CONFIRMED', player.email, {
              firstName: player.firstName,
              holeNumber: score.hole?.number || 'N/A',
            })
            .catch((err) => {
              console.error('Failed to queue scoreConfirmed email:', err);
            });
        }

        if (score.groupId && score.group?.tournamentId) {
          await this.reconcileLeaderboard(score.group.tournamentId);
        }
        await this.recalculateAndPersistUserHandicap(score.userId);

        return updated;
      });
    });
  }

  async adminOverride(
    id: string,
    updateData: OverrideScoreDto,
    currentUser?: any,
  ) {
    const actorUserId = this.resolveActorUserId(currentUser);
    if (
      !actorUserId ||
      (currentUser?.role !== UserRole.SUPER_ADMIN &&
        currentUser?.role !== UserRole.CLUB_ADMIN)
    ) {
      throw new ForbiddenException('Admin privileges required to override scores');
    }

    return this.withLock(`score-override:${id}`, async () => {
      const existing = await this.prisma.score.findUnique({
        where: { id },
        include: {
          group: {
            include: {
              tournament: { select: { id: true, clubId: true } },
            },
          },
          hole: { select: { number: true } },
          user: { select: { clubId: true } },
        },
      });

      if (!existing) {
        throw new NotFoundException('Score not found');
      }

      const ownerClubId =
        existing.group?.tournament?.clubId ?? existing.user?.clubId;
      this.assertClubAdminTenantAccess(currentUser, ownerClubId);

      const { strokes, putts, points, reason } = updateData || {};
      const nextStrokes = strokes ?? existing.strokes;
      const nextPutts = putts !== undefined ? putts : existing.putts;
      const nextPoints = points !== undefined ? points : existing.points;

      this.validateScoreBounds(nextStrokes, nextPutts, nextPoints);

      const isIdentical =
        existing.status === ScoreStatus.LOCKED &&
        (strokes === undefined || strokes === existing.strokes) &&
        (putts === undefined || putts === existing.putts) &&
        (points === undefined || points === existing.points);

      if (isIdentical) {
        return existing;
      }

      const scorecardLockKey = `scorecard:${existing.userId}:${existing.groupId || 'nogroup'}`;
      return this.withLock(scorecardLockKey, async () => {
        const tournamentId = existing.group?.tournamentId || 'unassigned';
        const holeNumber =
          existing.hole?.number || existing.sequenceNumber || 1;
        const previousHash = existing.previousHash || 'GENESIS';
        const nextMarkerId = existing.markerId;
        const recordedAt = existing.recordedAt || new Date();

        const updatedIntegrityHash = this.calculateScoreHash({
          tournamentId,
          userId: existing.userId,
          holeNumber,
          strokes: nextStrokes,
          putts: nextPutts,
          points: nextPoints,
          markerId: nextMarkerId,
          recordedAt,
          previousHash,
        });

        const updated = await this.prisma.score.update({
          where: { id },
          data: {
            ...(strokes !== undefined ? { strokes } : {}),
            ...(putts !== undefined ? { putts } : {}),
            ...(points !== undefined ? { points } : {}),
            status: ScoreStatus.LOCKED,
            integrityHash: updatedIntegrityHash,
          },
        });

        try {
          await this.prisma.auditLog.create({
            data: {
              userId: actorUserId,
              action: 'SCORE_ADMIN_OVERRIDE',
              resource: `Score:${id}`,
              before: {
                strokes: existing.strokes,
                putts: existing.putts,
                points: existing.points,
                status: existing.status,
              },
              after: {
                strokes: nextStrokes,
                putts: nextPutts,
                points: nextPoints,
                status: ScoreStatus.LOCKED,
                reason: reason || null,
              },
            },
          });
        } catch (auditErr: any) {
          this.logger.warn(
            `Failed to write score override audit log: ${auditErr.message}`,
          );
        }

        await this.rechainSubsequentScores(
          tournamentId,
          existing.userId,
          existing.groupId || null,
          holeNumber,
          updatedIntegrityHash,
        );

        if (existing.groupId && existing.group?.tournamentId) {
          await this.reconcileLeaderboard(existing.group.tournamentId);
        }
        await this.recalculateAndPersistUserHandicap(existing.userId);

        return updated;
      });
    });
  }

  async findByGroup(groupId: string, skip = 0, take = 100) {
    const safeTake = Math.min(take, MAX_PAGE_SIZE);
    return this.prisma.score.findMany({
      where: { groupId },
      skip,
      take: safeTake,
      select: {
        id: true,
        strokes: true,
        putts: true,
        points: true,
        status: true,
        recordedAt: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            handicap: true,
            classification: true,
            isPro: true,
          },
        },
        hole: {
          select: {
            id: true,
            number: true,
            par: true,
          },
        },
      },
    });
  }

  async findByTournament(tournamentId: string, skip = 0, take = 100) {
    const safeTake = Math.min(take, MAX_PAGE_SIZE);
    return this.prisma.score.findMany({
      where: {
        group: {
          tournamentId,
        },
      },
      orderBy: { id: 'asc' },
      skip,
      take: safeTake,
      select: {
        id: true,
        strokes: true,
        putts: true,
        points: true,
        status: true,
        recordedAt: true,
        userId: true,
        holeId: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            handicap: true,
            classification: true,
            isPro: true,
            profilePhoto: true,
            registrations: {
              where: { tournamentId },
              select: { madeCut: true },
            },
          },
        },
        hole: {
          select: {
            id: true,
            number: true,
            par: true,
          },
        },
        group: {
          select: {
            id: true,
            name: true,
            day: true,
            startTime: true,
          },
        },
      },
    });
  }

  async getPublicLeaderboardData(tournamentId: string) {
    const cacheKey = `lb_public_data:${tournamentId}`;
    if (this.redisClient && this.redisClient.isOpen) {
      try {
        const cached = await this.redisClient.get(cacheKey);
        if (cached) {
          return JSON.parse(cached);
        }
      } catch {
        // Fall through to PostgreSQL on cache read error
      }
    }

    const [registrations, scores] = await Promise.all([
      this.prisma.registration.findMany({
        where: {
          tournamentId,
          status: { in: ['APPROVED', 'DISQUALIFIED', 'NO_RETURN'] },
          OR: [
            { paymentStatus: 'PAID' },
            { tournament: { requiresPayment: false } },
            { tournament: { entryFee: null } },
            { tournament: { entryFee: { lte: 0 } } },
          ],
        },
        select: {
          id: true,
          status: true,
          madeCut: true,
          extraStrokes: true,
          playerType: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              handicap: true,
              classification: true,
              isPro: true,
              gender: true,
              dob: true,
              profilePhoto: true,
              country: true,
              club: { select: { name: true, country: true } },
            },
          },
        },
      }),
      this.prisma.score.findMany({
        where: {
          group: { tournamentId },
        },
        select: {
          strokes: true,
          points: true,
          userId: true,
          holeId: true,
          hole: { select: { par: true, number: true, distance: true } },
          group: { select: { day: true } },
        },
      }),
    ]);

    const payload = { registrations, scores };
    if (this.redisClient && this.redisClient.isOpen) {
      try {
        await this.redisClient.set(cacheKey, JSON.stringify(payload), { EX: 10 });
      } catch {
        // Non-blocking cache write
      }
    }

    return payload;
  }

  /**
   * Reconciles tournament leaderboard from PostgreSQL into Redis derived model.
   * PostgreSQL is the immutable source of truth.
   * Atomically swaps version pointer in Redis: lb:{tournamentId}:active_ver
   */
  async reconcileLeaderboard(tournamentId: string) {
    try {
      if (this.redisClient && this.redisClient.isOpen) {
        await this.redisClient.del(`lb_public_data:${tournamentId}`);
      }
      const data = await this.getPublicLeaderboardData(tournamentId);
      const standings = this.computeLeaderboardStandings(tournamentId, data);

      if (this.redisClient && this.redisClient.isOpen) {
        const version = Date.now();
        const versionKey = `lb:${tournamentId}:v${version}`;
        const activeVerKey = `lb:${tournamentId}:active_ver`;

        // Write snapshot to versioned key
        await this.redisClient.set(versionKey, JSON.stringify(standings), {
          EX: 3600, // 1 hour TTL
        });

        // Get old version for cleanup
        const oldVersion = await this.redisClient.get(activeVerKey);

        // Atomically swap active version pointer
        await this.redisClient.set(activeVerKey, version.toString());

        // Remove old version key & invalidate full cached leaderboard snapshot
        if (oldVersion && oldVersion !== version.toString()) {
          await this.redisClient.del(`lb:${tournamentId}:v${oldVersion}`);
        }
        await this.redisClient.del(`lb_full:${tournamentId}`);

        this.logger.log(
          `Reconciled leaderboard for tournament ${tournamentId} to Redis version ${version}`,
        );
      }

      // Broadcast update to live room
      this.leaderboardGateway.broadcastScoreUpdate(tournamentId, standings);
      return standings;
    } catch (err: any) {
      this.logger.error(
        `Failed to reconcile leaderboard for tournament ${tournamentId}: ${err.message}`,
      );
      throw err;
    }
  }

  /**
   * Forfeits/withdraws a player from an active tournament round.
   * Updates registration status to DISQUALIFIED, records immutable audit log with completed thru holes,
   * and triggers real-time leaderboard reconciliation.
   */
  async forfeitTournamentRound(
    tournamentId: string,
    user: any,
    reason?: string,
  ) {
    const userId = user.userId || user.id;

    return this.withLock(`forfeit:${tournamentId}:${userId}`, async () => {
      // Find player registration for the tournament
      const registration = await this.prisma.registration.findUnique({
        where: {
          userId_tournamentId: {
            userId,
            tournamentId,
          },
        },
        include: {
          tournament: { select: { id: true, name: true, clubId: true } },
        },
      });

      if (!registration) {
        throw new NotFoundException(
          'Registration for this tournament was not found',
        );
      }

      if (registration.status === RegistrationStatus.DISQUALIFIED) {
        return {
          success: true,
          message:
            'Player is already withdrawn or disqualified from this tournament',
          status: registration.status,
        };
      }

      // Count how many holes player completed
      const completedHolesCount = await this.prisma.score.count({
        where: {
          userId,
          group: { tournamentId },
        },
      });

      // Update status to DISQUALIFIED
      const updatedRegistration = await this.prisma.registration.update({
        where: { id: registration.id },
        data: {
          status: RegistrationStatus.DISQUALIFIED,
        },
      });

      // Record immutable audit log
      try {
        await this.prisma.auditLog.create({
          data: {
            userId,
            action: 'TOURNAMENT_ROUND_FORFEIT',
            resource: `Registration:${registration.id}`,
            before: {
              status: registration.status,
            },
            after: {
              status: RegistrationStatus.DISQUALIFIED,
              tournamentId,
              tournamentName: registration.tournament?.name || 'Tournament',
              reason: reason || 'Player self-forfeited round mid-match',
              thruHoles: completedHolesCount,
            },
          },
        });
      } catch (auditErr: any) {
        this.logger.warn(
          `Failed to write forfeit audit log: ${auditErr.message}`,
        );
      }

      // Trigger real-time leaderboard reconciliation & WebSocket broadcast
      try {
        await this.reconcileLeaderboard(tournamentId);
      } catch (reconcileErr: any) {
        this.logger.warn(
          `Failed to reconcile leaderboard after forfeit: ${reconcileErr.message}`,
        );
      }

      return {
        success: true,
        message: 'Successfully withdrawn from tournament round',
        status: updatedRegistration.status,
        thruHoles: completedHolesCount,
      };
    });
  }

  /**
   * High-performance, Redis-cached server-side leaderboard standings.
   * Eliminates client-side O(N*M) score aggregation and multi-thousand-row transfers.
   */
  async getCachedTournamentLeaderboard(tournamentId: string) {
    const cacheKey = `lb_full:${tournamentId}`;

    if (this.redisClient && this.redisClient.isOpen) {
      try {
        const cached = await this.redisClient.get(cacheKey);
        if (cached) {
          return JSON.parse(cached);
        }
      } catch (err: any) {
        this.logger.warn(`Redis cache read failed for ${cacheKey}: ${err.message}`);
      }
    }

    const [tournament, registrations, scores] = await Promise.all([
      this.prisma.tournament.findUnique({
        where: { id: tournamentId },
        select: {
          id: true,
          name: true,
          status: true,
          scoringType: true,
          format: true,
          divisions: true,
          enableCut: true,
          cutAfterRound: true,
          cutLine: true,
          divisionCutLines: true,
          startDate: true,
          endDate: true,
          course: {
            select: {
              par: true,
              courseRating: true,
              slopeRating: true,
              teeBoxes: {
                select: {
                  name: true,
                  color: true,
                  yardage: true,
                  rating: true,
                  slope: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.registration.findMany({
        where: {
          tournamentId,
          OR: [
            { status: 'APPROVED', paymentStatus: 'PAID' },
            { status: 'DISQUALIFIED' },
          ],
        },
        select: {
          id: true,
          status: true,
          madeCut: true,
          extraStrokes: true,
          playerType: true,
          startingDay: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              gender: true,
              dob: true,
              handicap: true,
              classification: true,
              isPro: true,
              profilePhoto: true,
            },
          },
        },
      }),
      this.prisma.score.findMany({
        where: { group: { tournamentId } },
        orderBy: { id: 'asc' },
        select: {
          strokes: true,
          points: true,
          userId: true,
          holeId: true,
          hole: { select: { par: true, number: true } },
          group: { select: { day: true } },
        },
      }),
    ]);

    if (!tournament) {
      throw new NotFoundException('Tournament not found');
    }

    // Group scores by userId in O(M) instead of O(N*M)
    const scoresByUser = new Map<string, typeof scores>();
    for (const s of scores) {
      let arr = scoresByUser.get(s.userId);
      if (!arr) {
        arr = [];
        scoresByUser.set(s.userId, arr);
      }
      arr.push(s);
    }

    const entries = registrations
      .filter((reg) => Boolean(reg.user))
      .map((reg) => {
        const userScores = scoresByUser.get(reg.user.id) || [];
        const holeCounts: Record<string, number> = {};
        const rounds: Record<number, number> = {};
        const roundHoles: Record<number, number> = {};
        const holesCompleted = new Set<string>();
        const holeScores: Array<{
          round: number;
          holeNumber: number;
          par: number;
          strokes: number;
          points: number;
        }> = [];

        let rawGross = 0;
        let rawToPar = 0;
        let points = 0;
        const startingDay = reg.startingDay ?? 1;

        for (const s of userScores) {
          holeCounts[s.holeId] = (holeCounts[s.holeId] || 0) + 1;
          const scoreDay = Number(s.group?.day || 0);
          const roundNum =
            scoreDay > 0
              ? scoreDay
              : (startingDay > 1 ? startingDay - 1 : 0) + holeCounts[s.holeId];

          const par = s.hole?.par || 4;
          const strokes = s.strokes || 0;
          rawGross += strokes;
          rawToPar += strokes - par;
          points += s.points || 0;
          holesCompleted.add(`${roundNum}-${s.holeId}`);
          rounds[roundNum] = (rounds[roundNum] || 0) + strokes;
          roundHoles[roundNum] = (roundHoles[roundNum] || 0) + 1;
          holeScores.push({
            round: roundNum,
            holeNumber: s.hole?.number || roundHoles[roundNum],
            par,
            strokes,
            points: s.points || 0,
          });
        }

        const extra = reg.extraStrokes || 0;
        const holesCount = holesCompleted.size;
        const roundNums = Object.keys(roundHoles)
          .map(Number)
          .filter((n) => !Number.isNaN(n));
        const latestRound = roundNums.length > 0 ? Math.max(...roundNums) : 0;
        const currentRoundHoles =
          latestRound > 0 ? roundHoles[latestRound] || 0 : 0;

        const playingHandicap = resolveSilentPlayingHandicap(
          Number(reg.user.handicap || 0),
          tournament.course,
          tournament.format,
          reg.user.gender,
        );
        const totalHandicap = Math.round(playingHandicap * (holesCount / 18));

        const grossStrokes = rawGross > 0 ? rawGross + extra : 0;
        const grossToPar = rawGross > 0 ? rawToPar + extra : 0;
        const netStrokes = grossStrokes > 0 ? grossStrokes - totalHandicap : 0;
        const netToPar = grossStrokes > 0 ? grossToPar - totalHandicap : 0;

        return {
          user: reg.user,
          registrationId: reg.id,
          status: reg.status,
          division: reg.playerType || null,
          startingDay,
          madeCut: reg.madeCut,
          extraStrokes: extra,
          grossStrokes,
          netStrokes,
          grossToPar,
          netToPar,
          toPar: tournament.scoringType === 'NET' ? netToPar : grossToPar,
          points,
          holesCount,
          currentRoundHoles,
          latestRound,
          rounds,
          roundHoles,
          holeScores,
        };
      })
      .sort((a, b) => {
        if (a.status === 'DISQUALIFIED' && b.status !== 'DISQUALIFIED') return 1;
        if (b.status === 'DISQUALIFIED' && a.status !== 'DISQUALIFIED') return -1;
        if (a.madeCut === false && b.madeCut !== false) return 1;
        if (b.madeCut === false && a.madeCut !== false) return -1;
        if (a.grossStrokes === 0 && b.grossStrokes > 0) return 1;
        if (b.grossStrokes === 0 && a.grossStrokes > 0) return -1;
        if (a.grossStrokes === 0 && b.grossStrokes === 0) return 0;

        if (tournament.scoringType === 'NET') {
          return a.netStrokes - b.netStrokes || a.toPar - b.toPar;
        }
        return a.toPar - b.toPar || a.grossStrokes - b.grossStrokes;
      });

    const result = {
      tournament,
      entries,
      cachedAt: new Date().toISOString(),
    };

    if (this.redisClient && this.redisClient.isOpen) {
      try {
        await this.redisClient.set(cacheKey, JSON.stringify(result), { EX: 15 });
      } catch (err: any) {
        this.logger.warn(`Redis cache write failed for ${cacheKey}: ${err.message}`);
      }
    }

    return result;
  }

  /**
   * Computes official standings from raw PostgreSQL registration and score entities
   */
  computeLeaderboardStandings(
    tournamentId: string,
    data: { registrations: any[]; scores: any[] },
  ) {
    const scoresByUser = new Map<string, any[]>();
    for (const s of data.scores) {
      let arr = scoresByUser.get(s.userId);
      if (!arr) {
        arr = [];
        scoresByUser.set(s.userId, arr);
      }
      arr.push(s);
    }

    const playerScores = data.registrations.map((reg) => {
      const playerScoresList = scoresByUser.get(reg.user.id) || [];
      const grossScore = playerScoresList.reduce(
        (acc, curr) => acc + curr.strokes,
        0,
      );
      const totalPoints = playerScoresList.reduce(
        (acc, curr) => acc + (curr.points || 0),
        0,
      );
      const playingHandicap = Math.round(Number(reg.user.handicap || 0));
      const netScore = grossScore - playingHandicap;

      return {
        playerId: reg.user.id,
        playerName:
          `${reg.user.firstName || ''} ${reg.user.lastName || ''}`.trim() ||
          'Player',
        classification: reg.user.classification,
        isPro: Boolean(reg.user.isPro || reg.user.classification === 'PROFESSIONAL'),
        grossScore,
        netScore,
        totalPoints,
        thru: playerScoresList.length,
        status: reg.status,
        madeCut: reg.madeCut,
        profilePhoto: reg.user.profilePhoto,
        position: 0 as number | null,
      };
    });

    // Separate active players from disqualified / withdrawn / no-return (NR) players
    const activePlayers = playerScores.filter(
      (p) => p.status !== 'DISQUALIFIED' && p.status !== 'NO_RETURN',
    );
    const disqualifiedPlayers = playerScores.filter(
      (p) => p.status === 'DISQUALIFIED' || p.status === 'NO_RETURN',
    );

    // Sort active players by Net Score asc
    activePlayers.sort((a, b) => a.netScore - b.netScore);
    activePlayers.forEach((ps, index) => {
      ps.position = index + 1;
    });

    // Disqualified players are placed at the bottom with position null and thru holes preserved
    disqualifiedPlayers.sort((a, b) => b.thru - a.thru);
    disqualifiedPlayers.forEach((ps) => {
      ps.position = null;
    });

    return {
      tournamentId,
      scores: [...activePlayers, ...disqualifiedPlayers],
      updatedAt: new Date().toISOString(),
      reconciledFrom: 'PostgreSQL_Source_Of_Truth',
    };
  }

  /**
   * Retrieves current leaderboard from active Redis version with seamless fallback to PostgreSQL
   */
  async getCachedLeaderboard(tournamentId: string) {
    if (this.redisClient && this.redisClient.isOpen) {
      try {
        const activeVerKey = `lb:${tournamentId}:active_ver`;
        const activeVer = await this.redisClient.get(activeVerKey);
        if (activeVer) {
          const raw = await this.redisClient.get(
            `lb:${tournamentId}:v${activeVer}`,
          );
          if (raw) {
            return JSON.parse(raw);
          }
        }
      } catch (err: any) {
        this.logger.warn(
          `Redis leaderboard cache read failed, falling back to PostgreSQL: ${err.message}`,
        );
      }
    }

    // Reconcile and return
    return this.reconcileLeaderboard(tournamentId);
  }

  private formatUpdatedAgo(dateInput?: Date | string | null): string {
    if (!dateInput) return 'Updated recently';
    const ts = new Date(dateInput).getTime();
    if (Number.isNaN(ts)) return 'Updated recently';
    const diffMs = Math.max(0, Date.now() - ts);
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Updated just now';
    if (diffMins < 60) return `Updated ${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `Updated ${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return 'Updated 1 day ago';
    if (diffDays < 30) return `Updated ${diffDays} days ago`;
    const diffMonths = Math.floor(diffDays / 30);
    return diffMonths === 1 ? 'Updated 1 month ago' : `Updated ${diffMonths} months ago`;
  }

  /**
   * Automatically recalculates and persists a golfer's official WHS Handicap Index
   * in PostgreSQL whenever they complete an eligible round (>= 9 holes).
   */
  async recalculateAndPersistUserHandicap(userId: string): Promise<number | null> {
    try {
      if (!this.prisma.user?.findUnique || !this.prisma.score?.findMany) {
        return null;
      }
      const profile = await this.getGolferHandicapProfile(userId);
      if (
        profile &&
        profile.calculatedIndex !== null &&
        profile.roundsCount >= 3 &&
        typeof this.prisma.user.update === 'function'
      ) {
        if (profile.calculatedIndex !== profile.storedHandicapIndex) {
          await this.prisma.user.update({
            where: { id: userId },
            data: { handicap: profile.calculatedIndex },
          });
        }
        return profile.calculatedIndex;
      }
      return profile?.handicapIndex ?? null;
    } catch {
      return null;
    }
  }

  /**
   * Computes Playing Conditions Calculation (PCC) weather/course setup relief
   * for a given course on a specific calendar date (YYYY-MM-DD).
   * Evaluates all golfers who completed >= 9 holes on that course on that day,
   * comparing their 18-hole equivalent gross score against their expected target
   * score (Course Rating + Course Handicap).
   * Returns 0.0 (normal), +1.0, +2.0, or +3.0 relief when field averages >= 3.0 strokes worse than expected.
   */
  private async computeDailyCoursePcc(
    courseId: string,
    isoDate: string,
    courseRating: number,
    slopeRating: number,
    par: number,
  ): Promise<number> {
    try {
      if (!courseId || !isoDate || !this.prisma.score?.findMany) return 0;
      const dayStart = new Date(`${isoDate}T00:00:00.000Z`);
      const dayEnd = new Date(`${isoDate}T23:59:59.999Z`);
      const dailyScores = await this.prisma.score.findMany({
        where: {
          hole: { courseId },
          recordedAt: { gte: dayStart, lte: dayEnd },
          status: {
            in: [
              ScoreStatus.ENTERED,
              ScoreStatus.CONFIRMED,
              ScoreStatus.LOCKED,
            ],
          },
        },
        select: {
          userId: true,
          strokes: true,
          hole: { select: { number: true } },
          user: { select: { handicap: true } },
        },
      });

      if (!Array.isArray(dailyScores) || dailyScores.length < 27) {
        return 0;
      }

      const byPlayer = new Map<
        string,
        { handicap: number; holes: Map<number, number> }
      >();
      for (const sc of dailyScores) {
        if (!sc.userId || !sc.hole?.number) continue;
        if (!byPlayer.has(sc.userId)) {
          byPlayer.set(sc.userId, {
            handicap: Number(sc.user?.handicap || 0),
            holes: new Map(),
          });
        }
        const entry = byPlayer.get(sc.userId)!;
        if (!entry.holes.has(sc.hole.number)) {
          entry.holes.set(sc.hole.number, sc.strokes);
        }
      }

      const dailySurplusStrokes: number[] = [];
      for (const playerEntry of byPlayer.values()) {
        if (playerEntry.holes.size >= 9) {
          let rawGross = 0;
          for (const st of playerEntry.holes.values()) rawGross += st;
          const scale = playerEntry.holes.size < 18 ? 18 / playerEntry.holes.size : 1;
          const gross18 = Math.round(rawGross * scale);
          const playerCh = calculateCourseHandicap(
            playerEntry.handicap,
            slopeRating,
            courseRating,
            par,
          );
          const expectedScore = courseRating + playerCh;
          dailySurplusStrokes.push(gross18 - expectedScore);
        }
      }

      if (dailySurplusStrokes.length < 3) return 0;
      return calculatePlayingConditionsAdjustment(dailySurplusStrokes);
    } catch {
      return 0;
    }
  }

  /**
   * Retrieves comprehensive WHS Golfer Handicap Profile
   */
  async getGolferHandicapProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        handicap: true,
        gender: true,
        classification: true,
        profilePhoto: true,
        club: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Golfer not found');
    }

    // Retrieve player's recorded tournament/round scores + any disqualified tournaments
    const [completedScores, disqualifiedRegs] = await Promise.all([
      this.prisma.score.findMany({
        where: {
          userId,
          status: {
            in: [
              ScoreStatus.ENTERED,
              ScoreStatus.CONFIRMED,
              ScoreStatus.LOCKED,
            ],
          },
        },
        include: {
          hole: {
            include: {
              course: {
                include: {
                  teeBoxes: true,
                },
              },
            },
          },
          group: {
            select: {
              day: true,
              tournamentId: true,
              tournament: {
                select: {
                  name: true,
                  startDate: true,
                  format: true,
                  divisionTeeMap: true,
                },
              },
            },
          },
        },
        orderBy: { recordedAt: 'desc' },
        take: 360, // up to 20 full 18-hole rounds
      }),
      this.prisma.registration.findMany({
        where: {
          userId,
          status: { in: [RegistrationStatus.DISQUALIFIED, RegistrationStatus.NO_RETURN] },
        },
        select: { tournamentId: true },
      }),
    ]);

    const disqualifiedTournamentIds = new Set(
      disqualifiedRegs.map((r) => r.tournamentId),
    );

    // Group scores by course & date to assemble round differentials
    const roundsMap = new Map<
      string,
      {
        id: string;
        courseId: string;
        tournamentId: string | null;
        tournamentName: string | null;
        roundNumber: number | null;
        date: Date;
        courseName: string;
        courseRating: number;
        slopeRating: number;
        par: number;
        holeScoresMap: Map<
          number,
          { holeNumber: number; par: number; strokeIndex: number; strokes: number }
        >;
      }
    >();

    for (const score of completedScores) {
      if (!score.hole || !score.hole.course) continue;
      // Silently exclude non-qualifying tournament formats (e.g., SCRAMBLE, BEST_BALL) and DQ rounds
      const scoreTournamentId = (score as any).group?.tournamentId;
      const scoreTournamentFormat = (score as any).group?.tournament?.format;
      if (scoreTournamentId && disqualifiedTournamentIds.has(scoreTournamentId)) {
        continue;
      }
      if (!isQualifyingWHSFormat(scoreTournamentFormat)) {
        continue;
      }

      const course = score.hole.course;
      const tournamentDivisionTeeMap = (score as any).group?.tournament
        ?.divisionTeeMap as Record<string, string> | null | undefined;
      const resolvedTee = resolveAutoTeeBox(course as any, user.gender, {
        classification: user.classification,
        divisionTeeMap: tournamentDivisionTeeMap ?? null,
      });
      const recordedDate =
        score.recordedAt instanceof Date
          ? score.recordedAt
          : new Date(score.recordedAt || Date.now());
      const grp = (score as any).group;
      const roundKey =
        grp?.tournamentId && grp?.day != null
          ? `${grp.tournamentId}_day_${grp.day}`
          : `${recordedDate.toISOString().split('T')[0]}_${course.id}`;
      if (!roundsMap.has(roundKey)) {
        let effectiveDate = recordedDate;
        if (grp?.tournament?.startDate && grp?.day != null) {
          const baseStart = new Date(grp.tournament.startDate);
          if (!Number.isNaN(baseStart.getTime())) {
            effectiveDate = new Date(
              baseStart.getTime() + (Math.max(1, Number(grp.day)) - 1) * 86400000,
            );
          }
        }
        roundsMap.set(roundKey, {
          id: roundKey,
          courseId: course.id,
          tournamentId: grp?.tournamentId || null,
          tournamentName: grp?.tournament?.name || null,
          roundNumber: grp?.day != null ? Number(grp.day) : null,
          date: effectiveDate,
          courseName: course.name || 'Championship Golf Course',
          courseRating: resolvedTee.courseRating || resolvedTee.par || 72,
          slopeRating: resolvedTee.slopeRating || 113,
          par: resolvedTee.par || 72,
          holeScoresMap: new Map(),
        });
      }
      const roundEntry = roundsMap.get(roundKey)!;
      // Keep most recent entry per hole number within the round
      if (!roundEntry.holeScoresMap.has(score.hole.number)) {
        roundEntry.holeScoresMap.set(score.hole.number, {
          holeNumber: score.hole.number,
          par: score.hole.par || 4,
          strokeIndex: score.hole.index || score.hole.number,
          strokes: score.strokes,
        });
      }
    }

    const MONTH_NAMES = [
      'JAN',
      'FEB',
      'MAR',
      'APR',
      'MAY',
      'JUN',
      'JUL',
      'AUG',
      'SEP',
      'OCT',
      'NOV',
      'DEC',
    ];

    const calculatedRounds: Array<{
      id: string;
      date: string;
      recordedAt: string;
      day: string;
      month: string;
      courseName: string;
      tournamentId: string | null;
      tournamentName: string | null;
      roundNumber: number | null;
      par: number;
      holesPlayed: number;
      grossScore: number;
      netScore: number;
      rawGrossScore: number;
      adjustedGrossScore: number;
      rawScoreDifferential: number;
      scoreDifferential: number;
      esrAdjustment: number;
      pccAdjustment: number;
      isCounting: boolean;
      status: 'COUNTED' | 'EXCLUDED';
      holeScores: Array<{ holeNumber: number; par: number; strokes: number }>;
    }> = [];

    const baseUserHandicap = Number((user.handicap || 0).toFixed(1));
    const courseHandicap = Math.round(baseUserHandicap);

    for (const round of roundsMap.values()) {
      const holeScores = Array.from(round.holeScoresMap.values());
      if (holeScores.length >= 9) {
        const { adjustedGrossScore: rawAdjustedGross } =
          calculateAdjustedGrossScore(holeScores, courseHandicap);
        const rawGrossScore = holeScores.reduce((acc, h) => acc + h.strokes, 0);
        const scaleFactor = holeScores.length < 18 ? 18 / holeScores.length : 1;
        const grossScore = Math.round(rawGrossScore * scaleFactor);
        const adjustedGrossScore = Math.round(rawAdjustedGross * scaleFactor);
        const isoDate = round.date.toISOString().split('T')[0];
        const pccAdjustment = await this.computeDailyCoursePcc(
          round.courseId,
          isoDate,
          round.courseRating,
          round.slopeRating,
          round.par,
        );

        const rawDiff = calculateScoreDifferential(
          adjustedGrossScore,
          round.courseRating,
          round.slopeRating,
          pccAdjustment,
        );
        const dayStr = String(round.date.getUTCDate()).padStart(2, '0');
        const monthStr = MONTH_NAMES[round.date.getUTCMonth()] || 'JAN';

        const sortedHoles = [...holeScores]
          .sort((a, b) => a.holeNumber - b.holeNumber)
          .map((h) => ({
            holeNumber: h.holeNumber,
            par: h.par,
            strokes: h.strokes,
          }));

        const netScore = Math.max(0, grossScore - courseHandicap);

        calculatedRounds.push({
          id: round.id,
          date: isoDate,
          recordedAt: round.date.toISOString(),
          day: dayStr,
          month: monthStr,
          courseName: round.courseName,
          tournamentId: round.tournamentId,
          tournamentName: round.tournamentName,
          roundNumber: round.roundNumber,
          par: round.par,
          holesPlayed: holeScores.length,
          grossScore,
          netScore,
          rawGrossScore,
          adjustedGrossScore,
          rawScoreDifferential: rawDiff,
          scoreDifferential: rawDiff,
          esrAdjustment: 0,
          pccAdjustment,
          isCounting: false,
          status: 'EXCLUDED',
          holeScores: sortedHoles,
        });
      }
    }

    // Process rounds chronologically (oldest -> newest) to apply:
    // 1. Exceptional Score Reduction (ESR: -1.0 at 7.0-9.9 below HI, -2.0 at 10.0+ below HI across rolling 20 rounds)
    // 2. 365-Day Low Handicap Index (LHI) anchor tracking
    // 3. Soft Cap (50% brake above LHI + 3.0) & Hard Cap (ceiling at LHI + 5.0)
    const chronologicalRounds = [...calculatedRounds].reverse();
    let runningHandicapIndex = baseUserHandicap;
    let lowHandicapIndex365: number | null =
      baseUserHandicap > 0 ? baseUserHandicap : null;
    let esrApplied = false;
    let latestEsrAdjustment = 0;
    const oneYearAgoMs = Date.now() - 365 * 86400000;

    const indexTrend: Array<{
      date: string;
      recordedAt: string;
      month: string;
      label: string;
      index: number;
      differential: number;
      grossScore: number;
      courseName: string;
      esrAdjustment: number;
    }> = [];

    for (let i = 0; i < chronologicalRounds.length; i++) {
      const currentRound = chronologicalRounds[i];

      // Check Exceptional Score Reduction (ESR) against active Handicap Index
      if (runningHandicapIndex > 0) {
        const esrCheck = calculateExceptionalScoreReduction(
          currentRound.rawScoreDifferential,
          runningHandicapIndex,
        );
        if (esrCheck.isExceptional && esrCheck.esrAdjustment < 0) {
          esrApplied = true;
          latestEsrAdjustment = esrCheck.esrAdjustment;
          // Apply ESR deduction to this round and the previous 19 rounds in the 20-round window
          const windowStart = Math.max(0, i - 19);
          for (let j = windowStart; j <= i; j++) {
            chronologicalRounds[j].esrAdjustment = Number(
              (chronologicalRounds[j].esrAdjustment + esrCheck.esrAdjustment).toFixed(1),
            );
            chronologicalRounds[j].scoreDifferential = Number(
              (
                chronologicalRounds[j].rawScoreDifferential +
                chronologicalRounds[j].esrAdjustment
              ).toFixed(1),
            );
          }
        }
      }

      const windowRounds = chronologicalRounds.slice(Math.max(0, i - 19), i + 1);
      const windowDiffsNewestFirst = windowRounds
        .map((wr) => wr.scoreDifferential)
        .reverse();

      let pointIndex = baseUserHandicap;
      if (windowDiffsNewestFirst.length >= 3) {
        const stepWhs = calculateHandicapIndex(
          windowDiffsNewestFirst,
          lowHandicapIndex365,
        );
        pointIndex = stepWhs.handicapIndex;
        const roundTs = new Date(currentRound.recordedAt).getTime();
        if (Number.isNaN(roundTs) || roundTs >= oneYearAgoMs) {
          if (lowHandicapIndex365 === null || pointIndex < lowHandicapIndex365) {
            lowHandicapIndex365 = pointIndex;
          }
        }
        runningHandicapIndex = pointIndex;
      } else if (windowDiffsNewestFirst.length > 0) {
        const minDiff = Math.min(...windowDiffsNewestFirst);
        pointIndex = Number(
          Math.max(-5.0, Math.min(54.0, (baseUserHandicap + minDiff) / 2)).toFixed(
            1,
          ),
        );
      }

      indexTrend.push({
        date: currentRound.date,
        recordedAt: currentRound.recordedAt,
        month: currentRound.month,
        label: `${currentRound.month} ${currentRound.day}`,
        index: pointIndex,
        differential: currentRound.scoreDifferential,
        grossScore: currentRound.grossScore,
        courseName: currentRound.courseName,
        esrAdjustment: currentRound.esrAdjustment,
      });
    }

    const differentials = calculatedRounds.map((r) => r.scoreDifferential);
    const whsResult = calculateHandicapIndex(differentials, lowHandicapIndex365);

    // Mark counting differentials
    for (const countingIndex of whsResult.countingRoundIndices) {
      if (calculatedRounds[countingIndex]) {
        calculatedRounds[countingIndex].isCounting = true;
        calculatedRounds[countingIndex].status = 'COUNTED';
      }
    }

    const activeHandicapIndex =
      calculatedRounds.length >= 3 && whsResult.handicapIndex !== null
        ? whsResult.handicapIndex
        : baseUserHandicap;

    const bestRoundGross =
      calculatedRounds.length > 0
        ? Math.min(...calculatedRounds.map((r) => r.grossScore))
        : null;

    const averageGross =
      calculatedRounds.length > 0
        ? Number(
          (
            calculatedRounds.reduce((acc, r) => acc + r.grossScore, 0) /
            calculatedRounds.length
          ).toFixed(1),
        )
        : null;

    const countedRoundsCount = calculatedRounds.filter((r) => r.isCounting).length;

    let trendDirection: 'DOWN' | 'UP' | 'STABLE' = 'STABLE';
    let trendDelta = 0;
    if (indexTrend.length >= 2) {
      const firstIdx = indexTrend[0].index;
      const lastIdx = indexTrend[indexTrend.length - 1].index;
      trendDelta = Number((lastIdx - firstIdx).toFixed(1));
      if (trendDelta < 0) trendDirection = 'DOWN';
      else if (trendDelta > 0) trendDirection = 'UP';
    } else if (indexTrend.length === 1) {
      trendDelta = Number(
        (indexTrend[0].differential - activeHandicapIndex).toFixed(1),
      );
      if (trendDelta < 0) trendDirection = 'DOWN';
      else if (trendDelta > 0) trendDirection = 'UP';
    }

    const latestScoreDate = completedScores[0]?.recordedAt || null;
    const lastUpdatedAt = latestScoreDate
      ? new Date(latestScoreDate).toISOString()
      : null;
    const updatedAgoText =
      calculatedRounds.length > 0 && latestScoreDate
        ? this.formatUpdatedAgo(latestScoreDate)
        : 'No rounds posted yet';

    // Stroke Index Allocation Table for standard 18 holes
    const activeCourseHandicap = Math.round(activeHandicapIndex);
    const strokeAllocation: Record<number, number> = {};
    for (let si = 1; si <= 18; si++) {
      strokeAllocation[si] = getStrokesReceivedOnHole(activeCourseHandicap, si);
    }

    return {
      userId: user.id,
      name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Golfer',
      handicapIndex: activeHandicapIndex,
      storedHandicapIndex: baseUserHandicap,
      calculatedIndex: whsResult.handicapIndex,
      lowHandicapIndex: lowHandicapIndex365,
      unadjustedAverage: whsResult.unadjustedAverage,
      roundsCount: calculatedRounds.length,
      countedRoundsCount,
      bestRoundGross,
      averageGross,
      trendDirection,
      trendDelta,
      lastUpdatedAt,
      updatedAgoText,
      isOfficial: calculatedRounds.length >= 3,
      status:
        calculatedRounds.length >= 3
          ? 'Official WHS Handicap'
          : `Establishing (${calculatedRounds.length}/3 rounds)`,
      softCapApplied: whsResult.softCapApplied,
      hardCapApplied: whsResult.hardCapApplied,
      esrApplied,
      esrAdjustment: latestEsrAdjustment,
      club: user.club?.name || 'Openclub Golf Member',
      strokeAllocation,
      indexTrend,
      recentRounds: calculatedRounds.slice(0, 20),
    };
  }

  /**
   * Computes Course Handicap and Hole-by-Hole stroke dots for any Course & Tee Box
   */
  async computeCourseHandicap(query: {
    handicapIndex: number;
    courseId?: string;
    teeBoxId?: string;
    allowancePercent?: number;
  }) {
    const { handicapIndex, courseId, teeBoxId, allowancePercent = 100 } = query;
    let slopeRating = 113;
    let courseRating: number | null = null;
    let par = 72;
    let courseName = 'Golf Course';
    let teeName = 'Standard Tees';

    if (teeBoxId) {
      const teeBox = await this.prisma.teeBox.findUnique({
        where: { id: teeBoxId },
        include: { course: true },
      });
      if (teeBox) {
        slopeRating = teeBox.slope || 113;
        courseRating = teeBox.rating || teeBox.course.par;
        par = teeBox.course.par;
        courseName = teeBox.course.name;
        teeName = teeBox.name;
      }
    } else if (courseId) {
      const course = await this.prisma.course.findUnique({
        where: { id: courseId },
      });
      if (course) {
        slopeRating = course.slopeRating || 113;
        courseRating = course.courseRating || course.par;
        par = course.par;
        courseName = course.name;
      }
    }

    const courseHandicap = calculateCourseHandicap(
      handicapIndex,
      slopeRating,
      courseRating,
      par,
    );
    const playingHandicap = calculatePlayingHandicap(
      courseHandicap,
      allowancePercent,
    );

    const holeStrokesMap: Record<number, number> = {};
    for (let si = 1; si <= 18; si++) {
      holeStrokesMap[si] = getStrokesReceivedOnHole(playingHandicap, si);
    }

    return {
      handicapIndex: Number(handicapIndex.toFixed(1)),
      courseHandicap,
      playingHandicap,
      allowancePercent,
      slopeRating,
      courseRating,
      par,
      courseName,
      teeName,
      holeStrokesMap,
    };
  }
}
