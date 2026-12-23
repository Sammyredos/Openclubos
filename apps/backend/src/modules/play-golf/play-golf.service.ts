import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import {
  CoachingBookingStatus,
  CourseStatus,
  FriendshipStatus,
  MiniTournamentFormat,
  MiniTournamentStatus,
  PlayGolfHolesMode,
  PlayGolfRoundStatus,
  RegistrationStatus,
  TournamentStatus,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { FriendsGateway } from '../friends/friends.gateway';
import { buildCourseLogoUrl, getCoursesDataVersion } from '../courses/courses.service';

export interface HoleScoreEntry {
  strokes: number;
  putts?: number;
  fairway?: 'LEFT' | 'HIT' | 'RIGHT' | null;
  gir?: boolean | null;
}

const DEFAULT_18_PARS = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 4, 5];
const DEFAULT_18_YARDS = [395, 412, 168, 528, 384, 425, 182, 405, 540, 410, 175, 390, 515, 430, 388, 165, 418, 535];

const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function normalizeJoinCode(raw: string): string {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!cleaned) return '';
  const body = cleaned.startsWith('OC') && cleaned.length >= 6 ? cleaned.slice(2) : cleaned;
  if (body.length === 6 || body.length === 4) {
    return `OC-${body}`;
  }
  return cleaned.startsWith('OC') ? `OC-${cleaned.slice(2, 8)}` : `OC-${cleaned.slice(0, 6)}`;
}

function generateJoinCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += JOIN_CODE_ALPHABET[Math.floor(Math.random() * JOIN_CODE_ALPHABET.length)];
  }
  return `OC-${code}`;
}

