import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  Inject,
  Optional,
  forwardRef,
  OnModuleInit,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { RegistrationStatus, TournamentStatus, TournamentVisibility, UserRole } from '@prisma/client';
import { CacheService } from '../../common/cache/cache.service';
import { PrismaService } from '../../common/prisma.service';
import { optimizeImageDataUri } from '../../common/utils/image-optimizer.util';
import { buildAutoDivisionTeeMap } from '../../common/utils/handicap.util';
import { toTitleCase } from '../../common/utils/string.util';
import { JobsService } from '../jobs/jobs.service';
import { buildCourseLogoUrl } from '../courses/courses.service';
import { LeaderboardGateway } from '../scores/leaderboard.gateway';
import { SendchampService } from '../sendchamp/sendchamp.service';
import { UploadsService } from '../uploads/uploads.service';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { UpdateTournamentDto } from './dto/update-tournament.dto';

const MAX_PAGE_SIZE = 100;

function getTimestampFromUuidV7(uuid: string): string | null {
  try {
    if (!uuid || typeof uuid !== 'string') return null;
    const clean = uuid.replace(/-/g, '');
    if (clean.length < 32) return null;
    const timeHex = clean.substring(0, 12);
    const ms = parseInt(timeHex, 16);
    if (ms > 1577836800000 && ms < 2524608000000) {
      return new Date(ms).toISOString();
    }
    return null;
  } catch {
    return null;
  }
}

const GOLF_COURSE_BANNERS = [
  '/images/tournaments/course_banner_01.jpg',
  '/images/tournaments/course_banner_02.jpg',
  '/images/tournaments/course_banner_03.jpg',
  '/images/tournaments/course_banner_04.jpg',
  '/images/tournaments/course_banner_05.jpg',
  '/images/tournaments/course_banner_06.jpg',
  '/images/tournaments/course_banner_07.jpg',
  '/images/tournaments/course_banner_08.jpg',
  '/images/tournaments/course_banner_09.jpg',
];

const BANNER_PERMUTATION = [0, 4, 1, 7, 2, 8, 5, 3, 6];

type TournamentActor = {
  id?: string;
  userId?: string;
  role?: UserRole | string;
  clubId?: string | null;
};

@Injectable()
export class TournamentsService implements OnModuleInit {
  private readonly operationLocks = new Map<string, Promise<any>>();

  constructor(
    private prisma: PrismaService,
    private cacheService: CacheService,
    @Inject(forwardRef(() => JobsService))
    private jobsService: JobsService,
    private sendchampService: SendchampService,
    @Optional()
    @Inject(forwardRef(() => LeaderboardGateway))
    private leaderboardGateway?: LeaderboardGateway,
    @Optional()
    private uploadsService?: UploadsService,
  ) { }

  private async offloadBanner(raw: string | null | undefined, stem: string): Promise<string | null> {
    if (!raw) return null;
    if (this.uploadsService) {
      return this.uploadsService.offloadMediaValue(raw, 'banner', stem);
    }
    return (await optimizeImageDataUri(raw, 'banner')) || null;
  }

  private normalizeActor(
    actorOrRole?: UserRole | TournamentActor,
  ): TournamentActor | undefined {
    if (!actorOrRole) return undefined;
    if (typeof actorOrRole === 'string') {
      return { role: actorOrRole };
    }
    return actorOrRole;
  }

