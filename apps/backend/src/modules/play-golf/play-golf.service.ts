import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CourseStatus,
  MiniTournamentFormat,
  MiniTournamentStatus,
  PlayGolfHolesMode,
  PlayGolfRoundStatus,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { buildCourseLogoUrl, getCoursesDataVersion } from '../courses/courses.service';

export interface HoleScoreEntry {
  strokes: number;
  putts?: number;
  fairway?: 'LEFT' | 'HIT' | 'RIGHT' | null;
  gir?: boolean | null;
}

const DEFAULT_18_PARS = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 4, 5];
const DEFAULT_18_YARDS = [395, 412, 168, 528, 384, 425, 182, 405, 540, 410, 175, 390, 515, 430, 388, 165, 418, 535];

function normalizeJoinCode(raw: string): string {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('OC') && cleaned.length === 6) {
    return `OC-${cleaned.slice(2)}`;
  }
  if (cleaned.length === 4) {
    return `OC-${cleaned}`;
  }
  return cleaned.startsWith('OC-') ? cleaned : `OC-${cleaned.slice(-4)}`;
}

function generateJoinCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `OC-${digits}`;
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

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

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

  private async getCourseWithLogoAndHoles(courseId: string, mode: PlayGolfHolesMode) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: { holes: { orderBy: { number: 'asc' } } },
    });
    if (!course) {
      throw new NotFoundException('Golf course not found.');
    }
    const allCourses = await this.listCourses();
    const meta = allCourses.find((c) => c.id === course.id);
    return {
      id: course.id,
      name: course.name,
      location:
        meta?.location ||
        [course.city, course.state].filter(Boolean).join(', ') ||
        course.country ||
        'Nigeria',
      par: course.par || 72,
      holesCount: course.holesCount || 18,
      coverImage: course.coverImage || null,
      clubLogo: course.coverImage || meta?.clubLogo || null,
      holes: buildHoleList(course.holes, mode),
    };
  }

  // ── NORMAL GAME (CASUAL ROUND) ──

  async startCasualRound(
    userId: string,
    dto: { courseId: string; holesMode?: PlayGolfHolesMode },
  ) {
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
    return { id: updated.id, status: updated.status };
  }

  // ── MINI TOURNAMENT (2–10 PLAYERS, FREE JOIN CODE) ──

  async createMiniTournament(
    hostId: string,
    dto: {
      name: string;
      courseId: string;
      holesMode?: PlayGolfHolesMode;
      format?: MiniTournamentFormat;
      maxPlayers?: number;
    },
  ) {
    const name = dto.name?.trim();
    if (!name || name.length < 2) {
      throw new BadRequestException('Please enter a name for your Mini Tournament.');
    }
    const maxPlayers = Math.round(Number(dto.maxPlayers ?? 8));
    if (!Number.isFinite(maxPlayers) || maxPlayers < 2 || maxPlayers > 50) {
      throw new BadRequestException('Mini Tournaments must have between 2 and 50 players.');
    }
    const holesMode =
      dto.holesMode && Object.values(PlayGolfHolesMode).includes(dto.holesMode)
        ? dto.holesMode
        : PlayGolfHolesMode.FULL_18;
    const format =
      dto.format && Object.values(MiniTournamentFormat).includes(dto.format)
        ? dto.format
        : MiniTournamentFormat.STROKE_PLAY;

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

  async lookupMiniTournamentByCode(rawCode: string) {
    const joinCode = normalizeJoinCode(rawCode);
    if (!joinCode) {
      throw new BadRequestException('Please enter a valid 6-character join code.');
    }
    const mt = await this.prisma.miniTournament.findUnique({
      where: { joinCode },
      include: {
        host: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
        _count: { select: { participants: true } },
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
      participantsCount,
      spotsLeft,
      isFull: spotsLeft === 0,
      hostName: `${mt.host.firstName || ''} ${mt.host.lastName || ''}`.trim() || 'Host',
      hostPhoto: mt.host.profilePhoto || null,
      course: courseInfo,
    };
  }

  async joinMiniTournament(userId: string, rawCode: string) {
    const joinCode = normalizeJoinCode(rawCode);
    if (!joinCode) {
      throw new BadRequestException('Please enter a valid join code.');
    }
    const mt = await this.prisma.miniTournament.findUnique({
      where: { joinCode },
      include: {
        participants: { select: { id: true, userId: true } },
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
      if (mt.participants.length >= mt.maxPlayers || mt.participants.length >= 50) {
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
            type: 'TOURNAMENT_UPDATE' as any,
            data: { type: 'MINI_TOURNAMENT_JOIN', miniTournamentId: mt.id, joinCode: mt.joinCode },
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

    const courseInfo = await this.getCourseWithLogoAndHoles(mt.courseId, mt.holesMode);
    const parByHole = new Map<number, number>(
      courseInfo.holes.map((h) => [h.holeNumber, h.par]),
    );

    const standings = mt.participants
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
        const toPar = thru > 0 ? gross - parPlayed : 0;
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
          gross,
          toPar,
          stablefordPoints,
          thru,
          holeScores: scoresObj,
          joinedAt: p.joinedAt,
        };
      })
      .sort((a, b) => {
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
      })
      .map((row, idx) => ({ ...row, rank: idx + 1 }));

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
      startedAt: mt.startedAt,
      completedAt: mt.completedAt,
      course: courseInfo,
      participantsCount: standings.length,
      spotsLeft: Math.max(0, mt.maxPlayers - standings.length),
      standings,
      myEntry,
    };
  }

  async listMyMiniTournaments(userId: string) {
    const entries = await this.prisma.miniTournamentParticipant.findMany({
      where: { userId },
      include: {
        miniTournament: {
          include: {
            course: { select: { id: true, name: true, city: true, state: true, par: true, coverImage: true } },
            _count: { select: { participants: true } },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
      take: 20,
    });
    return entries.map((e) => ({
      id: e.miniTournament.id,
      joinCode: e.miniTournament.joinCode,
      name: e.miniTournament.name,
      holesMode: e.miniTournament.holesMode,
      format: e.miniTournament.format,
      maxPlayers: e.miniTournament.maxPlayers,
      status: e.miniTournament.status,
      isHost: e.isHost,
      participantsCount: e.miniTournament._count.participants,
      course: e.miniTournament.course,
      createdAt: e.miniTournament.createdAt,
    }));
  }

  async startMiniTournament(hostId: string, id: string) {
    const mt = await this.prisma.miniTournament.findUnique({ where: { id } });
    if (!mt) throw new NotFoundException('Mini Tournament not found.');
    if (mt.hostId !== hostId) {
      throw new ForbiddenException('Only the host can start this Mini Tournament.');
    }
    if (mt.status === MiniTournamentStatus.WAITING) {
      await this.prisma.miniTournament.update({
        where: { id },
        data: { status: MiniTournamentStatus.IN_PROGRESS, startedAt: new Date() },
      });
    }
    return this.getMiniTournament(hostId, id);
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
      include: { miniTournament: { select: { id: true, status: true } } },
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

    return this.getMiniTournament(userId, id);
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
    return this.getMiniTournament(hostId, id);
  }

  async leaveMiniTournament(userId: string, id: string) {
    const mt = await this.prisma.miniTournament.findUnique({ where: { id } });
    if (!mt) throw new NotFoundException('Mini Tournament not found.');
    if (mt.hostId === userId) {
      throw new BadRequestException('The host cannot leave their own Mini Tournament.');
    }
    await this.prisma.miniTournamentParticipant.deleteMany({
      where: { miniTournamentId: id, userId },
    });
    return { left: true };
  }
}