function normalizeClubKey(name: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(golf|club|course|country|estate|international|resort|1938|the)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildHoleList(
  holes: Array<{ number: number; par: number; distance?: number | null; index?: number | null }>,
  mode: PlayGolfHolesMode,
) {
  const byNum = new Map<number, { holeNumber: number; par: number; yardage: number; handicapIndex: number }>();
  for (const h of holes || []) {
    byNum.set(h.number, {
      holeNumber: h.number,
      par: h.par || 4,
      yardage: h.distance || DEFAULT_18_YARDS[(h.number - 1) % 18] || 400,
      handicapIndex: h.index || h.number,
    });
  }
  const start = mode === PlayGolfHolesMode.BACK_9 ? 10 : 1;
  const end = mode === PlayGolfHolesMode.FRONT_9 ? 9 : 18;
  const result: Array<{ holeNumber: number; par: number; yardage: number; handicapIndex: number }> = [];
  for (let n = start; n <= end; n++) {
    const existing = byNum.get(n);
    result.push(
      existing || {
        holeNumber: n,
        par: DEFAULT_18_PARS[(n - 1) % 18] || 4,
        yardage: DEFAULT_18_YARDS[(n - 1) % 18] || 400,
        handicapIndex: n,
      },
    );
  }
  return result;
}

function calcStablefordPoints(strokes: number, par: number): number {
  const diff = strokes - par;
  if (diff <= -3) return 5;
  if (diff === -2) return 4;
  if (diff === -1) return 3;
  if (diff === 0) return 2;
  if (diff === 1) return 1;
  return 0;
}

@Injectable()
export class PlayGolfService {
  private coursesCache: { data: any[]; expiresAt: number; version: number } | null = null;
  private readonly remindedSessionIds = new Set<string>();
  private static readonly INACTIVITY_REMINDER_MS = 60 * 60 * 1000; // 1 hour
  private static readonly INACTIVITY_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 hours
  private static readonly MISSED_LOBBY_EXPIRY_MS = 4 * 60 * 60 * 1000; // 4 hours after scheduled tee-off (or creation if unscheduled)

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    @Optional()
    @Inject(forwardRef(() => FriendsGateway))
    private readonly friendsGateway?: FriendsGateway,
  ) {}

  private async broadcastPlayingStatusToFriends(
    userId: string,
    payload: {
      isPlaying: boolean;
      roundCompleted?: boolean;
      sessionId?: string;
      mode?: 'casual' | 'mini';
      holesMode?: PlayGolfHolesMode;
      courseName?: string;
      holeNumber?: number;
      thru?: number;
      toPar?: string;
      gross?: number;
      score?: string;
      holes?: Array<{ hole: number; par: number; yards: number; strokes: number | null }>;
    },
  ) {
    if (!this.friendsGateway) return;
    try {
      const [player, friendships] = await Promise.all([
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
        this.prisma.friendship.findMany({
          where: {
            status: FriendshipStatus.ACCEPTED,
            OR: [{ senderId: userId }, { receiverId: userId }],
          },
          select: { senderId: true, receiverId: true },
        }),
      ]);
      if (!player || friendships.length === 0) return;

      const vis = String(player.liveScorecardVisibility || 'FRIENDS').toUpperCase();
      if (vis === 'PRIVATE') return;

      const friendIds = Array.from(
        new Set(
          friendships
            .map((f) => (f.senderId === userId ? f.receiverId : f.senderId))
            .filter((id) => id && id !== userId),
        ),
      );
      if (friendIds.length === 0) return;

      let recipients = friendIds;
      if (vis === 'CLUB') {
        if (!player.clubId) return;
        const clubFriends = await this.prisma.user.findMany({
          where: { id: { in: friendIds }, clubId: player.clubId },
          select: { id: true },
        });
        recipients = clubFriends.map((f) => f.id);
        if (recipients.length === 0) return;
      }

      const name = `${player.firstName || ''} ${player.lastName || ''}`.trim() || 'Friend';
      this.friendsGateway.emitFriendPlayingStatus(recipients, {
        friendId: userId,
        name,
        isPlaying: payload.isPlaying,
        score: payload.toPar || payload.score,
        holeNumber: payload.holeNumber,
        ...(payload as any),
      });
    } catch {
      // Non-blocking real-time broadcast
    }
  }

  @Cron('*/15 * * * *')
  async handleInactivitySweep() {
    try {
      await this.cleanupStaleOngoingSessions();
    } catch {
      // Non-blocking background sweep
    }
  }

  /**
   * Auto-closes/withdraws IN_PROGRESS Normal Rounds & Mini Tournament entries
   * after 2 hours of inactivity (no new hole score saved), and sends a 1-hour reminder
   * during scheduled sweeps so active 18-hole golfers are never interrupted.
   */
  async cleanupStaleOngoingSessions(userIdOrIds?: string | string[]) {
    const now = new Date();
    const timeoutCutoff = new Date(now.getTime() - PlayGolfService.INACTIVITY_TIMEOUT_MS);
    const reminderCutoff = new Date(now.getTime() - PlayGolfService.INACTIVITY_REMINDER_MS);
    const lobbyExpiryCutoff = new Date(now.getTime() - PlayGolfService.MISSED_LOBBY_EXPIRY_MS);

    const userFilter = Array.isArray(userIdOrIds)
      ? userIdOrIds.length > 0
        ? { userId: { in: userIdOrIds } }
        : null
      : userIdOrIds
        ? { userId: userIdOrIds }
        : {};
    if (userFilter === null) return;

    // 1. Auto-close stale IN_PROGRESS Casual Rounds (>2h inactive) — single batched query
    const staleCasuals = await this.prisma.casualRound.findMany({
      where: {
        ...userFilter,
        status: PlayGolfRoundStatus.IN_PROGRESS,
        updatedAt: { lte: timeoutCutoff },
      },
      include: { course: { select: { name: true } } },
    });

    for (const r of staleCasuals) {
      // A stale round with every hole already scored is a finished round the player forgot to
      // close — complete it (keep the scores) instead of cancelling it.
      const scored = Object.values(
        (r.holeScores && typeof r.holeScores === 'object' && !Array.isArray(r.holeScores)
          ? (r.holeScores as Record<string, any>)
          : {}) as Record<string, any>,
      ).filter((e) => e && typeof e.strokes === 'number' && e.strokes > 0).length;
      const expectedHoles = r.holesMode === PlayGolfHolesMode.FULL_18 ? 18 : 9;
      if (scored >= expectedHoles) {
        await this.completeCasualRound(r.userId, r.id).catch(() => {});
        continue;
      }
      await this.prisma.casualRound.update({
        where: { id: r.id },
        data: { status: PlayGolfRoundStatus.CANCELLED, completedAt: now },
      });
      this.remindedSessionIds.delete(`casual:${r.id}`);
      this.notifications
        .createNotification({
          userId: r.userId,
          title: 'Ongoing Round Auto-Closed',
          body: `Your ongoing round at ${r.course?.name || 'the golf course'} was automatically closed after 2 hours of inactivity.`,
          type: 'INFO',
        })
        .catch(() => {});
    }

    // 2. Auto-withdraw stale IN_PROGRESS Mini Tournament participants (>2h inactive) — single batched query
    const staleParticipants = await this.prisma.miniTournamentParticipant.findMany({
      where: {
        ...userFilter,
        withdrawnAt: null,
        updatedAt: { lte: timeoutCutoff },
        miniTournament: { status: MiniTournamentStatus.IN_PROGRESS },
      },
      include: {
        miniTournament: { select: { id: true, name: true, joinCode: true } },
      },
    });

    const affectedMiniIds = new Set<string>();
    for (const p of staleParticipants) {
      affectedMiniIds.add(p.miniTournamentId);
      if (p.holesCompleted === 0 && !p.isHost) {
        await this.prisma.miniTournamentParticipant.delete({ where: { id: p.id } });
      } else {
        await this.prisma.miniTournamentParticipant.update({
          where: { id: p.id },
          data: { withdrawnAt: now },
        });
      }
      this.remindedSessionIds.delete(`mini:${p.id}`);
      this.notifications
        .createNotification({
          userId: p.userId,
          title: 'Mini Tournament Auto-Withdrawn',
          body: `Your ongoing round in "${p.miniTournament.name}" (${p.miniTournament.joinCode}) was automatically withdrawn after 2 hours of inactivity.`,
          type: 'INFO',
        })
        .catch(() => {});
    }

    // Close any Mini Tournament where 0 active (non-withdrawn) players remain
    for (const miniId of affectedMiniIds) {
      const remainingActive = await this.prisma.miniTournamentParticipant.count({
        where: { miniTournamentId: miniId, withdrawnAt: null },
      });
      if (remainingActive === 0) {
        const anyScored = await this.prisma.miniTournamentParticipant.count({
          where: { miniTournamentId: miniId, holesCompleted: { gt: 0 } },
        });
        await this.prisma.miniTournament.update({
          where: { id: miniId },
          data: {
            status: anyScored > 0 ? MiniTournamentStatus.COMPLETED : MiniTournamentStatus.CANCELLED,
            completedAt: now,
          },
        });
      }
    }

    // 2b. Auto-expire unstarted WAITING Mini Tournament lobbies >4h past scheduled tee-off (or >4h past creation if unscheduled)
    const expiredLobbies = await this.prisma.miniTournament.findMany({
      where: {
        status: MiniTournamentStatus.WAITING,
        ...(Object.keys(userFilter).length > 0
          ? {
              participants: {
                some: { ...userFilter, withdrawnAt: null },
              },
            }
          : {}),
        OR: [
          { scheduledAt: { not: null, lte: lobbyExpiryCutoff } },
          { scheduledAt: null, createdAt: { lte: lobbyExpiryCutoff } },
        ],
      },
      include: {
        participants: {
          where: { withdrawnAt: null },
          select: { userId: true },
        },
      },
    });

    for (const mt of expiredLobbies) {
      await this.prisma.miniTournament.update({
        where: { id: mt.id },
        data: {
          status: MiniTournamentStatus.CANCELLED,
          completedAt: now,
        },
      });
      for (const participant of mt.participants) {
        this.notifications
          .createNotification({
            userId: participant.userId,
            title: 'Mini Tournament Expired',
            body: `"${mt.name}" (${mt.joinCode}) passed its tee-off window by 4 hours without starting and was automatically closed.`,
            type: 'INFO',
          })
          .catch(() => {});
      }
    }

    // 3. Send a single 1-hour polite reminder (background cron sweep only)
    if (!userIdOrIds) {
      const [warnCasuals, warnParticipants] = await Promise.all([
        this.prisma.casualRound.findMany({
          where: {
            status: PlayGolfRoundStatus.IN_PROGRESS,
            updatedAt: { lte: reminderCutoff, gt: timeoutCutoff },
          },
          include: { course: { select: { name: true } } },
        }),
        this.prisma.miniTournamentParticipant.findMany({
          where: {
            withdrawnAt: null,
            updatedAt: { lte: reminderCutoff, gt: timeoutCutoff },
            miniTournament: { status: MiniTournamentStatus.IN_PROGRESS },
          },
          include: { miniTournament: { select: { name: true } } },
        }),
      ]);

      for (const r of warnCasuals) {
        const key = `casual:${r.id}`;
        if (this.remindedSessionIds.has(key)) continue;
        this.remindedSessionIds.add(key);
        this.notifications
          .createNotification({
            userId: r.userId,
            title: 'Still on the Course?',
            body: `Enter your next hole score at ${r.course?.name || 'the course'} or your round will auto-close in 1 hour.`,
            type: 'INFO',
          })
          .catch(() => {});
      }

      for (const p of warnParticipants) {
        const key = `mini:${p.id}`;
        if (this.remindedSessionIds.has(key)) continue;
        this.remindedSessionIds.add(key);
        this.notifications
          .createNotification({
            userId: p.userId,
            title: 'Still Playing?',
            body: `Enter your next hole score in "${p.miniTournament.name}" or your round will auto-withdraw in 1 hour.`,
            type: 'INFO',
          })
          .catch(() => {});
      }
    }
  }

  async listCourses(search?: string) {
    const now = Date.now();
    const version = getCoursesDataVersion();
    let list: any[];
    if (
      this.coursesCache &&
      this.coursesCache.expiresAt > now &&
      this.coursesCache.version === version
    ) {
      list = this.coursesCache.data;
    } else {
      const [courses, clubs] = await Promise.all([
        this.prisma.course.findMany({
          where: { status: CourseStatus.ACTIVE },
          select: {
            id: true,
            name: true,
            address: true,
            city: true,
            state: true,
            country: true,
            holesCount: true,
            par: true,
            courseRating: true,
            slopeRating: true,
            type: true,
            coverImage: true,
            isFeatured: true,
            updatedAt: true,
          },
          orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
        }),
        this.prisma.club.findMany({
          where: { logo: { not: null } },
          select: { id: true, name: true, city: true, logo: true },
        }),
      ]);

      const clubLogosByKey = new Map<string, { id: string; name: string; logo: string }>();
      for (const c of clubs) {
        if (!c.logo) continue;
        const key = normalizeClubKey(c.name);
        if (key && !clubLogosByKey.has(key)) {
          clubLogosByKey.set(key, { id: c.id, name: c.name, logo: c.logo });
        }
      }

      list = courses
        .filter((c) => !/^openclub golf club \d+$/i.test(c.name.trim()))
        .map((c) => {
          const courseKey = normalizeClubKey(c.name);
          let matchedClub = clubLogosByKey.get(courseKey);
          if (!matchedClub && courseKey) {
            for (const [k, val] of clubLogosByKey.entries()) {
              if (k.includes(courseKey) || courseKey.includes(k)) {
                matchedClub = val;
                break;
              }
            }
          }
          const location = [c.city, c.state].filter(Boolean).join(', ') || c.country || '';
          const logoUrl = buildCourseLogoUrl(c.id, c.coverImage, c.updatedAt);
          return {
            id: c.id,
            name: c.name,
            location,
            address: c.address || null,
            city: c.city,
            state: c.state,
            country: c.country,
            par: c.par || 72,
            holesCount: c.holesCount || 18,
            courseRating: c.courseRating ?? null,
            slopeRating: c.slopeRating ?? null,
            type: c.type || null,
            coverImage: logoUrl,
            clubLogo: logoUrl || matchedClub?.logo || null,
            clubId: matchedClub?.id || null,
            isFeatured: c.isFeatured,
          };
        });

      this.coursesCache = { data: list, expiresAt: now + 60_000, version };
    }

    const q = search?.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q),
    );
  }

  private formatCourseInfo(
    course: {
      id: string;
      name: string;
      city?: string | null;
      state?: string | null;
      country?: string | null;
      par?: number | null;
      holesCount?: number | null;
      coverImage?: string | null;
      updatedAt?: Date | null;
      holes?: any[];
    },
    mode: PlayGolfHolesMode,
  ) {
    const logoUrl = buildCourseLogoUrl(course.id, course.coverImage, course.updatedAt);
    return {
      id: course.id,
      name: course.name,
      location:
        [course.city, course.state].filter(Boolean).join(', ') ||
        course.country ||
        'Nigeria',
      par: course.par || 72,
      holesCount: course.holesCount || 18,
      coverImage: logoUrl,
      clubLogo: logoUrl,
      holes: buildHoleList(course.holes || [], mode),
    };
  }

  private async getCourseWithLogoAndHoles(courseId: string, mode: PlayGolfHolesMode) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        name: true,
        city: true,
        state: true,
        country: true,
        par: true,
        holesCount: true,
        coverImage: true,
        updatedAt: true,
        holes: {
          orderBy: { number: 'asc' },
        },
      },
    });
    if (!course) {
      throw new NotFoundException('Golf course not found.');
    }
    return this.formatCourseInfo(course, mode);
  }

  // ── NORMAL GAME (CASUAL ROUND) ──

  /**
   * Hard-blocks starting a Normal Round or creating/joining/scheduling a Mini Tour
   * on any calendar day the player already has an Official Club Tournament or Pro Coaching Booking.
   */
  private async assertNoScheduleConflictForDate(userId: string, targetDate: Date) {
    const toDayStartUtc = (d: Date) =>
      new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
    const toDayEndUtc = (d: Date) =>
      new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));

    const dayStart = toDayStartUtc(targetDate);
    const dayEnd = toDayEndUtc(targetDate);

    const [regs, bookings] = await Promise.all([
      this.prisma.registration.findMany({
        where: {
          userId,
          status: { in: [RegistrationStatus.PENDING, RegistrationStatus.APPROVED] },
          tournament: {
            deletedAt: null,
            status: { in: [TournamentStatus.REGISTRATION_OPEN, TournamentStatus.ONGOING] },
          },
        },
        select: {
          tournament: {
            select: {
              id: true,
              name: true,
              startDate: true,
              endDate: true,
              entryFee: true,
              currency: true,
              status: true,
            },
          },
        },
      }),
      this.prisma.coachingBooking.findMany({
        where: {
          playerId: userId,
          scheduledStart: { gte: dayStart, lte: dayEnd },
          OR: [
            { status: CoachingBookingStatus.CONFIRMED },
            {
              status: CoachingBookingStatus.PENDING_PAYMENT,
              createdAt: { gte: new Date(Date.now() - 30 * 60 * 1000) },
            },
          ],
        },
        select: {
          id: true,
          scheduledStart: true,
          scheduledEnd: true,
          totalPaidAmount: true,
          grossAmount: true,
          currency: true,
          status: true,
          service: { select: { title: true } },
          pro: { select: { firstName: true, lastName: true } },
        },
        orderBy: { scheduledStart: 'asc' },
        take: 1,
      }),
    ]);

    const tournClash = regs.find((r) => {
      if (!r.tournament?.startDate) return false;
      const tStart = toDayStartUtc(new Date(r.tournament.startDate));
      const tEnd = toDayEndUtc(new Date(r.tournament.endDate || r.tournament.startDate));
      return dayStart <= tEnd && tStart <= dayEnd;
    });

    if (tournClash) {
      const t = tournClash.tournament;
      const isOngoing = t.status === TournamentStatus.ONGOING;
      throw new ConflictException({
        code: 'SCHEDULE_CONFLICT',
        conflictType: 'TOURNAMENT',
        id: t.id,
        title: t.name,
        startDate: t.startDate,
        endDate: t.endDate || t.startDate,
        amount: Number(t.entryFee ?? 0),
        currency: t.currency || 'NGN',
        status: t.status,
        isOngoing,
        message: isOngoing
          ? `You have an ongoing tournament (${t.name}) on this day.`
          : `You already have a registered tournament (${t.name}) on this day.`,
      });
    }

    // Pro Coaching bookings do NOT block casual Normal Rounds or Mini Tours.
  }

  private async findUnfinishedOngoingMini(userId: string, excludeMiniId?: string) {
    const candidates = await this.prisma.miniTournamentParticipant.findMany({
      where: {
        userId,
        withdrawnAt: null,
        holesCompleted: { gt: 0 },
        ...(excludeMiniId ? { miniTournamentId: { not: excludeMiniId } } : {}),
        miniTournament: { status: MiniTournamentStatus.IN_PROGRESS },
      },
      include: {
        miniTournament: { select: { id: true, name: true, joinCode: true, holesMode: true } },
      },
    });
    return (
      candidates.find((c) => {
        const required = c.miniTournament.holesMode === PlayGolfHolesMode.FULL_18 ? 18 : 9;
        return c.holesCompleted < required;
      }) || null
    );
  }

  async startCasualRound(
    userId: string,
    dto: { courseId: string; holesMode?: PlayGolfHolesMode },
  ) {
    await this.assertNoScheduleConflictForDate(userId, new Date());
    const existingScoredRound = await this.prisma.casualRound.findFirst({
      where: { userId, status: PlayGolfRoundStatus.IN_PROGRESS, holesCompleted: { gt: 0 } },
      include: { course: { select: { name: true } } },
    });
    if (existingScoredRound) {
      throw new ConflictException(
        `You already have an ongoing Normal Round at ${existingScoredRound.course?.name || 'a golf course'}. Resume or end it before starting a new one.`,
      );
    }

    const existingOngoingMini = await this.findUnfinishedOngoingMini(userId);
    if (existingOngoingMini) {
      throw new ConflictException(
        `You are currently playing "${existingOngoingMini.miniTournament.name}" (${existingOngoingMini.miniTournament.joinCode}). Finish or forfeit it before starting a Normal Round.`,
      );
    }

    // Clean up any stale 0-hole unstarted casual rounds so user isn't cluttered
    await this.prisma.casualRound.updateMany({
      where: { userId, status: PlayGolfRoundStatus.IN_PROGRESS, holesCompleted: 0 },
      data: { status: PlayGolfRoundStatus.CANCELLED, completedAt: new Date() },
    });

    const holesMode =
      dto.holesMode && Object.values(PlayGolfHolesMode).includes(dto.holesMode)
        ? dto.holesMode
        : PlayGolfHolesMode.FULL_18;
    const courseInfo = await this.getCourseWithLogoAndHoles(dto.courseId, holesMode);

    const round = await this.prisma.casualRound.create({
      data: {
        userId,
        courseId: courseInfo.id,
        holesMode,
        status: PlayGolfRoundStatus.IN_PROGRESS,
        holeScores: {},
      },
    });

    void this.broadcastPlayingStatusToFriends(userId, {
      isPlaying: true,
      sessionId: round.id,
      mode: 'casual',
      holesMode: round.holesMode,
      courseName: courseInfo.name,
      holeNumber: 0,
      thru: 0,
      toPar: 'E',
      gross: 0,
    });

    // Notify accepted friends once with the custom golf tee-off strike sound (in-app + push)
    void this.notifications
      .notifyFriendsTeeOff({
        playerId: userId,
        mode: 'casual',
        sessionId: round.id,
        venueOrEventName: courseInfo.name,
      })
      .then((res) => {
        if (res && this.friendsGateway) {
          this.friendsGateway.emitFriendTeedOff(res.recipientIds, {
            friendId: userId,
            name: res.playerName,
            mode: 'casual',
            sessionId: round.id,
            venueOrEventName: courseInfo.name,
            title: res.title,
            body: res.body,
            sound: 'tee_off',
            timestamp: new Date().toISOString(),
          });
        }
      })
      .catch(() => {});

    return {
      ...round,
      course: courseInfo,
    };
  }

  async getCasualRound(userId: string, roundId: string) {
    const round = await this.prisma.casualRound.findFirst({
      where: { id: roundId, userId },
    });
    if (!round) throw new NotFoundException('Casual round not found.');
    const courseInfo = await this.getCourseWithLogoAndHoles(round.courseId, round.holesMode);
    return { ...round, course: courseInfo };
  }

  async listMyCasualRounds(userId: string) {
    const rounds = await this.prisma.casualRound.findMany({
      where: { userId },
      include: {
        course: {
          select: {
            id: true,
            name: true,
            city: true,
            state: true,
            par: true,
            holesCount: true,
            coverImage: true,
            updatedAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });
    return rounds.map((r) => {
      const logoUrl = r.course
        ? buildCourseLogoUrl(r.course.id, r.course.coverImage, r.course.updatedAt)
        : null;
      return {
        ...r,
        course: r.course
          ? {
              ...r.course,
              coverImage: logoUrl,
              clubLogo: logoUrl,
            }
          : r.course,
      };
    });
  }

  async updateCasualRoundScore(
    userId: string,
    roundId: string,
    dto: {
      holeNumber: number;
      strokes: number;
      putts?: number;
      fairway?: 'LEFT' | 'HIT' | 'RIGHT' | null;
      gir?: boolean | null;
    },
  ) {
    const round = await this.prisma.casualRound.findFirst({
      where: { id: roundId, userId },
    });
    if (!round) throw new NotFoundException('Casual round not found.');
    if (round.status === PlayGolfRoundStatus.CANCELLED) {
      throw new BadRequestException('This round has been cancelled.');
    }

    const holeNumber = Number(dto.holeNumber);
    const strokes = Math.max(1, Math.min(20, Math.round(Number(dto.strokes))));
    if (!Number.isInteger(holeNumber) || holeNumber < 1 || holeNumber > 18) {
      throw new BadRequestException('Invalid hole number.');
    }

    const currentScores: Record<string, HoleScoreEntry> =
      round.holeScores && typeof round.holeScores === 'object' && !Array.isArray(round.holeScores)
        ? { ...(round.holeScores as Record<string, any>) }
        : {};

    currentScores[String(holeNumber)] = {
      strokes,
      putts: dto.putts != null ? Math.max(0, Math.min(10, Math.round(Number(dto.putts)))) : currentScores[String(holeNumber)]?.putts ?? 2,
      fairway: dto.fairway !== undefined ? dto.fairway : currentScores[String(holeNumber)]?.fairway ?? null,
      gir: dto.gir !== undefined ? dto.gir : currentScores[String(holeNumber)]?.gir ?? null,
    };

    const entries = Object.values(currentScores).filter((e) => e && typeof e.strokes === 'number');
    const totalStrokes = entries.reduce((sum, e) => sum + e.strokes, 0);
    const totalPutts = entries.reduce((sum, e) => sum + (e.putts || 0), 0);

    const updated = await this.prisma.casualRound.update({
      where: { id: round.id },
      data: {
        holeScores: currentScores as any,
        totalStrokes,
        totalPutts,
        holesCompleted: entries.length,
      },
    });

    const courseInfo = await this.getCourseWithLogoAndHoles(updated.courseId, updated.holesMode);
    let parPlayed = 0;
    let playedCount = 0;
    let grossPlayed = 0;
    for (const h of courseInfo.holes) {
      const e = currentScores[String(h.holeNumber)];
      const s = Number(e?.strokes);
      if (Number.isFinite(s) && s > 0) {
        playedCount += 1;
        grossPlayed += s;
        parPlayed += h.par;
      }
    }
    // Auto-finish: once every hole of the round has a confirmed score, complete the round
    // immediately so the player is never left "still playing" if they forget Finish Round.
    if (
      updated.status === PlayGolfRoundStatus.IN_PROGRESS &&
      courseInfo.holes.length > 0 &&
      playedCount >= courseInfo.holes.length
    ) {
      return this.completeCasualRound(userId, updated.id);
    }
    const diff = playedCount > 0 ? grossPlayed - parPlayed : 0;
    const toPar = playedCount === 0 ? 'E' : diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;
    void this.broadcastPlayingStatusToFriends(userId, {
      isPlaying: updated.status === PlayGolfRoundStatus.IN_PROGRESS,
      sessionId: updated.id,
      mode: 'casual',
      holesMode: updated.holesMode,
      courseName: courseInfo.name,
      holeNumber: playedCount,
      thru: playedCount,
      toPar,
      gross: grossPlayed,
    });
    return { ...updated, course: courseInfo };
  }

  async completeCasualRound(userId: string, roundId: string) {
    const round = await this.prisma.casualRound.findFirst({
      where: { id: roundId, userId },
    });
    if (!round) throw new NotFoundException('Casual round not found.');
    const updated = await this.prisma.casualRound.update({
      where: { id: round.id },
      data: {
        status: PlayGolfRoundStatus.COMPLETED,
        completedAt: new Date(),
      },
    });
    const courseInfo = await this.getCourseWithLogoAndHoles(updated.courseId, updated.holesMode);
    const sc = this.buildScorecardHolesFromSpecs(courseInfo.holes || [], updated.holeScores);
    void this.broadcastPlayingStatusToFriends(userId, {
      isPlaying: false,
      roundCompleted: true,
      sessionId: updated.id,
      mode: 'casual',
      holesMode: updated.holesMode,
      courseName: courseInfo.name,
      holeNumber: sc.playedCount,
      thru: sc.playedCount,
      toPar: sc.toPar,
      gross: sc.gross,
      holes: sc.holes,
    });
    return { ...updated, course: courseInfo };
  }

  async abandonCasualRound(userId: string, roundId: string) {
    const round = await this.prisma.casualRound.findFirst({
      where: { id: roundId, userId },
    });
    if (!round) throw new NotFoundException('Casual round not found.');
    const updated = await this.prisma.casualRound.update({
      where: { id: round.id },
      data: {
        status: PlayGolfRoundStatus.CANCELLED,
        completedAt: new Date(),
      },
    });
    void this.broadcastPlayingStatusToFriends(userId, {
      isPlaying: false,
      sessionId: updated.id,
      mode: 'casual',
    });
    return { id: updated.id, status: updated.status };
  }

  // ── MINI TOURNAMENT (2–65 PLAYERS, FREE JOIN CODE, OPTIONAL SCHEDULE) ──

  private parseScheduledAt(raw?: string | null): Date | null {
    if (!raw || !String(raw).trim()) return null;
    const d = new Date(raw);
    if (isNaN(d.getTime())) {
      throw new BadRequestException('Please provide a valid date and time for your scheduled Mini Tournament.');
    }
    return d;
  }

  async createMiniTournament(
    hostId: string,
    dto: {
      name: string;
      courseId: string;
      holesMode?: PlayGolfHolesMode;
      format?: MiniTournamentFormat;
      maxPlayers?: number;
      scheduledAt?: string | null;
    },
  ) {
    const name = dto.name?.trim();
    if (!name || name.length < 2) {
      throw new BadRequestException('Please enter a name for your Mini Tournament.');
    }

    // Enforce max 2 hosted active/upcoming Mini Tournaments per user (WAITING + IN_PROGRESS combined)
    const hostedActiveCount = await this.prisma.miniTournament.count({
      where: {
        hostId,
        status: { in: [MiniTournamentStatus.WAITING, MiniTournamentStatus.IN_PROGRESS] },
      },
    });
    if (hostedActiveCount >= 2) {
      throw new ConflictException(
        'You can host at most 2 active or upcoming Mini Tournaments at a time. Complete or cancel one from My Rounds before creating another.',
      );
    }

    const maxPlayers = Math.round(Number(dto.maxPlayers ?? 8));
    if (!Number.isFinite(maxPlayers) || maxPlayers < 2 || maxPlayers > 80) {
      throw new BadRequestException('Mini Tournaments must have between 2 and 80 players.');
    }
    const holesMode =
      dto.holesMode && Object.values(PlayGolfHolesMode).includes(dto.holesMode)
        ? dto.holesMode
        : PlayGolfHolesMode.FULL_18;
    const format =
      dto.format && Object.values(MiniTournamentFormat).includes(dto.format)
        ? dto.format
        : MiniTournamentFormat.STROKE_PLAY;
    const scheduledAt = this.parseScheduledAt(dto.scheduledAt);
    await this.assertNoScheduleConflictForDate(hostId, scheduledAt || new Date());

    const [courseInfo, hostUser] = await Promise.all([
      this.getCourseWithLogoAndHoles(dto.courseId, holesMode),
      this.prisma.user.findUnique({
        where: { id: hostId },
        select: { id: true, handicap: true },
      }),
    ]);

    let joinCode = generateJoinCode();
    for (let attempt = 0; attempt < 8; attempt++) {
      const exists = await this.prisma.miniTournament.findUnique({
        where: { joinCode },
        select: { id: true },
      });
      if (!exists) break;
      joinCode = generateJoinCode();
    }

    const created = await this.prisma.miniTournament.create({
      data: {
        joinCode,
        name,
        hostId,
        courseId: courseInfo.id,
        holesMode,
        format,
        maxPlayers,
        scheduledAt,
        status: MiniTournamentStatus.WAITING,
        participants: {
          create: {
            userId: hostId,
            isHost: true,
            handicapSnapshot: hostUser?.handicap ?? null,
            holeScores: {},
          },
        },
      },
    });

    return this.getMiniTournament(hostId, created.id);
  }

  async updateMiniTournament(
    hostId: string,
    id: string,
    dto: {
      name?: string;
      courseId?: string;
      holesMode?: PlayGolfHolesMode;
      format?: MiniTournamentFormat;
      maxPlayers?: number;
      scheduledAt?: string | null;
    },
  ) {
    const mt = await this.prisma.miniTournament.findUnique({
      where: { id },
      include: {
        participants: {
          where: { withdrawnAt: null },
          select: { userId: true },
        },
      },
    });
    if (!mt) throw new NotFoundException('Mini Tournament not found.');
    if (mt.hostId !== hostId) {
      throw new ForbiddenException('Only the host can edit this Mini Tournament.');
    }
    if (mt.status !== MiniTournamentStatus.WAITING) {
      throw new BadRequestException(
        'Mini Tournament settings are locked once scoring has started.',
      );
    }

    const activeCount = mt.participants.length;
    const updateData: Record<string, any> = {};

    if (dto.name !== undefined) {
      const trimmed = dto.name.trim();
      if (trimmed.length < 2) {
        throw new BadRequestException('Please enter a valid Mini Tournament name.');
      }
      updateData.name = trimmed;
    }

    if (dto.maxPlayers !== undefined) {
      const maxPlayers = Math.round(Number(dto.maxPlayers));
      if (!Number.isFinite(maxPlayers) || maxPlayers < 2 || maxPlayers > 80) {
        throw new BadRequestException('Mini Tournaments must have between 2 and 80 players.');
      }
      if (maxPlayers < activeCount) {
        throw new BadRequestException(
          `Cannot set max players below ${activeCount} (players already joined).`,
        );
      }
      updateData.maxPlayers = maxPlayers;
    }

    if (dto.holesMode && Object.values(PlayGolfHolesMode).includes(dto.holesMode)) {
      updateData.holesMode = dto.holesMode;
    }

    if (dto.format && Object.values(MiniTournamentFormat).includes(dto.format)) {
      updateData.format = dto.format;
    }

    if (dto.courseId && dto.courseId !== mt.courseId) {
      const course = await this.prisma.course.findUnique({
        where: { id: dto.courseId },
        select: { id: true },
      });
      if (!course) throw new NotFoundException('Selected golf course not found.');
      updateData.courseId = course.id;
    }

    if (dto.scheduledAt !== undefined) {
      const parsedScheduled = this.parseScheduledAt(dto.scheduledAt);
      await this.assertNoScheduleConflictForDate(hostId, parsedScheduled || new Date());
      updateData.scheduledAt = parsedScheduled;
    }

    const updated = await this.prisma.miniTournament.update({
      where: { id },
      data: updateData,
    });

    // Notify all other joined participants about the update
    const otherUserIds = mt.participants
      .map((p) => p.userId)
      .filter((uid) => uid !== hostId);
    for (const uid of otherUserIds) {
      this.notifications
        .createNotification({
          userId: uid,
          title: 'Mini Tournament Updated',
          body: `The host updated "${updated.name}" (${updated.joinCode}). Check the lobby for the latest details.`,
          type: 'INFO',
        })
        .catch(() => {});
    }

    return this.getMiniTournament(hostId, id);
  }

  async lookupMiniTournamentByCode(rawCode: string) {
    const joinCode = normalizeJoinCode(rawCode);
    if (!joinCode) {
      throw new BadRequestException('Please enter a valid 6-character join code.');
    }
    const mt = await this.prisma.miniTournament.findUnique({
      where: { joinCode },
      include: {
        host: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
        _count: { select: { participants: { where: { withdrawnAt: null } } } },
      },
    });
    if (!mt) {
      throw new NotFoundException(`No Mini Tournament found with code ${joinCode}.`);
    }
    const courseInfo = await this.getCourseWithLogoAndHoles(mt.courseId, mt.holesMode);
    const participantsCount = mt._count.participants;
    const spotsLeft = Math.max(0, mt.maxPlayers - participantsCount);
    return {
      id: mt.id,
      joinCode: mt.joinCode,
      name: mt.name,
      holesMode: mt.holesMode,
      format: mt.format,
      maxPlayers: mt.maxPlayers,
      status: mt.status,
      scheduledAt: mt.scheduledAt,
      participantsCount,
      spotsLeft,
      isFull: spotsLeft === 0,
      hostId: mt.hostId,
      hostName: `${mt.host.firstName || ''} ${mt.host.lastName || ''}`.trim() || 'Host',
      hostPhoto: mt.host.profilePhoto || null,
      course: courseInfo,
    };
  }

  private async forfeitCurrentOngoingGames(userId: string, excludeMiniId?: string) {
    // 1. Mark user as Withdrawn (WD) on any OTHER ongoing Mini Tournament (without killing other players' rounds)
    const ongoingMinis = await this.prisma.miniTournamentParticipant.findMany({
      where: {
        userId,
        withdrawnAt: null,
        ...(excludeMiniId ? { miniTournamentId: { not: excludeMiniId } } : {}),
        miniTournament: { status: MiniTournamentStatus.IN_PROGRESS },
      },
      include: {
        miniTournament: {
          select: {
            id: true,
            name: true,
            joinCode: true,
            hostId: true,
            _count: { select: { participants: { where: { withdrawnAt: null } } } },
          },
        },
      },
    });

    for (const entry of ongoingMinis) {
      if (entry.holesCompleted === 0 && !entry.isHost) {
        await this.prisma.miniTournamentParticipant.delete({ where: { id: entry.id } });
      } else {
        await this.prisma.miniTournamentParticipant.update({
          where: { id: entry.id },
          data: { withdrawnAt: new Date() },
        });
        // If host was the ONLY remaining active player, cancel the tournament cleanly too
        if (entry.isHost && entry.miniTournament._count.participants <= 1) {
          await this.prisma.miniTournament.update({
            where: { id: entry.miniTournament.id },
            data: { status: MiniTournamentStatus.CANCELLED, completedAt: new Date() },
          });
        }
      }
    }

    // 2. End any ongoing Normal Round
    await this.prisma.casualRound.updateMany({
      where: { userId, status: PlayGolfRoundStatus.IN_PROGRESS },
      data: { status: PlayGolfRoundStatus.CANCELLED, completedAt: new Date() },
    });
  }

  async joinMiniTournament(
    userId: string,
    rawCode: string,
    options?: { forfeitCurrent?: boolean },
  ) {
    const joinCode = normalizeJoinCode(rawCode);
    if (!joinCode) {
      throw new BadRequestException('Please enter a valid join code.');
    }
    const mt = await this.prisma.miniTournament.findUnique({
      where: { joinCode },
      include: {
        participants: {
          where: { withdrawnAt: null },
          select: { id: true, userId: true },
        },
      },
    });
    if (!mt) {
      throw new NotFoundException(`No Mini Tournament found with code ${joinCode}.`);
    }
    if (mt.status === MiniTournamentStatus.COMPLETED || mt.status === MiniTournamentStatus.CANCELLED) {
      throw new BadRequestException('This Mini Tournament has already ended.');
    }

    const alreadyJoined = mt.participants.some((p) => p.userId === userId);
    if (!alreadyJoined) {
      await this.assertNoScheduleConflictForDate(userId, mt.scheduledAt || new Date());
      // Players can join unlimited WAITING/scheduled tours.
      // Only check ongoing conflict if the target tour is ALREADY IN_PROGRESS (ongoing).
      if (mt.status === MiniTournamentStatus.IN_PROGRESS) {
        const [otherOngoingMini, ongoingRound] = await Promise.all([
          this.findUnfinishedOngoingMini(userId, mt.id),
          this.prisma.casualRound.findFirst({
            where: { userId, status: PlayGolfRoundStatus.IN_PROGRESS, holesCompleted: { gt: 0 } },
            include: { course: { select: { name: true } } },
          }),
        ]);

        if (otherOngoingMini || ongoingRound) {
          if (options?.forfeitCurrent) {
            await this.forfeitCurrentOngoingGames(userId, mt.id);
          } else {
            const label = otherOngoingMini
              ? `"${otherOngoingMini.miniTournament.name}" (${otherOngoingMini.miniTournament.joinCode})`
              : `your ongoing Normal Round at ${ongoingRound?.course?.name || 'a golf course'}`;
            throw new ConflictException(
              `You are currently playing ${label}. Forfeit your current ongoing game to join "${mt.name}".`,
            );
          }
        }
      }

      if (mt.participants.length >= mt.maxPlayers || mt.participants.length >= 80) {
        throw new ConflictException(
          `This Mini Tournament is full (${mt.participants.length}/${mt.maxPlayers} players).`,
        );
      }
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, firstName: true, lastName: true, handicap: true },
      });
      await this.prisma.miniTournamentParticipant.create({
        data: {
          miniTournamentId: mt.id,
          userId,
          isHost: false,
          handicapSnapshot: user?.handicap ?? null,
          holeScores: {},
        },
      });

      if (mt.hostId !== userId) {
        try {
          const joinerName =
            `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'A player';
          await this.notifications.createNotification({
            userId: mt.hostId,
            title: 'Player Joined Mini Tournament',
            body: `${joinerName} joined "${mt.name}" (${mt.joinCode}).`,
            type: 'SYSTEM',
            data: {
              type: 'MINI_TOURNAMENT_JOIN',
              miniTournamentId: mt.id,
              joinCode: mt.joinCode,
              playerId: userId,
              playerName: joinerName,
            },
          });
        } catch {
          // Non-blocking
        }
      }
    }

    return this.getMiniTournament(userId, mt.id);
  }

  async getMiniTournament(userId: string, id: string) {
    const mt = await this.prisma.miniTournament.findUnique({
      where: { id },
      include: {
        course: {
          select: {
            id: true,
            name: true,
            city: true,
            state: true,
            country: true,
            par: true,
            holesCount: true,
            coverImage: true,
            updatedAt: true,
            holes: {
              orderBy: { number: 'asc' },
            },
          },
        },
        host: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
        participants: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                profilePhoto: true,
                handicap: true,
                classification: true,
                isPro: true,
              },
            },
          },
          orderBy: [{ isHost: 'desc' }, { joinedAt: 'asc' }],
        },
      },
    });
    if (!mt) throw new NotFoundException('Mini Tournament not found.');

    const courseInfo = mt.course
      ? this.formatCourseInfo(mt.course, mt.holesMode)
      : await this.getCourseWithLogoAndHoles(mt.courseId, mt.holesMode);
    const parByHole = new Map<number, number>(
      courseInfo.holes.map((h) => [h.holeNumber, h.par]),
    );

    const rawStandings = mt.participants
      .map((p) => {
        const scoresObj: Record<string, HoleScoreEntry> =
          p.holeScores && typeof p.holeScores === 'object' && !Array.isArray(p.holeScores)
            ? (p.holeScores as Record<string, any>)
            : {};
        let gross = 0;
        let parPlayed = 0;
        let stablefordPoints = 0;
        let thru = 0;
        for (const [k, entry] of Object.entries(scoresObj)) {
          if (!entry || typeof entry.strokes !== 'number') continue;
          const holeNum = Number(k);
          const holePar = parByHole.get(holeNum) ?? 4;
          gross += entry.strokes;
          parPlayed += holePar;
          stablefordPoints += calcStablefordPoints(entry.strokes, holePar);
          thru += 1;
        }
        const penaltyStrokes = Math.max(0, Number((p as any).penaltyStrokes || 0));
        const participantStatus = p.withdrawnAt
          ? 'WITHDRAWN'
          : String((p as any).status || 'ACTIVE').toUpperCase();
        const isDisqualified = participantStatus === 'DISQUALIFIED';
        const isForfeited = participantStatus === 'FORFEITED';
        const isOut = Boolean(p.withdrawnAt) || isDisqualified || isForfeited;
        const adjustedGross = gross + penaltyStrokes;
        const toPar = thru > 0 ? adjustedGross - parPlayed : penaltyStrokes;
        const name = `${p.user.firstName || ''} ${p.user.lastName || ''}`.trim() || 'Player';
        return {
          participantId: p.id,
          userId: p.userId,
          name,
          profilePhoto: p.user.profilePhoto || null,
          handicap: p.user.handicap ?? p.handicapSnapshot ?? 0,
          isPro: Boolean(p.user.isPro || p.user.classification === 'PROFESSIONAL'),
          isHost: p.isHost,
          isCurrentUser: p.userId === userId,
          status: participantStatus as 'ACTIVE' | 'DISQUALIFIED' | 'FORFEITED' | 'WITHDRAWN',
          penaltyStrokes,
          penaltyReason: (p as any).penaltyReason || null,
          disqualifiedReason: (p as any).disqualifiedReason || null,
          gross: adjustedGross,
          toPar,
          stablefordPoints: Math.max(0, stablefordPoints - penaltyStrokes),
          thru,
          holeScores: scoresObj,
          joinedAt: p.joinedAt,
          isWithdrawn: Boolean(p.withdrawnAt),
          _isOut: isOut,
        };
      })
      .sort((a, b) => {
        if (a._isOut !== b._isOut) return a._isOut ? 1 : -1;
        if (a.thru === 0 && b.thru === 0) return a.isHost ? -1 : b.isHost ? 1 : 0;
        if (a.thru === 0) return 1;
        if (b.thru === 0) return -1;
        if (mt.format === MiniTournamentFormat.STABLEFORD) {
          if (b.stablefordPoints !== a.stablefordPoints) {
            return b.stablefordPoints - a.stablefordPoints;
          }
        }
        if (a.toPar !== b.toPar) return a.toPar - b.toPar;
        return a.gross - b.gross;
      });

    const totalCourseHoles = courseInfo.holes.length || (mt.holesMode === PlayGolfHolesMode.FULL_18 ? 18 : 9);
    const scoreKey = (r: (typeof rawStandings)[number]) => {
      if (r._isOut || r.thru === 0) return null;
      return mt.format === MiniTournamentFormat.STABLEFORD
        ? `S:${r.stablefordPoints}`
        : `P:${r.toPar}:${r.gross}`;
    };
    const keyCounts = new Map<string, number>();
    for (const r of rawStandings) {
      const k = scoreKey(r);
      if (k) keyCounts.set(k, (keyCounts.get(k) || 0) + 1);
    }
    let currentRank = 0;
    let prevKey: string | null = null;
    const standings = rawStandings.map(({ _isOut, ...row }, idx) => {
      if (_isOut) {
        return { ...row, rank: 999, rankLabel: row.status === 'DISQUALIFIED' ? 'DQ' : row.status === 'FORFEITED' ? 'FOR' : 'WD', isFinished: false };
      }
      const k = scoreKey({ _isOut, ...row });
      if (!k) {
        return { ...row, rank: idx + 1, rankLabel: '—', isFinished: false };
      }
      if (k !== prevKey) {
        currentRank = idx + 1;
        prevKey = k;
      }
      const isTied = (keyCounts.get(k) || 0) > 1;
      return {
        ...row,
        rank: currentRank,
        rankLabel: isTied ? `T${currentRank}` : String(currentRank),
        isFinished: row.thru >= totalCourseHoles,
      };
    });

    const activeParticipantsCount = standings.filter((s) => !s.isWithdrawn).length;
    const myEntry = standings.find((s) => s.userId === userId) || null;

    return {
      id: mt.id,
      joinCode: mt.joinCode,
      name: mt.name,
      hostId: mt.hostId,
      isHost: mt.hostId === userId,
      holesMode: mt.holesMode,
      format: mt.format,
      maxPlayers: mt.maxPlayers,
      status: mt.status,
      scheduledAt: mt.scheduledAt,
      startedAt: mt.startedAt,
      completedAt: mt.completedAt,
      course: courseInfo,
      participantsCount: activeParticipantsCount,
      spotsLeft: Math.max(0, mt.maxPlayers - activeParticipantsCount),
      standings,
      myEntry,
    };
  }

  async listMyMiniTournaments(userId: string) {
    await this.cleanupStaleOngoingSessions(userId).catch(() => {});
    const entries = await this.prisma.miniTournamentParticipant.findMany({
      where: {
        userId,
        withdrawnAt: null,
        miniTournament: {
          status: { not: MiniTournamentStatus.CANCELLED },
        },
      },
      include: {
        miniTournament: {
          include: {
            course: {
              select: {
                id: true,
                name: true,
                city: true,
                state: true,
                par: true,
                coverImage: true,
                updatedAt: true,
              },
            },
            _count: {
              select: {
                participants: { where: { withdrawnAt: null } },
              },
            },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
      take: 25,
    });
    return entries.map((e) => {
      const c = e.miniTournament.course;
      const logoUrl = c ? buildCourseLogoUrl(c.id, c.coverImage, c.updatedAt) : null;
      return {
        id: e.miniTournament.id,
        joinCode: e.miniTournament.joinCode,
        name: e.miniTournament.name,
        holesMode: e.miniTournament.holesMode,
        format: e.miniTournament.format,
        maxPlayers: e.miniTournament.maxPlayers,
        status: e.miniTournament.status,
        scheduledAt: e.miniTournament.scheduledAt,
        isHost: e.isHost,
        myTotalStrokes: e.totalStrokes,
        myHolesCompleted: e.holesCompleted,
        participantsCount: e.miniTournament._count.participants,
        course: c ? { ...c, coverImage: logoUrl, clubLogo: logoUrl } : c,
        completedAt: e.miniTournament.completedAt,
        createdAt: e.miniTournament.createdAt,
      };
    });
  }

  async startMiniTournament(
    hostId: string,
    id: string,
    options?: { forfeitCurrent?: boolean },
  ) {
    const mt = await this.prisma.miniTournament.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            participants: { where: { withdrawnAt: null } },
          },
        },
      },
    });
    if (!mt) throw new NotFoundException('Mini Tournament not found.');
    if (mt.hostId !== hostId) {
      throw new ForbiddenException('Only the host can start this Mini Tournament.');
    }
    if (mt.status === MiniTournamentStatus.WAITING) {
      if ((mt._count?.participants ?? 0) < 2) {
        throw new BadRequestException(
          'At least 2 players must join before starting a Mini Tournament.',
        );
      }
      const [otherOngoingMini, ongoingRound] = await Promise.all([
        this.findUnfinishedOngoingMini(hostId, id),
        this.prisma.casualRound.findFirst({
          where: { userId: hostId, status: PlayGolfRoundStatus.IN_PROGRESS, holesCompleted: { gt: 0 } },
          include: { course: { select: { name: true } } },
        }),
      ]);

      if (otherOngoingMini || ongoingRound) {
        if (options?.forfeitCurrent) {
          await this.forfeitCurrentOngoingGames(hostId, id);
        } else {
          const label = otherOngoingMini
            ? `"${otherOngoingMini.miniTournament.name}" (${otherOngoingMini.miniTournament.joinCode})`
            : `your ongoing Normal Round at ${ongoingRound?.course?.name || 'a golf course'}`;
          throw new ConflictException(
            `You are currently playing ${label}. Finish or forfeit it before starting "${mt.name}".`,
          );
        }
      }

      await this.prisma.miniTournament.update({
        where: { id },
        data: { status: MiniTournamentStatus.IN_PROGRESS, startedAt: new Date() },
      });
    }
    const detail = await this.getMiniTournament(hostId, id);
    const activeUsers = (detail.standings || []).filter((s: any) => s.status !== 'WITHDRAWN');
    const activeUserIds = activeUsers.map((s: any) => s.userId).filter(Boolean);
    for (const s of activeUsers) {
      void this.broadcastPlayingStatusToFriends(s.userId, {
        isPlaying: true,
        sessionId: detail.id,
        mode: 'mini',
        holesMode: detail.holesMode,
        courseName: detail.course?.name || detail.name,
        holeNumber: s.thru || 0,
        thru: s.thru || 0,
        toPar: s.toPar === 0 ? 'E' : s.toPar > 0 ? `+${s.toPar}` : `${s.toPar}`,
        gross: s.gross || 0,
      });

      // Notify accepted friends outside this Mini Tour once with custom tee-off strike sound
      void this.notifications
        .notifyFriendsTeeOff({
          playerId: s.userId,
          mode: 'mini',
          sessionId: detail.id,
          venueOrEventName: detail.name,
          excludeUserIds: activeUserIds,
        })
        .then((res) => {
          if (res && this.friendsGateway) {
            this.friendsGateway.emitFriendTeedOff(res.recipientIds, {
              friendId: s.userId,
              name: res.playerName,
              mode: 'mini',
              sessionId: detail.id,
              venueOrEventName: detail.name,
              title: res.title,
              body: res.body,
              sound: 'tee_off',
              timestamp: new Date().toISOString(),
            });
          }
        })
        .catch(() => {});
    }
    return detail;
  }

  async updateMiniTournamentScore(
    userId: string,
    id: string,
    dto: {
      holeNumber: number;
      strokes: number;
      putts?: number;
      fairway?: 'LEFT' | 'HIT' | 'RIGHT' | null;
      gir?: boolean | null;
    },
  ) {
    const participant = await this.prisma.miniTournamentParticipant.findUnique({
      where: { miniTournamentId_userId: { miniTournamentId: id, userId } },
      include: { miniTournament: { select: { id: true, status: true, hostId: true } } },
    });
    if (!participant) {
      throw new ForbiddenException('You are not a participant in this Mini Tournament.');
    }
    const holeNumber = Number(dto.holeNumber);
    const strokes = Math.max(1, Math.min(20, Math.round(Number(dto.strokes))));
    if (!Number.isInteger(holeNumber) || holeNumber < 1 || holeNumber > 18) {
      throw new BadRequestException('Invalid hole number.');
    }

    const currentScores: Record<string, HoleScoreEntry> =
      participant.holeScores &&
      typeof participant.holeScores === 'object' &&
      !Array.isArray(participant.holeScores)
        ? { ...(participant.holeScores as Record<string, any>) }
        : {};

    currentScores[String(holeNumber)] = {
      strokes,
      putts: dto.putts != null ? Math.max(0, Math.min(10, Math.round(Number(dto.putts)))) : currentScores[String(holeNumber)]?.putts ?? 2,
      fairway: dto.fairway !== undefined ? dto.fairway : currentScores[String(holeNumber)]?.fairway ?? null,
      gir: dto.gir !== undefined ? dto.gir : currentScores[String(holeNumber)]?.gir ?? null,
    };

    const entries = Object.values(currentScores).filter((e) => e && typeof e.strokes === 'number');
    const totalStrokes = entries.reduce((sum, e) => sum + e.strokes, 0);
    const totalPutts = entries.reduce((sum, e) => sum + (e.putts || 0), 0);

    await this.prisma.miniTournamentParticipant.update({
      where: { id: participant.id },
      data: {
        holeScores: currentScores as any,
        totalStrokes,
        totalPutts,
        holesCompleted: entries.length,
      },
    });

    if (participant.miniTournament.status === MiniTournamentStatus.WAITING) {
      await this.prisma.miniTournament.update({
        where: { id },
        data: { status: MiniTournamentStatus.IN_PROGRESS, startedAt: new Date() },
      });
    }

    const detail = await this.getMiniTournament(userId, id);
    const myEntry = detail.myEntry;

    // Auto-finish: when every active player has confirmed all holes, close the tournament
    // so nobody is left "still playing" because the host forgot to press Finish Round.
    const totalHoles = detail.course?.holes?.length || 0;
    if (totalHoles > 0 && participant.miniTournament.status !== MiniTournamentStatus.COMPLETED) {
      const unfinished = await this.prisma.miniTournamentParticipant.count({
        where: { miniTournamentId: id, withdrawnAt: null, holesCompleted: { lt: totalHoles } },
      });
      if (unfinished === 0) {
        await this.completeMiniTournament(participant.miniTournament.hostId, id);
        return this.getMiniTournament(userId, id);
      }
      // This player alone has finished all holes → stop showing them as playing.
      if (myEntry && participant.holesCompleted < totalHoles && (myEntry.thru || 0) >= totalHoles) {
        const sc = this.buildScorecardHolesFromSpecs(detail.course?.holes || [], currentScores);
        void this.broadcastPlayingStatusToFriends(userId, {
          isPlaying: false,
          roundCompleted: true,
          sessionId: detail.id,
          mode: 'mini',
          holesMode: detail.holesMode,
          courseName: detail.course?.name || detail.name,
          holeNumber: sc.playedCount,
          thru: sc.playedCount,
          toPar: sc.toPar,
          gross: sc.gross,
          holes: sc.holes,
        });
        return detail;
      }
    }
    if (myEntry) {
      const toParStr =
        myEntry.thru === 0 || myEntry.toPar === 0
          ? 'E'
          : myEntry.toPar > 0
            ? `+${myEntry.toPar}`
            : `${myEntry.toPar}`;
      void this.broadcastPlayingStatusToFriends(userId, {
        isPlaying: true,
        sessionId: detail.id,
        mode: 'mini',
        holesMode: detail.holesMode,
        courseName: detail.course?.name || detail.name,
        holeNumber: myEntry.thru,
        thru: myEntry.thru,
        toPar: toParStr,
        gross: myEntry.gross,
      });
    }
    return detail;
  }

  async completeMiniTournament(hostId: string, id: string) {
    const mt = await this.prisma.miniTournament.findUnique({ where: { id } });
    if (!mt) throw new NotFoundException('Mini Tournament not found.');
    if (mt.hostId !== hostId) {
      throw new ForbiddenException('Only the host can finish this Mini Tournament.');
    }
    await this.prisma.miniTournament.update({
      where: { id },
      data: { status: MiniTournamentStatus.COMPLETED, completedAt: new Date() },
    });
    const [detail, participants] = await Promise.all([
      this.getMiniTournament(hostId, id),
      this.prisma.miniTournamentParticipant.findMany({
        where: { miniTournamentId: id, withdrawnAt: null },
        select: { userId: true, holeScores: true },
      }),
    ]);
    const holeSpecs = detail.course?.holes || [];
    const scoresByUser = new Map(participants.map((p) => [p.userId, p.holeScores]));
    // Broadcast completion asynchronously in the background so finishing an 80-player
    // tournament returns immediately instead of blocking the HTTP response.
    setImmediate(() => {
      for (const s of detail.standings || []) {
        const sc = this.buildScorecardHolesFromSpecs(holeSpecs, scoresByUser.get(s.userId));
        void this.broadcastPlayingStatusToFriends(s.userId, {
          isPlaying: false,
          roundCompleted: true,
          sessionId: detail.id,
          mode: 'mini',
          holesMode: detail.holesMode,
          courseName: detail.course?.name || detail.name,
          holeNumber: sc.playedCount,
          thru: sc.playedCount,
          toPar: sc.toPar,
          gross: sc.gross,
          holes: sc.holes,
        }).catch(() => {});
      }
    });
    return detail;
  }

  async cancelOrLeaveMiniTournament(userId: string, id: string) {
    const mt = await this.prisma.miniTournament.findUnique({
      where: { id },
      include: {
        participants: {
          where: { withdrawnAt: null },
          include: {
            user: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    });
    if (!mt) throw new NotFoundException('Mini Tournament not found.');
    if (mt.status === MiniTournamentStatus.COMPLETED) {
      throw new BadRequestException('This Mini Tournament is already completed.');
    }

    // 1. Host cancels the entire Mini Tournament
    if (mt.hostId === userId) {
      await this.prisma.miniTournament.update({
        where: { id },
        data: { status: MiniTournamentStatus.CANCELLED, completedAt: new Date() },
      });
      const otherPlayers = mt.participants.filter((p) => p.userId !== userId);
      for (const p of otherPlayers) {
        this.notifications
          .createNotification({
            userId: p.userId,
            title: 'Mini Tournament Cancelled',
            body: `"${mt.name}" (${mt.joinCode}) was cancelled by the host.`,
            type: 'WARNING',
          })
          .catch(() => {});
      }
      return { action: 'cancelled', tournamentId: id };
    }

    // 2. Joined player withdraws / leaves
    const myParticipant = mt.participants.find((p) => p.userId === userId);
    if (!myParticipant) {
      return { action: 'left', tournamentId: id };
    }
    const requiredHoles = mt.holesMode === PlayGolfHolesMode.FULL_18 ? 18 : 9;
    if (myParticipant.holesCompleted >= requiredHoles) {
      throw new BadRequestException(
        'Your round is already completed and saved in this Mini Tournament.',
      );
    }
    const playerName =
      [myParticipant.user?.firstName, myParticipant.user?.lastName].filter(Boolean).join(' ') ||
      'A player';

    if (mt.status === MiniTournamentStatus.WAITING || myParticipant.holesCompleted === 0) {
      await this.prisma.miniTournamentParticipant.delete({
        where: { id: myParticipant.id },
      });
      if (mt.hostId !== userId) {
        try {
          await this.notifications.createNotification({
            userId: mt.hostId,
            title: 'Player Left Mini Tournament',
            body: `${playerName} left "${mt.name}" (${mt.joinCode}). Their spot is now open.`,
            type: 'SYSTEM',
            data: {
              type: 'MINI_TOURNAMENT_LEAVE',
              miniTournamentId: mt.id,
              joinCode: mt.joinCode,
              playerId: userId,
              playerName,
            },
          });
        } catch {
          // Non-blocking
        }
      }
      return { action: 'left', tournamentId: id };
    }

    // Already scored holes while IN_PROGRESS → mark as Withdrawn (WD) so leaderboard stays accurate
    await this.prisma.miniTournamentParticipant.update({
      where: { id: myParticipant.id },
      data: { withdrawnAt: new Date() },
    });
    if (mt.hostId !== userId) {
      try {
        await this.notifications.createNotification({
          userId: mt.hostId,
          title: 'Player Withdrew (WD)',
          body: `${playerName} withdrew from "${mt.name}" (${mt.joinCode}) after ${myParticipant.holesCompleted} hole(s).`,
          type: 'SYSTEM',
          data: {
            type: 'MINI_TOURNAMENT_WITHDRAW',
            miniTournamentId: mt.id,
            joinCode: mt.joinCode,
            playerId: userId,
            playerName,
          },
        });
      } catch {
        // Non-blocking
      }
    }
    return { action: 'withdrawn', tournamentId: id };
  }

  async leaveMiniTournament(userId: string, id: string) {
    return this.cancelOrLeaveMiniTournament(userId, id);
  }

  /**
   * Host-only golfing officiating actions for a Mini Tournament:
   * Add/Clear Penalty Strokes, Disqualify (DQ), Forfeit, or Reinstate a player.
   */
  async officiateMiniParticipant(
    hostUserId: string,
    miniId: string,
    participantUserId: string,
    body: {
      action: 'ADD_PENALTY' | 'CLEAR_PENALTY' | 'DISQUALIFY' | 'FORFEIT' | 'REINSTATE';
      strokes?: number;
      reason?: string;
    },
  ) {
    const mt = await this.prisma.miniTournament.findUnique({
      where: { id: miniId },
      select: { id: true, name: true, hostId: true, status: true },
    });
    if (!mt) throw new NotFoundException('Mini Tournament not found.');
    if (mt.hostId !== hostUserId) {
      throw new ForbiddenException('Only the Mini Tournament host can officiate players.');
    }

    const participant = await this.prisma.miniTournamentParticipant.findUnique({
      where: { miniTournamentId_userId: { miniTournamentId: miniId, userId: participantUserId } },
    });
    if (!participant) {
      throw new NotFoundException('Player is not a participant in this Mini Tournament.');
    }

    const cleanReason = body.reason ? String(body.reason).trim().slice(0, 180) : null;
    let notifyTitle = '';
    let notifyMsg = '';

    if (body.action === 'ADD_PENALTY') {
      const addStrokes = Math.min(10, Math.max(1, Math.round(Number(body.strokes || 1))));
      const nextPenalty = Math.max(0, Number((participant as any).penaltyStrokes || 0)) + addStrokes;
      await this.prisma.miniTournamentParticipant.update({
        where: { id: participant.id },
        data: {
          penaltyStrokes: nextPenalty,
          penaltyReason: cleanReason || (participant as any).penaltyReason || 'Rule penalty applied by host',
        } as any,
      });
      notifyTitle = `Penalty Applied (+${addStrokes})`;
      notifyMsg = `The host applied a +${addStrokes} stroke penalty in ${mt.name}${cleanReason ? ` (${cleanReason})` : ''}.`;
    } else if (body.action === 'CLEAR_PENALTY') {
      await this.prisma.miniTournamentParticipant.update({
        where: { id: participant.id },
        data: { penaltyStrokes: 0, penaltyReason: null } as any,
      });
      notifyTitle = 'Penalty Cleared';
      notifyMsg = `Your penalty strokes in ${mt.name} were cleared by the host.`;
    } else if (body.action === 'DISQUALIFY') {
      if (participant.isHost) {
        throw new BadRequestException('The host cannot disqualify themselves.');
      }
      await this.prisma.miniTournamentParticipant.update({
        where: { id: participant.id },
        data: {
          status: 'DISQUALIFIED',
          disqualifiedReason: cleanReason || 'Disqualified by host',
        } as any,
      });
      notifyTitle = 'Disqualified from Mini Tournament';
      notifyMsg = `You have been disqualified from ${mt.name}${cleanReason ? `: ${cleanReason}` : '.'}`;
    } else if (body.action === 'FORFEIT') {
      if (participant.isHost) {
        throw new BadRequestException('The host cannot forfeit themselves here. Cancel the tournament instead.');
      }
      await this.prisma.miniTournamentParticipant.update({
        where: { id: participant.id },
        data: {
          status: 'FORFEITED',
          disqualifiedReason: cleanReason || 'Forfeited round',
        } as any,
      });
      notifyTitle = 'Round Marked Forfeit';
      notifyMsg = `Your round in ${mt.name} was marked as forfeited by the host${cleanReason ? `: ${cleanReason}` : '.'}`;
    } else if (body.action === 'REINSTATE') {
      await this.prisma.miniTournamentParticipant.update({
        where: { id: participant.id },
        data: {
          status: 'ACTIVE',
          disqualifiedReason: null,
          withdrawnAt: null,
        } as any,
      });
      notifyTitle = 'Reinstated to Mini Tournament';
      notifyMsg = `The host has reinstated you into ${mt.name}.`;
    } else {
      throw new BadRequestException('Unsupported officiating action.');
    }

    if (participantUserId !== hostUserId && notifyTitle) {
      this.prisma.notification
        .create({
          data: {
            userId: participantUserId,
            title: notifyTitle,
            body: notifyMsg,
            type: 'TOURNAMENT_UPDATE',
          },
        })
        .catch(() => {});
    }

    return this.getMiniTournament(hostUserId, miniId);
  }

  /** Shared hole-by-hole summary builder for Play Golf live and completed scorecards. */
  private buildScorecardHolesFromSpecs(
    holeSpecs: Array<{ holeNumber: number; par: number; yardage?: number | null }>,
    rawScores: unknown,
  ) {
    const scoresObj: Record<string, HoleScoreEntry> =
      rawScores && typeof rawScores === 'object' && !Array.isArray(rawScores)
        ? (rawScores as Record<string, any>)
        : {};
    let gross = 0;
    let parOfPlayed = 0;
    let playedCount = 0;
    const holes = holeSpecs.map((h) => {
      const entry = scoresObj[String(h.holeNumber)];
      const parsed = entry ? Number(entry.strokes) : NaN;
      const strokes = Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
      if (strokes !== null) {
        gross += strokes;
        parOfPlayed += h.par;
        playedCount += 1;
      }
      return {
        hole: h.holeNumber,
        par: h.par,
        yards: h.yardage || 0,
        strokes,
      };
    });
    const diff = playedCount > 0 ? gross - parOfPlayed : 0;
    const toPar = playedCount === 0 ? 'E' : diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;
    return { holes, gross, playedCount, toPar };
  }

  private buildInitials(name: string): string {
    return (
      name
        .split(/\s+/)
        .filter(Boolean)
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase() || 'PL'
    );
  }

  /** Fetch live or completed Play Golf session scorecard for an authorized viewer (owner or friend). */
  async getFriendSessionLive(viewerUserId: string, sessionId: string, targetUserId?: string) {
    const casual = await this.prisma.casualRound.findUnique({
      where: { id: sessionId },
      include: {
        user: {
          select: {
            id: true,
            clubId: true,
            liveScorecardVisibility: true,
            firstName: true,
            lastName: true,
            profilePhoto: true,
            handicap: true,
            isPro: true,
            classification: true,
          },
        },
        course: { select: { name: true, par: true } },
      },
    });

    const miniEntry = !casual
      ? await this.prisma.miniTournamentParticipant.findFirst({
          where: {
            miniTournamentId: sessionId,
            ...(targetUserId ? { userId: targetUserId } : {}),
            withdrawnAt: null,
          },
          include: {
            user: {
              select: {
                id: true,
                clubId: true,
                liveScorecardVisibility: true,
                firstName: true,
                lastName: true,
                profilePhoto: true,
                handicap: true,
                isPro: true,
                classification: true,
              },
            },
            miniTournament: {
              select: {
                id: true,
                name: true,
                joinCode: true,
                courseId: true,
                holesMode: true,
                status: true,
                course: { select: { name: true, par: true } },
              },
            },
          },
          orderBy: { updatedAt: 'desc' },
        })
      : null;

    if (!casual && !miniEntry) {
      throw new NotFoundException('Play Golf session not found.');
    }

    const owner = casual ? casual.user : miniEntry!.user;
    if (owner.id !== viewerUserId) {
      const friendship = await this.prisma.friendship.findFirst({
        where: {
          status: FriendshipStatus.ACCEPTED,
          OR: [
            { senderId: viewerUserId, receiverId: owner.id },
            { senderId: owner.id, receiverId: viewerUserId },
          ],
        },
        select: { id: true },
      });
      if (!friendship) {
        throw new ForbiddenException('Only accepted friends can view this live scorecard.');
      }
      const vis = String(owner.liveScorecardVisibility || 'FRIENDS').toUpperCase();
      if (vis === 'PRIVATE') {
        throw new ForbiddenException('This golfer has set their live scorecard to private.');
      }
      if (vis === 'CLUB') {
        const viewer = await this.prisma.user.findUnique({
          where: { id: viewerUserId },
          select: { clubId: true },
        });
        if (!viewer?.clubId || !owner.clubId || viewer.clubId !== owner.clubId) {
          throw new ForbiddenException('Live scorecard is restricted to home club members.');
        }
      }
    }

    const courseId = casual ? casual.courseId : miniEntry!.miniTournament.courseId;
    const holesMode = casual ? casual.holesMode : miniEntry!.miniTournament.holesMode;
    const rawScores = casual ? casual.holeScores : miniEntry!.holeScores;
    const courseSpec = await this.getCourseWithLogoAndHoles(courseId, holesMode);
    const sc = this.buildScorecardHolesFromSpecs(courseSpec.holes || [], rawScores);
    const fullName = `${owner.firstName || ''} ${owner.lastName || ''}`.trim() || 'Player';
    const isCompleted = casual
      ? casual.status === PlayGolfRoundStatus.COMPLETED
      : miniEntry!.miniTournament.status === MiniTournamentStatus.COMPLETED;

    return {
      id: owner.id,
      sessionId,
      name: fullName,
      initials: this.buildInitials(fullName),
      avatar: owner.profilePhoto || undefined,
      hcp: Number(owner.handicap ?? (!casual ? miniEntry?.handicapSnapshot : 0) ?? 0),
      isPro: Boolean(owner.isPro || owner.classification === 'PROFESSIONAL'),
      toPar: sc.toPar,
      courseName: (casual ? casual.course?.name : miniEntry!.miniTournament.course?.name) || courseSpec.name,
      tournamentLabel: casual
        ? `Normal Round · ${casual.course?.name || courseSpec.name}`
        : `Mini Tournament · ${miniEntry!.miniTournament.name}`,
      mode: casual ? ('casual' as const) : ('mini' as const),
      holesMode,
      holesCompleted: sc.playedCount,
      totalStrokes: sc.gross,
      holes: sc.holes,
      isCompleted,
      roundCompleted: isCompleted,
    };
  }

  async listFriendsPlayingNow(userId: string) {
    const friendships = await this.prisma.friendship.findMany({
      where: {
        status: FriendshipStatus.ACCEPTED,
        OR: [{ senderId: userId }, { receiverId: userId }],
      },
      select: { senderId: true, receiverId: true },
    });

    const friendIds = Array.from(
      new Set(
        friendships
          .map((f) => (f.senderId === userId ? f.receiverId : f.senderId))
          .filter((id) => id && id !== userId),
      ),
    );
    if (friendIds.length === 0) return [];

    const viewer = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { clubId: true },
    });
    const viewerClubId = viewer?.clubId || null;

    const friendUsers = await this.prisma.user.findMany({
      where: { id: { in: friendIds } },
      select: { id: true, clubId: true, liveScorecardVisibility: true },
    });
    const visibleFriendIds = friendUsers
      .filter((fu) => {
        const vis = String(fu.liveScorecardVisibility || 'FRIENDS').toUpperCase();
        if (vis === 'PRIVATE') return false;
        if (vis === 'CLUB') {
          return Boolean(viewerClubId && fu.clubId && viewerClubId === fu.clubId);
        }
        return true;
      })
      .map((fu) => fu.id);
    if (visibleFriendIds.length === 0) return [];

    // Batched stale (>2h inactive) cleanup for all friends in 2 queries total (zero N+1)
    await this.cleanupStaleOngoingSessions(visibleFriendIds).catch(() => {});

    const [activeMinis, activeCasuals, activeTournamentRegs] = await Promise.all([
      this.prisma.miniTournamentParticipant.findMany({
        where: {
          userId: { in: visibleFriendIds },
          withdrawnAt: null,
          miniTournament: { status: MiniTournamentStatus.IN_PROGRESS },
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              profilePhoto: true,
              handicap: true,
              isPro: true,
              classification: true,
            },
          },
          miniTournament: {
            select: {
              id: true,
              name: true,
              joinCode: true,
              courseId: true,
              holesMode: true,
              course: { select: { name: true, par: true } },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.casualRound.findMany({
        where: {
          userId: { in: visibleFriendIds },
          status: PlayGolfRoundStatus.IN_PROGRESS,
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              profilePhoto: true,
              handicap: true,
              isPro: true,
              classification: true,
            },
          },
          course: { select: { name: true, par: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.registration.findMany({
        where: {
          userId: { in: visibleFriendIds },
          status: 'APPROVED',
          tournament: { status: TournamentStatus.ONGOING, deletedAt: null },
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              profilePhoto: true,
              handicap: true,
              isPro: true,
              classification: true,
            },
          },
          tournament: {
            select: {
              id: true,
              name: true,
              venue: true,
              holes: true,
              courseId: true,
              course: { select: { name: true, par: true } },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    // Preload course hole specs for each unique (courseId, holesMode)
    const courseSpecCache = new Map<string, Awaited<ReturnType<PlayGolfService['getCourseWithLogoAndHoles']>>>();
    const specKeys: Array<{ key: string; courseId: string; holesMode: PlayGolfHolesMode }> = [];
    const registerSpec = (courseId: string, holesMode: PlayGolfHolesMode) => {
      const key = `${courseId}:${holesMode}`;
      if (!specKeys.some((s) => s.key === key)) {
        specKeys.push({ key, courseId, holesMode });
      }
    };
    for (const e of activeMinis) registerSpec(e.miniTournament.courseId, e.miniTournament.holesMode);
    for (const r of activeCasuals) registerSpec(r.courseId, r.holesMode);

    await Promise.all(
      specKeys.map(async (s) => {
        try {
          const info = await this.getCourseWithLogoAndHoles(s.courseId, s.holesMode);
          courseSpecCache.set(s.key, info);
        } catch {
          // ignore
        }
      }),
    );

    const buildScorecardHoles = (
      courseId: string,
      holesMode: PlayGolfHolesMode,
      rawScores: unknown,
    ) => {
      const courseSpec = courseSpecCache.get(`${courseId}:${holesMode}`);
      return this.buildScorecardHolesFromSpecs(courseSpec?.holes || [], rawScores);
    };

    const byUser = new Map<string, any>();

    const buildInitials = (name: string) => this.buildInitials(name);

    for (const entry of activeMinis) {
      if (byUser.has(entry.userId)) continue;
      const requiredHoles =
        entry.miniTournament.holesMode === PlayGolfHolesMode.FULL_18 ? 18 : 9;
      const sc = buildScorecardHoles(
        entry.miniTournament.courseId,
        entry.miniTournament.holesMode,
        entry.holeScores,
      );
      const holesCount = sc.playedCount;
      // Once this individual player has finished all holes (18/18 or 9/9),
      // remove them from "Friends on the Course" immediately even while others play on.
      if (Math.max(holesCount, Number(entry.holesCompleted || 0)) >= requiredHoles) {
        continue;
      }
      const fullName =
        `${entry.user.firstName || ''} ${entry.user.lastName || ''}`.trim() || 'Player';
      const gross = sc.gross;
      const scoreLabel =
        holesCount > 0
          ? `Thru ${holesCount}${gross > 0 ? ` · ${sc.toPar} (${gross})` : ''}`
          : entry.miniTournament.course?.name || entry.miniTournament.name;
      byUser.set(entry.userId, {
        id: entry.userId,
        sessionId: entry.miniTournament.id,
        name: fullName,
        initials: buildInitials(fullName),
        avatar: entry.user.profilePhoto || undefined,
        hcp: Number(entry.user.handicap ?? entry.handicapSnapshot ?? 0),
        isPro: Boolean(entry.user.isPro || entry.user.classification === 'PROFESSIONAL'),
        score: scoreLabel,
        toPar: sc.toPar,
        courseName: entry.miniTournament.course?.name || entry.miniTournament.name,
        tournamentLabel: `Mini Tournament · ${entry.miniTournament.name}`,
        mode: 'mini' as const,
        holesMode: entry.miniTournament.holesMode,
        holesCompleted: holesCount,
        totalStrokes: gross,
        holes: sc.holes,
        miniTournamentId: entry.miniTournament.id,
        joinCode: entry.miniTournament.joinCode,
      });
    }

    for (const round of activeCasuals) {
      if (byUser.has(round.userId)) continue;
      const fullName =
        `${round.user.firstName || ''} ${round.user.lastName || ''}`.trim() || 'Player';
      const sc = buildScorecardHoles(round.courseId, round.holesMode, round.holeScores);
      const holesCount = sc.playedCount;
      const gross = sc.gross;
      const scoreLabel =
        holesCount > 0
          ? `Thru ${holesCount}${gross > 0 ? ` · ${sc.toPar} (${gross})` : ''}`
          : round.course?.name || 'On Course';
      byUser.set(round.userId, {
        id: round.userId,
        sessionId: round.id,
        name: fullName,
        initials: buildInitials(fullName),
        avatar: round.user.profilePhoto || undefined,
        hcp: Number(round.user.handicap ?? 0),
        isPro: Boolean(round.user.isPro || round.user.classification === 'PROFESSIONAL'),
        score: scoreLabel,
        toPar: sc.toPar,
        courseName: round.course?.name || 'Golf Course',
        tournamentLabel: `Normal Round · ${round.course?.name || 'Golf Course'}`,
        mode: 'casual' as const,
        holesMode: round.holesMode,
        holesCompleted: holesCount,
        totalStrokes: gross,
        holes: sc.holes,
        casualRoundId: round.id,
      });
    }

    // Also include friends currently playing an ONGOING Discover Tournament (scoped to their current active round/day)
    if (activeTournamentRegs.length > 0) {
      const regUserIds = Array.from(new Set(activeTournamentRegs.map((r) => r.userId)));
      const regTournamentIds = Array.from(new Set(activeTournamentRegs.map((r) => r.tournament.id)));
      const liveScores = await this.prisma.score.findMany({
        where: {
          userId: { in: regUserIds },
          group: { tournamentId: { in: regTournamentIds } },
        },
        select: {
          userId: true,
          strokes: true,
          putts: true,
          recordedAt: true,
          hole: { select: { number: true, par: true } },
          group: { select: { id: true, tournamentId: true, day: true } },
        },
        orderBy: [{ group: { day: 'desc' } }, { hole: { number: 'asc' } }],
      });

      const scoresByUserTourn = new Map<string, typeof liveScores>();
      for (const sc of liveScores) {
        const tId = sc.group?.tournamentId;
        if (!tId) continue;
        const k = `${sc.userId}:${tId}`;
        const arr = scoresByUserTourn.get(k) || [];
        arr.push(sc);
        scoresByUserTourn.set(k, arr);
      }

      for (const reg of activeTournamentRegs) {
        if (byUser.has(reg.userId)) continue;
        const allUserScores = scoresByUserTourn.get(`${reg.userId}:${reg.tournament.id}`) || [];
        // Scope to the player's latest active round/day so multi-day tournaments (R2/R3/R4) never get skipped after R1
        let activeRoundScores = allUserScores;
        let currentDay = 1;
        if (allUserScores.length > 0) {
          currentDay = Math.max(...allUserScores.map((s) => Number(s.group?.day ?? 1)));
          const dayScores = allUserScores.filter((s) => Number(s.group?.day ?? 1) === currentDay);
          const byHoleNum = new Map<number, (typeof dayScores)[number]>();
          for (const s of dayScores) {
            if (!byHoleNum.has(s.hole.number)) byHoleNum.set(s.hole.number, s);
          }
          activeRoundScores = Array.from(byHoleNum.values()).sort(
            (a, b) => a.hole.number - b.hole.number,
          );
        }

        const totalHoles = Math.max(9, Number(reg.tournament.holes) || 18);
        const holesCount = activeRoundScores.length;
        // Skip players who have already completed every hole of their current round
        if (holesCount >= totalHoles) continue;

        const gross = activeRoundScores.reduce((sum, s) => sum + (Number(s.strokes) || 0), 0);
        const parSum = activeRoundScores.reduce((sum, s) => sum + (Number(s.hole?.par) || 4), 0);
        const diff = holesCount > 0 ? gross - parSum : 0;
        const toPar = holesCount === 0 ? 'E' : diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;
        const fullName =
          `${reg.user.firstName || ''} ${reg.user.lastName || ''}`.trim() || 'Player';
        const courseLabel = reg.tournament.course?.name || reg.tournament.venue || reg.tournament.name;
        const scoreLabel =
          holesCount > 0
            ? `Thru ${holesCount}${gross > 0 ? ` · ${toPar} (${gross})` : ''}`
            : courseLabel;

        byUser.set(reg.userId, {
          id: reg.userId,
          sessionId: reg.tournament.id,
          tournamentId: reg.tournament.id,
          roundNumber: currentDay,
          name: fullName,
          initials: buildInitials(fullName),
          avatar: reg.user.profilePhoto || undefined,
          hcp: Number(reg.user.handicap ?? 0),
          isPro: Boolean(reg.user.isPro || reg.user.classification === 'PROFESSIONAL'),
          score: scoreLabel,
          toPar,
          courseName: courseLabel,
          tournamentLabel: reg.tournament.name,
          mode: 'tournament' as const,
          holesMode: totalHoles <= 9 ? PlayGolfHolesMode.FRONT_9 : PlayGolfHolesMode.FULL_18,
          holesCompleted: holesCount,
          totalStrokes: gross,
          holes: activeRoundScores.map((s) => ({
            holeNumber: s.hole.number,
            par: s.hole.par,
            yardage: 0,
            strokes: s.strokes,
            putts: s.putts ?? null,
          })),
        });
      }
    }

    return Array.from(byUser.values());
  }
}