  private assertManageRole(actor?: TournamentActor) {
    if (!actor) return;
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.CLUB_ADMIN
    ) {
      throw new ForbiddenException(
        'You do not have permission to manage tournaments.',
      );
    }
  }

  private assertTournamentTenantAccess(
    tournamentClubId: string,
    actor?: TournamentActor,
  ) {
    if (!actor) return;
    this.assertManageRole(actor);
    if (actor.role === UserRole.CLUB_ADMIN) {
      if (!actor.clubId || tournamentClubId !== actor.clubId) {
        throw new ForbiddenException(
          'You do not have access to this tournament.',
        );
      }
    }
  }

  private async assertTournamentOwnershipById(
    tournamentId: string,
    actor?: TournamentActor,
  ) {
    if (!actor) return;
    this.assertManageRole(actor);
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { id: true, clubId: true },
    });
    if (!tournament) {
      throw new NotFoundException('Tournament not found');
    }
    this.assertTournamentTenantAccess(tournament.clubId, actor);
  }

  private async withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.operationLocks.get(key) || Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = previous.then(() => current);
    this.operationLocks.set(key, tail);

    await previous;
    try {
      return await fn();
    } finally {
      release();
      if (this.operationLocks.get(key) === tail) {
        this.operationLocks.delete(key);
      }
    }
  }

  async onModuleInit() {
    this.healUppercaseTournamentNames().catch((err) => {
      console.error(
        '[TournamentsService] Failed to heal uppercase tournament names:',
        err,
      );
    });
  }

  private async healUppercaseTournamentNames() {
    try {
      const allTournaments = await this.prisma.tournament.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true },
      });

      for (const t of allTournaments) {
        if (!t.name) continue;
        const formatted = toTitleCase(t.name);
        if (formatted !== t.name) {
          await this.prisma.tournament.update({
            where: { id: t.id },
            data: { name: formatted },
          });
        }
      }
      await this.cacheService.invalidatePattern('tournaments:*');
    } catch (e) {
      console.warn('[TournamentsService] Uppercase healing check skipped:', e);
    }
  }

  async create(dto: CreateTournamentDto, actor?: TournamentActor) {
    let effectiveClubId = dto.clubId;
    if (actor) {
      this.assertManageRole(actor);
      if (actor.role === UserRole.CLUB_ADMIN) {
        if (!actor.clubId) {
          throw new ForbiddenException(
            'You must belong to a club to create tournaments.',
          );
        }
        if (dto.clubId && dto.clubId !== actor.clubId) {
          throw new ForbiddenException(
            'You cannot create tournaments for another club.',
          );
        }
        effectiveClubId = actor.clubId;
      }
    }

    const formattedName = toTitleCase(dto.name);
    const existing = await this.prisma.tournament.findFirst({
      where: {
        name: { equals: formattedName, mode: 'insensitive' },
        deletedAt: null,
      },
    });

    if (existing) {
      throw new ConflictException(
        'A tournament with this name already exists. Please choose a unique name.',
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = {
      // Basic
      name: formattedName,
      description: dto.description ?? null,
      bannerUrl:
        dto.bannerUrl && !dto.bannerUrl.includes('yellow-9')
          ? await this.offloadBanner(dto.bannerUrl, 'tour_banner')
          : GOLF_COURSE_BANNERS[
          BANNER_PERMUTATION[
          Math.floor(Math.random() * BANNER_PERMUTATION.length)
          ]
          ],
      videoUrl: dto.videoUrl ? String(dto.videoUrl).trim() : null,
      venue: dto.venue ?? null,
      location: dto.location ?? null,
      // Club / Course
      clubId: effectiveClubId,
      courseId: dto.courseId,
      // Dates
      startDate: new Date(dto.startDate),
      endDate: dto.endDate ? new Date(dto.endDate) : null,
      registrationOpenAt: dto.registrationOpenAt
        ? new Date(dto.registrationOpenAt)
        : null,
      registrationCloseAt: dto.registrationCloseAt
        ? new Date(dto.registrationCloseAt)
        : null,
      // Format
      format: dto.format ?? 'STROKE_PLAY',
      scoringType:
        Array.isArray(dto.divisions) &&
        dto.divisions.length > 0 &&
        dto.divisions.every((d) => /pro/i.test(String(d)))
          ? 'GROSS'
          : (dto.scoringType ?? 'GROSS'),
      holes: dto.holes ?? 18,
      // Eligibility
      allowRegisteredPlayers: dto.allowRegisteredPlayers ?? true,
      allowGuests: dto.allowGuests ?? false,
      allowExternalPlayers: dto.allowExternalPlayers ?? false,
      hasHandicapRestriction:
        Array.isArray(dto.divisions) &&
        dto.divisions.length > 0 &&
        dto.divisions.every((d) => /pro/i.test(String(d)))
          ? false
          : (dto.hasHandicapRestriction ?? false),
      minHandicap:
        Array.isArray(dto.divisions) &&
        dto.divisions.length > 0 &&
        dto.divisions.every((d) => /pro/i.test(String(d)))
          ? null
          : (dto.minHandicap ?? null),
      maxHandicap:
        Array.isArray(dto.divisions) &&
        dto.divisions.length > 0 &&
        dto.divisions.every((d) => /pro/i.test(String(d)))
          ? null
          : (dto.maxHandicap ?? null),
      playerTypes: dto.playerTypes ?? ['MEMBER'],
      genderRestriction: dto.genderRestriction ?? 'MIXED',
      // Cut Rules
      enableCut: dto.enableCut ?? false,
      cutAfterRound: dto.cutAfterRound ?? null,
      cutLine: dto.cutLine ?? null,
      ...(dto.divisionCutLines !== undefined
        ? { divisionCutLines: dto.divisionCutLines as any }
        : {}),
      // Limits
      maxPlayers: dto.maxPlayers ?? null,
      maxPlayersPerGroup: dto.maxPlayersPerGroup ?? 4,
      enableWaitlist: dto.enableWaitlist ?? false,
      // Payments
      requiresPayment: dto.requiresPayment ?? (dto.entryFee ? Number(dto.entryFee) > 0 : false),
      entryFee: dto.entryFee ?? null,
      currency: dto.currency ?? 'NGN',
      paymentDeadline: dto.paymentDeadline
        ? new Date(dto.paymentDeadline)
        : null,
      isRefundable: false,
      // Divisions
      divisions: dto.divisions ?? [],
      strictProOnly: Boolean(dto.strictProOnly),
      ...(await (async () => {
        const divs = dto.divisions ?? [];
        if (dto.courseId && divs.length > 0) {
          const courseTees = await this.prisma.teeBox.findMany({
            where: { courseId: dto.courseId },
          });
          const syncedMap = buildAutoDivisionTeeMap(
            divs,
            courseTees,
            dto.genderRestriction,
            dto.divisionTeeMap ?? null,
          );
          return Object.keys(syncedMap).length > 0
            ? { divisionTeeMap: syncedMap as any }
            : {};
        }
        return dto.divisionTeeMap !== undefined
          ? { divisionTeeMap: dto.divisionTeeMap as any }
          : {};
      })()),
      // Grouping
      autoGrouping: dto.autoGrouping ?? false,
      startType: dto.startType ?? 'TEE_TIMES',
      teeStartTime: dto.teeStartTime ?? null,
      teeIntervalMinutes: dto.teeIntervalMinutes ?? 10,
      // Scoring

      // Publish
      publishImmediately: dto.publishImmediately ?? false,
      visibility: dto.visibility ?? 'PUBLIC',
      isFeatured: false,
      sponsors: dto.sponsors ?? undefined,
      tvSponsorSettings: dto.tvSponsorSettings ?? undefined,
      status:
        dto.status ?? (dto.publishImmediately ? 'REGISTRATION_OPEN' : 'DRAFT'),
    } as any;
    const result = await this.prisma.tournament.create({
      data,
      include: { club: true, course: true },
    });
    await this.cacheService.invalidatePattern('tournaments:*');

    // Queue tournament announcement emails to all club members
    if (result.status === 'REGISTRATION_OPEN' || result.publishImmediately) {
      const clubMembers = await this.prisma.user.findMany({
        where: { clubId: result.clubId },
        select: { email: true },
      });

      const jobs = clubMembers
        .filter((m) => m.email)
        .map((m) => ({
          name: 'SEND_EMAIL',
          data: {
            template: 'TOURNAMENT_ANNOUNCEMENT',
            to: m.email,
            data: {
              tournamentName: result.name,
              startDate: result.startDate,
              venue: result.venue,
            },
          },
        }));
      if (jobs.length > 0) {
        this.jobsService.queueEmailBulk(jobs).catch((err) => {
          console.error('Failed to queue tournamentAnnouncement emails:', err);
        });
      }
    }

    return result;
  }

  async checkName(
    name: string,
    excludeId?: string,
    clubId?: string,
  ): Promise<boolean> {
    if (!name || !name.trim()) return false;
    const existing = await this.prisma.tournament.findFirst({
      where: {
        name: { equals: name.trim(), mode: 'insensitive' },
        deletedAt: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
        ...(clubId ? { clubId } : {}),
      },
      select: { id: true },
    });
    return !existing;
  }

  // Get all tournaments with optimized select to avoid over-fetching
  private readonly publicListCache = new Map<string, { data: any[]; expiresAt: number }>();

  /** Serves a Tournament's banner image (decoded from data URI or 302 redirect) with ETag caching. */
  async getTournamentBanner(id: string): Promise<{
    buffer?: Buffer;
    contentType?: string;
    redirectUrl?: string;
    etag?: string;
  } | null> {
    const t = await this.prisma.tournament.findUnique({
      where: { id },
      select: { id: true, bannerUrl: true, updatedAt: true },
    });
    const raw = t?.bannerUrl?.trim();
    if (!t || !raw) return null;
    if (/^https?:\/\//i.test(raw)) {
      return { redirectUrl: raw };
    }
    const match = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) return null;
    const buffer = Buffer.from(match[2], 'base64');
    const etag = `"tourn-banner-${t.id}-${t.updatedAt.getTime()}"`;
    return { buffer, contentType: match[1], etag };
  }

  async findAll(query: {
    clubId?: string;
    status?: string;
    search?: string;
    publicOnly?: boolean;
    viewerUserId?: string;
    includeDeleted?: 'true' | 'only';
    take?: number;
    cursor?: string;
  }) {
    const isCacheableAnonPublic =
      Boolean(query.publicOnly) &&
      !query.viewerUserId &&
      !query.search?.trim() &&
      !query.includeDeleted;
    const cacheKey = isCacheableAnonPublic
      ? `${query.clubId || ''}|${query.status || ''}|${query.take || 200}|${query.cursor || ''}`
      : null;
    if (cacheKey) {
      const hit = this.publicListCache.get(cacheKey);
      if (hit && hit.expiresAt > Date.now()) return hit.data;
    }
    const where: any = {};
    if (query.includeDeleted === 'only') {
      where.deletedAt = { not: null };
    } else if (query.includeDeleted !== 'true') {
      where.deletedAt = null;
    }
    const andConditions: any[] = [];
    if (query.clubId) where.clubId = query.clubId;
    if (query.status) where.status = query.status;
    if (query.publicOnly) {
      if (!query.viewerUserId) {
        andConditions.push({ visibility: TournamentVisibility.PUBLIC });
      } else {
        andConditions.push({
          OR: [
            { visibility: TournamentVisibility.PUBLIC },
            { registrations: { some: { userId: query.viewerUserId } } },
          ],
        });
      }
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      const tokens = q.split(/[\s-]+/).filter(Boolean);

      if (tokens.length > 0) {
        for (const token of tokens) {
          andConditions.push({
            OR: [
              { name: { contains: token, mode: 'insensitive' } },
              { club: { name: { contains: token, mode: 'insensitive' } } },
              { venue: { contains: token, mode: 'insensitive' } },
            ],
          });
        }
      }
    }
    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const items = await this.prisma.tournament.findMany({
      where,
      take: Math.min(Math.max(Number(query.take) || 200, 1), 500),
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        status: true,
        entryFee: true,
        currency: true,
        requiresPayment: true,
        format: true,
        scoringType: true,
        holes: true,
        maxPlayers: true,
        enableWaitlist: true,
        playerTypes: true,
        isFeatured: true,
        venue: true,
        location: true,
        bannerUrl: true,
        description: true,
        minHandicap: true,
        maxHandicap: true,
        hasHandicapRestriction: true,
        registrationCloseAt: true,
        registrationOpenAt: true,
        divisions: true,
        strictProOnly: true,
        genderRestriction: true,
        club: {
          select: { id: true, name: true, logo: true, city: true, state: true },
        },
        course: {
          select: {
            id: true,
            name: true,
            coverImage: true,
            updatedAt: true,
            holesCount: true,
            par: true,
            city: true,
            state: true,
            country: true,
          },
        },
        visibility: true,
        lockedGroupingsDays: true,
        startType: true,
        teeStartTime: true,
        teeIntervalMinutes: true,
        createdAt: true,
        deletedAt: true,
        _count: {
          select: {
            registrations: {
              where: { status: { in: ['APPROVED', 'PENDING'] } },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // When a signed-in viewer requests public tournaments, attach server-computed
    // viewerRegistration + viewerEligibility in the exact same response so the
    // mobile UI renders every final button state (Registered, Waitlisted, Closed,
    // Full, Professionals Only, Pros & Cat. 1 Only, etc.) on frame 1 with zero flicker.
    let viewer: {
      id: string;
      role: string;
      isPro: boolean;
      classification: string | null;
      handicap: number | null;
      gender: string | null;
      dob: Date | null;
    } | null = null;
    const viewerRegByTournament = new Map<
      string,
      { id: string; status: string; paymentStatus: string | null; division: string | null }
    >();
    if (query.viewerUserId) {
      const [userRow, userRegs] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: query.viewerUserId },
          select: {
            id: true,
            role: true,
            isPro: true,
            classification: true,
            handicap: true,
            gender: true,
            dob: true,
          },
        }),
        this.prisma.registration.findMany({
          where: {
            userId: query.viewerUserId,
            tournamentId: { in: items.map((i: any) => i.id) },
            status: { notIn: ['REJECTED'] },
          },
          select: {
            id: true,
            tournamentId: true,
            status: true,
            paymentStatus: true,
            playerType: true,
          },
        }),
      ]);
      viewer = userRow;
      for (const r of userRegs) {
        viewerRegByTournament.set(r.tournamentId, {
          id: r.id,
          status: String(r.status || 'APPROVED'),
          paymentStatus: r.paymentStatus ? String(r.paymentStatus) : null,
          division: r.playerType ? String(r.playerType) : null,
        });
      }
    }

    const now = new Date();
    const computeViewerEligibility = (item: any) => {
      if (!viewer) return null;

      // 1. Lifecycle & visibility gates
      const vis = String(item.visibility || 'PUBLIC').toUpperCase();
      if (vis === 'INVITE_ONLY') {
        return {
          eligible: false,
          buttonLabel: 'Invite Only',
          reason: 'This tournament is invite-only. Only invited players can register.',
        };
      }
      const rawSt = String(item.status || '').toUpperCase();
      if (rawSt === 'COMPLETED') {
        return {
          eligible: false,
          buttonLabel: 'Tournament Completed',
          reason: 'This tournament has already been completed.',
        };
      }
      if (rawSt === 'CANCELLED') {
        return {
          eligible: false,
          buttonLabel: 'Cancelled',
          reason: 'This tournament has been cancelled.',
        };
      }
      if (rawSt && rawSt !== 'REGISTRATION_OPEN') {
        return {
          eligible: false,
          buttonLabel: 'Registration Closed',
          reason: 'Registration is currently closed for this tournament.',
        };
      }
      if (item.registrationOpenAt && now < new Date(item.registrationOpenAt)) {
        return {
          eligible: false,
          buttonLabel: 'Registration Not Open',
          reason: 'Registration has not opened yet for this tournament.',
        };
      }
      if (item.registrationCloseAt && now > new Date(item.registrationCloseAt)) {
        return {
          eligible: false,
          buttonLabel: 'Registration Closed',
          reason: 'The registration deadline for this tournament has passed.',
        };
      }
      if (item.startDate && now > new Date(item.startDate)) {
        return {
          eligible: false,
          buttonLabel: 'Tournament Started',
          reason: 'Registration is closed because this tournament has already started.',
        };
      }

      const isUserPro = Boolean(
        viewer.isPro ||
          String(viewer.classification || '').toUpperCase() === 'PROFESSIONAL',
      );
      const userGender = String(viewer.gender || '').toUpperCase();
      const userHcp =
        viewer.handicap !== null && viewer.handicap !== undefined
          ? Number(viewer.handicap)
          : null;
      const divs: string[] = Array.isArray(item.divisions)
        ? item.divisions.map((d: any) => String(d || '').trim()).filter(Boolean)
        : [];
      const seniorProRe = /^(senior\s*pro(fessional)?s?|senior\s*pro\s*tour)$/i;
      const anyProRe =
        /^(regular\s*pro(fessional)?s?|regular\s*pro\s*tour|senior\s*pro(fessional)?s?|senior\s*pro\s*tour|pro\s*tour|pro(fessional)?s?)$/i;
      const isAmateurOnly =
        divs.length > 0 && !divs.some((d) => anyProRe.test(d));
      const isProOnly =
        divs.length > 0 && divs.every((d) => anyProRe.test(d));
      const isSeniorProOnly =
        divs.length > 0 && divs.every((d) => seniorProRe.test(d));
      const isStrictProOnly = Boolean(item.strictProOnly);

      if (isAmateurOnly && isUserPro) {
        return {
          eligible: false,
          buttonLabel: 'Amateurs Only',
          reason:
            'Professionals are not permitted to register for Amateur tournaments.',
        };
      }
      if (isProOnly && !isUserPro) {
        if (isStrictProOnly) {
          return {
            eligible: false,
            buttonLabel: 'Professionals Only',
            reason:
              'This tournament is strictly for Verified Professionals only. Amateur entries are not permitted.',
          };
        }
        const CATEGORY_1_MAX_HCP = 5.0;
        const rawTourMax =
          item.hasHandicapRestriction && item.maxHandicap != null
            ? Number(item.maxHandicap)
            : null;
        const effectiveMax =
          rawTourMax !== null && !Number.isNaN(rawTourMax)
            ? Math.min(CATEGORY_1_MAX_HCP, rawTourMax)
            : CATEGORY_1_MAX_HCP;
        if (userHcp === null || Number.isNaN(userHcp)) {
          return {
            eligible: false,
            buttonLabel: 'Pro-Am Tour',
            reason: `This Pro-Am Tour event is open to Verified Professionals and Category 1 Amateurs (HCP ≤ ${effectiveMax.toFixed(1)}) only. A verified Handicap Index is required.`,
          };
        }
        if (userHcp > effectiveMax) {
          return {
            eligible: false,
            buttonLabel: 'Pro-Am Tour',
            reason: `This Pro-Am Tour event is open to Verified Professionals and Category 1 Amateurs (HCP ≤ ${effectiveMax.toFixed(1)}) only. Your Handicap Index is ${userHcp.toFixed(1)}.`,
          };
        }
      }
      if (item.genderRestriction === 'MALE_ONLY' && userGender !== 'MALE') {
        return {
          eligible: false,
          buttonLabel: 'Male Players Only',
          reason: 'This tournament is open to male players only.',
        };
      }
      if (item.genderRestriction === 'FEMALE_ONLY' && userGender !== 'FEMALE') {
        return {
          eligible: false,
          buttonLabel: 'Female Players Only',
          reason: 'This tournament is open to female players only.',
        };
      }

      // Age-based division gates (Seniors 55+ / Juniors < 18, Amateur only)
      const computeViewerAge = (dob?: Date | string | null): number | null => {
        if (!dob) return null;
        const birth = dob instanceof Date ? dob : new Date(dob);
        if (Number.isNaN(birth.getTime())) return null;
        let age = now.getFullYear() - birth.getFullYear();
        const m = now.getMonth() - birth.getMonth();
        if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
        return age >= 0 && age < 120 ? age : null;
      };
      const viewerAge = computeViewerAge(viewer.dob);
      if (isSeniorProOnly) {
        if (!isUserPro) {
          return {
            eligible: false,
            buttonLabel: 'Senior Pros (50+) Only',
            reason:
              'This tournament is strictly for Verified Senior Professionals (age 50+) only.',
          };
        }
        if (viewerAge === null) {
          return {
            eligible: false,
            buttonLabel: 'DOB Required',
            reason:
              'Please add your Date of Birth in Profile to verify eligibility for this Senior Professional (50+) tournament.',
          };
        }
        if (viewerAge < 50) {
          return {
            eligible: false,
            buttonLabel: 'Senior Pros (50+) Only',
            reason: `This tournament is for Senior Professionals aged 50 and above (your age: ${viewerAge}).`,
          };
        }
      }
      const isSeniorsOnly =
        divs.length > 0 && divs.every((d) => /^(seniors?|veterans?)$/i.test(d));
      const isJuniorsOnly =
        divs.length > 0 && divs.every((d) => /^juniors?$/i.test(d));
      if (isSeniorsOnly) {
        if (isUserPro) {
          return {
            eligible: false,
            buttonLabel: 'Seniors (55+) Only',
            reason: 'This tournament is for Senior Amateurs (age 55+) only.',
          };
        }
        if (viewerAge === null) {
          return {
            eligible: false,
            buttonLabel: 'DOB Required',
            reason:
              'Please add your Date of Birth in Profile to verify eligibility for this Seniors (55+) tournament.',
          };
        }
        if (viewerAge < 55) {
          return {
            eligible: false,
            buttonLabel: 'Seniors (55+) Only',
            reason: `This tournament is for Senior Amateurs aged 55 and above (your age: ${viewerAge}).`,
          };
        }
      }
      if (isJuniorsOnly) {
        if (isUserPro) {
          return {
            eligible: false,
            buttonLabel: 'Juniors (<18) Only',
            reason: 'This tournament is for Junior Amateurs (under 18) only.',
          };
        }
        if (viewerAge === null) {
          return {
            eligible: false,
            buttonLabel: 'DOB Required',
            reason:
              'Please add your Date of Birth in Profile to verify eligibility for this Juniors (under 18) tournament.',
          };
        }
        if (viewerAge >= 18) {
          return {
            eligible: false,
            buttonLabel: 'Juniors (<18) Only',
            reason: `This tournament is for Junior Amateurs under 18 years old (your age: ${viewerAge}).`,
          };
        }
      }

      // Player type gate (supports PRO / PROFESSIONAL for verified Pros as well as MEMBER / AMATEUR for players)
      if (Array.isArray(item.playerTypes) && item.playerTypes.length > 0) {
        const userRoleUpper = String(viewer.role || 'PLAYER').toUpperCase();
        const allowedTypes = item.playerTypes.map((p: any) =>
          String(p).toUpperCase(),
        );
        const isTypeAllowed =
          allowedTypes.includes('ALL') ||
          allowedTypes.includes(userRoleUpper) ||
          (userRoleUpper === 'PLAYER' &&
            (allowedTypes.includes('MEMBER') ||
              allowedTypes.includes('AMATEUR'))) ||
          (isUserPro &&
            (allowedTypes.includes('PRO') ||
              allowedTypes.includes('PROFESSIONAL') ||
              allowedTypes.includes('PROFESSIONALS')));
        if (!isTypeAllowed) {
          return {
            eligible: false,
            buttonLabel: 'Not Eligible',
            reason: `This tournament is restricted to ${item.playerTypes.join(', ')} players.`,
          };
        }
      }

      // Amateur handicap restriction gate (Verified Pros are exempt)
      if (!isUserPro && item.hasHandicapRestriction) {
        if (userHcp === null || Number.isNaN(userHcp)) {
          return {
            eligible: false,
            buttonLabel: 'Handicap Required',
            reason:
              'A handicap index is required in your profile to register for this tournament.',
          };
        }
        if (item.minHandicap != null && userHcp < Number(item.minHandicap)) {
          return {
            eligible: false,
            buttonLabel: 'Handicap Not Eligible',
            reason: `Your handicap (${userHcp}) is below the minimum required (${item.minHandicap}).`,
          };
        }
        if (item.maxHandicap != null && userHcp > Number(item.maxHandicap)) {
          return {
            eligible: false,
            buttonLabel: 'Handicap Not Eligible',
            reason: `Your handicap (${userHcp}) exceeds the maximum allowed (${item.maxHandicap}).`,
          };
        }
      }

      // Capacity / Waitlist gate
      const maxPlayers = item.maxPlayers != null ? Number(item.maxPlayers) : null;
      const fieldCount = item._count?.registrations != null ? Number(item._count.registrations) : 0;
      if (maxPlayers && maxPlayers > 0 && fieldCount >= maxPlayers) {
        if (item.enableWaitlist) {
          return { eligible: true, isWaitlist: true, buttonLabel: 'Join Waitlist' };
        }
        return {
          eligible: false,
          buttonLabel: 'Tournament Full',
          reason: 'This tournament has reached maximum player capacity.',
        };
      }

      return { eligible: true, buttonLabel: 'Register Now' };
    };

    const mapped = items.map((item: any) => ({
      ...item,
      name: toTitleCase(item.name),
      bannerUrl:
        typeof item.bannerUrl === 'string' && item.bannerUrl.startsWith('data:image/')
          ? `/api/tournaments/${item.id}/banner`
          : item.bannerUrl,
      ...(item.club
        ? {
            club: {
              ...item.club,
              logo:
                typeof item.club.logo === 'string' && item.club.logo.startsWith('data:image/')
                  ? `/api/coaching/clubs/${item.club.id}/logo`
                  : item.club.logo,
            },
          }
        : {}),
      ...(item.course
        ? {
            course: {
              ...item.course,
              coverImage: buildCourseLogoUrl(
                item.course.id,
                item.course.coverImage,
                item.course.updatedAt,
              ),
            },
          }
        : {}),
      ...(viewer
        ? {
            viewerRegistration: viewerRegByTournament.get(item.id) ?? null,
            viewerEligibility: computeViewerEligibility(item),
          }
        : {}),
    }));

    if (cacheKey) {
      if (this.publicListCache.size > 100) this.publicListCache.clear();
      this.publicListCache.set(cacheKey, {
        data: mapped,
        expiresAt: Date.now() + 20_000,
      });
    }

    return mapped;
  }

  async findAllPaged(query: {
    clubId?: string;
    status?: string;
    search?: string;
    skip?: number;
    take?: number;
    publicOnly?: boolean;
    viewerUserId?: string;
    includeDeleted?: 'true' | 'only';
  }) {
    const clubId = query.clubId ?? '';
    const status = query.status ?? '';
    const search = query.search ?? '';
    const skip = query.skip ?? '';
    const takeParam = query.take ?? '';
    const cacheKey = `tournaments:list:${clubId}:${status}:${search}:${skip}:${takeParam}:${query.includeDeleted ?? 'active'}`;

    const where: any = {};
    if (query.includeDeleted === 'only') {
      where.deletedAt = { not: null };
    } else if (query.includeDeleted !== 'true') {
      where.deletedAt = null;
    }
    const andConditions: any[] = [];
    if (query.clubId) where.clubId = query.clubId;
    if (query.status) where.status = query.status;
    if (query.publicOnly) {
      if (!query.viewerUserId) {
        andConditions.push({ visibility: TournamentVisibility.PUBLIC });
      } else {
        andConditions.push({
          OR: [
            { visibility: TournamentVisibility.PUBLIC },
            { registrations: { some: { userId: query.viewerUserId } } },
          ],
        });
      }
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      const tokens = q.split(/[\s-]+/).filter(Boolean);

      if (tokens.length > 0) {
        for (const token of tokens) {
          andConditions.push({
            OR: [
              { name: { contains: token, mode: 'insensitive' } },
              { club: { name: { contains: token, mode: 'insensitive' } } },
              { venue: { contains: token, mode: 'insensitive' } },
            ],
          });
        }
      }
    }
    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const limit = query.take ? +query.take : 10;
    const take = Math.min(limit, MAX_PAGE_SIZE);

    const [items, total] = await Promise.all([
      this.prisma.tournament.findMany({
        where,
        skip: query.skip ? +query.skip : 0,
        take,
        select: {
          id: true,
          name: true,
          startDate: true,
          endDate: true,
          status: true,
          entryFee: true,
          currency: true,
          maxPlayers: true,
          playerTypes: true,
          isFeatured: true,
          club: { select: { id: true, name: true, logo: true } },
          course: { select: { id: true, name: true, coverImage: true } },
          visibility: true,
          lockedGroupingsDays: true,
          startType: true,
          teeStartTime: true,
          teeIntervalMinutes: true,
          maxPlayersPerGroup: true,
          autoGrouping: true,
          createdAt: true,
          deletedAt: true,
          _count: {
            select: {
              registrations: {
                where: { status: { in: ['APPROVED', 'PENDING'] } },
              },
              groups: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.tournament.count({ where }),
    ]);

    const result = {
      items: items.map((item: any) => ({
        ...item,
        name: toTitleCase(item.name),
      })),
      total,
    };

    return result;
  }

  async autoUpdateStatuses() {
    return this.withLock('auto-update-statuses', async () => {
      const now = new Date();
      now.setHours(0, 0, 0, 0);

      // 1. Transition to COMPLETED
      await this.prisma.tournament.updateMany({
        where: {
          deletedAt: null,
          status: 'ONGOING',
          endDate: { lt: now },
        },
        data: { status: 'COMPLETED' },
      });

      // 2. Transition to ONGOING
      await this.prisma.tournament.updateMany({
        where: {
          deletedAt: null,
          status: 'REGISTRATION_OPEN',
          startDate: { lte: now },
          OR: [{ endDate: { gte: now } }, { endDate: null }],
        },
        data: { status: 'ONGOING' },
      });

      // 3. Transition to REGISTRATION_OPEN
      await this.prisma.tournament.updateMany({
        where: {
          deletedAt: null,
          status: 'DRAFT',
          startDate: { gt: now },
        },
        data: { status: 'REGISTRATION_OPEN', publishImmediately: true },
      });

      // 4. Send Emails for COMPLETED tournaments
      const completedToEmail = await this.prisma.tournament.findMany({
        where: {
          deletedAt: null,
          status: 'COMPLETED',
          emailLogs: { none: { emailType: 'COMPLETED' } },
        },
        select: { id: true, name: true, club: { select: { name: true } } },
      });
      for (const t of completedToEmail) {
        await this.sendTournamentCompletedEmails(t.id, t.name, t.club?.name);
      }

      // 5. Send Emails for ONGOING (STARTED) tournaments
      const startedToEmail = await this.prisma.tournament.findMany({
        where: {
          deletedAt: null,
          status: 'ONGOING',
          emailLogs: { none: { emailType: 'STARTED' } },
        },
        select: { id: true, name: true, club: { select: { name: true } } },
      });
      for (const t of startedToEmail) {
        await this.sendTournamentStartedEmails(t.id, t.name, t.club?.name);
      }
    });
  }

  async findOne(id: string) {
    try {
      const tournament = await this.prisma.tournament.findUnique({
        where: { id },
        include: {
          club: true,
          course: {
            include: {
              holes: { orderBy: { number: 'asc' } },
              teeBoxes: { orderBy: [{ gender: 'asc' }, { yardage: 'desc' }] },
            },
          },
          _count: {
            select: {
              registrations: {
                where: { status: { in: ['APPROVED', 'PENDING'] } },
              },
              groups: true,
            },
          },
        },
      });

      if (!tournament || tournament.deletedAt) {
        throw new NotFoundException('Tournament not found');
      }

      return {
        ...tournament,
        name: toTitleCase(tournament.name),
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      console.error(
        `[TournamentsService.findOne] Error fetching tournament ${id}:`,
        error,
      );
      throw error;
    }
  }

  async update(
    id: string,
    dto: UpdateTournamentDto,
    actorOrRole?: UserRole | TournamentActor,
  ) {
    const actor = this.normalizeActor(actorOrRole);
    this.assertManageRole(actor);
    // Manually map fields to ensure we don't pass unexpected fields to Prisma
    // and to handle date conversions safely.
    const data: any = {};

    if (dto.name !== undefined) data.name = toTitleCase(dto.name);
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.bannerUrl !== undefined)
      data.bannerUrl = dto.bannerUrl
        ? await this.offloadBanner(dto.bannerUrl, `tour_${id}`)
        : '/yellow-9-flag-realistic.png';
    if (dto.videoUrl !== undefined) {
      data.videoUrl = dto.videoUrl ? String(dto.videoUrl).trim() || null : null;
    }
    if (dto.venue !== undefined) data.venue = dto.venue;
    if (dto.location !== undefined) data.location = dto.location;
    if (dto.clubId !== undefined) data.clubId = dto.clubId;
    if (dto.courseId !== undefined) data.courseId = dto.courseId;

    if (dto.startDate !== undefined) data.startDate = new Date(dto.startDate);
    if (dto.endDate !== undefined)
      data.endDate = dto.endDate ? new Date(dto.endDate) : null;
    if (dto.registrationOpenAt !== undefined)
      data.registrationOpenAt = dto.registrationOpenAt
        ? new Date(dto.registrationOpenAt)
        : null;
    if (dto.registrationCloseAt !== undefined)
      data.registrationCloseAt = dto.registrationCloseAt
        ? new Date(dto.registrationCloseAt)
        : null;

    if (dto.format !== undefined) data.format = dto.format;
    if (dto.scoringType !== undefined) data.scoringType = dto.scoringType;
    if (dto.holes !== undefined) data.holes = dto.holes;

    if (dto.allowRegisteredPlayers !== undefined)
      data.allowRegisteredPlayers = dto.allowRegisteredPlayers;
    if (dto.allowGuests !== undefined) data.allowGuests = dto.allowGuests;
    if (dto.allowExternalPlayers !== undefined)
      data.allowExternalPlayers = dto.allowExternalPlayers;
    if (dto.hasHandicapRestriction !== undefined)
      data.hasHandicapRestriction = dto.hasHandicapRestriction;
    if (dto.minHandicap !== undefined) data.minHandicap = dto.minHandicap;
    if (dto.maxHandicap !== undefined) data.maxHandicap = dto.maxHandicap;
    if (dto.playerTypes !== undefined) data.playerTypes = dto.playerTypes;
    if (dto.genderRestriction !== undefined)
      data.genderRestriction = dto.genderRestriction;

    if (dto.maxPlayers !== undefined) data.maxPlayers = dto.maxPlayers;
    if (dto.maxPlayersPerGroup !== undefined)
      data.maxPlayersPerGroup = dto.maxPlayersPerGroup;
    if (dto.enableWaitlist !== undefined)
      data.enableWaitlist = dto.enableWaitlist;

    if (dto.enableCut !== undefined) data.enableCut = dto.enableCut;
    if (dto.cutAfterRound !== undefined) data.cutAfterRound = dto.cutAfterRound;
    if (dto.cutLine !== undefined) data.cutLine = dto.cutLine;
    if (dto.divisionCutLines !== undefined)
      data.divisionCutLines = dto.divisionCutLines;

    if (dto.requiresPayment !== undefined) {
      data.requiresPayment = dto.requiresPayment;
    } else if (dto.entryFee !== undefined) {
      data.requiresPayment = Number(dto.entryFee) > 0;
    }
    if (dto.entryFee !== undefined) data.entryFee = dto.entryFee;
    if (dto.currency !== undefined) data.currency = dto.currency;
    if (dto.paymentDeadline !== undefined)
      data.paymentDeadline = dto.paymentDeadline
        ? new Date(dto.paymentDeadline)
        : null;
    if (dto.isRefundable !== undefined) data.isRefundable = false;

    if (dto.divisions !== undefined) data.divisions = dto.divisions;
    if (dto.divisionTeeMap !== undefined)
      data.divisionTeeMap = dto.divisionTeeMap;
    if (dto.strictProOnly !== undefined)
      data.strictProOnly = Boolean(dto.strictProOnly);

    if (dto.autoGrouping !== undefined) data.autoGrouping = dto.autoGrouping;
    if (dto.startType !== undefined) data.startType = dto.startType;
    if (dto.teeStartTime !== undefined) data.teeStartTime = dto.teeStartTime;
    if (dto.teeIntervalMinutes !== undefined)
      data.teeIntervalMinutes = dto.teeIntervalMinutes;

    if (dto.publishImmediately !== undefined)
      data.publishImmediately = dto.publishImmediately;
    if (dto.visibility !== undefined) data.visibility = dto.visibility;
    // isFeatured tournament ad feature removed
    if (dto.status !== undefined) {
      if (['ONGOING', 'COMPLETED'].includes(dto.status)) {
        throw new ConflictException(
          `Tournament status cannot be manually set to ${dto.status}. Status is auto-calculated based on dates.`,
        );
      }
      data.status = dto.status;
    }
    if (dto.lockedGroupingsDays !== undefined)
      data.lockedGroupingsDays = dto.lockedGroupingsDays;
    if (dto.sponsors !== undefined) data.sponsors = dto.sponsors;
    if (dto.tvSponsorSettings !== undefined)
      data.tvSponsorSettings = dto.tvSponsorSettings;

    const existing = await this.prisma.tournament.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('Tournament not found');
    }

    this.assertTournamentTenantAccess(existing.clubId, actor);

    // Enforce Pro-Only rule on update: scratch Gross scoring, no handicap restrictions
    const effectiveDivs =
      dto.divisions !== undefined
        ? dto.divisions
        : Array.isArray((existing as any).divisions)
          ? ((existing as any).divisions as string[])
          : [];
    if (
      Array.isArray(effectiveDivs) &&
      effectiveDivs.length > 0 &&
      effectiveDivs.every((d) => /pro/i.test(String(d)))
    ) {
      data.scoringType = 'GROSS';
      data.hasHandicapRestriction = false;
      data.minHandicap = null;
      data.maxHandicap = null;
    }

    // ── Post-Registration & Post-Groupings Integrity Locks (Rules 1–7) ──
    const [activeRegistrationsCount, groupsCount] = await Promise.all([
      this.prisma.registration.count({
        where: {
          tournamentId: id,
          status: { not: 'REJECTED' },
        },
      }),
      this.prisma.group.count({
        where: { tournamentId: id },
      }),
    ]);

    if (activeRegistrationsCount > 0) {
      // 1. Published Divisions cannot be deselected (adding new divisions is allowed)
      if (dto.divisions !== undefined) {
        const existingDivs = Array.isArray(existing.divisions)
          ? existing.divisions.map((d) => String(d).trim()).filter(Boolean)
          : [];
        const incomingSet = new Set(
          (Array.isArray(dto.divisions) ? dto.divisions : []).map((d) =>
            String(d).trim().toLowerCase(),
          ),
        );
        const removedDivs = existingDivs.filter(
          (d) => !incomingSet.has(d.toLowerCase()),
        );
        if (removedDivs.length > 0) {
          throw new BadRequestException(
            `Cannot remove published division(s) (${removedDivs.join(', ')}) because ${activeRegistrationsCount} player(s) have already registered. You can still add new divisions.`,
          );
        }
      }

      // 2. Pro Tour Entry Eligibility (strictProOnly) cannot be changed once players have registered
      if (
        dto.strictProOnly !== undefined &&
        Boolean(dto.strictProOnly) !== Boolean((existing as any).strictProOnly)
      ) {
        throw new BadRequestException(
          `Pro Tour entry eligibility cannot be changed once ${activeRegistrationsCount} player(s) have already registered.`,
        );
      }

      // 3. Entry Fee, Currency & Payment Requirement cannot be changed once players have registered
      if (
        dto.entryFee !== undefined &&
        Number(dto.entryFee) !== Number(existing.entryFee ?? 0)
      ) {
        throw new BadRequestException(
          `Entry fee cannot be modified once ${activeRegistrationsCount} player(s) have already registered.`,
        );
      }
      if (
        dto.currency !== undefined &&
        String(dto.currency).toUpperCase() !==
          String(existing.currency || 'NGN').toUpperCase()
      ) {
        throw new BadRequestException(
          `Tournament currency cannot be modified once ${activeRegistrationsCount} player(s) have already registered.`,
        );
      }
      if (
        dto.requiresPayment !== undefined &&
        Boolean(dto.requiresPayment) !== Boolean(existing.requiresPayment)
      ) {
        throw new BadRequestException(
          `Payment requirement cannot be changed once ${activeRegistrationsCount} player(s) have already registered.`,
        );
      }

      // 4. Max Players cannot be lowered below active registered player count
      if (
        dto.maxPlayers !== undefined &&
        dto.maxPlayers !== null &&
        Number(dto.maxPlayers) > 0 &&
        Number(dto.maxPlayers) < activeRegistrationsCount
      ) {
        throw new BadRequestException(
          `Max total players (${dto.maxPlayers}) cannot be lower than the ${activeRegistrationsCount} player(s) already registered.`,
        );
      }

      // 5. Format, Scoring Type & Holes cannot be changed once players have registered
      if (dto.format !== undefined && dto.format !== existing.format) {
        throw new BadRequestException(
          `Tournament format cannot be changed once ${activeRegistrationsCount} player(s) have already registered.`,
        );
      }
      if (
        dto.scoringType !== undefined &&
        dto.scoringType !== existing.scoringType
      ) {
        throw new BadRequestException(
          `Scoring type cannot be changed once ${activeRegistrationsCount} player(s) have already registered.`,
        );
      }
      if (
        dto.holes !== undefined &&
        Number(dto.holes) !== Number(existing.holes)
      ) {
        throw new BadRequestException(
          `Holes per round cannot be changed once ${activeRegistrationsCount} player(s) have already registered.`,
        );
      }

      // 6. Eligibility Restrictions cannot be tightened once players have registered
      if (
        dto.genderRestriction !== undefined &&
        dto.genderRestriction !== existing.genderRestriction
      ) {
        throw new BadRequestException(
          `Gender restriction cannot be changed once ${activeRegistrationsCount} player(s) have already registered.`,
        );
      }
      if (
        !existing.hasHandicapRestriction &&
        dto.hasHandicapRestriction === true
      ) {
        throw new BadRequestException(
          `Handicap restrictions cannot be enabled once ${activeRegistrationsCount} player(s) have already registered.`,
        );
      }
      if (existing.hasHandicapRestriction) {
        if (
          dto.minHandicap !== undefined &&
          dto.minHandicap !== null &&
          existing.minHandicap !== null &&
          Number(dto.minHandicap) > Number(existing.minHandicap)
        ) {
          throw new BadRequestException(
            `Minimum handicap cannot be raised above ${existing.minHandicap} once players have registered.`,
          );
        }
        if (
          dto.maxHandicap !== undefined &&
          dto.maxHandicap !== null &&
          existing.maxHandicap !== null &&
          Number(dto.maxHandicap) < Number(existing.maxHandicap)
        ) {
          throw new BadRequestException(
            `Maximum handicap cannot be lowered below ${existing.maxHandicap} once players have registered.`,
          );
        }
      }
      if (
        (existing.allowRegisteredPlayers &&
          dto.allowRegisteredPlayers === false) ||
        (existing.allowGuests && dto.allowGuests === false) ||
        (existing.allowExternalPlayers && dto.allowExternalPlayers === false)
      ) {
        throw new BadRequestException(
          `Allowed player categories cannot be disabled once ${activeRegistrationsCount} player(s) have already registered.`,
        );
      }
    }

    // 7. Start Type & Players Per Tee Flight cannot be changed once flights/groupings exist
    if (groupsCount > 0) {
      if (dto.startType !== undefined && dto.startType !== existing.startType) {
        throw new BadRequestException(
          `Start type cannot be changed because ${groupsCount} flight(s) have already been generated. Reset flights first to change start type.`,
        );
      }
      if (
        dto.maxPlayersPerGroup !== undefined &&
        Number(dto.maxPlayersPerGroup) !== Number(existing.maxPlayersPerGroup)
      ) {
        throw new BadRequestException(
          `Players per tee flight cannot be changed because ${groupsCount} flight(s) have already been generated. Reset flights first to change group size.`,
        );
      }
    }

    // Auto-sync divisionTeeMap whenever course, divisions, gender restriction, or explicit overrides change
    if (
      dto.courseId !== undefined ||
      dto.divisions !== undefined ||
      dto.genderRestriction !== undefined ||
      dto.divisionTeeMap !== undefined
    ) {
      const effectiveCourseId =
        dto.courseId !== undefined ? dto.courseId : existing.courseId;
      const effectiveDivisions =
        dto.divisions !== undefined ? dto.divisions : existing.divisions || [];
      const effectiveGender =
        dto.genderRestriction !== undefined
          ? dto.genderRestriction
          : existing.genderRestriction;
      const baseMap =
        dto.divisionTeeMap !== undefined
          ? dto.divisionTeeMap
          : dto.courseId !== undefined && dto.courseId !== existing.courseId
            ? null
            : ((existing as any).divisionTeeMap as Record<string, string> | null);

      if (effectiveCourseId && effectiveDivisions.length > 0) {
        const courseTees = await this.prisma.teeBox.findMany({
          where: { courseId: effectiveCourseId },
        });
        data.divisionTeeMap = buildAutoDivisionTeeMap(
          effectiveDivisions,
          courseTees,
          effectiveGender,
          baseMap,
        );
      }
    }

    // Role-based permissions: Super Admin can override post-start locks and unlock previously locked days
    const isSuperAdmin = actor?.role === UserRole.SUPER_ADMIN;

    // Organizers cannot remove, disable, or modify platform-locked TV sponsors
    if (!isSuperAdmin && dto.sponsors !== undefined) {
      const existingSponsors = Array.isArray(existing.sponsors)
        ? (existing.sponsors as any[])
        : [];
      const incomingSponsors = Array.isArray(dto.sponsors)
        ? (dto.sponsors as any[])
        : [];
      const lockedExisting = existingSponsors.filter(
        (s) => s && s.lockedByPlatform === true,
      );
      for (const locked of lockedExisting) {
        const match = incomingSponsors.find((s) => s && s.id === locked.id);
        if (
          !match ||
          match.isActive === false ||
          match.name !== locked.name ||
          match.tier !== locked.tier ||
          match.logoUrl !== locked.logoUrl ||
          match.tagline !== locked.tagline ||
          match.lockedByPlatform !== true
        ) {
          throw new ForbiddenException(
            'Platform-locked sponsors can only be modified or removed by a Super Administrator.',
          );
        }
      }
      // Prevent organizers from marking their own sponsors as platform-locked
      const lockedIds = new Set(lockedExisting.map((s) => s.id));
      data.sponsors = incomingSponsors.map((s) =>
        s && !lockedIds.has(s.id) ? { ...s, lockedByPlatform: false } : s,
      );
    }

    // Organizers can only cancel a tournament if it has 0 registered players and is not already completed/cancelled
    let isAllowedOrganizerCancel = false;
    if (!isSuperAdmin && dto.status === TournamentStatus.CANCELLED) {
      if (
        existing.status === TournamentStatus.COMPLETED ||
        existing.status === TournamentStatus.CANCELLED
      ) {
        throw new ForbiddenException(
          'Completed or already cancelled tournaments cannot be cancelled.',
        );
      }
      const totalRegistrations = await this.prisma.registration.count({
        where: { tournamentId: id },
      });
      if (totalRegistrations > 0) {
        throw new ForbiddenException(
          'Tournaments with registered players can only be cancelled by a Super Administrator.',
        );
      }
      isAllowedOrganizerCancel = true;
    }

    // Organizers cannot unlock a day once it has been locked
    if (!isSuperAdmin && dto.lockedGroupingsDays !== undefined) {
      const existingLocked = Array.isArray(existing.lockedGroupingsDays)
        ? existing.lockedGroupingsDays
        : [];
      const nextLockedSet = new Set(dto.lockedGroupingsDays);
      const isRemovingLockedDay = existingLocked.some(
        (day) => !nextLockedSet.has(day),
      );
      if (isRemovingLockedDay) {
        throw new ForbiddenException(
          'Only a Super Administrator can unlock a previously locked tournament day.',
        );
      }
    }

    // Once a tournament has started, lock general settings for Organizers (only allow Start Tee Times, day-lock, and TV sponsor updates).
    // Super Administrators retain full override access to edit tournament settings after start.
    const hasTournamentStarted =
      existing.status === TournamentStatus.ONGOING ||
      existing.status === TournamentStatus.COMPLETED ||
      (existing.startDate != null &&
        new Date(existing.startDate).setHours(0, 0, 0, 0) <=
          new Date().setHours(0, 0, 0, 0));

    if (hasTournamentStarted && !isSuperAdmin) {
      const allowedKeys = new Set([
        'autoGrouping',
        'startType',
        'teeStartTime',
        'teeIntervalMinutes',
        'lockedGroupingsDays',
        'sponsors',
        'tvSponsorSettings',
        ...(isAllowedOrganizerCancel ? ['status'] : []),
      ]);
      for (const key of Object.keys(data)) {
        if (!allowedKeys.has(key)) {
          delete data[key];
        }
      }
    }

    // Role-based restrictions: Location and host venue can only be modified by SUPER_ADMIN on an already created tournament
    if (!isSuperAdmin) {
      const isAttemptingVenueChange =
        dto.venue !== undefined && dto.venue !== existing.venue;
      const isAttemptingLocationChange =
        dto.location !== undefined && dto.location !== existing.location;
      const isAttemptingCourseChange =
        dto.courseId !== undefined && dto.courseId !== existing.courseId;
      const isAttemptingClubChange =
        dto.clubId !== undefined && dto.clubId !== existing.clubId;

      if (
        isAttemptingVenueChange ||
        isAttemptingLocationChange ||
        isAttemptingCourseChange ||
        isAttemptingClubChange
      ) {
        throw new ForbiddenException(
          'Location and host venue can only be modified by a Super Administrator on an already created tournament.',
        );
      }

      // Safeguard: Ensure organizers cannot mutate courseId, venue, location, or clubId on update
      delete data.venue;
      delete data.location;
      delete data.courseId;
      delete data.clubId;
    }

    if (dto.name && dto.name.trim() !== existing.name) {
      const duplicate = await this.prisma.tournament.findFirst({
        where: {
          name: { equals: dto.name.trim(), mode: 'insensitive' },
          deletedAt: null,
          id: { not: id },
        },
      });
      if (duplicate) {
        throw new ConflictException(
          'A tournament with this name already exists. Please choose a unique name.',
        );
      }
    }

    // Never allow an already-published/active tournament to be demoted back to DRAFT on edit
    if (existing.status !== 'DRAFT' && dto.status === 'DRAFT') {
      delete data.status;
      if (data.publishImmediately === false) {
        delete data.publishImmediately;
      }
    }

    // Dynamic Status Recalculation based on dates
    let intendedStatus =
      data.status !== undefined ? data.status : existing.status;

    if (dto.publishImmediately && intendedStatus === 'DRAFT') {
      intendedStatus = 'REGISTRATION_OPEN';
    }

    if (!['DRAFT', 'CANCELLED'].includes(intendedStatus)) {
      const targetStartDate = data.startDate || existing.startDate;
      const targetEndDate =
        data.endDate !== undefined ? data.endDate : existing.endDate;

      // Use strictly UTC dates for comparison to avoid timezone drift
      const today = new Date();
      const todayUTC = new Date(
        Date.UTC(
          today.getUTCFullYear(),
          today.getUTCMonth(),
          today.getUTCDate(),
        ),
      );
      const startUTC = new Date(
        Date.UTC(
          targetStartDate.getUTCFullYear(),
          targetStartDate.getUTCMonth(),
          targetStartDate.getUTCDate(),
        ),
      );
      const endUTC = targetEndDate
        ? new Date(
          Date.UTC(
            targetEndDate.getUTCFullYear(),
            targetEndDate.getUTCMonth(),
            targetEndDate.getUTCDate(),
          ),
        )
        : null;

      if (endUTC && endUTC.getTime() < todayUTC.getTime()) {
        data.status = 'COMPLETED';
      } else if (
        startUTC.getTime() <= todayUTC.getTime() &&
        (!endUTC || endUTC.getTime() >= todayUTC.getTime())
      ) {
        data.status = 'ONGOING';
      } else if (startUTC.getTime() > todayUTC.getTime()) {
        data.status = 'REGISTRATION_OPEN';
      }
    }

    const changedFields: string[] = [];
    if (data.name !== undefined && data.name !== existing.name)
      changedFields.push(`<strong>Tournament Name:</strong> ${data.name}`);
    if (
      data.startDate !== undefined &&
      existing.startDate &&
      data.startDate.getTime() !== existing.startDate.getTime()
    )
      changedFields.push(
        `<strong>Start Date:</strong> ${data.startDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`,
      );
    if (
      data.endDate !== undefined &&
      (data.endDate?.getTime() || 0) !== (existing.endDate?.getTime() || 0)
    )
      changedFields.push(
        `<strong>End Date:</strong> ${data.endDate ? data.endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'None'}`,
      );
    if (data.venue !== undefined && data.venue !== existing.venue)
      changedFields.push(`<strong>Location:</strong> ${data.venue}`);
    if (data.courseId !== undefined && data.courseId !== existing.courseId)
      changedFields.push(`<strong>Golf Course:</strong> Updated`);
    if (
      data.maxPlayers !== undefined &&
      data.maxPlayers !== existing.maxPlayers
    )
      changedFields.push(
        `<strong>Player Capacity:</strong> ${data.maxPlayers === null ? 'Unlimited' : data.maxPlayers}`,
      );
    if (
      data.entryFee !== undefined &&
      Number(data.entryFee ?? 0) !== Number(existing.entryFee ?? 0)
    )
      changedFields.push(
        `<strong>Entry Fee:</strong> ${data.entryFee === null ? 'Free' : data.entryFee}`,
      );
    if (data.format !== undefined && data.format !== existing.format)
      changedFields.push(`<strong>Format:</strong> ${data.format}`);
    if (
      data.scoringType !== undefined &&
      data.scoringType !== existing.scoringType
    )
      changedFields.push(`<strong>Scoring Type:</strong> ${data.scoringType}`);
    if (data.holes !== undefined && data.holes !== existing.holes)
      changedFields.push(`<strong>Holes Per Round:</strong> ${data.holes}`);
    if (
      data.teeStartTime !== undefined &&
      data.teeStartTime !== existing.teeStartTime
    )
      changedFields.push(
        `<strong>Tee Start Time:</strong> ${data.teeStartTime || 'None'}`,
      );
    if (
      data.description !== undefined &&
      data.description !== existing.description
    )
      changedFields.push(`<strong>Description:</strong> Updated`);

    let updateDetails = '';
    if (changedFields.length > 0) {
      updateDetails = `The tournament organizers have made updates to the following details:<br/><ul style="margin-top: 8px; margin-bottom: 0; padding-left: 20px;"><li>${changedFields.join('</li><li>')}</li></ul><br/>Please review these changes to ensure you are up to date.`;
    }

    try {
      const result = await this.prisma.tournament.update({
        where: { id },
        data,
        include: {
          club: true,
          course: true,
          _count: {
            select: {
              registrations: {
                where: { status: { in: ['APPROVED', 'PENDING'] } },
              },
              groups: true,
            },
          },
        },
      });
      await this.cacheService.invalidatePattern('tournaments:*');
      await this.cacheService.invalidatePattern(`tournament:${id}:*`);

      // Queue tournament update emails to all approved players
      if (changedFields.length > 0 && result.status !== 'DRAFT') {
        const approvedRegistrations = await this.prisma.registration.findMany({
          where: { tournamentId: id, status: 'APPROVED' },
          select: { user: { select: { email: true } } },
        });

        const jobs = approvedRegistrations
          .filter((reg) => reg.user?.email)
          .map((reg) => ({
            name: 'SEND_EMAIL',
            data: {
              template: 'TOURNAMENT_UPDATED',
              to: reg.user.email,
              data: {
                tournamentName: result.name,
                updateDetails,
                organizerName: result.club?.name,
              },
            },
          }));
        if (jobs.length > 0) {
          this.jobsService.queueEmailBulk(jobs).catch((err) => {
            console.error('Failed to queue TOURNAMENT_UPDATED emails:', err);
          });
        }
      }

      return result;
    } catch (error) {
      console.error(
        `[TournamentsService.update] Error updating tournament ${id}:`,
        error,
      );
      // Prisma error for record not found is P2025
      if (error.code === 'P2025') {
        throw new NotFoundException('Tournament not found');
      }
      throw error; // Let NestJS handle other errors (will return 500 but now it's logged)
    }
  }

  async remove(id: string, actor?: TournamentActor) {
    this.assertManageRole(actor);
    // Check tournament exists and is not already soft-deleted
    const tournament = await this.prisma.tournament.findUnique({
      where: { id },
    });
    if (!tournament || tournament.deletedAt) {
      throw new NotFoundException('Tournament not found');
    }
    this.assertTournamentTenantAccess(tournament.clubId, actor);

    if (actor?.role !== UserRole.SUPER_ADMIN) {
      const isCancelled = tournament.status === TournamentStatus.CANCELLED;
      if (!isCancelled) {
        const totalRegistrations = await this.prisma.registration.count({
          where: { tournamentId: id },
        });
        if (totalRegistrations > 0) {
          throw new ForbiddenException(
            'Organizers can only delete tournaments with 0 registered players or already Cancelled tournaments.',
          );
        }
      }
    }

    // Soft delete: stamp deletedAt so all registrations, scores, and payment records stay intact
    await this.prisma.tournament.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await this.cacheService.invalidatePattern('tournaments:*');
    await this.cacheService.invalidatePattern(`tournament:${id}:*`);

    return { id, deleted: true, softDeleted: true };
  }

  async restore(id: string, actor?: TournamentActor) {
    this.assertManageRole(actor);
    if (actor?.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only Super Administrators can restore a deleted tournament.',
      );
    }
    const tournament = await this.prisma.tournament.findFirst({
      where: { id, deletedAt: { not: null } },
    });
    if (!tournament) {
      throw new NotFoundException('Deleted tournament not found');
    }

    await this.prisma.tournament.update({
      where: { id },
      data: { deletedAt: null },
    });

    await this.cacheService.invalidatePattern('tournaments:*');
    await this.cacheService.invalidatePattern(`tournament:${id}:*`);

    return { id, restored: true };
  }

  async hardDelete(id: string, actor?: TournamentActor) {
    this.assertManageRole(actor);
    if (actor?.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only Super Administrators can permanently erase a tournament.',
      );
    }
    const tournament = await this.prisma.tournament.findFirst({
      where: { id, deletedAt: { not: null } },
    });
    if (!tournament) {
      throw new NotFoundException('Deleted tournament not found');
    }

    await this.prisma.$transaction(async (tx) => {
      const groups = await tx.group.findMany({
        where: { tournamentId: id },
        select: { id: true },
      });
      const groupIds = groups.map((g) => g.id);
      if (groupIds.length > 0) {
        await tx.score.deleteMany({ where: { groupId: { in: groupIds } } });
        await tx.groupPlayer.deleteMany({
          where: { groupId: { in: groupIds } },
        });
      }
      await tx.tournamentEmailLog.deleteMany({ where: { tournamentId: id } });
      await tx.registration.deleteMany({ where: { tournamentId: id } });
      await tx.group.deleteMany({ where: { tournamentId: id } });
      await tx.tournament.delete({ where: { id } });
    });

    await this.cacheService.invalidatePattern('tournaments:*');
    await this.cacheService.invalidatePattern(`tournament:${id}:*`);

    return { id, deleted: true, permanent: true };
  }

  /**
   * Daily at 9 AM: find tournaments starting in the next 24 hours and queue
   * a TOURNAMENT_REMINDER email for each approved registration.
   */
  async sendTournamentReminders() {
    return this.withLock('send-tournament-reminders', async () => {
      const now = new Date();
      const twentyFourHoursLater = new Date(
        now.getTime() + 24 * 60 * 60 * 1000,
      );

      const upcomingTournaments = await this.prisma.tournament.findMany({
        where: {
          deletedAt: null,
          startDate: {
            gte: now,
            lte: twentyFourHoursLater,
          },
          status: {
            in: ['REGISTRATION_OPEN', 'ONGOING'],
          },
          emailLogs: { none: { emailType: 'REMINDER' } },
        },
        select: {
          id: true,
          name: true,
          startDate: true,
          venue: true,
          club: { select: { name: true } },
          registrations: {
            where: { status: 'APPROVED' },
            select: {
              user: { select: { email: true } },
            },
          },
        },
      });

      for (const tournament of upcomingTournaments) {
        const existingLog = await this.prisma.tournamentEmailLog.findFirst({
          where: { tournamentId: tournament.id, emailType: 'REMINDER' },
        });
        if (existingLog) {
          continue;
        }

        const jobs = tournament.registrations
          .filter((reg) => reg.user?.email)
          .map((reg) => ({
            name: 'SEND_EMAIL',
            data: {
              template: 'TOURNAMENT_REMINDER',
              to: reg.user.email,
              data: {
                tournamentName: tournament.name,
                startDate: tournament.startDate,
                venue: tournament.venue || 'TBA',
                organizerName: tournament.club?.name,
                idempotencyKey: `tournament-email:${tournament.id}:REMINDER`,
              },
            },
          }));

        await this.prisma.tournamentEmailLog.create({
          data: {
            tournamentId: tournament.id,
            emailType: 'REMINDER',
            recipientCount: jobs.length,
          },
        });

        if (jobs.length > 0) {
          this.jobsService.queueEmailBulk(jobs).catch((err) => {
            console.error('Failed to queue REMINDER emails:', err);
          });
        }
      }
    });
  }

  private async sendTournamentStartedEmails(
    tournamentId: string,
    tournamentName: string,
    organizerName?: string,
  ) {
    const existingLog = await this.prisma.tournamentEmailLog.findFirst({
      where: { tournamentId, emailType: 'STARTED' },
    });
    if (existingLog) {
      return;
    }

    const regs = await this.prisma.registration.findMany({
      where: { tournamentId, status: 'APPROVED' },
      select: { user: { select: { email: true } } },
    });

    const jobs = regs
      .filter((reg) => reg.user?.email)
      .map((reg) => ({
        name: 'SEND_EMAIL',
        data: {
          template: 'TOURNAMENT_STARTED',
          to: reg.user.email,
          data: {
            tournamentName,
            organizerName,
            idempotencyKey: `tournament-email:${tournamentId}:STARTED`,
          },
        },
      }));

    await this.prisma.tournamentEmailLog.create({
      data: {
        tournamentId,
        emailType: 'STARTED',
        recipientCount: jobs.length,
      },
    });

    if (jobs.length > 0) {
      this.jobsService.queueEmailBulk(jobs).catch((err) => {
        console.error('Failed to queue tournamentStarted emails:', err);
      });
    }
  }

  private async sendTournamentCompletedEmails(
    tournamentId: string,
    tournamentName: string,
    organizerName?: string,
  ) {
    const existingLog = await this.prisma.tournamentEmailLog.findFirst({
      where: { tournamentId, emailType: 'COMPLETED' },
    });
    if (existingLog) {
      return;
    }

    const regs = await this.prisma.registration.findMany({
      where: { tournamentId, status: 'APPROVED' },
      select: { user: { select: { email: true } } },
    });

    const jobs = regs
      .filter((reg) => reg.user?.email)
      .map((reg) => ({
        name: 'SEND_EMAIL',
        data: {
          template: 'TOURNAMENT_COMPLETED',
          to: reg.user.email,
          data: {
            tournamentName,
            organizerName,
            idempotencyKey: `tournament-email:${tournamentId}:COMPLETED`,
          },
        },
      }));

    await this.prisma.tournamentEmailLog.create({
      data: {
        tournamentId,
        emailType: 'COMPLETED',
        recipientCount: jobs.length,
      },
    });

    if (jobs.length > 0) {
      this.jobsService.queueEmailBulk(jobs).catch((err) => {
        console.error('Failed to queue tournamentCompleted emails:', err);
      });
    }
  }

  private formatTeeTime(timeStr?: string | null): string {
    if (!timeStr) return 'TBA';
    const trimmed = timeStr.trim();

    // If it's an ISO timestamp string like 2026-08-18T08:20:00.000Z
    if (trimmed.includes('T')) {
      const d = new Date(trimmed);
      if (!isNaN(d.getTime())) {
        const hours = d.getUTCHours();
        const minutes = d.getUTCMinutes();
        const ampm = hours >= 12 ? 'PM' : 'AM';
        const h12 = hours % 12 || 12;
        const strHours = h12 < 10 ? `0${h12}` : `${h12}`;
        const strMinutes = minutes < 10 ? `0${minutes}` : `${minutes}`;
        return `${strHours}:${strMinutes} ${ampm}`;
      }
    }

    // If already formatted like "08:30 AM" or "8:30 PM"
    if (/^\d{1,2}:\d{2}\s*(AM|PM)$/i.test(trimmed)) {
      return trimmed;
    }

    // If 24-hour time string like "08:30" or "14:20:00"
    const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
    if (match) {
      let hours = parseInt(match[1], 10);
      const minutes = match[2];
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      const strHours = hours < 10 ? `0${hours}` : `${hours}`;
      return `${strHours}:${minutes} ${ampm}`;
    }

    return trimmed;
  }

  async publishGroupingsEmail(
    tournamentId: string,
    dto: any,
    actor?: TournamentActor,
  ) {
    this.assertManageRole(actor);
    const dayNumber = dto.day || 1;
    const lockKey = `publish-groupings-email:${tournamentId}:${dayNumber}`;
    const emailTypeKey = `TEE_TIME_DAY_${dayNumber}`;

    return this.withLock(lockKey, async () => {
      const tournament = await this.prisma.tournament.findUnique({
        where: { id: tournamentId },
        include: { club: true },
      });

      if (!tournament) throw new NotFoundException('Tournament not found');
      this.assertTournamentTenantAccess(tournament.clubId, actor);

      // Database idempotency check via TournamentEmailLog within 60-second window
      const recentLog = await this.prisma.tournamentEmailLog.findFirst({
        where: {
          tournamentId,
          emailType: emailTypeKey,
          sentAt: { gte: new Date(Date.now() - 60_000) },
        },
        orderBy: { sentAt: 'desc' },
      });

      if (recentLog) {
        return {
          success: true,
          message: 'Groupings publication emails queued',
        };
      }

      const startDate = tournament.startDate
        ? new Date(tournament.startDate)
        : null;
      let scheduledDateStr = '';
      if (startDate && !isNaN(startDate.getTime())) {
        const targetDate = new Date(startDate);
        targetDate.setDate(targetDate.getDate() + (dayNumber - 1));
        scheduledDateStr = targetDate.toLocaleDateString('en-GB', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }

      const jobs: any[] = [];
      for (const group of dto.groups || []) {
        const groupName = group.name || 'TBA';
        const teeTime = this.formatTeeTime(group.startTime);
        const roundName = `Day ${dayNumber}${scheduledDateStr ? ` (${scheduledDateStr})` : ''}`;

        const members = group.registrations || [];

        for (let i = 0; i < members.length; i++) {
          const player = members[i];
          if (!player.user?.email) continue;

          // Extract the names of all OTHER players in the group
          const groupMembers = members
            .filter((_: any, index: number) => index !== i)
            .map((m: any) =>
              `${m.user?.firstName || ''} ${m.user?.lastName || ''}`.trim(),
            )
            .filter(Boolean);

          jobs.push({
            name: 'SEND_EMAIL',
            data: {
              template: 'TEE_TIME_PUBLISHED',
              to: player.user.email,
              data: {
                tournamentName: tournament.name,
                roundName,
                date: scheduledDateStr,
                teeTime,
                groupName,
                groupMembers,
                organizerName: tournament.club?.name,
                startType: tournament.startType,
                idempotencyKey: `tee-time:${tournamentId}:day-${dayNumber}:${groupName}:${teeTime}`,
              },
            },
          });
        }
      }

      await this.prisma.tournamentEmailLog.create({
        data: {
          tournamentId,
          emailType: emailTypeKey,
          recipientCount: jobs.length,
        },
      });

      if (jobs.length > 0) {
        this.jobsService.queueEmailBulk(jobs).catch((err) => {
          console.error('Failed to queue tee time emails:', err);
        });
      }

      return {
        success: true,
        message: 'Groupings publication emails queued',
      };
    });
  }

  async publishGroupingsWhatsApp(
    tournamentId: string,
    dto: any,
    actor?: TournamentActor,
  ) {
    this.assertManageRole(actor);
    const dayNumber = dto.day || 1;
    const lockKey = `publish-groupings-whatsapp:${tournamentId}:${dayNumber}`;
    const logTypeKey = `WHATSAPP_DAY_${dayNumber}`;

    return this.withLock(lockKey, async () => {
      const tournament = await this.prisma.tournament.findUnique({
        where: { id: tournamentId },
        include: { club: true },
      });

      if (!tournament) throw new NotFoundException('Tournament not found');
      this.assertTournamentTenantAccess(tournament.clubId, actor);

      // Database idempotency check via TournamentEmailLog within 60-second window
      const recentLog = await this.prisma.tournamentEmailLog.findFirst({
        where: {
          tournamentId,
          emailType: logTypeKey,
          sentAt: { gte: new Date(Date.now() - 60_000) },
        },
        orderBy: { sentAt: 'desc' },
      });

      if (recentLog) {
        return {
          success: true,
          sentCount: recentLog.recipientCount,
          message:
            recentLog.recipientCount > 0
              ? `WhatsApp flight notifications dispatched to ${recentLog.recipientCount} players via Sendchamp.`
              : 'No players with valid phone numbers found to message.',
        };
      }

      const startDate = tournament.startDate
        ? new Date(tournament.startDate)
        : null;
      let scheduledDateStr = '';
      if (startDate && !isNaN(startDate.getTime())) {
        const targetDate = new Date(startDate);
        targetDate.setDate(targetDate.getDate() + (dayNumber - 1));
        scheduledDateStr = targetDate.toLocaleDateString('en-GB', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }

      const groups = dto.groups || [];
      let sentCount = 0;
      const errors: string[] = [];
      const notifiedPhones = new Set<string>();

      for (const group of groups) {
        const groupName = group.name || 'TBA';
        const teeTime = this.formatTeeTime(group.startTime);
        const roundName = `Day ${dayNumber}`;
        const members = group.registrations || [];

        for (let i = 0; i < members.length; i++) {
          const player = members[i];
          const phone = player.user?.phone?.trim();
          const firstName = player.user?.firstName || 'Player';

          if (!phone || notifiedPhones.has(phone)) continue;
          notifiedPhones.add(phone);

          const groupMembers = members
            .filter((_: any, index: number) => index !== i)
            .map((m: any) =>
              `${m.user?.firstName || ''} ${m.user?.lastName || ''}`.trim(),
            )
            .filter(Boolean);

          const partnersText =
            groupMembers.length > 0
              ? groupMembers.join(', ')
              : 'No other players assigned yet';

          const isShotgun = tournament.startType === 'SHOTGUN';
          const flightLabel = isShotgun ? 'Starting Hole' : 'Flight / Group';

          const dateLine = scheduledDateStr
            ? `\n• Date: *${scheduledDateStr}*`
            : '';

          const message = `⛳ *Openclub Golf Tee-Off Assignment*

Tournament: *${tournament.name}*
Schedule: *${roundName}${scheduledDateStr ? ` (${scheduledDateStr})` : ''}*

Hi *${firstName}*, your tournament grouping has been confirmed:${dateLine}
• ${flightLabel}: *${groupName}*
• Tee Time: *${teeTime}*
• Playing Partners: ${partnersText}

Please arrive at least 30 minutes before your tee time. Best of luck on the course!`;

          try {
            await this.sendchampService.sendWhatsApp(phone, message);
            sentCount++;
          } catch (err: any) {
            errors.push(`${firstName} (${phone}): ${err.message}`);
          }
        }
      }

      await this.prisma.tournamentEmailLog.create({
        data: {
          tournamentId,
          emailType: logTypeKey,
          recipientCount: sentCount,
        },
      });

      return {
        success: true,
        sentCount,
        errors: errors.length > 0 ? errors : undefined,
        message:
          sentCount > 0
            ? `WhatsApp flight notifications dispatched to ${sentCount} players via Sendchamp.`
            : 'No players with valid phone numbers found to message.',
      };
    });
  }

  /**
   * Server-side cutline calculation engine with official golf tie resolution.
   * Calculates standings, applies Top N and ties threshold, updates Registration.madeCut in Postgres,
   * dispatches player notification jobs, and records an immutable AuditLog entry.
   */
  private getPlayerGolfCategory(user?: {
    isPro?: boolean | null;
    classification?: string | null;
    handicap?: number | null;
  }): 'PRO' | 'CAT1' | 'CAT2' | 'CAT3' | 'CAT4' {
    if (user?.isPro || user?.classification === 'PROFESSIONAL') {
      return 'PRO';
    }
    const hcp = typeof user?.handicap === 'number' ? user.handicap : 0;
    if (hcp <= 5) return 'CAT1';
    if (hcp <= 12) return 'CAT2';
    if (hcp <= 20) return 'CAT3';
    return 'CAT4';
  }

  private matchesDivision(
    user?: {
      isPro?: boolean | null;
      classification?: string | null;
      handicap?: number | null;
      dob?: Date | string | null;
      role?: string | null;
    },
    division?: string,
  ): boolean {
    if (!division || division.toUpperCase() === 'ALL') return true;
    const div = division.trim().toLowerCase();
    const isPro = Boolean(
      user?.isPro || user?.classification === 'PROFESSIONAL',
    );
    if (div === 'pro tour' || div === 'professional' || div === 'professionals' || div === 'pro') {
      return isPro;
    }
    if (div === 'amateur' || div === 'amateurs') {
      return !isPro;
    }
    if (div === 'guest' || div === 'guests') {
      return String(user?.role || '').toUpperCase() === 'GUEST';
    }
    const calcAge = (dob?: Date | string | null): number | null => {
      if (!dob) return null;
      const b = new Date(dob);
      if (isNaN(b.getTime())) return null;
      const now = new Date();
      let age = now.getFullYear() - b.getFullYear();
      const m = now.getMonth() - b.getMonth();
      if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
      return age;
    };
    if (div === 'seniors' || div === 'senior') {
      const age = calcAge(user?.dob);
      return age !== null && age >= 55;
    }
    if (div === 'veteran' || div === 'veterans') {
      const age = calcAge(user?.dob);
      return age !== null && age >= 65;
    }
    if (div === 'juniors' || div === 'junior') {
      const age = calcAge(user?.dob);
      return age !== null && age < 18;
    }
    const catMatch = div.match(/^cat(?:egory)?\s*([1-4])$/i);
    if (catMatch) {
      return this.getPlayerGolfCategory(user) === `CAT${catMatch[1]}`;
    }
    return this.getPlayerGolfCategory(user).toLowerCase() === div;
  }

  async applyCut(
    tournamentId: string,
    actor?: TournamentActor,
    options?: {
      cuts?: Array<{ division: string; gender: string; cutLine: number }>;
      gender?: string;
      category?: string;
      cutLine?: number;
    },
  ) {
    this.assertManageRole(actor);
    return this.withLock(`apply-cut:${tournamentId}`, async () => {
      const tournament = await this.prisma.tournament.findUnique({
        where: { id: tournamentId },
        include: {
          course: {
            include: {
              holes: { select: { id: true, par: true } },
            },
          },
          registrations: {
            where: { status: 'APPROVED' },
            include: {
              user: true,
            },
          },
        },
      });

      if (!tournament || tournament.deletedAt) {
        throw new NotFoundException('Tournament not found');
      }
      this.assertTournamentTenantAccess(tournament.clubId, actor);

      // Multi-division & gender cut path
      if (Array.isArray(options?.cuts) && options.cuts.length > 0) {
        const validCuts = options.cuts
          .map((c) => ({
            division: String(c.division || '').trim(),
            gender: String(c.gender || 'ALL').trim().toUpperCase(),
            cutLine: Math.max(1, Math.floor(Number(c.cutLine) || 0)),
          }))
          .filter((c) => c.division && c.cutLine > 0);

        if (validCuts.length === 0) {
          throw new ConflictException(
            'Please select at least one valid division cut-off.',
          );
        }

        const existingMap: Record<string, number> =
          tournament.divisionCutLines &&
          typeof tournament.divisionCutLines === 'object' &&
          !Array.isArray(tournament.divisionCutLines)
            ? { ...(tournament.divisionCutLines as Record<string, number>) }
            : {};

        for (const c of validCuts) {
          existingMap[`${c.division}:${c.gender}`] = c.cutLine;
        }

        const cutRoundFilter =
          tournament.cutAfterRound && tournament.cutAfterRound > 0
            ? { day: { lte: tournament.cutAfterRound } }
            : {};
        const scores = await this.prisma.score.findMany({
          where: { group: { tournamentId, ...cutRoundFilter } },
        });

        const passedPlayers: { email: string; name: string }[] = [];
        const missedPlayers: { email: string; name: string }[] = [];
        const qualifiedIds: string[] = [];
        const missedIds: string[] = [];
        const bucketResults: Array<{
          division: string;
          gender: string;
          cutLine: number;
          thresholdValue: number;
          madeCutCount: number;
          missedCutCount: number;
        }> = [];

        for (const cutRule of validCuts) {
          const bucketRegs = tournament.registrations.filter((reg) => {
            if (cutRule.gender && cutRule.gender !== 'ALL') {
              const userGender = (reg.user.gender || 'MALE').toUpperCase();
              if (userGender !== cutRule.gender) return false;
            }
            return this.matchesDivision(reg.user, cutRule.division);
          });

          if (bucketRegs.length === 0) {
            bucketResults.push({
              division: cutRule.division,
              gender: cutRule.gender,
              cutLine: cutRule.cutLine,
              thresholdValue: 0,
              madeCutCount: 0,
              missedCutCount: 0,
            });
            continue;
          }

          if (cutRule.cutLine > bucketRegs.length) {
            const genderLabel =
              cutRule.gender && cutRule.gender !== 'ALL'
                ? ` (${cutRule.gender === 'FEMALE' ? 'Ladies' : 'Men'})`
                : '';
            throw new BadRequestException(
              `Cut-off (${cutRule.cutLine}) cannot exceed the ${bucketRegs.length} eligible players in ${cutRule.division}${genderLabel}.`,
            );
          }

          const bucketScores = bucketRegs.map((reg) => {
            const pScores = scores.filter((s) => s.userId === reg.userId);
            const hasScores = pScores.length > 0;
            const rawGross = pScores.reduce((sum, s) => sum + s.strokes, 0);
            const extraStrokes = reg.extraStrokes || 0;
            const gross = hasScores ? rawGross + extraStrokes : 0;
            const points = pScores.reduce((sum, s) => sum + (s.points || 0), 0);
            const playingHandicap = Math.round(reg.user.handicap || 0);
            const totalHandicap = Math.round(
              playingHandicap * (pScores.length / 18),
            );
            const net = hasScores ? gross - totalHandicap : 0;
            const scoreValue =
              tournament.format === 'STABLEFORD'
                ? points
                : tournament.scoringType === 'NET'
                  ? net
                  : gross;
            return {
              registrationId: reg.id,
              email: reg.user.email,
              name: `${reg.user.firstName || ''} ${reg.user.lastName || ''}`.trim(),
              scoreValue,
              hasScores,
            };
          });

          const scoredPlayers = bucketScores.filter((p) => p.hasScores);
          const unscoredPlayers = bucketScores.filter((p) => !p.hasScores);

          if (tournament.format === 'STABLEFORD') {
            scoredPlayers.sort((a, b) => b.scoreValue - a.scoreValue);
          } else {
            scoredPlayers.sort((a, b) => a.scoreValue - b.scoreValue);
          }

          const cutIdx =
            scoredPlayers.length > 0
              ? Math.min(cutRule.cutLine - 1, scoredPlayers.length - 1)
              : -1;
          const threshold = cutIdx >= 0 ? scoredPlayers[cutIdx].scoreValue : 0;
          let bucketMade = 0;
          let bucketMissed = 0;

          for (const player of scoredPlayers) {
            const madeCut =
              tournament.format === 'STABLEFORD'
                ? player.scoreValue >= threshold
                : player.scoreValue <= threshold;

            if (madeCut) {
              bucketMade++;
              qualifiedIds.push(player.registrationId);
              if (player.email) {
                passedPlayers.push({ email: player.email, name: player.name });
              }
            } else {
              bucketMissed++;
              missedIds.push(player.registrationId);
              if (player.email) {
                missedPlayers.push({ email: player.email, name: player.name });
              }
            }
          }

          // Unscored / no-show players always miss the cut and never take a Top-N slot
          for (const player of unscoredPlayers) {
            bucketMissed++;
            missedIds.push(player.registrationId);
            if (player.email) {
              missedPlayers.push({ email: player.email, name: player.name });
            }
          }

          bucketResults.push({
            division: cutRule.division,
            gender: cutRule.gender,
            cutLine: cutRule.cutLine,
            thresholdValue: threshold,
            madeCutCount: bucketMade,
            missedCutCount: bucketMissed,
          });
        }

        const totalUpdatedCutLine = validCuts.reduce(
          (sum, c) => sum + c.cutLine,
          0,
        );

        await this.prisma.$transaction(async (tx) => {
          await tx.tournament.update({
            where: { id: tournamentId },
            data: {
              divisionCutLines: existingMap,
              cutLine: totalUpdatedCutLine,
            },
          });

          if (qualifiedIds.length > 0) {
            await tx.registration.updateMany({
              where: { id: { in: qualifiedIds } },
              data: { madeCut: true },
            });
          }

          if (missedIds.length > 0) {
            await tx.registration.updateMany({
              where: { id: { in: missedIds } },
              data: { madeCut: false },
            });
            if (tournament.cutAfterRound != null) {
              await tx.groupPlayer.deleteMany({
                where: {
                  registrationId: { in: missedIds },
                  group: {
                    tournamentId,
                    day: { gt: tournament.cutAfterRound },
                  },
                },
              });
            }
          }

          await tx.auditLog.create({
            data: {
              action: 'APPLY_CUT',
              resource: 'Tournament',
              before: { tournamentId, status: 'PRE_CUT' },
              after: {
                tournamentId,
                divisionCutLines: existingMap,
                bucketResults,
                madeCutCount: qualifiedIds.length,
                missedCutCount: missedIds.length,
                appliedAt: new Date().toISOString(),
              },
            },
          });
        });

        const jobs: any[] = [];
        for (const player of passedPlayers) {
          jobs.push({
            name: 'SEND_EMAIL',
            data: {
              template: 'TOURNAMENT_CUT_PASSED',
              to: player.email,
              data: {
                tournamentName: tournament.name,
                playerName: player.name,
                idempotencyKey: `cut-result:${tournamentId}:${player.email}:PASSED`,
              },
            },
          });
        }
        for (const player of missedPlayers) {
          jobs.push({
            name: 'SEND_EMAIL',
            data: {
              template: 'TOURNAMENT_CUT_MISSED',
              to: player.email,
              data: {
                tournamentName: tournament.name,
                playerName: player.name,
                idempotencyKey: `cut-result:${tournamentId}:${player.email}:MISSED`,
              },
            },
          });
        }
        if (jobs.length > 0) {
          this.jobsService.queueEmailBulk(jobs).catch((err) => {
            console.error('Failed to queue cut emails:', err);
          });
        }

        return {
          success: true,
          tournamentId,
          cutLine: totalUpdatedCutLine,
          divisionCutLines: existingMap,
          bucketResults,
          madeCutCount: qualifiedIds.length,
          missedCutCount: missedIds.length,
          message: 'Per-division cut applied and saved successfully.',
        };
      }

      const savedCutMap =
        tournament.divisionCutLines &&
        typeof tournament.divisionCutLines === 'object' &&
        !Array.isArray(tournament.divisionCutLines)
          ? (tournament.divisionCutLines as Record<string, number>)
          : {};
      const withinStrokesLimit =
        typeof savedCutMap.__withinStrokesOfLead === 'number' &&
        savedCutMap.__withinStrokesOfLead > 0
          ? savedCutMap.__withinStrokesOfLead
          : null;
      const targetScoreToPar =
        typeof savedCutMap.__targetScoreToPar === 'number' &&
        Number.isFinite(savedCutMap.__targetScoreToPar)
          ? savedCutMap.__targetScoreToPar
          : null;
      const targetStablefordPoints =
        typeof savedCutMap.__targetStablefordPoints === 'number' &&
        savedCutMap.__targetStablefordPoints > 0
          ? savedCutMap.__targetStablefordPoints
          : null;
      const hasTargetScoreCut =
        tournament.format === 'STABLEFORD'
          ? targetStablefordPoints !== null
          : targetScoreToPar !== null;

      const effectiveCutLine =
        options?.cutLine && options.cutLine > 0
          ? options.cutLine
          : tournament.cutLine;
      const hasRankCut = Boolean(effectiveCutLine && effectiveCutLine > 0);
      if (
        !tournament.enableCut ||
        (!hasRankCut && withinStrokesLimit === null && !hasTargetScoreCut)
      ) {
        throw new ConflictException(
          'Tournament does not have a valid cut line or score cut rule configured.',
        );
      }

      const cutTarget = hasRankCut ? Math.max(1, Math.floor(effectiveCutLine!)) : 0; // Top N & ties advancing

      const targetGender = options?.gender?.toUpperCase();
      const targetCategory = options?.category?.toUpperCase();
      const eligibleRegistrations = tournament.registrations.filter((reg) => {
        if (targetGender && targetGender !== 'ALL') {
          const userGender = (reg.user.gender || '').toUpperCase();
          if (userGender !== targetGender) return false;
        }
        if (targetCategory && targetCategory !== 'ALL') {
          const playerCat = this.getPlayerGolfCategory(reg.user);
          if (playerCat !== targetCategory) return false;
        }
        return true;
      });

      if (eligibleRegistrations.length === 0) {
        return {
          success: true,
          message: 'No registered players found to evaluate for cut.',
          madeCutCount: 0,
          missedCutCount: 0,
        };
      }

      if (hasRankCut && cutTarget > eligibleRegistrations.length) {
        throw new BadRequestException(
          `Cut-off (${cutTarget}) cannot exceed the ${eligibleRegistrations.length} eligible players in this tournament.`,
        );
      }

      const cutRoundFilter =
        tournament.cutAfterRound && tournament.cutAfterRound > 0
          ? { day: { lte: tournament.cutAfterRound } }
          : {};
      const scores = await this.prisma.score.findMany({
        where: { group: { tournamentId, ...cutRoundFilter } },
      });

      const holeParMap = new Map<string, number>();
      for (const h of tournament.course?.holes ?? []) {
        holeParMap.set(h.id, h.par || 4);
      }

      // Compute player scores
      const playerScores = eligibleRegistrations.map((reg) => {
        const pScores = scores.filter((s) => s.userId === reg.userId);
        const hasScores = pScores.length > 0;
        const rawGross = pScores.reduce((sum, s) => sum + s.strokes, 0);
        const parPlayed = pScores.reduce(
          (sum, s) => sum + (holeParMap.get(s.holeId) ?? 4),
          0,
        );
        const extraStrokes = reg.extraStrokes || 0;
        const gross = hasScores ? rawGross + extraStrokes : 0;
        const points = pScores.reduce((sum, s) => sum + (s.points || 0), 0);
        const playingHandicap = Math.round(reg.user.handicap || 0);
        const totalHandicap = Math.round(
          playingHandicap * (pScores.length / 18),
        );
        const net = hasScores ? gross - totalHandicap : 0;

        const scoreValue =
          tournament.format === 'STABLEFORD'
            ? points
            : tournament.scoringType === 'NET'
              ? net
              : gross;
        const toPar = hasScores ? scoreValue - parPlayed : 0;
        return {
          registrationId: reg.id,
          currentMadeCut: reg.madeCut,
          userId: reg.userId,
          email: reg.user.email,
          name: `${reg.user.firstName || ''} ${reg.user.lastName || ''}`.trim(),
          category: this.getPlayerGolfCategory(reg.user),
          isPro: Boolean(
            reg.user.isPro || reg.user.classification === 'PROFESSIONAL',
          ),
          scoreValue,
          toPar,
          thru: pScores.length,
          hasScores,
        };
      });

      const scoredPlayers = playerScores.filter((p) => p.hasScores);
      const unscoredPlayers = playerScores.filter((p) => !p.hasScores);

      // Sort scored players: Stableford is descending (highest points wins), Stroke Play is ascending (lowest score wins)
      if (tournament.format === 'STABLEFORD') {
        scoredPlayers.sort((a, b) => b.scoreValue - a.scoreValue);
      } else {
        scoredPlayers.sort((a, b) => a.scoreValue - b.scoreValue);
      }

      const targetCount = cutTarget;
      const isStablefordFormat = tournament.format === 'STABLEFORD';

      const cutLineIndex =
        hasRankCut && scoredPlayers.length > 0
          ? Math.min(targetCount - 1, scoredPlayers.length - 1)
          : -1;
      const thresholdValue =
        cutLineIndex >= 0 ? scoredPlayers[cutLineIndex].scoreValue : 0;
      const leaderScore =
        scoredPlayers.length > 0 ? scoredPlayers[0].scoreValue : 0;

      const passedPlayers: { email: string; name: string }[] = [];
      const missedPlayers: { email: string; name: string }[] = [];
      const qualifiedIds: string[] = [];
      const missedIds: string[] = [];
      let anyCutChanged = false;

      for (const player of scoredPlayers) {
        const passesRankCut =
          hasRankCut &&
          (isStablefordFormat
            ? player.scoreValue >= thresholdValue
            : player.scoreValue <= thresholdValue);
        const passesLeadCut =
          withinStrokesLimit !== null &&
          (isStablefordFormat
            ? player.scoreValue >= leaderScore - withinStrokesLimit
            : player.scoreValue <= leaderScore + withinStrokesLimit);
        const passesTargetScoreCut =
          hasTargetScoreCut &&
          (isStablefordFormat
            ? player.scoreValue >= targetStablefordPoints!
            : player.toPar <= targetScoreToPar!);
        const madeCut = passesRankCut || passesLeadCut || passesTargetScoreCut;

        if (player.currentMadeCut !== madeCut) {
          anyCutChanged = true;
        }

        if (madeCut) {
          qualifiedIds.push(player.registrationId);
          if (player.email)
            passedPlayers.push({ email: player.email, name: player.name });
        } else {
          missedIds.push(player.registrationId);
          if (player.email)
            missedPlayers.push({ email: player.email, name: player.name });
        }
      }

      // Unscored / no-show players always miss the cut and never take a Top-N slot
      for (const player of unscoredPlayers) {
        if (player.currentMadeCut !== false) {
          anyCutChanged = true;
        }
        missedIds.push(player.registrationId);
        if (player.email)
          missedPlayers.push({ email: player.email, name: player.name });
      }

      // Database-backed idempotent short-circuit: if cut was already applied in PostgreSQL
      // and no player's madeCut status changed, return the cut result without writing duplicate AuditLog entries or sending duplicate emails.
      const existingCutAudit = await this.prisma.auditLog.findFirst({
        where: {
          action: 'APPLY_CUT',
          resource: 'Tournament',
          after: {
            path: ['tournamentId'],
            equals: tournamentId,
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      if (!anyCutChanged && existingCutAudit) {
        return {
          success: true,
          tournamentId,
          cutTarget,
          thresholdValue,
          madeCutCount: qualifiedIds.length,
          missedCutCount: missedIds.length,
          message: 'Cut applied successfully with official tie resolution.',
        };
      }

      // Atomic Database Updates
      await this.prisma.$transaction(async (tx) => {
        if (qualifiedIds.length > 0) {
          await tx.registration.updateMany({
            where: { id: { in: qualifiedIds } },
            data: { madeCut: true },
          });
        }

        if (missedIds.length > 0) {
          await tx.registration.updateMany({
            where: { id: { in: missedIds } },
            data: { madeCut: false },
          });
        }

        // Record Audit Log
        await tx.auditLog.create({
          data: {
            action: 'APPLY_CUT',
            resource: 'Tournament',
            before: { tournamentId, status: 'PRE_CUT' },
            after: {
              tournamentId,
              cutTarget,
              thresholdValue,
              madeCutCount: qualifiedIds.length,
              missedCutCount: missedIds.length,
              appliedAt: new Date().toISOString(),
            },
          },
        });
      });

      // Queue cut result emails
      const jobs: any[] = [];
      for (const player of passedPlayers) {
        jobs.push({
          name: 'SEND_EMAIL',
          data: {
            template: 'TOURNAMENT_CUT_PASSED',
            to: player.email,
            data: {
              tournamentName: tournament.name,
              playerName: player.name,
              idempotencyKey: `cut-result:${tournamentId}:${player.email}:PASSED`,
            },
          },
        });
      }

      for (const player of missedPlayers) {
        jobs.push({
          name: 'SEND_EMAIL',
          data: {
            template: 'TOURNAMENT_CUT_MISSED',
            to: player.email,
            data: {
              tournamentName: tournament.name,
              playerName: player.name,
              idempotencyKey: `cut-result:${tournamentId}:${player.email}:MISSED`,
            },
          },
        });
      }

      if (jobs.length > 0) {
        this.jobsService.queueEmailBulk(jobs).catch((err) => {
          console.error('Failed to queue cut emails:', err);
        });
      }

      return {
        success: true,
        tournamentId,
        cutTarget,
        thresholdValue,
        madeCutCount: qualifiedIds.length,
        missedCutCount: missedIds.length,
        message: 'Cut applied successfully with official tie resolution.',
      };
    });
  }

  async getGroupings(tournamentId: string, day: number) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { enableCut: true, cutAfterRound: true },
    });
    const isPostCutDay = Boolean(
      tournament?.enableCut &&
        tournament.cutAfterRound != null &&
        day > tournament.cutAfterRound,
    );

    const groups = await this.prisma.group.findMany({
      where: { tournamentId, day },
      include: {
        markerUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        scores: {
          select: {
            userId: true,
            hole: { select: { number: true } },
          },
        },
        players: {
          include: {
            registration: {
              include: { user: true },
            },
          },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    const assignedRegistrationIds = groups.flatMap((g) =>
      g.players.map((p) => p.registrationId),
    );

    const cutAlreadyApplied =
      isPostCutDay &&
      (await this.prisma.registration.count({
        where: { tournamentId, madeCut: { not: null } },
      })) > 0;

    const unassignedRegistrations = await this.prisma.registration.findMany({
      where: {
        tournamentId,
        status: 'APPROVED',
        paymentStatus: 'PAID',
        startingDay: { lte: day },
        ...(isPostCutDay
          ? cutAlreadyApplied
            ? { madeCut: true }
            : { OR: [{ madeCut: null }, { madeCut: true }] }
          : {}),
        id: {
          notIn:
            assignedRegistrationIds.length > 0
              ? assignedRegistrationIds
              : ['none'],
        },
      },
      include: { user: true },
    });

    return {
      groups: groups.map((g) => {
        const groupedAt = getTimestampFromUuidV7(g.id);
        const playerCount = g.players.length;
        const holeCounts = new Map<number, number>();
        let maxHoleNum = 0;
        for (const sc of g.scores || []) {
          const hn = sc.hole?.number ?? 0;
          if (hn > 0) {
            holeCounts.set(hn, (holeCounts.get(hn) || 0) + 1);
            if (hn > maxHoleNum) maxHoleNum = hn;
          }
        }
        const holesScoredCount =
          playerCount > 0
            ? Array.from(holeCounts.values()).filter((cnt) => cnt >= playerCount).length
            : holeCounts.size;
        const currentHole =
          holesScoredCount >= 18
            ? 18
            : Math.min(18, Math.max(1, maxHoleNum > 0 ? maxHoleNum : holesScoredCount + 1));
        const resolvedMarkerName =
          g.markerName ||
          (g.markerUser
            ? `${g.markerUser.firstName || ''} ${g.markerUser.lastName || ''}`.trim()
            : null);

        return {
          id: g.id,
          name: g.name,
          day: g.day,
          startTime: g.startTime ? g.startTime.toISOString() : null,
          createdAt: groupedAt,
          groupedAt: groupedAt,
          markerCode: g.markerCode || null,
          markerUserId: g.markerUserId || null,
          markerName: resolvedMarkerName,
          markerPhone: g.markerPhone || g.markerUser?.phone || null,
          markerStatus: g.markerStatus || 'UNASSIGNED',
          markerLastActiveAt: g.markerLastActiveAt ? g.markerLastActiveAt.toISOString() : null,
          markerAttestedAt: g.markerAttestedAt ? g.markerAttestedAt.toISOString() : null,
          holesScoredCount,
          currentHole,
          registrations: g.players.map((p) => ({
            id: p.registration.id,
            paymentStatus: p.registration.paymentStatus,
            playerType: p.registration.playerType,
            startingDay: p.registration.startingDay,
            user: {
              id: p.registration.user.id,
              email: p.registration.user.email,
              firstName: p.registration.user.firstName,
              lastName: p.registration.user.lastName,
              handicap: p.registration.user.handicap,
              classification: p.registration.user.classification,
              isPro: Boolean(p.registration.user.isPro || p.registration.user.classification === 'PROFESSIONAL'),
              profilePhoto: p.registration.user.profilePhoto,
              gender: p.registration.user.gender,
              dob: p.registration.user.dob,
            },
          })),
        };
      }),
      unassigned: unassignedRegistrations.map((r) => ({
        id: r.id,
        paymentStatus: r.paymentStatus,
        playerType: r.playerType,
        startingDay: r.startingDay,
        user: {
          id: r.user.id,
          email: r.user.email,
          firstName: r.user.firstName,
          lastName: r.user.lastName,
          handicap: r.user.handicap,
          classification: r.user.classification,
          isPro: Boolean(r.user.isPro || r.user.classification === 'PROFESSIONAL'),
          profilePhoto: r.user.profilePhoto,
          gender: r.user.gender,
          dob: r.user.dob,
        },
      })),
      rule: 'DATABASE',
    };
  }

  async clearGroupings(
    tournamentId: string,
    day: number,
    actor?: TournamentActor,
  ) {
    await this.assertTournamentOwnershipById(tournamentId, actor);
    return this.withLock(`groupings:${tournamentId}:${day}`, async () => {
      await this.prisma.group.deleteMany({
        where: { tournamentId, day },
      });
      this.leaderboardGateway?.broadcastGroupingsUpdate(tournamentId, day);
      return this.getGroupings(tournamentId, day);
    });
  }

  async updateGroupingTime(
    tournamentId: string,
    groupId: string,
    dto: { name?: string; startTime?: string; day: number },
    actor?: TournamentActor,
  ) {
    await this.assertTournamentOwnershipById(tournamentId, actor);
    return this.withLock(`groupings:${tournamentId}:${dto.day}`, async () => {
      const group = await this.prisma.group.findFirst({
        where: { id: groupId, tournamentId },
        select: { id: true },
      });
      if (!group) {
        throw new NotFoundException('Group not found in tournament');
      }
      await this.prisma.group.update({
        where: { id: groupId },
        data: {
          name: dto.name,
          startTime: dto.startTime ? new Date(dto.startTime) : null,
        },
      });
      this.leaderboardGateway?.broadcastGroupingsUpdate(tournamentId, dto.day);
      return this.getGroupings(tournamentId, dto.day);
    });
  }

  async movePlayerInGroupings(
    tournamentId: string,
    registrationId: string,
    targetGroupId: string | null,
    day: number,
    actor?: TournamentActor,
  ) {
    await this.assertTournamentOwnershipById(tournamentId, actor);
    return this.withLock(`groupings:${tournamentId}:${day}`, async () => {
      const registration = await this.prisma.registration.findFirst({
        where: { id: registrationId, tournamentId },
        select: { id: true },
      });
      if (!registration) {
        throw new NotFoundException('Registration not found in tournament');
      }
      if (targetGroupId) {
        const targetGroup = await this.prisma.group.findFirst({
          where: { id: targetGroupId, tournamentId },
          select: { id: true },
        });
        if (!targetGroup) {
          throw new NotFoundException('Target group not found in tournament');
        }
      }
      // Delete from current groups on this day
      await this.prisma.groupPlayer.deleteMany({
        where: {
          registrationId,
          group: {
            tournamentId,
            day,
          },
        },
      });

      // Insert into target group if provided
      if (targetGroupId) {
        await this.prisma.groupPlayer.create({
          data: {
            groupId: targetGroupId,
            registrationId,
          },
        });
      }
      this.leaderboardGateway?.broadcastGroupingsUpdate(tournamentId, day);
      return this.getGroupings(tournamentId, day);
    });
  }

  async generateGroupings(
    tournamentId: string,
    day: number,
    rule: string,
    actor?: TournamentActor,
    teeStartTime?: string,
    maxPlayersPerGroupOverride?: number,
    teeIntervalMinutesOverride?: number,
  ) {
    await this.assertTournamentOwnershipById(tournamentId, actor);
    return this.withLock(`groupings:${tournamentId}:${day}`, async () => {
      if (rule === 'MANUAL_EMPTY') {
        const currentGroups = await this.prisma.group.findMany({
          where: { tournamentId, day },
          include: { players: true },
          orderBy: { startTime: 'asc' },
        });
        if (
          currentGroups.length > 0 &&
          currentGroups.every((g) => g.players.length === 0)
        ) {
          return this.getGroupings(tournamentId, day);
        }
        await this.prisma.group.deleteMany({
          where: { tournamentId, day },
        });
      }

      const tournament = await this.prisma.tournament.findUnique({
        where: { id: tournamentId },
      });
      const isPostCutDay = Boolean(
        tournament?.enableCut &&
          tournament.cutAfterRound != null &&
          day > tournament.cutAfterRound,
      );

      const cutAlreadyApplied =
        isPostCutDay &&
        (await this.prisma.registration.count({
          where: { tournamentId, madeCut: { not: null } },
        })) > 0;

      if (isPostCutDay && !cutAlreadyApplied) {
        throw new BadRequestException(
          `Apply the Round ${tournament?.cutAfterRound} cut-off before creating Day ${day} flights.`,
        );
      }

      const unassigned = await this.prisma.registration.findMany({
        where: {
          tournamentId,
          status: 'APPROVED',
          paymentStatus: 'PAID',
          startingDay: { lte: day },
          ...(isPostCutDay
            ? cutAlreadyApplied
              ? { madeCut: true }
              : { OR: [{ madeCut: null }, { madeCut: true }] }
            : {}),
          groupings: {
            none: {
              group: { day },
            },
          },
        },
        include: { user: true },
      });

      if (unassigned.length === 0 && rule !== 'MANUAL_EMPTY') {
        return this.getGroupings(tournamentId, day);
      }

      const parsedMaxOverride = Number(maxPlayersPerGroupOverride);
      const maxPlayersPerGroup =
        Number.isFinite(parsedMaxOverride) && parsedMaxOverride >= 1 && parsedMaxOverride <= 5
          ? Math.round(parsedMaxOverride)
          : tournament?.maxPlayersPerGroup || 4;
      const parsedIntervalOverride = Number(teeIntervalMinutesOverride);
      const interval =
        Number.isFinite(parsedIntervalOverride) && parsedIntervalOverride >= 1 && parsedIntervalOverride <= 60
          ? Math.round(parsedIntervalOverride)
          : tournament?.teeIntervalMinutes || 10;
      const startType = tournament?.startType || 'TEE_TIMES';

      let existingGroups: any[] = [];
      if (rule !== 'MANUAL_EMPTY') {
        existingGroups = await this.prisma.group.findMany({
          where: { tournamentId, day },
          include: {
            players: {
              include: {
                registration: {
                  include: {
                    user: { select: { gender: true } },
                  },
                },
              },
            },
          },
          orderBy: { startTime: 'asc' },
        });
      }

      const getGenderBucket = (u?: { gender?: string | null }): 'FEMALE' | 'MALE' =>
        String(u?.gender || 'MALE').toUpperCase() === 'FEMALE' ? 'FEMALE' : 'MALE';

      const groupMatchesGender = (
        group: any,
        targetGender: 'FEMALE' | 'MALE',
      ): boolean => {
        if (!group.players || group.players.length === 0) return true;
        return group.players.every((gp: any) => {
          const g = gp.registration?.user?.gender ?? gp.user?.gender;
          return getGenderBucket({ gender: g }) === targetGender;
        });
      };

      const playerChunks: (typeof unassigned)[] = [];

      if (rule === 'CATEGORY_RANDOM') {
        const shuffleInPlace = <T,>(arr: T[]): T[] => {
          for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
          }
          return arr;
        };

        // Multi-day anti-repeat pairing history: count how many prior days each pair shared a flight
        const previousPairingCounts = new Map<string, Map<string, number>>();
        if (day > 1) {
          const priorGroups = await this.prisma.group.findMany({
            where: { tournamentId, day: { lt: day } },
            select: { players: { select: { registrationId: true } } },
          });
          for (const g of priorGroups) {
            const regIds = g.players.map((gp) => gp.registrationId);
            for (let i = 0; i < regIds.length; i++) {
              for (let j = i + 1; j < regIds.length; j++) {
                const a = regIds[i];
                const b = regIds[j];
                if (!previousPairingCounts.has(a)) {
                  previousPairingCounts.set(a, new Map());
                }
                if (!previousPairingCounts.has(b)) {
                  previousPairingCounts.set(b, new Map());
                }
                previousPairingCounts
                  .get(a)!
                  .set(b, (previousPairingCounts.get(a)!.get(b) ?? 0) + 1);
                previousPairingCounts
                  .get(b)!
                  .set(a, (previousPairingCounts.get(b)!.get(a) ?? 0) + 1);
              }
            }
          }
        }

        const pickBestForGroup = (
          pool: typeof unassigned,
          currentRegIds: string[],
        ) => {
          if (pool.length === 0) return null;
          if (currentRegIds.length === 0 || previousPairingCounts.size === 0) {
            return pool.shift()!;
          }
          let bestIdx = 0;
          let bestConflict = Number.POSITIVE_INFINITY;
          for (let i = 0; i < pool.length; i++) {
            const candidateId = pool[i].id;
            const history = previousPairingCounts.get(candidateId);
            let conflict = 0;
            if (history) {
              for (const existingId of currentRegIds) {
                conflict += history.get(existingId) ?? 0;
              }
            }
            if (conflict < bestConflict) {
              bestConflict = conflict;
              bestIdx = i;
              if (conflict === 0) break; // First zero-repeat candidate preserves shuffled randomness
            }
          }
          return pool.splice(bestIdx, 1)[0];
        };

        // Strictly separate Female and Male flights so Female golfers always play with Female golfers
        const genderPools: Array<{
          gender: 'FEMALE' | 'MALE';
          pool: typeof unassigned;
        }> = [
          {
            gender: 'FEMALE',
            pool: unassigned.filter((p) => getGenderBucket(p.user) === 'FEMALE'),
          },
          {
            gender: 'MALE',
            pool: unassigned.filter((p) => getGenderBucket(p.user) === 'MALE'),
          },
        ];

        for (const { gender, pool } of genderPools) {
          if (pool.length === 0) continue;

          // Unified category bucketing aligned with getPlayerGolfCategory (<= 5, <= 12, <= 20, > 20)
          const pros: typeof unassigned = [];
          const cat1: typeof unassigned = [];
          const cat2: typeof unassigned = [];
          const cat3: typeof unassigned = [];
          const cat4: typeof unassigned = [];

          for (const p of pool) {
            const isProReg =
              Boolean(p.playerType?.toUpperCase()?.includes('PRO')) ||
              this.getPlayerGolfCategory(p.user) === 'PRO';
            if (isProReg) {
              pros.push(p);
            } else {
              const cat = this.getPlayerGolfCategory(p.user);
              if (cat === 'CAT1') cat1.push(p);
              else if (cat === 'CAT2') cat2.push(p);
              else if (cat === 'CAT3') cat3.push(p);
              else cat4.push(p);
            }
          }

          shuffleInPlace(pros);
          shuffleInPlace(cat1);
          shuffleInPlace(cat2);
          shuffleInPlace(cat3);
          shuffleInPlace(cat4);

          // Step 1: Backfill open seats in existing same-gender (or empty) groups first
          for (const group of existingGroups) {
            if (!groupMatchesGender(group, gender)) continue;
            const openSlots = maxPlayersPerGroup - group.players.length;
            if (openSlots > 0) {
              const playersToBackfill: typeof unassigned = [];
              const currentRegIds: string[] = group.players.map(
                (gp: any) => gp.registrationId || gp.id,
              );
              for (let s = 0; s < openSlots; s++) {
                let nextPlayer: (typeof unassigned)[number] | null = null;
                if (cat1.length > 0) {
                  nextPlayer = pickBestForGroup(cat1, currentRegIds);
                } else if (cat2.length > 0) {
                  nextPlayer = pickBestForGroup(cat2, currentRegIds);
                } else if (cat3.length > 0) {
                  nextPlayer = pickBestForGroup(cat3, currentRegIds);
                } else if (cat4.length > 0) {
                  nextPlayer = pickBestForGroup(cat4, currentRegIds);
                } else if (pros.length > 0) {
                  nextPlayer = pickBestForGroup(pros, currentRegIds);
                }

                if (nextPlayer) {
                  playersToBackfill.push(nextPlayer);
                  currentRegIds.push(nextPlayer.id);
                }
              }
              if (playersToBackfill.length > 0) {
                await this.prisma.groupPlayer.createMany({
                  data: playersToBackfill.map((p) => ({
                    groupId: group.id,
                    registrationId: p.id,
                  })),
                });
                group.players.push(...playersToBackfill);
              }
            }
          }

          // Step 2: Chunk remaining Pro players into new same-gender groups (up to 3 Pros + 1 Cat 1)
          while (pros.length > 0) {
            const proGroup: typeof unassigned = [];
            const proGroupIds: string[] = [];
            for (let s = 0; s < Math.min(3, maxPlayersPerGroup) && pros.length > 0; s++) {
              const picked = pickBestForGroup(pros, proGroupIds);
              if (picked) {
                proGroup.push(picked);
                proGroupIds.push(picked.id);
              }
            }
            if (proGroup.length < maxPlayersPerGroup && cat1.length > 0) {
              const pickedCat1 = pickBestForGroup(cat1, proGroupIds);
              if (pickedCat1) {
                proGroup.push(pickedCat1);
                proGroupIds.push(pickedCat1.id);
              }
            }
            playerChunks.push(proGroup);
          }

          // Step 3: Chunk remaining Category 1, 2, 3, and 4 players across new same-gender groups
          const totalRemainingAmateurs =
            cat1.length + cat2.length + cat3.length + cat4.length;
          if (totalRemainingAmateurs > 0) {
            const numAmateurGroups = Math.max(
              1,
              Math.ceil(totalRemainingAmateurs / maxPlayersPerGroup),
            );
            const amateurGroups: (typeof unassigned)[] = Array.from(
              { length: numAmateurGroups },
              () => [],
            );

            // Round 1 (Seat 1): Place 1 Category 1 into each group
            let gIdx = 0;
            while (
              cat1.length > 0 &&
              amateurGroups.some((g) => g.length === 0)
            ) {
              amateurGroups[gIdx % numAmateurGroups].push(cat1.shift()!);
              gIdx++;
            }

            // Round 2 (Seat 2): Place 1 Category 2 into each group (avoiding repeat pairings)
            gIdx = 0;
            while (cat2.length > 0 && amateurGroups.some((g) => g.length < 2)) {
              const targetGroup = amateurGroups[gIdx % numAmateurGroups];
              if (targetGroup.length < 2) {
                const picked = pickBestForGroup(
                  cat2,
                  targetGroup.map((p) => p.id),
                );
                if (picked) targetGroup.push(picked);
              }
              gIdx++;
            }

            // Round 3 (Seat 3): Place 1 Category 3 into each group (avoiding repeat pairings)
            gIdx = 0;
            while (cat3.length > 0 && amateurGroups.some((g) => g.length < 3)) {
              const targetGroup = amateurGroups[gIdx % numAmateurGroups];
              if (targetGroup.length < 3) {
                const picked = pickBestForGroup(
                  cat3,
                  targetGroup.map((p) => p.id),
                );
                if (picked) targetGroup.push(picked);
              }
              gIdx++;
            }

            // Round 4 (Seat 4 & Remaining): Place Cat 4 or remaining players evenly
            const remainingPool = shuffleInPlace([
              ...cat4,
              ...cat1,
              ...cat2,
              ...cat3,
            ]);
            while (remainingPool.length > 0) {
              const openGroups = amateurGroups
                .filter((g) => g.length < maxPlayersPerGroup)
                .sort((a, b) => a.length - b.length);
              const targetGroup = openGroups[0];
              if (targetGroup) {
                const picked = pickBestForGroup(
                  remainingPool,
                  targetGroup.map((p) => p.id),
                );
                if (picked) targetGroup.push(picked);
              } else {
                amateurGroups.push([remainingPool.shift()!]);
              }
            }

            playerChunks.push(...amateurGroups.filter((g) => g.length > 0));
          }
        }
      } else if (rule === 'LEADERBOARD_REVERSE_GROSS') {
        // Official Reverse Leaderboard Order (PGA Tour / USGA / R&A):
        // 1. Seed strictly from prior completed rounds (day < currentDay)
        // 2. Include committee penalty strokes (extraStrokes) & respect tournament format (Stroke Play Gross/Net, Stableford)
        // 3. Apply "First In, Last Out" tiebreaker (earlier finish timestamp gets later tee time)
        // 4. Front-load smaller flights so the final leader flight is always full and no leader plays solo
        const isStableford = tournament?.format === 'STABLEFORD';
        const isNet = !isStableford && tournament?.scoringType === 'NET';

        const scores = await this.prisma.score.findMany({
          where: {
            group: {
              tournamentId,
              ...(day > 1 ? { day: { lt: day } } : {}),
            },
          },
        });

        const playerStatsMap = new Map<
          string,
          { holes: number; scoreValue: number; finishedAt: number }
        >();
        let maxHolesPlayed = 0;

        for (const reg of unassigned) {
          const pScores = scores.filter((s) => s.userId === reg.userId);
          const holes = pScores.length;
          const rawGross = pScores.reduce((sum, s) => sum + s.strokes, 0);
          const gross = holes > 0 ? rawGross + (reg.extraStrokes || 0) : 0;
          const points = pScores.reduce((sum, s) => sum + (s.points || 0), 0);
          const playingHandicap = Math.round(Number(reg.user?.handicap || 0));
          const totalHandicap = Math.round(playingHandicap * (holes / 18));
          const net = holes > 0 ? gross - totalHandicap : 0;
          const scoreValue = isStableford ? points : isNet ? net : gross;

          let finishedAt = 0;
          for (const s of pScores) {
            const ts = (s.confirmedAt ?? s.recordedAt)?.getTime?.() ?? 0;
            if (ts > finishedAt) finishedAt = ts;
          }

          playerStatsMap.set(reg.userId, { holes, scoreValue, finishedAt });
          if (holes > maxHolesPlayed) maxHolesPlayed = holes;
        }

        // 3-tier Reverse Leaderboard Order (works for Day 2, Day 3, Day 4+):
        // Tier 1: Unscored (0 holes played) -> tee off FIRST (highest handicap first)
        // Tier 2: Late-entry / partial-round players -> tee off NEXT (fewer holes first, then worse score first)
        // Tier 3: Full-field contenders -> Reverse Leaderboard Order (worst score first -> leaders LAST)
        unassigned.sort((a, b) => {
          const statsA = playerStatsMap.get(a.userId) ?? {
            holes: 0,
            scoreValue: 0,
            finishedAt: 0,
          };
          const statsB = playerStatsMap.get(b.userId) ?? {
            holes: 0,
            scoreValue: 0,
            finishedAt: 0,
          };

          const tierA =
            statsA.holes === 0
              ? 0
              : statsA.holes < maxHolesPlayed
                ? 1
                : 2;
          const tierB =
            statsB.holes === 0
              ? 0
              : statsB.holes < maxHolesPlayed
                ? 1
                : 2;

          if (tierA !== tierB) return tierA - tierB;

          if (tierA === 0) {
            // Both unscored: higher handicap tees off earlier
            const hcpA = Number(a.user?.handicap ?? 36);
            const hcpB = Number(b.user?.handicap ?? 36);
            return hcpB - hcpA;
          }

          if (tierA === 1 && statsA.holes !== statsB.holes) {
            // Fewer holes played tees off earlier than more holes played
            return statsA.holes - statsB.holes;
          }

          // Primary score comparison:
          // Stableford: lower points first -> higher points (leaders) last
          // Stroke Play (Gross/Net): higher score first -> lower score (leaders) last
          const scoreDiff = isStableford
            ? statsA.scoreValue - statsB.scoreValue
            : statsB.scoreValue - statsA.scoreValue;
          if (scoreDiff !== 0) return scoreDiff;

          // "First In, Last Out" tiebreaker:
          // Player who finished earlier (smaller finishedAt) gets the LATER tee time (sorted later)
          if (statsA.finishedAt !== statsB.finishedAt) {
            return statsB.finishedAt - statsA.finishedAt;
          }

          // Final deterministic fallback: higher handicap tees off earlier
          const hcpA = Number(a.user?.handicap ?? 36);
          const hcpB = Number(b.user?.handicap ?? 36);
          return hcpB - hcpA;
        });

        // Strictly separate Female and Male flights in reverse leaderboard order:
        // Ladies' wave (worst -> Ladies' Leader Flight) followed by Men's wave (worst -> Men's Leader Flight)
        const reverseGenderPools: Array<{
          gender: 'FEMALE' | 'MALE';
          pool: typeof unassigned;
        }> = [
          {
            gender: 'FEMALE',
            pool: unassigned.filter((p) => getGenderBucket(p.user) === 'FEMALE'),
          },
          {
            gender: 'MALE',
            pool: unassigned.filter((p) => getGenderBucket(p.user) === 'MALE'),
          },
        ];

        for (const { gender, pool } of reverseGenderPools) {
          if (pool.length === 0) continue;

          // Backfill existing same-gender (or empty) groups first
          for (const group of existingGroups) {
            if (!groupMatchesGender(group, gender)) continue;
            const openSlots = maxPlayersPerGroup - group.players.length;
            if (openSlots > 0 && pool.length > 0) {
              const toAdd = pool.splice(0, openSlots);
              await this.prisma.groupPlayer.createMany({
                data: toAdd.map((p) => ({
                  groupId: group.id,
                  registrationId: p.id,
                })),
              });
              group.players.push(...toAdd);
            }
          }

          // Front-load smaller flights so each gender's final (leader) flight is always full
          const remainingCount = pool.length;
          if (remainingCount > 0) {
            const numGroups = Math.ceil(remainingCount / maxPlayersPerGroup);
            const baseSize = Math.floor(remainingCount / numGroups);
            const largerGroupCount = remainingCount % numGroups;
            const smallerGroupCount = numGroups - largerGroupCount;

            for (let i = 0; i < numGroups; i++) {
              const groupSize = i < smallerGroupCount ? baseSize : baseSize + 1;
              playerChunks.push(pool.splice(0, groupSize));
            }
          }
        }
      } else if (rule === 'MANUAL_EMPTY') {
        // Create empty group slots for manual assignment
        const totalPlayers = unassigned.length;
        const count = Math.max(1, Math.ceil(totalPlayers / maxPlayersPerGroup));
        for (let i = 0; i < count; i++) {
          playerChunks.push([]);
        }
      } else {
        // Random
        unassigned.sort(() => Math.random() - 0.5);

        // Backfill existing groups first
        for (const group of existingGroups) {
          const openSlots = maxPlayersPerGroup - group.players.length;
          if (openSlots > 0 && unassigned.length > 0) {
            const toAdd = unassigned.splice(0, openSlots);
            await this.prisma.groupPlayer.createMany({
              data: toAdd.map((p) => ({
                groupId: group.id,
                registrationId: p.id,
              })),
            });
            group.players.push(...toAdd);
          }
        }

        while (unassigned.length > 0) {
          playerChunks.push(unassigned.splice(0, maxPlayersPerGroup));
        }
      }

      const rawTime = (
        (typeof teeStartTime === 'string' && teeStartTime.trim()) ||
        tournament?.teeStartTime ||
        '08:00'
      ).trim();
      let startHour = 8;
      let startMin = 0;
      const isPM = /pm/i.test(rawTime);
      const isAM = /am/i.test(rawTime);
      const cleanNumbers = rawTime.replace(/[^0-9:]/g, '');
      const [rawH, rawM] = cleanNumbers.split(':').map(Number);
      if (!isNaN(rawH)) {
        startHour = rawH;
        if (isPM && startHour < 12) startHour += 12;
        if (isAM && startHour === 12) startHour = 0;
      }
      if (!isNaN(rawM)) {
        startMin = rawM;
      }

      let currentHour = startHour;
      let currentMin = startMin;

      let currentGroupIndex = 0;
      if (existingGroups.length > 0) {
        currentGroupIndex = existingGroups.length;
        if (startType !== 'SHOTGUN') {
          currentMin += interval * currentGroupIndex;
          if (currentMin >= 60) {
            currentHour += Math.floor(currentMin / 60);
            currentMin = currentMin % 60;
          }
        }
      }

      for (const playersChunk of playerChunks) {
        let groupName = '';
        if (startType === 'SHOTGUN') {
          groupName = `Hole ${currentGroupIndex + 1}`;
        } else {
          groupName = `Flight ${currentGroupIndex + 1}`;
        }

        const startTime = new Date();
        if (tournament?.startDate) {
          const tourneyStart = new Date(tournament.startDate);
          if (!isNaN(tourneyStart.getTime())) {
            startTime.setUTCFullYear(
              tourneyStart.getUTCFullYear(),
              tourneyStart.getUTCMonth(),
              tourneyStart.getUTCDate() + (day - 1),
            );
          }
        }

        if (startType === 'SHOTGUN') {
          startTime.setUTCHours(startHour, startMin, 0, 0);
        } else {
          startTime.setUTCHours(currentHour, currentMin, 0, 0);
        }

        const group = await this.prisma.group.create({
          data: {
            tournamentId,
            day,
            name: groupName,
            startTime,
          },
        });

        if (playersChunk.length > 0) {
          await this.prisma.groupPlayer.createMany({
            data: playersChunk.map((p) => ({
              groupId: group.id,
              registrationId: p.id,
            })),
          });
        }

        if (startType !== 'SHOTGUN') {
          currentMin += interval;
          if (currentMin >= 60) {
            currentHour += Math.floor(currentMin / 60);
            currentMin = currentMin % 60;
          }
        }

        currentGroupIndex++;
      }

      this.leaderboardGateway?.broadcastGroupingsUpdate(tournamentId, day);
      return this.getGroupings(tournamentId, day);
    });
  }

  async liveSummary(clubId?: string) {
    const cacheKey = `tournaments:live-summary:${clubId || 'ALL'}`;
    const cached = await this.cacheService.get<{
      activeTournaments: number;
      activeTournamentNames: string[];
      scoresLastHour: number;
      activePlayers: number;
    }>(cacheKey);
    if (cached) return cached;

    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const ongoingTournamentWhere = {
      deletedAt: null,
      status: TournamentStatus.ONGOING,
      ...(clubId ? { clubId } : {}),
    };

    const [activeTournaments, activeTournamentsList, scoresLastHour, activePlayers] =
      await Promise.all([
        this.prisma.tournament.count({
          where: ongoingTournamentWhere,
        }),
        this.prisma.tournament.findMany({
          where: ongoingTournamentWhere,
          select: { name: true },
          orderBy: {
            registrations: { _count: 'desc' },
          },
          take: 5,
        }),
        this.prisma.score.count({
          where: {
            recordedAt: { gte: oneHourAgo },
            group: {
              tournament: {
                deletedAt: null,
                ...(clubId ? { clubId } : {}),
              },
            },
          },
        }),
        this.prisma.registration.count({
          where: {
            status: RegistrationStatus.APPROVED,
            tournament: ongoingTournamentWhere,
          },
        }),
      ]);

    const result = {
      activeTournaments,
      activeTournamentNames: activeTournamentsList.map((t) => t.name),
      scoresLastHour,
      activePlayers,
    };
    await this.cacheService.set(cacheKey, result, 15);
    return result;
  }

  async getMyBookmarks(userId: string) {
    const rows = await (this.prisma as any).tournamentBookmark.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { tournamentId: true, createdAt: true },
    });
    return {
      tournamentIds: rows.map((r: any) => r.tournamentId),
      items: rows,
    };
  }

  async addBookmark(userId: string, tournamentId: string) {
    const exists = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { id: true },
    });
    if (!exists) {
      throw new NotFoundException('Tournament not found');
    }
    await (this.prisma as any).tournamentBookmark.upsert({
      where: { userId_tournamentId: { userId, tournamentId } },
      create: { userId, tournamentId },
      update: {},
    });
    return { bookmarked: true, tournamentId };
  }

  async removeBookmark(userId: string, tournamentId: string) {
    await (this.prisma as any).tournamentBookmark.deleteMany({
      where: { userId, tournamentId },
    });
    return { bookmarked: false, tournamentId };
  }

  // =========================================================================
  // OFFICIAL TOURNAMENT FLIGHT MARKER MODE
  // =========================================================================

  private normalizeMarkerCode(raw: string): string {
    const cleaned = String(raw || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (!cleaned) return '';
    if (cleaned.startsWith('MKR') && cleaned.length > 3) {
      return `MKR-${cleaned.slice(3, 7)}`;
    }
    return `MKR-${cleaned.slice(0, 4)}`;
  }

  private async generateUniqueMarkerCode(): Promise<string> {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    for (let attempt = 0; attempt < 25; attempt++) {
      let suffix = '';
      for (let i = 0; i < 4; i++) {
        suffix += chars[Math.floor(Math.random() * chars.length)];
      }
      const code = `MKR-${suffix}`;
      const existing = await this.prisma.group.findFirst({
        where: { markerCode: code },
        select: { id: true },
      });
      if (!existing) return code;
    }
    return `MKR-${String(Date.now()).slice(-4)}`;
  }

  async getMarkerCandidates(
    tournamentId: string,
    search?: string,
    actor?: TournamentActor,
  ) {
    await this.assertTournamentOwnershipById(tournamentId, actor);
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { clubId: true },
    });
    const q = String(search || '').trim();
    const where: any = {
      deletedAt: null,
      ...(actor?.role !== UserRole.SUPER_ADMIN && tournament?.clubId
        ? { clubId: tournament.clubId }
        : {}),
      ...(q
        ? {
            OR: [
              { firstName: { contains: q, mode: 'insensitive' } },
              { lastName: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const users = await this.prisma.user.findMany({
      where,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        role: true,
        profilePhoto: true,
        handicap: true,
      },
      orderBy: [{ role: 'asc' }, { firstName: 'asc' }],
      take: 40,
    });

    return users.map((u) => ({
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      fullName: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
      email: u.email,
      phone: u.phone,
      role: u.role,
      roleLabel:
        u.role === UserRole.MARKER
          ? 'Club Marker'
          : u.role === UserRole.CLUB_ADMIN || u.role === UserRole.STAFF
            ? 'Club Staff · Marker'
            : 'Member · Marker',
      profilePhoto: u.profilePhoto,
      handicap: u.handicap,
    }));
  }

  async generateGroupMarkerCode(
    tournamentId: string,
    groupId: string,
    regenerate: boolean,
    actor?: TournamentActor,
  ) {
    await this.assertTournamentOwnershipById(tournamentId, actor);
    const group = await this.prisma.group.findFirst({
      where: { id: groupId, tournamentId },
    });
    if (!group) throw new NotFoundException('Flight not found');

    if (group.markerCode && !regenerate) {
      return {
        groupId: group.id,
        markerCode: group.markerCode,
        markerStatus: group.markerStatus,
      };
    }

    const code = await this.generateUniqueMarkerCode();
    const updated = await this.prisma.group.update({
      where: { id: group.id },
      data: {
        markerCode: code,
        markerStatus:
          group.markerStatus === 'ATTESTED'
            ? 'ATTESTED'
            : group.markerStatus === 'ACTIVE'
              ? 'ACTIVE'
              : 'ASSIGNED',
      },
    });
    this.leaderboardGateway?.broadcastGroupingsUpdate(tournamentId, group.day);
    return {
      groupId: updated.id,
      markerCode: updated.markerCode,
      markerStatus: updated.markerStatus,
    };
  }

  async assignRegisteredMarker(
    tournamentId: string,
    groupId: string,
    markerUserId: string,
    actor?: TournamentActor,
  ) {
    await this.assertTournamentOwnershipById(tournamentId, actor);
    if (!markerUserId) throw new BadRequestException('Marker user ID is required');

    const [group, markerUser, tournament] = await Promise.all([
      this.prisma.group.findFirst({ where: { id: groupId, tournamentId } }),
      this.prisma.user.findUnique({
        where: { id: markerUserId },
        select: { id: true, firstName: true, lastName: true, email: true, phone: true },
      }),
      this.prisma.tournament.findUnique({
        where: { id: tournamentId },
        select: { name: true },
      }),
    ]);

    if (!group) throw new NotFoundException('Flight not found');
    if (!markerUser) throw new NotFoundException('Marker user not found');

    const code = group.markerCode || (await this.generateUniqueMarkerCode());
    const fullName =
      `${markerUser.firstName || ''} ${markerUser.lastName || ''}`.trim() ||
      markerUser.email;

    const updated = await this.prisma.group.update({
      where: { id: group.id },
      data: {
        markerCode: code,
        markerUserId: markerUser.id,
        markerName: fullName,
        markerPhone: markerUser.phone || null,
        markerStatus: group.markerStatus === 'ATTESTED' ? 'ATTESTED' : 'ASSIGNED',
      },
    });

    // Notify assigned marker so they see it immediately
    try {
      await this.prisma.notification.create({
        data: {
          userId: markerUser.id,
          type: 'TOURNAMENT_UPDATE',
          title: 'Official Marker Duty Assigned',
          body: `You have been assigned as Official Marker for ${group.name || 'Flight'} (Round ${group.day}) at ${tournament?.name || 'Tournament'}. Code: ${code}`,
          data: {
            tournamentId,
            groupId: group.id,
            markerCode: code,
            day: group.day,
          },
        },
      });
    } catch {
      // Non-fatal notification failure
    }

    this.leaderboardGateway?.broadcastGroupingsUpdate(tournamentId, group.day);
    return {
      groupId: updated.id,
      markerCode: updated.markerCode,
      markerUserId: updated.markerUserId,
      markerName: updated.markerName,
      markerPhone: updated.markerPhone,
      markerStatus: updated.markerStatus,
    };
  }

  async revokeGroupMarker(
    tournamentId: string,
    groupId: string,
    mode: string,
    actor?: TournamentActor,
  ) {
    await this.assertTournamentOwnershipById(tournamentId, actor);
    const group = await this.prisma.group.findFirst({
      where: { id: groupId, tournamentId },
    });
    if (!group) throw new NotFoundException('Flight not found');

    const data: any =
      mode === 'code-only'
        ? { markerCode: null }
        : {
            markerCode: null,
            markerUserId: null,
            markerName: null,
            markerPhone: null,
            markerStatus: group.markerStatus === 'ATTESTED' ? 'ATTESTED' : 'UNASSIGNED',
            markerLastActiveAt: null,
          };

    const updated = await this.prisma.group.update({
      where: { id: group.id },
      data,
    });
    this.leaderboardGateway?.broadcastGroupingsUpdate(tournamentId, group.day);
    return {
      groupId: updated.id,
      markerCode: updated.markerCode,
      markerStatus: updated.markerStatus,
    };
  }

  async autoGenerateMissingMarkerCodes(
    tournamentId: string,
    day: number,
    actor?: TournamentActor,
  ) {
    await this.assertTournamentOwnershipById(tournamentId, actor);
    const missing = await this.prisma.group.findMany({
      where: {
        tournamentId,
        day: day || 1,
        markerCode: null,
      },
      select: { id: true, markerStatus: true },
    });

    let generatedCount = 0;
    for (const g of missing) {
      const code = await this.generateUniqueMarkerCode();
      await this.prisma.group.update({
        where: { id: g.id },
        data: { markerCode: code },
      });
      generatedCount++;
    }

    if (generatedCount > 0) {
      this.leaderboardGateway?.broadcastGroupingsUpdate(tournamentId, day || 1);
    }

    const updated = await this.getGroupings(tournamentId, day || 1);
    return {
      generatedCount,
      ...updated,
    };
  }

  async getMarkerDirectory(
    actor: TournamentActor,
    search?: string,
    clubId?: string,
  ) {
    const resolvedClubId =
      actor?.role === UserRole.SUPER_ADMIN ? clubId || undefined : actor?.clubId || undefined;
    const q = String(search || '').trim();

    const users = await this.prisma.user.findMany({
      where: {
        deletedAt: null,
        ...(resolvedClubId ? { clubId: resolvedClubId } : {}),
        OR: [
          { role: UserRole.MARKER },
          { markerGroups: { some: {} } },
        ],
        ...(q
          ? {
              AND: [
                {
                  OR: [
                    { firstName: { contains: q, mode: 'insensitive' } },
                    { lastName: { contains: q, mode: 'insensitive' } },
                    { email: { contains: q, mode: 'insensitive' } },
                    { phone: { contains: q, mode: 'insensitive' } },
                  ],
                },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        role: true,
        profilePhoto: true,
        markerGroups: {
          select: {
            id: true,
            markerStatus: true,
            markerAttestedAt: true,
          },
        },
      },
      orderBy: [{ role: 'asc' }, { firstName: 'asc' }],
      take: 60,
    });

    return users.map((u) => {
      const total = u.markerGroups.length;
      const attested = u.markerGroups.filter((g) => g.markerStatus === 'ATTESTED').length;
      const activeOnCourse = u.markerGroups.some((g) => g.markerStatus === 'ACTIVE');
      const attestationRate = total > 0 ? Math.round((attested / total) * 100) : 100;
      const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email;

      return {
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        fullName,
        email: u.email,
        phone: u.phone,
        role: u.role,
        roleLabel:
          u.role === UserRole.MARKER
            ? 'Official Club Marker'
            : u.role === UserRole.CLUB_ADMIN || u.role === UserRole.STAFF
              ? 'Committee'
              : 'Member Volunteer',
        availability: activeOnCourse ? 'On Course' : 'Available',
        flightsMarked: total,
        attestedFlights: attested,
        attestationRate,
        profilePhoto: u.profilePhoto,
      };
    });
  }

  async addClubMarker(
    dto: {
      userId?: string;
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
      clubId?: string;
    },
    actor: TournamentActor,
  ) {
    const resolvedClubId =
      actor?.role === UserRole.SUPER_ADMIN
        ? dto.clubId || actor?.clubId || null
        : actor?.clubId || null;

    if (dto.userId) {
      const existing = await this.prisma.user.findUnique({
        where: { id: dto.userId },
        select: { id: true, role: true, clubId: true },
      });
      if (!existing) throw new NotFoundException('User not found');
      if (
        actor?.role !== UserRole.SUPER_ADMIN &&
        resolvedClubId &&
        existing.clubId &&
        existing.clubId !== resolvedClubId
      ) {
        throw new ForbiddenException('You can only manage markers in your own club');
      }
      if (existing.role === UserRole.PLAYER) {
        await this.prisma.user.update({
          where: { id: existing.id },
          data: { role: UserRole.MARKER },
        });
      }
      return { id: existing.id, promoted: true };
    }

    const email = String(dto.email || '').trim().toLowerCase();
    const firstName = String(dto.firstName || '').trim();
    const lastName = String(dto.lastName || '').trim();
    if (!email || !firstName) {
      throw new BadRequestException('First name and email are required to add a club marker.');
    }

    const byEmail = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, role: true },
    });
    if (byEmail) {
      await this.prisma.user.update({
        where: { id: byEmail.id },
        data: {
          ...(byEmail.role === UserRole.PLAYER ? { role: UserRole.MARKER } : {}),
          ...(dto.phone ? { phone: dto.phone.trim() } : {}),
        },
      });
      return { id: byEmail.id, promoted: true };
    }

    const created = await this.prisma.user.create({
      data: {
        email,
        firstName,
        lastName: lastName || '',
        phone: dto.phone?.trim() || null,
        password: '',
        role: UserRole.MARKER,
        clubId: resolvedClubId,
      },
      select: { id: true },
    });
    return { id: created.id, created: true };
  }

  async removeClubMarker(userId: string, actor: TournamentActor) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, clubId: true },
    });
    if (!existing) throw new NotFoundException('Marker not found');
    if (
      actor?.role !== UserRole.SUPER_ADMIN &&
      actor?.clubId &&
      existing.clubId &&
      existing.clubId !== actor.clubId
    ) {
      throw new ForbiddenException('You can only manage markers in your own club');
    }

    if (existing.role === UserRole.MARKER) {
      await this.prisma.user.update({
        where: { id: existing.id },
        data: { role: UserRole.PLAYER },
      });
    }
    return { id: existing.id, removed: true };
  }

  async getMyMarkerAssignments(userId: string) {
    const groups = await this.prisma.group.findMany({
      where: {
        markerUserId: userId,
        markerCode: { not: null },
        tournament: {
          deletedAt: null,
          status: { in: ['REGISTRATION_OPEN', 'ONGOING', 'COMPLETED'] },
        },
      },
      include: {
        tournament: {
          select: {
            id: true,
            name: true,
            startDate: true,
            status: true,
            format: true,
            course: { select: { name: true } },
          },
        },
        players: { select: { id: true } },
        scores: { select: { hole: { select: { number: true } } } },
      },
      orderBy: [{ startTime: 'asc' }],
      take: 10,
    });

    return groups.map((g) => {
      const holeNums = new Set<number>();
      for (const s of g.scores) {
        if (s.hole?.number) holeNums.add(s.hole.number);
      }
      return {
        groupId: g.id,
        flightName: g.name || 'Flight',
        day: g.day,
        startTime: g.startTime ? g.startTime.toISOString() : null,
        markerCode: g.markerCode,
        markerStatus: g.markerStatus,
        playerCount: g.players.length,
        holesScoredCount: holeNums.size,
        tournamentId: g.tournament.id,
        tournamentName: g.tournament.name,
        tournamentStatus: g.tournament.status,
        courseName: g.tournament.course?.name || '',
      };
    });
  }

  private async buildMarkerSessionPayload(groupId: string) {
    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      include: {
        tournament: {
          include: {
            course: {
              include: {
                holes: { orderBy: { number: 'asc' } },
                teeBoxes: { orderBy: { name: 'asc' } },
              },
            },
            club: { select: { id: true, name: true } },
          },
        },
        players: {
          include: {
            registration: {
              include: {
                user: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                    handicap: true,
                    gender: true,
                    profilePhoto: true,
                    classification: true,
                  },
                },
              },
            },
          },
        },
        scores: {
          include: {
            hole: { select: { id: true, number: true, par: true, index: true } },
          },
        },
      },
    });

    if (!group) throw new NotFoundException('Flight not found');

    const holes = (group.tournament.course?.holes || []).map((h) => ({
      id: h.id,
      holeNumber: h.number,
      par: h.par,
      strokeIndex: h.index ?? h.number,
      yardage: h.distance ?? 380,
    }));

    const coursePar = holes.reduce((acc, h) => acc + (h.par || 4), 0) || 72;
    const defaultTee = group.tournament.course?.teeBoxes?.[0]?.name || 'Championship Tees';

    const players = group.players.map((gp) => {
      const u = gp.registration.user;
      const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email;
      const genderLabel =
        u.gender === 'FEMALE' ? "Women's" : u.gender === 'MALE' ? "Men's" : 'Open';
      const hcp = typeof u.handicap === 'number' ? u.handicap : 0;
      const division =
        hcp <= 12 ? `${genderLabel} Cat 1` : hcp <= 20 ? `${genderLabel} Cat 2` : `${genderLabel} Cat 3`;
      return {
        registrationId: gp.registrationId,
        userId: u.id,
        fullName,
        firstName: u.firstName || '',
        lastName: u.lastName || '',
        handicap: hcp,
        division,
        profilePhoto: u.profilePhoto || null,
      };
    });

    const scores = group.scores.map((s) => ({
      id: s.id,
      userId: s.userId,
      holeId: s.holeId,
      holeNumber: s.hole.number,
      strokes: s.strokes,
      putts: s.putts ?? null,
      points: s.points ?? null,
      fairway: s.fairway ?? null,
      penaltyStrokes: s.penaltyStrokes ?? null,
      holeStatus: s.holeStatus ?? null,
      status: s.status,
    }));

    return {
      group: {
        id: group.id,
        name: group.name || 'Flight',
        day: group.day,
        startTime: group.startTime ? group.startTime.toISOString() : null,
        markerCode: group.markerCode,
        markerName: group.markerName || '',
        markerPhone: group.markerPhone || '',
        markerStatus: group.markerStatus,
        markerLastActiveAt: group.markerLastActiveAt ? group.markerLastActiveAt.toISOString() : null,
        markerAttestedAt: group.markerAttestedAt ? group.markerAttestedAt.toISOString() : null,
        markerSignature: group.markerSignature || null,
        markerPlayerVerifications: (group.markerPlayerVerifications as Record<string, boolean>) || {},
      },
      tournament: {
        id: group.tournament.id,
        name: group.tournament.name,
        format: group.tournament.format || 'STROKE_PLAY',
        scoringType: group.tournament.scoringType || 'BOTH',
        status: group.tournament.status,
        courseName: group.tournament.course?.name || group.tournament.club?.name || 'Golf Course',
        teeName: defaultTee,
        coursePar,
      },
      holes,
      players,
      scores,
    };
  }

  async joinMarkerFlight(
    dto: { code: string; markerName?: string; markerPhone?: string },
    actor?: any,
  ) {
    const normalized = this.normalizeMarkerCode(dto.code);
    if (!normalized || normalized.length < 7) {
      throw new BadRequestException('Please enter a valid 6-character Flight Marker Code (e.g. MKR-4829).');
    }

    const group = await this.prisma.group.findFirst({
      where: {
        markerCode: { equals: normalized, mode: 'insensitive' },
      },
      select: {
        id: true,
        tournamentId: true,
        day: true,
        markerStatus: true,
        markerName: true,
        markerPhone: true,
        markerUserId: true,
      },
    });

    if (!group) {
      throw new NotFoundException(
        `No active flight found for marker code "${normalized}". Please check with the Starter's Tent.`,
      );
    }

    const actorName = actor
      ? `${actor.firstName || ''} ${actor.lastName || ''}`.trim()
      : '';
    const resolvedName =
      String(dto.markerName || '').trim() || group.markerName || actorName || 'Official Marker';
    const resolvedPhone = String(dto.markerPhone || '').trim() || group.markerPhone || null;

    await this.prisma.group.update({
      where: { id: group.id },
      data: {
        markerName: resolvedName,
        markerPhone: resolvedPhone,
        markerUserId: group.markerUserId || actor?.id || null,
        markerStatus: group.markerStatus === 'ATTESTED' ? 'ATTESTED' : 'ACTIVE',
        markerLastActiveAt: new Date(),
      },
    });

    this.leaderboardGateway?.broadcastGroupingsUpdate(group.tournamentId, group.day);
    return this.buildMarkerSessionPayload(group.id);
  }

  async getMarkerSession(code: string) {
    const normalized = this.normalizeMarkerCode(code);
    const group = await this.prisma.group.findFirst({
      where: { markerCode: { equals: normalized, mode: 'insensitive' } },
      select: { id: true },
    });
    if (!group) throw new NotFoundException('Flight marker session not found');
    return this.buildMarkerSessionPayload(group.id);
  }

  async submitMarkerHoleScore(
    code: string,
    dto: {
      userId: string;
      holeId: string;
      strokes: number;
      putts?: number | null;
      fairway?: string | null;
      penaltyStrokes?: number | null;
      holeStatus?: string | null;
    },
    actor?: any,
  ) {
    const normalized = this.normalizeMarkerCode(code);
    const group = await this.prisma.group.findFirst({
      where: { markerCode: { equals: normalized, mode: 'insensitive' } },
      include: {
        players: {
          include: { registration: { select: { userId: true } } },
        },
        tournament: { select: { id: true, format: true } },
      },
    });

    if (!group) throw new NotFoundException('Invalid flight marker code');
    if (group.markerStatus === 'ATTESTED') {
      throw new ForbiddenException('This flight has already been attested and locked.');
    }

    const playerIds = new Set(group.players.map((p) => p.registration.userId));
    if (!playerIds.has(dto.userId)) {
      throw new BadRequestException('Selected player does not belong to this flight.');
    }

    const hole = await this.prisma.hole.findUnique({
      where: { id: dto.holeId },
      select: { id: true, par: true, number: true },
    });
    if (!hole) throw new NotFoundException('Hole not found');

    const safeStrokes = Math.max(1, Math.min(30, Math.round(Number(dto.strokes) || hole.par)));
    const safePutts =
      dto.putts != null && !Number.isNaN(Number(dto.putts))
        ? Math.max(0, Math.min(10, Math.round(Number(dto.putts))))
        : null;
    const safePenalty =
      dto.penaltyStrokes != null && !Number.isNaN(Number(dto.penaltyStrokes))
        ? Math.max(0, Math.min(6, Math.round(Number(dto.penaltyStrokes))))
        : null;

    const score = await this.prisma.score.upsert({
      where: {
        userId_holeId_groupId: {
          userId: dto.userId,
          holeId: dto.holeId,
          groupId: group.id,
        },
      },
      create: {
        userId: dto.userId,
        holeId: dto.holeId,
        groupId: group.id,
        strokes: safeStrokes,
        putts: safePutts,
        fairway: dto.fairway || null,
        penaltyStrokes: safePenalty,
        holeStatus: dto.holeStatus || null,
        markerId: actor?.id || group.markerUserId || null,
        status: 'ENTERED',
      },
      update: {
        strokes: safeStrokes,
        putts: safePutts,
        fairway: dto.fairway ?? null,
        penaltyStrokes: safePenalty,
        holeStatus: dto.holeStatus ?? null,
        markerId: actor?.id || group.markerUserId || null,
        recordedAt: new Date(),
      },
    });

    await this.prisma.group.update({
      where: { id: group.id },
      data: {
        markerStatus: 'ACTIVE',
        markerLastActiveAt: new Date(),
      },
    });

    await this.cacheService.del(`leaderboard:${group.tournamentId}`);
    this.leaderboardGateway?.broadcastGroupingsUpdate(group.tournamentId, group.day);

    return {
      id: score.id,
      userId: score.userId,
      holeId: score.holeId,
      holeNumber: hole.number,
      strokes: score.strokes,
      putts: score.putts,
      fairway: score.fairway,
      penaltyStrokes: score.penaltyStrokes,
      holeStatus: score.holeStatus,
      status: score.status,
    };
  }

  async attestMarkerFlight(
    code: string,
    dto: {
      markerName?: string;
      signature: string;
      playerVerifications: Record<string, boolean>;
      certified: boolean;
    },
    actor?: any,
  ) {
    const normalized = this.normalizeMarkerCode(code);
    const group = await this.prisma.group.findFirst({
      where: { markerCode: { equals: normalized, mode: 'insensitive' } },
      include: {
        tournament: {
          include: {
            course: { include: { holes: { select: { id: true, number: true } } } },
          },
        },
        players: {
          include: {
            registration: {
              include: { user: { select: { id: true, firstName: true, lastName: true } } },
            },
          },
        },
        scores: { select: { userId: true, holeId: true, holeStatus: true } },
      },
    });

    if (!group) throw new NotFoundException('Invalid flight marker code');
    if (!dto.certified) {
      throw new BadRequestException('You must certify the scores under R&A / USGA Rules of Golf.');
    }
    if (!String(dto.signature || '').trim()) {
      throw new BadRequestException('Digital marker signature is required.');
    }

    const totalHoles = group.tournament.course?.holes?.length || 18;
    const scoreMap = new Map<string, Set<string>>();
    const wdUsers = new Set<string>();
    for (const sc of group.scores) {
      if (sc.holeStatus === 'WD' || sc.holeStatus === 'NR') {
        wdUsers.add(sc.userId);
      }
      if (!scoreMap.has(sc.userId)) scoreMap.set(sc.userId, new Set());
      scoreMap.get(sc.userId)!.add(sc.holeId);
    }

    for (const p of group.players) {
      const uid = p.registration.user.id;
      if (!dto.playerVerifications?.[uid]) {
        const name = `${p.registration.user.firstName || ''} ${p.registration.user.lastName || ''}`.trim();
        throw new BadRequestException(`Please confirm player verification for ${name || 'all players'}.`);
      }
      if (!wdUsers.has(uid) && (scoreMap.get(uid)?.size || 0) < totalHoles) {
        const name = `${p.registration.user.firstName || ''} ${p.registration.user.lastName || ''}`.trim();
        throw new BadRequestException(`All ${totalHoles} holes must be scored for ${name || 'each player'} before locking.`);
      }
    }

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.score.updateMany({
        where: { groupId: group.id },
        data: {
          status: 'LOCKED',
          confirmedAt: now,
          markerId: actor?.id || group.markerUserId || undefined,
        },
      }),
      this.prisma.group.update({
        where: { id: group.id },
        data: {
          markerName: String(dto.markerName || '').trim() || group.markerName || 'Official Marker',
          markerStatus: 'ATTESTED',
          markerAttestedAt: now,
          markerLastActiveAt: now,
          markerSignature: String(dto.signature).trim(),
          markerPlayerVerifications: dto.playerVerifications as any,
        },
      }),
    ]);

    await this.cacheService.del(`leaderboard:${group.tournamentId}`);
    this.leaderboardGateway?.broadcastGroupingsUpdate(group.tournamentId, group.day);

    return this.buildMarkerSessionPayload(group.id);
  }
}
