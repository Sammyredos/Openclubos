import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  CoachingBookingStatus,
  CoachingPaymentStatus,
  PlayerClassification,
  ProPayoutStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailService } from '../email/email.service';
import { UploadsService } from '../uploads/uploads.service';
import { buildCourseLogoUrl, getCoursesDataVersion } from '../courses/courses.service';
import { optimizeImageDataUri } from '../../common/utils/image-optimizer.util';

export interface CoachingActor {
  id: string;
  role: UserRole | string;
  clubId?: string | null;
}

const DEFAULT_WEEKLY_SCHEDULE = [
  { dayOfWeek: 1, startTime: '08:00', endTime: '17:00', isActive: true },
  { dayOfWeek: 2, startTime: '08:00', endTime: '17:00', isActive: true },
  { dayOfWeek: 3, startTime: '08:00', endTime: '17:00', isActive: true },
  { dayOfWeek: 4, startTime: '08:00', endTime: '17:00', isActive: true },
  { dayOfWeek: 5, startTime: '08:00', endTime: '17:00', isActive: true },
  { dayOfWeek: 6, startTime: '08:00', endTime: '17:00', isActive: true },
  { dayOfWeek: 0, startTime: '09:00', endTime: '15:00', isActive: false },
];

const HOLD_MINUTES = 15;

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = String(hhmm || '08:00')
    .split(':')
    .map((n) => Number(n));
  return (Number.isFinite(h) ? h : 8) * 60 + (Number.isFinite(m) ? m : 0);
}

function formatMinutes12h(totalMins: number): string {
  const h24 = Math.floor(totalMins / 60) % 24;
  const m = totalMins % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function generateBookingCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `OC-PRO-${num}`;
}

@Injectable()
export class CoachingService {
  private clubsCache: { data: any[]; expiresAt: number; version: number } | null = null;
  private clubsInflight: Promise<any[]> | null = null;
  private platformConfigCache: { data: any; expiresAt: number } | null = null;
  private readonly clubProsCache = new Map<string, { data: any; expiresAt: number; version: number }>();
  private readonly proProfileCache = new Map<string, { data: any; expiresAt: number }>();
  private readonly proWalletLocks = new Map<string, Promise<unknown>>();

  /** Drop cached Book a Pro discovery data (call after any pro/service/availability change). */
  private invalidateDiscoveryCaches(proId?: string) {
    this.clubsCache = null;
    this.clubProsCache.clear();
    if (proId) this.proProfileCache.delete(proId);
    else this.proProfileCache.clear();
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly emailService: EmailService,
    @Optional() private readonly uploadsService?: UploadsService,
  ) {}

  private async withProWalletLock<T>(proId: string, fn: () => Promise<T>): Promise<T> {
    const key = `pro-wallet:${proId}`;
    const prev = this.proWalletLocks.get(key) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((res) => {
      release = res;
    });
    const chained = prev.then(() => next);
    this.proWalletLocks.set(key, chained);
    try {
      await prev;
      return await fn();
    } finally {
      release();
      if (this.proWalletLocks.get(key) === chained) {
        this.proWalletLocks.delete(key);
      }
    }
  }

  private invalidateClubsCache() {
    this.invalidateDiscoveryCaches();
  }

  private isExcludedOrgOrDummyClub(club: { name?: string | null; type?: string | null }, verifiedProsCount: number): boolean {
    if (verifiedProsCount > 0) return false;
    const typeLower = String(club.type || '').trim().toLowerCase();
    if (
      typeLower.includes('organizer') ||
      typeLower.includes('organiser') ||
      typeLower.includes('organization') ||
      typeLower.includes('organisation') ||
      typeLower.includes('corporate') ||
      typeLower.includes('association')
    ) {
      return true;
    }
    const name = String(club.name || '').trim();
    if (
      /^openclub\s+golf\s+club\s*\d*$/i.test(name) ||
      /^openclub\s+admin/i.test(name) ||
      /^oakwood\s+country\s+club$/i.test(name) ||
      /^demo\s+/i.test(name) ||
      /^test\s+/i.test(name)
    ) {
      return true;
    }
    return false;
  }

  async getPlatformConfig() {
    if (this.platformConfigCache && this.platformConfigCache.expiresAt > Date.now()) {
      return this.platformConfigCache.data;
    }
    const existing = await this.prisma.coachingPlatformConfig.findUnique({
      where: { id: 'default' },
    });
    if (existing) {
      this.platformConfigCache = { data: existing, expiresAt: Date.now() + 5 * 60_000 };
      return existing;
    }
    return this.prisma.coachingPlatformConfig.create({
      data: {
        id: 'default',
        platformFeePercent: 10.0,
        rescheduleCutoffHours: 24,
        maxReschedules: 2,
      },
    });
  }

  async updatePlatformConfig(
    actor: CoachingActor,
    dto: {
      platformFeePercent?: number;
      rescheduleCutoffHours?: number;
      maxReschedules?: number;
    },
  ) {
    if (actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only a Super Administrator can update coaching commission and policy settings.',
      );
    }
    const fee =
      dto.platformFeePercent !== undefined
        ? Math.max(0, Math.min(50, Number(dto.platformFeePercent)))
        : undefined;
    const cutoff =
      dto.rescheduleCutoffHours !== undefined
        ? Math.max(0, Math.min(168, Math.round(Number(dto.rescheduleCutoffHours))))
        : undefined;
    const maxRes =
      dto.maxReschedules !== undefined
        ? Math.max(0, Math.min(10, Math.round(Number(dto.maxReschedules))))
        : undefined;

    await this.getPlatformConfig();
    this.platformConfigCache = null;
    this.proProfileCache.clear();
    return this.prisma.coachingPlatformConfig.update({
      where: { id: 'default' },
      data: {
        ...(fee !== undefined ? { platformFeePercent: fee } : {}),
        ...(cutoff !== undefined ? { rescheduleCutoffHours: cutoff } : {}),
        ...(maxRes !== undefined ? { maxReschedules: maxRes } : {}),
      },
    });
  }

  private async assertVerifiedPro(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        clubId: true,
        classification: true,
        isPro: true,
        isVerifiedPro: true,
        deletedAt: true,
      },
    });
    if (!user || user.deletedAt) {
      throw new NotFoundException('User not found');
    }
    const isProClass =
      user.classification === PlayerClassification.PROFESSIONAL || user.isPro;
    if (!isProClass || !user.isVerifiedPro) {
      throw new ForbiddenException(
        'Only verified Club Professionals can create coaching services or accept paid lessons. Contact your Club Admin to verify your Professional status.',
      );
    }
    if (!user.clubId) {
      throw new BadRequestException(
        'You must be affiliated with a Golf Club before listing coaching services.',
      );
    }
    return user;
  }

  // ── 1. PLAYER DISCOVERY ENDPOINTS ──

  async listClubsWithPros(search?: string) {
    const q = search?.trim().toLowerCase();
    const version = getCoursesDataVersion();
    let allClubs: any[];

    if (
      this.clubsCache &&
      this.clubsCache.expiresAt > Date.now() &&
      this.clubsCache.version === version
    ) {
      allClubs = this.clubsCache.data;
    } else if (this.clubsInflight) {
      // Coalesce concurrent cold-cache requests into one DB round-trip
      allClubs = await this.clubsInflight;
    } else {
      this.clubsInflight = this.buildClubsDirectory(version);
      try {
        allClubs = await this.clubsInflight;
      } finally {
        this.clubsInflight = null;
      }
    }

    if (!q) return allClubs;
    return allClubs.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        String(c.city || '').toLowerCase().includes(q) ||
        String(c.state || '').toLowerCase().includes(q) ||
        String(c.location || '').toLowerCase().includes(q),
    );
  }

  private async buildClubsDirectory(version: number): Promise<any[]> {
    let allClubs: any[];
    {
      const [clubs, courses, verifiedPros] = await Promise.all([
        this.prisma.club.findMany({
          where: {
            deletedAt: null,
            status: 'ACTIVE',
          },
          select: {
            id: true,
            name: true,
            city: true,
            state: true,
            country: true,
            logo: true,
            type: true,
          },
          orderBy: { name: 'asc' },
        }),
        // Project base64 cover images to a tiny sentinel so we never pull MBs of image data just to build logo URLs
        this.prisma.$queryRaw<
          Array<{
            id: string;
            clubId: string | null;
            name: string;
            city: string | null;
            state: string | null;
            country: string | null;
            coverImage: string | null;
            updatedAt: Date;
          }>
        >`
          SELECT id, "clubId", name, city, state, country, "updatedAt",
            CASE WHEN "coverImage" LIKE 'data:image/%' THEN '__DATA_URI__' ELSE "coverImage" END AS "coverImage"
          FROM "Course"
          WHERE status = 'ACTIVE'
        `,
        this.prisma.user.findMany({
          where: {
            deletedAt: null,
            isVerifiedPro: true,
            clubId: { not: null },
            OR: [
              { classification: PlayerClassification.PROFESSIONAL },
              { isPro: true },
            ],
          },
          select: {
            clubId: true,
            _count: {
              select: {
                coachingServices: { where: { isActive: true } },
              },
            },
          },
        }),
      ]);

      const realCourseNames = new Set(
        courses.map((c) => c.name.trim().toLowerCase()).filter(Boolean),
      );
      const courseLogoByClubId = new Map<string, string>();
      const courseLogoByExact = new Map<string, string>();
      const courseLogoByNorm = new Map<string, string>();
      const normKey = (s: string) =>
        String(s || '')
          .toLowerCase()
          .replace(/\b(golf|club|course|country|estate|international|resort|1938|the)\b/g, ' ')
          .replace(/[^a-z0-9]+/g, ' ')
          .trim();
      for (const c of courses) {
        const logoUrl = buildCourseLogoUrl(c.id, c.coverImage, c.updatedAt);
        if (!logoUrl) continue;
        if (c.clubId) courseLogoByClubId.set(c.clubId, logoUrl);
        const exact = c.name.trim().toLowerCase();
        if (exact) courseLogoByExact.set(exact, logoUrl);
        const nk = normKey(c.name);
        if (nk && !courseLogoByNorm.has(nk)) courseLogoByNorm.set(nk, logoUrl);
      }
      const resolveClubCourseLogo = (
        clubId: string,
        clubName: string,
        fallbackLogo?: string | null,
      ) => {
        if (courseLogoByClubId.has(clubId)) return courseLogoByClubId.get(clubId)!;
        const exact = clubName.trim().toLowerCase();
        if (courseLogoByExact.has(exact)) return courseLogoByExact.get(exact)!;
        const nk = normKey(clubName);
        if (nk && courseLogoByNorm.has(nk)) return courseLogoByNorm.get(nk)!;
        if (nk) {
          for (const [k, img] of courseLogoByNorm.entries()) {
            if (k.includes(nk) || nk.includes(k)) return img;
          }
        }
        return fallbackLogo || null;
      };

      const proStatsByClub = new Map<
        string,
        { verifiedProsCount: number; bookableProsCount: number }
      >();
      for (const u of verifiedPros) {
        if (!u.clubId) continue;
        const cur = proStatsByClub.get(u.clubId) || {
          verifiedProsCount: 0,
          bookableProsCount: 0,
        };
        cur.verifiedProsCount += 1;
        if (u._count.coachingServices > 0) {
          cur.bookableProsCount += 1;
        }
        proStatsByClub.set(u.clubId, cur);
      }

      // Include real Golf Clubs backed by a Course record or with an active Verified Pro,
      // PLUS all remaining ACTIVE Super Admin Golf Courses so every course displays on the booking screen.
      const matchedClubIds = new Set<string>();
      const matchedCourseNames = new Set<string>();
      const matchedCourseNormKeys = new Set<string>();

      const clubEntries = clubs
        .filter((club) => {
          const stats = proStatsByClub.get(club.id);
          if ((stats?.verifiedProsCount || 0) > 0) return true;
          const normName = club.name.trim().toLowerCase();
          return realCourseNames.has(normName);
        })
        .map((club) => {
          const stats = proStatsByClub.get(club.id);
          matchedClubIds.add(club.id);
          const exact = club.name.trim().toLowerCase();
          if (exact) matchedCourseNames.add(exact);
          const nk = normKey(club.name);
          if (nk) matchedCourseNormKeys.add(nk);
          return {
            id: club.id,
            name: club.name,
            city: club.city,
            state: club.state,
            location:
              [club.city, club.state].filter(Boolean).join(', ') ||
              club.country ||
              'Nigeria',
            logo: resolveClubCourseLogo(club.id, club.name, club.logo),
            verifiedProsCount: stats?.verifiedProsCount || 0,
            bookableProsCount: stats?.bookableProsCount || 0,
          };
        });

      const courseOnlyEntries = courses
        .filter((c) => {
          const trimmed = c.name.trim();
          if (!trimmed || /^openclub golf club \d+$/i.test(trimmed)) return false;
          if (c.clubId && matchedClubIds.has(c.clubId)) return false;
          const exact = trimmed.toLowerCase();
          if (matchedCourseNames.has(exact)) return false;
          const nk = normKey(trimmed);
          if (nk && matchedCourseNormKeys.has(nk)) return false;
          matchedCourseNames.add(exact);
          if (nk) matchedCourseNormKeys.add(nk);
          return true;
        })
        .map((c) => ({
          id: `course:${c.id}`,
          name: c.name,
          city: c.city,
          state: c.state,
          location:
            [c.city, c.state].filter(Boolean).join(', ') ||
            c.country ||
            '',
          logo: buildCourseLogoUrl(c.id, c.coverImage, c.updatedAt),
          verifiedProsCount: 0,
          bookableProsCount: 0,
        }));

      allClubs = [...clubEntries, ...courseOnlyEntries];

      // Sort clubs with verified pros first, then alphabetically
      allClubs.sort((a, b) => {
        if (b.verifiedProsCount !== a.verifiedProsCount) {
          return b.verifiedProsCount - a.verifiedProsCount;
        }
        return a.name.localeCompare(b.name);
      });

      this.clubsCache = {
        data: allClubs,
        expiresAt: Date.now() + 5 * 60_000,
        version,
      };
    }
    return allClubs;
  }

  async listClubPros(clubId: string, specialty?: string) {
    const version = getCoursesDataVersion();
    const cacheKey = `${clubId}::${String(specialty || 'all').trim().toLowerCase()}`;
    const hit = this.clubProsCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now() && hit.version === version) {
      return hit.data;
    }
    const data = await this.loadClubPros(clubId, specialty);
    if (this.clubProsCache.size > 500) this.clubProsCache.clear();
    this.clubProsCache.set(cacheKey, { data, expiresAt: Date.now() + 60_000, version });
    return data;
  }

  private async loadClubPros(clubId: string, specialty?: string) {
    let resolvedClubId = clubId;
    if (clubId.startsWith('course:')) {
      const courseId = clubId.slice('course:'.length);
      const course = await this.prisma.course.findUnique({
        where: { id: courseId },
        select: {
          id: true,
          clubId: true,
          name: true,
          city: true,
          state: true,
          coverImage: true,
          updatedAt: true,
        },
      });
      if (!course) throw new NotFoundException('Golf course not found');
      if (!course.clubId) {
        return {
          club: {
            id: clubId,
            name: course.name,
            city: course.city,
            state: course.state,
            logo: buildCourseLogoUrl(course.id, course.coverImage, course.updatedAt),
          },
          pros: [],
        };
      }
      resolvedClubId = course.clubId;
    }

    const club = await this.prisma.club.findUnique({
      where: { id: resolvedClubId },
      select: { id: true, name: true, city: true, state: true, logo: true },
    });
    if (!club) throw new NotFoundException('Golf club not found');

    const pros = await this.prisma.user.findMany({
      where: {
        clubId: resolvedClubId,
        deletedAt: null,
        isVerifiedPro: true,
        OR: [
          { classification: PlayerClassification.PROFESSIONAL },
          { isPro: true },
        ],
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        profilePhoto: true,
        proTourId: true,
        proBio: true,
        proSpecialties: true,
        proExperienceYears: true,
        coachingServices: {
          where: { isActive: true },
          orderBy: { price: 'asc' },
          select: {
            id: true,
            title: true,
            category: true,
            durationMinutes: true,
            price: true,
            currency: true,
          },
        },
        _count: {
          select: {
            proBookings: {
              where: { status: CoachingBookingStatus.COMPLETED },
            },
          },
        },
      },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });

    const specNorm = specialty?.trim().toLowerCase();
    const filtered = pros.filter((p) => {
      if (!specNorm || specNorm === 'all') return true;
      const matchesProSpec = (p.proSpecialties || []).some(
        (s) => s.toLowerCase() === specNorm || s.toLowerCase().includes(specNorm),
      );
      const matchesSvcCat = (p.coachingServices || []).some((svc) => {
        const cat = String(svc.category || '').trim().toLowerCase();
        if (!cat) return false;
        if (specNorm === 'full swing' && cat === 'swing') return true;
        return cat === specNorm || cat.includes(specNorm);
      });
      return matchesProSpec || matchesSvcCat;
    });

    // Resolve the club logo as a lightweight URL (never inline the base64 cover image into every pro row)
    const linkedCourse =
      (await this.prisma.course.findFirst({
        where: { clubId: club.id, coverImage: { not: null } },
        select: { id: true, updatedAt: true },
      })) ||
      (await this.prisma.course.findFirst({
        where: { name: { equals: club.name, mode: 'insensitive' }, coverImage: { not: null } },
        select: { id: true, updatedAt: true },
      }));
    const resolvedClubLogo = linkedCourse
      ? buildCourseLogoUrl(linkedCourse.id, '__DATA_URI__', linkedCourse.updatedAt)
      : club.logo || null;

    return {
      club: { ...club, logo: resolvedClubLogo },
      pros: filtered.map((p) => {
        const minService = p.coachingServices[0] || null;
        return {
          id: p.id,
          name: `${p.firstName || ''} ${p.lastName || ''}`.trim() || 'Club Pro',
          firstName: p.firstName,
          lastName: p.lastName,
          profilePhoto: p.profilePhoto,
          proTourId: p.proTourId,
          proBio: p.proBio,
          proSpecialties: p.proSpecialties || [],
          proExperienceYears: p.proExperienceYears,
          clubName: club.name,
          clubLogo: resolvedClubLogo,
          servicesCount: p.coachingServices.length,
          startingPrice: minService ? minService.price : null,
          currency: minService?.currency || 'NGN',
          completedLessonsCount: p._count.proBookings,
        };
      }),
    };
  }

  async getProProfile(proId: string) {
    const hit = this.proProfileCache.get(proId);
    if (hit && hit.expiresAt > Date.now()) return hit.data;
    const data = await this.loadProProfile(proId);
    if (this.proProfileCache.size > 1000) this.proProfileCache.clear();
    this.proProfileCache.set(proId, { data, expiresAt: Date.now() + 60_000 });
    return data;
  }

  private async loadProProfile(proId: string) {
    const pro = await this.prisma.user.findUnique({
      where: { id: proId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        profilePhoto: true,
        proTourId: true,
        proBio: true,
        proSpecialties: true,
        proExperienceYears: true,
        classification: true,
        isPro: true,
        isVerifiedPro: true,
        deletedAt: true,
        club: {
          select: { id: true, name: true, city: true, state: true, logo: true },
        },
        coachingServices: {
          where: { isActive: true },
          orderBy: { price: 'asc' },
        },
        proAvailability: {
          orderBy: { dayOfWeek: 'asc' },
        },
        _count: {
          select: {
            proBookings: {
              where: { status: CoachingBookingStatus.COMPLETED },
            },
          },
        },
      },
    });

    if (
      !pro ||
      pro.deletedAt ||
      !pro.isVerifiedPro ||
      (pro.classification !== PlayerClassification.PROFESSIONAL && !pro.isPro)
    ) {
      throw new NotFoundException('Verified Club Professional not found');
    }

    const config = await this.getPlatformConfig();

    return {
      id: pro.id,
      name: `${pro.firstName || ''} ${pro.lastName || ''}`.trim() || 'Club Pro',
      profilePhoto: pro.profilePhoto,
      proTourId: pro.proTourId,
      proBio:
        pro.proBio ||
        'Verified Club Professional helping golfers improve swing mechanics, short game, and on-course strategy.',
      proSpecialties: pro.proSpecialties || [],
      proExperienceYears: pro.proExperienceYears ?? 5,
      completedLessonsCount: pro._count.proBookings,
      club: pro.club,
      services: pro.coachingServices,
      availability:
        pro.proAvailability.length > 0
          ? pro.proAvailability
          : DEFAULT_WEEKLY_SCHEDULE,
      platformConfig: {
        platformFeePercent: config.platformFeePercent,
        rescheduleCutoffHours: config.rescheduleCutoffHours,
        maxReschedules: config.maxReschedules,
      },
    };
  }

  async getAvailableSlots(proId: string, serviceId: string, dateStr: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new BadRequestException('Invalid date format. Expected YYYY-MM-DD.');
    }

    const service = await this.prisma.coachingService.findFirst({
      where: { id: serviceId, proId, isActive: true },
    });
    if (!service) {
      throw new NotFoundException('Coaching service not found or inactive');
    }

    const [year, month, day] = dateStr.split('-').map(Number);
    const dayStart = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
    const dayEnd = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
    const dayOfWeek = dayStart.getUTCDay();

    const customAvail = await this.prisma.proAvailability.findMany({
      where: { proId },
    });
    const scheduleRow =
      customAvail.length > 0
        ? customAvail.find((a) => a.dayOfWeek === dayOfWeek)
        : DEFAULT_WEEKLY_SCHEDULE.find((a) => a.dayOfWeek === dayOfWeek);

    if (!scheduleRow || !scheduleRow.isActive) {
      return { date: dateStr, durationMinutes: service.durationMinutes, slots: [] };
    }

    const holdCutoff = new Date(Date.now() - HOLD_MINUTES * 60 * 1000);
    const [existingBookings, blockedSlots] = await Promise.all([
      this.prisma.coachingBooking.findMany({
        where: {
          proId,
          scheduledStart: { lt: dayEnd },
          scheduledEnd: { gt: dayStart },
          OR: [
            { status: CoachingBookingStatus.CONFIRMED },
            {
              status: CoachingBookingStatus.PENDING_PAYMENT,
              createdAt: { gte: holdCutoff },
            },
          ],
        },
        select: { scheduledStart: true, scheduledEnd: true },
      }),
      this.prisma.proBlockedSlot.findMany({
        where: {
          proId,
          startAt: { lt: dayEnd },
          endAt: { gt: dayStart },
        },
        select: { startAt: true, endAt: true },
      }),
    ]);

    const startMin = parseTimeToMinutes(scheduleRow.startTime);
    const endMin = parseTimeToMinutes(scheduleRow.endTime);
    const step = Math.max(30, Math.min(90, service.durationMinutes));
    const now = new Date();
    const slots: Array<{
      startIso: string;
      endIso: string;
      label: string;
      available: boolean;
    }> = [];

    for (let m = startMin; m + service.durationMinutes <= endMin; m += step) {
      const slotStart = new Date(
        Date.UTC(year, month - 1, day, Math.floor(m / 60), m % 60, 0),
      );
      const slotEnd = new Date(
        slotStart.getTime() + service.durationMinutes * 60 * 1000,
      );

      const isPast = slotStart.getTime() <= now.getTime();
      const overlapsBooking = existingBookings.some(
        (b) => slotStart < b.scheduledEnd && slotEnd > b.scheduledStart,
      );
      const overlapsBlock = blockedSlots.some(
        (b) => slotStart < b.endAt && slotEnd > b.startAt,
      );

      slots.push({
        startIso: slotStart.toISOString(),
        endIso: slotEnd.toISOString(),
        label: formatMinutes12h(m),
        available: !isPast && !overlapsBooking && !overlapsBlock,
      });
    }

    return {
      date: dateStr,
      durationMinutes: service.durationMinutes,
      slots,
    };
  }

  // ── 2. PLAYER BOOKING & PAYMENT FLOW ──

  async createBooking(
    playerId: string,
    dto: {
      serviceId: string;
      scheduledStart: string;
      notes?: string;
    },
  ) {
    const service = await this.prisma.coachingService.findUnique({
      where: { id: dto.serviceId },
      include: {
        pro: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            classification: true,
            isPro: true,
            isVerifiedPro: true,
          },
        },
        club: { select: { id: true, name: true, logo: true } },
      },
    });

    if (!service || !service.isActive) {
      throw new NotFoundException('Coaching service not found or unavailable.');
    }
    if (
      !service.pro.isVerifiedPro ||
      (service.pro.classification !== PlayerClassification.PROFESSIONAL &&
        !service.pro.isPro)
    ) {
      throw new ForbiddenException(
        'This coach is no longer a verified Club Professional.',
      );
    }
    if (service.proId === playerId) {
      throw new BadRequestException('You cannot book your own coaching session.');
    }

    const start = new Date(dto.scheduledStart);
    if (Number.isNaN(start.getTime()) || start.getTime() <= Date.now()) {
      throw new BadRequestException('Please select a valid future date and time.');
    }
    const end = new Date(start.getTime() + service.durationMinutes * 60 * 1000);

    // Check slot conflict (CONFIRMED or active 15-min PENDING_PAYMENT hold)
    const holdCutoff = new Date(Date.now() - HOLD_MINUTES * 60 * 1000);
    const conflict = await this.prisma.coachingBooking.findFirst({
      where: {
        proId: service.proId,
        scheduledStart: { lt: end },
        scheduledEnd: { gt: start },
        OR: [
          { status: CoachingBookingStatus.CONFIRMED },
          {
            status: CoachingBookingStatus.PENDING_PAYMENT,
            createdAt: { gte: holdCutoff },
          },
        ],
      },
    });
    if (conflict) {
      throw new ConflictException(
        'This time slot was just reserved by another player. Please choose another available time.',
      );
    }

    const blockedConflict = await this.prisma.proBlockedSlot.findFirst({
      where: {
        proId: service.proId,
        startAt: { lt: end },
        endAt: { gt: start },
      },
    });
    if (blockedConflict) {
      throw new ConflictException('The Pro is unavailable during this time slot.');
    }

    const config = await this.getPlatformConfig();
    const grossAmount = Number(service.price);
    const platformFeePercent = Number(config.platformFeePercent ?? 10);
    const platformFeeAmount = Math.round((grossAmount * platformFeePercent) / 100);
    const totalPaidAmount = grossAmount + platformFeeAmount;
    const proNetAmount = grossAmount;

    let bookingCode = generateBookingCode();
    for (let i = 0; i < 5; i++) {
      const exists = await this.prisma.coachingBooking.findUnique({
        where: { bookingCode },
        select: { id: true },
      });
      if (!exists) break;
      bookingCode = generateBookingCode();
    }

    const paymentReference = `OC_COACH_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

    const booking = await this.prisma.coachingBooking.create({
      data: {
        bookingCode,
        serviceId: service.id,
        proId: service.proId,
        playerId,
        clubId: service.clubId,
        scheduledStart: start,
        scheduledEnd: end,
        durationMinutes: service.durationMinutes,
        grossAmount,
        platformFeePercent,
        platformFeeAmount,
        totalPaidAmount,
        proNetAmount,
        currency: service.currency || 'NGN',
        paymentStatus: CoachingPaymentStatus.PENDING,
        paymentReference,
        status: CoachingBookingStatus.PENDING_PAYMENT,
        notes: dto.notes?.trim() || null,
      },
      include: {
        service: true,
        club: { select: { id: true, name: true, logo: true } },
        pro: {
          select: { id: true, firstName: true, lastName: true, profilePhoto: true },
        },
      },
    });

    // Optional Paystack initialization if key is configured
    let paystackAuthorizationUrl: string | null = null;
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (paystackSecret && totalPaidAmount > 0) {
      try {
        const player = await this.prisma.user.findUnique({
          where: { id: playerId },
          select: { email: true },
        });
        if (player?.email) {
          const resp = await fetch('https://api.paystack.co/transaction/initialize', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${paystackSecret}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email: player.email,
              amount: Math.round(totalPaidAmount * 100),
              currency: booking.currency || 'NGN',
              reference: paymentReference,
              metadata: {
                bookingId: booking.id,
                bookingCode: booking.bookingCode,
                type: 'COACHING_BOOKING',
              },
            }),
          });
          if (resp.ok) {
            const payload = await resp.json().catch(() => null);
            paystackAuthorizationUrl = payload?.data?.authorization_url || null;
          }
        }
      } catch {
        // Fallback to client-side verification flow
      }
    }

    return {
      booking,
      paymentReference,
      paystackAuthorizationUrl,
    };
  }

  async verifyBookingPayment(
    bookingId: string,
    playerId: string,
    incomingReference?: string,
  ) {
    const booking = await this.prisma.coachingBooking.findUnique({
      where: { id: bookingId },
      include: {
        service: true,
        club: { select: { id: true, name: true, logo: true } },
        pro: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
        player: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.playerId !== playerId) {
      throw new ForbiddenException('You can only verify your own booking payment.');
    }
    if (
      booking.status === CoachingBookingStatus.CONFIRMED &&
      booking.paymentStatus === CoachingPaymentStatus.PAID
    ) {
      return booking;
    }

    const ref = incomingReference?.trim() || booking.paymentReference;
    if (!ref) {
      throw new BadRequestException('Payment reference is required.');
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    const isProduction = process.env.NODE_ENV === 'production';

    if (paystackSecret && !ref.startsWith('OC_SIM_')) {
      const resp = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${paystackSecret}`,
            'Content-Type': 'application/json',
          },
        },
      );
      if (!resp.ok) {
        throw new BadRequestException('Paystack could not verify this payment reference.');
      }
      const data = await resp.json().catch(() => null);
      if (data?.data?.status !== 'success') {
        throw new BadRequestException(
          `Payment not completed (status: ${data?.data?.status || 'unknown'}).`,
        );
      }
      const paidKobo = Number(data?.data?.amount ?? 0);
      const expectedKobo = Math.round(booking.totalPaidAmount * 100);
      if (paidKobo < expectedKobo) {
        throw new BadRequestException('Verified payment amount is less than the booking total.');
      }
    } else if (isProduction && !paystackSecret) {
      throw new BadRequestException(
        'Payment gateway verification is required before confirming booking.',
      );
    }

    const confirmed = await this.prisma.coachingBooking.update({
      where: { id: booking.id },
      data: {
        paymentStatus: CoachingPaymentStatus.PAID,
        paymentReference: ref,
        paidAt: new Date(),
        status: CoachingBookingStatus.CONFIRMED,
      },
      include: {
        service: true,
        club: { select: { id: true, name: true, logo: true } },
        pro: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
        player: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    // Notify both Player and Pro (best-effort)
    const playerName =
      `${confirmed.player.firstName || ''} ${confirmed.player.lastName || ''}`.trim() || 'A golfer';
    const proName =
      `${confirmed.pro.firstName || ''} ${confirmed.pro.lastName || ''}`.trim() || 'your Pro';
    const whenLabel = new Date(confirmed.scheduledStart).toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    try {
      await Promise.all([
        this.notifications.createNotification({
          userId: confirmed.proId,
          title: 'New Lesson Booking',
          body: `${playerName} booked "${confirmed.service.title}" for ${whenLabel} (${confirmed.bookingCode}).`,
          type: 'PAYMENT_RECEIVED' as any,
          data: {
            type: 'COACHING_BOOKING',
            bookingId: confirmed.id,
            bookingCode: confirmed.bookingCode,
            serviceTitle: confirmed.service.title,
            playerName,
            scheduledStart: confirmed.scheduledStart,
          },
        }),
        this.notifications.createNotification({
          userId: confirmed.playerId,
          title: 'Lesson Confirmed',
          body: `Your session "${confirmed.service.title}" with Pro ${proName} on ${whenLabel} is confirmed (${confirmed.bookingCode}).`,
          type: 'PAYMENT_RECEIVED' as any,
          data: {
            type: 'COACHING_BOOKING',
            bookingId: confirmed.id,
            bookingCode: confirmed.bookingCode,
            serviceTitle: confirmed.service.title,
            proName,
            scheduledStart: confirmed.scheduledStart,
          },
        }),
      ]);
    } catch {
      // Non-blocking notification failure
    }

    return confirmed;
  }

  async getMyPlayerBookings(playerId: string) {
    const config = await this.getPlatformConfig();
    const bookings = await this.prisma.coachingBooking.findMany({
      where: {
        playerId,
        status: { not: CoachingBookingStatus.PENDING_PAYMENT },
      },
      include: {
        service: { select: { id: true, title: true, durationMinutes: true, category: true } },
        club: { select: { id: true, name: true, logo: true } },
        pro: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
      },
      orderBy: { scheduledStart: 'desc' },
    });

    const nowMs = Date.now();
    const cutoffMs = config.rescheduleCutoffHours * 60 * 60 * 1000;

    return bookings.map((b) => {
      const msUntil = b.scheduledStart.getTime() - nowMs;
      const canReschedule =
        b.status === CoachingBookingStatus.CONFIRMED &&
        msUntil >= cutoffMs &&
        b.rescheduleCount < config.maxReschedules;
      return {
        ...b,
        canReschedule,
        rescheduleCutoffHours: config.rescheduleCutoffHours,
      };
    });
  }

  async rescheduleBooking(
    bookingId: string,
    playerId: string,
    newScheduledStart: string,
  ) {
    const config = await this.getPlatformConfig();
    const booking = await this.prisma.coachingBooking.findUnique({
      where: { id: bookingId },
      include: { service: true },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.playerId !== playerId) {
      throw new ForbiddenException('You can only reschedule your own bookings.');
    }
    if (booking.status !== CoachingBookingStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed bookings can be rescheduled.');
    }

    const cutoffMs = config.rescheduleCutoffHours * 60 * 60 * 1000;
    if (booking.scheduledStart.getTime() - Date.now() < cutoffMs) {
      throw new BadRequestException(
        `Rescheduling is locked within ${config.rescheduleCutoffHours} hours of the scheduled session.`,
      );
    }
    if (booking.rescheduleCount >= config.maxReschedules) {
      throw new BadRequestException(
        `Maximum of ${config.maxReschedules} reschedules reached for this booking.`,
      );
    }

    const nextStart = new Date(newScheduledStart);
    if (Number.isNaN(nextStart.getTime()) || nextStart.getTime() <= Date.now()) {
      throw new BadRequestException('Please choose a valid future time slot.');
    }
    const nextEnd = new Date(
      nextStart.getTime() + booking.durationMinutes * 60 * 1000,
    );

    const holdCutoff = new Date(Date.now() - HOLD_MINUTES * 60 * 1000);
    const conflict = await this.prisma.coachingBooking.findFirst({
      where: {
        id: { not: booking.id },
        proId: booking.proId,
        scheduledStart: { lt: nextEnd },
        scheduledEnd: { gt: nextStart },
        OR: [
          { status: CoachingBookingStatus.CONFIRMED },
          {
            status: CoachingBookingStatus.PENDING_PAYMENT,
            createdAt: { gte: holdCutoff },
          },
        ],
      },
    });
    if (conflict) {
      throw new ConflictException('That time slot is no longer available.');
    }

    const updated = await this.prisma.coachingBooking.update({
      where: { id: booking.id },
      data: {
        originalScheduledStart: booking.originalScheduledStart || booking.scheduledStart,
        scheduledStart: nextStart,
        scheduledEnd: nextEnd,
        rescheduleCount: booking.rescheduleCount + 1,
      },
      include: {
        service: true,
        club: { select: { id: true, name: true, logo: true } },
        pro: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
        player: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    try {
      const playerName =
        `${updated.player?.firstName || ''} ${updated.player?.lastName || ''}`.trim() || 'A player';
      const newWhenLabel = nextStart.toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
      await this.notifications.createNotification({
        userId: updated.proId,
        title: 'Lesson Rescheduled',
        body: `${playerName} rescheduled "${updated.service.title}" (${updated.bookingCode}) to ${newWhenLabel}.`,
        type: 'TOURNAMENT_UPDATE' as any,
        data: {
          type: 'COACHING_BOOKING',
          bookingId: updated.id,
          bookingCode: updated.bookingCode,
          serviceTitle: updated.service.title,
          playerName,
          scheduledStart: updated.scheduledStart,
        },
      });
    } catch {
      // Non-blocking
    }

    return updated;
  }

  // ── 3. VERIFIED PRO STUDIO ENDPOINTS ──

  async getProDashboard(proId: string) {
    const pro = await this.assertVerifiedPro(proId);
    const [services, availability, bookings, payouts, blockedSlots, config] = await Promise.all([
      this.prisma.coachingService.findMany({
        where: { proId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.proAvailability.findMany({
        where: { proId },
        orderBy: { dayOfWeek: 'asc' },
      }),
      this.prisma.coachingBooking.findMany({
        where: {
          proId,
          status: { not: CoachingBookingStatus.PENDING_PAYMENT },
        },
        include: {
          service: { select: { id: true, title: true, durationMinutes: true } },
          player: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              profilePhoto: true,
              handicap: true,
            },
          },
        },
        orderBy: { scheduledStart: 'desc' },
      }),
      this.prisma.proPayoutRequest.findMany({
        where: { proId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.proBlockedSlot.findMany({
        where: {
          proId,
          endAt: { gte: new Date() },
        },
        orderBy: { startAt: 'asc' },
      }),
      this.getPlatformConfig(),
    ]);

    const completedBookings = bookings.filter(
      (b) => b.status === CoachingBookingStatus.COMPLETED && b.paymentStatus === CoachingPaymentStatus.PAID,
    );
    const upcomingConfirmed = bookings.filter(
      (b) => b.status === CoachingBookingStatus.CONFIRMED && b.paymentStatus === CoachingPaymentStatus.PAID,
    );

    const totalCompletedNet = completedBookings.reduce((sum, b) => sum + b.proNetAmount, 0);
    const reservedOrPaidPayouts = payouts
      .filter((p) => p.status !== ProPayoutStatus.REJECTED)
      .reduce((sum, p) => sum + p.amount, 0);
    const totalPaidOut = payouts
      .filter((p) => p.status === ProPayoutStatus.PAID)
      .reduce((sum, p) => sum + p.amount, 0);
    const pendingPayouts = payouts
      .filter((p) => p.status === ProPayoutStatus.PENDING || p.status === ProPayoutStatus.APPROVED)
      .reduce((sum, p) => sum + p.amount, 0);
    const availableEarnings = Math.max(0, totalCompletedNet - reservedOrPaidPayouts);
    const pendingEarnings = upcomingConfirmed.reduce((sum, b) => sum + b.proNetAmount, 0);

    return {
      pro: {
        id: pro.id,
        clubId: pro.clubId,
        isVerifiedPro: pro.isVerifiedPro,
      },
      earnings: {
        availableEarnings,
        pendingEarnings,
        totalCompletedNet,
        totalPaidOut,
        pendingPayouts,
        completedLessonsCount: completedBookings.length,
        upcomingLessonsCount: upcomingConfirmed.length,
        platformFeePercent: config.platformFeePercent,
        currency: services[0]?.currency || 'NGN',
      },
      services,
      availability:
        availability.length > 0 ? availability : DEFAULT_WEEKLY_SCHEDULE,
      bookings,
      payouts,
      blockedSlots,
    };
  }

  async getUnavailableDates(proId: string, days = 30) {
    const safeDays = Math.max(7, Math.min(60, Number(days) || 30));
    const base = new Date();
    const startWindow = new Date(
      Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + 1, 0, 0, 0),
    );
    const endWindow = new Date(
      Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + safeDays + 1, 23, 59, 59),
    );

    const [availRows, blockedSlots] = await Promise.all([
      this.prisma.proAvailability.findMany({ where: { proId } }),
      this.prisma.proBlockedSlot.findMany({
        where: {
          proId,
          startAt: { lte: endWindow },
          endAt: { gte: startWindow },
        },
      }),
    ]);

    const scheduleMap = new Map<number, { startTime: string; endTime: string; isActive: boolean }>();
    const sourceSchedule = availRows.length > 0 ? availRows : DEFAULT_WEEKLY_SCHEDULE;
    for (const row of sourceSchedule) {
      scheduleMap.set(row.dayOfWeek, {
        startTime: row.startTime,
        endTime: row.endTime,
        isActive: row.isActive,
      });
    }

    const unavailableDates: string[] = [];
    for (let i = 1; i <= safeDays; i++) {
      const d = new Date(base.getTime() + i * 86400000);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const iso = `${yyyy}-${mm}-${dd}`;
      const dow = new Date(`${iso}T12:00:00Z`).getUTCDay();
      const rule = scheduleMap.get(dow);

      if (!rule || !rule.isActive) {
        unavailableDates.push(iso);
        continue;
      }

      const workStartMin = parseTimeToMinutes(rule.startTime);
      const workEndMin = parseTimeToMinutes(rule.endTime);
      const workStart = new Date(`${iso}T00:00:00Z`);
      workStart.setUTCMinutes(workStartMin);
      const workEnd = new Date(`${iso}T00:00:00Z`);
      workEnd.setUTCMinutes(workEndMin);

      const fullyBlocked = blockedSlots.some(
        (b) => b.startAt <= workStart && b.endAt >= workEnd,
      );
      if (fullyBlocked) {
        unavailableDates.push(iso);
      }
    }

    return { unavailableDates };
  }

  async createBlockedSlot(
    proId: string,
    dto: {
      startDate: string;
      endDate?: string;
      fullDay?: boolean;
      startTime?: string;
      endTime?: string;
      reason?: string;
    },
  ) {
    const pro = await this.assertVerifiedPro(proId);
    const startDateStr = String(dto.startDate || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDateStr)) {
      throw new BadRequestException('Valid startDate (YYYY-MM-DD) is required.');
    }
    const endDateStr =
      dto.endDate && /^\d{4}-\d{2}-\d{2}$/.test(dto.endDate.trim())
        ? dto.endDate.trim()
        : startDateStr;

    const fullDay = dto.fullDay !== false;
    let startAt: Date;
    let endAt: Date;

    if (fullDay) {
      startAt = new Date(`${startDateStr}T00:00:00.000Z`);
      endAt = new Date(`${endDateStr}T23:59:59.999Z`);
    } else {
      const sMin = parseTimeToMinutes(dto.startTime || '08:00');
      const eMin = parseTimeToMinutes(dto.endTime || '17:00');
      if (eMin <= sMin) {
        throw new BadRequestException('End time must be after start time.');
      }
      startAt = new Date(`${startDateStr}T00:00:00.000Z`);
      startAt.setUTCMinutes(sMin);
      endAt = new Date(`${endDateStr}T00:00:00.000Z`);
      endAt.setUTCMinutes(eMin);
    }

    if (endAt <= startAt) {
      throw new BadRequestException('End date/time must be after start date/time.');
    }

    const confirmedOverlap = await this.prisma.coachingBooking.count({
      where: {
        proId: pro.id,
        status: CoachingBookingStatus.CONFIRMED,
        scheduledStart: { lt: endAt },
        scheduledEnd: { gt: startAt },
      },
    });

    const created = await this.prisma.proBlockedSlot.create({
      data: {
        proId: pro.id,
        startAt,
        endAt,
        reason: dto.reason?.trim() || null,
      },
    });

    return {
      ...created,
      confirmedOverlapCount: confirmedOverlap,
    };
  }

  async deleteBlockedSlot(proId: string, slotId: string) {
    await this.assertVerifiedPro(proId);
    const existing = await this.prisma.proBlockedSlot.findFirst({
      where: { id: slotId, proId },
    });
    if (!existing) throw new NotFoundException('Blocked date not found.');
    await this.prisma.proBlockedSlot.delete({ where: { id: slotId } });
    return { deleted: true, id: slotId };
  }

  async createService(
    proId: string,
    dto: {
      title: string;
      description?: string;
      category?: string;
      durationMinutes: number;
      price: number;
      currency?: string;
    },
  ) {
    const pro = await this.assertVerifiedPro(proId);
    const title = dto.title?.trim();
    if (!title) throw new BadRequestException('Service title is required.');
    const duration = Number(dto.durationMinutes || 60);
    if (!Number.isFinite(duration) || duration < 15 || duration > 360) {
      throw new BadRequestException('Duration must be between 15 and 360 minutes.');
    }
    const price = Number(dto.price);
    if (!Number.isFinite(price) || price <= 0) {
      throw new BadRequestException('Service price must be greater than 0.');
    }

    const created = await this.prisma.coachingService.create({
      data: {
        proId: pro.id,
        clubId: pro.clubId!,
        title,
        description: dto.description?.trim() || null,
        category: dto.category?.trim() || 'Full Swing',
        durationMinutes: Math.round(duration),
        price,
        currency: (dto.currency || 'NGN').toUpperCase(),
        isActive: true,
      },
    });
    this.invalidateClubsCache();
    return created;
  }

  async updateService(
    proId: string,
    serviceId: string,
    dto: {
      title?: string;
      description?: string;
      category?: string;
      durationMinutes?: number;
      price?: number;
      isActive?: boolean;
    },
  ) {
    await this.assertVerifiedPro(proId);
    const existing = await this.prisma.coachingService.findFirst({
      where: { id: serviceId, proId },
    });
    if (!existing) throw new NotFoundException('Service not found.');

    const updated = await this.prisma.coachingService.update({
      where: { id: serviceId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.category !== undefined
          ? { category: dto.category.trim() || 'Full Swing' }
          : {}),
        ...(dto.durationMinutes !== undefined
          ? { durationMinutes: Math.max(15, Math.min(360, Math.round(Number(dto.durationMinutes)))) }
          : {}),
        ...(dto.price !== undefined
          ? { price: Math.max(1, Number(dto.price)) }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: Boolean(dto.isActive) } : {}),
      },
    });
    this.invalidateClubsCache();
    return updated;
  }

  async upsertAvailability(
    proId: string,
    slots: Array<{
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      isActive: boolean;
    }>,
  ) {
    const pro = await this.assertVerifiedPro(proId);
    if (!Array.isArray(slots) || slots.length === 0) {
      throw new BadRequestException('Availability slots are required.');
    }

    await this.prisma.$transaction(
      slots.map((s) =>
        this.prisma.proAvailability.upsert({
          where: {
            proId_dayOfWeek: { proId: pro.id, dayOfWeek: Number(s.dayOfWeek) },
          },
          update: {
            startTime: s.startTime,
            endTime: s.endTime,
            isActive: Boolean(s.isActive),
            clubId: pro.clubId!,
          },
          create: {
            proId: pro.id,
            clubId: pro.clubId!,
            dayOfWeek: Number(s.dayOfWeek),
            startTime: s.startTime,
            endTime: s.endTime,
            isActive: Boolean(s.isActive),
          },
        }),
      ),
    );
    this.proProfileCache.delete(pro.id);

    return this.prisma.proAvailability.findMany({
      where: { proId: pro.id },
      orderBy: { dayOfWeek: 'asc' },
    });
  }

  async markBookingCompleted(proId: string, bookingId: string) {
    await this.assertVerifiedPro(proId);
    const booking = await this.prisma.coachingBooking.findFirst({
      where: { id: bookingId, proId },
    });
    if (!booking) throw new NotFoundException('Booking not found.');
    if (booking.status !== CoachingBookingStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed bookings can be marked completed.');
    }
    if (Date.now() < booking.scheduledStart.getTime()) {
      throw new BadRequestException(
        'This lesson cannot be marked completed before its scheduled start time.',
      );
    }

    return this.prisma.coachingBooking.update({
      where: { id: bookingId },
      data: { status: CoachingBookingStatus.COMPLETED },
    });
  }

  // ── 4. ADMIN OVERSIGHT & VERIFY PRO ENDPOINTS ──

  async verifyProStatus(
    memberId: string,
    dto: {
      isVerifiedPro: boolean;
      proBio?: string;
      proSpecialties?: string[];
      proExperienceYears?: number | null;
      proTourId?: string | null;
    },
    actor: CoachingActor,
  ) {
    const isSuper = actor.role === UserRole.SUPER_ADMIN;
    const isClubAdmin =
      actor.role === UserRole.CLUB_ADMIN || actor.role === UserRole.MANAGER;
    if (!isSuper && !isClubAdmin) {
      throw new ForbiddenException('Only Club Admins or Super Admins can verify Club Pros.');
    }

    const member = await this.prisma.user.findUnique({
      where: { id: memberId },
      select: { id: true, clubId: true, classification: true, isPro: true, deletedAt: true },
    });
    if (!member || member.deletedAt) {
      throw new NotFoundException('Member not found.');
    }
    if (!isSuper && member.clubId !== actor.clubId) {
      throw new ForbiddenException('You can only verify professionals belonging to your own club.');
    }

    const nextVerified = Boolean(dto.isVerifiedPro);

    const updated = await this.prisma.user.update({
      where: { id: memberId },
      data: {
        isVerifiedPro: nextVerified,
        ...(nextVerified
          ? {
              classification: PlayerClassification.PROFESSIONAL,
              isPro: true,
            }
          : {}),
        ...(dto.proBio !== undefined ? { proBio: dto.proBio?.trim() || null } : {}),
        ...(dto.proSpecialties !== undefined
          ? { proSpecialties: Array.isArray(dto.proSpecialties) ? dto.proSpecialties : [] }
          : {}),
        ...(dto.proExperienceYears !== undefined
          ? {
              proExperienceYears:
                dto.proExperienceYears === null
                  ? null
                  : Math.max(0, Math.min(70, Math.round(Number(dto.proExperienceYears)))),
            }
          : {}),
        ...(dto.proTourId !== undefined ? { proTourId: dto.proTourId?.trim() || null } : {}),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        clubId: true,
        classification: true,
        isPro: true,
        isVerifiedPro: true,
        proTourId: true,
        proBio: true,
        proSpecialties: true,
        proExperienceYears: true,
        club: { select: { name: true } },
      },
    });
    this.invalidateClubsCache();

    // Send Mobile App Notification + Email to the Pro about their verification status
    const clubName = updated.club?.name || 'your Golf Club';
    const firstName = updated.firstName || 'Pro';
    try {
      await this.notifications.createNotification({
        userId: updated.id,
        title: nextVerified
          ? 'Verified Club Pro Approved'
          : 'Pro Verification Status Updated',
        body: nextVerified
          ? `Congratulations! You are now a Verified Club Pro at ${clubName}. Open My Coaching Studio to publish lessons and accept bookings.`
          : `Your Verified Club Pro coaching status at ${clubName} has been paused by an administrator.`,
        type: 'SYSTEM_ANNOUNCEMENT' as any,
        data: {
          type: 'PRO_VERIFICATION',
          isVerifiedPro: nextVerified,
          clubName,
        },
      });
    } catch {
      // Non-blocking notification failure
    }
    if (updated.email) {
      void this.emailService
        .sendProVerificationStatusEmail(updated.email, firstName, nextVerified, clubName)
        .catch(() => null);
    }

    return updated;
  }

  async listAdminOverview(
    actor: CoachingActor,
    filters?: { clubId?: string; status?: string; search?: string },
  ) {
    const isSuper = actor.role === UserRole.SUPER_ADMIN;
    const effectiveClubId = isSuper ? filters?.clubId || undefined : actor.clubId || undefined;
    if (!isSuper && !effectiveClubId) {
      throw new ForbiddenException('No club associated with your admin account.');
    }

    const whereBookings: any = {
      status: { not: CoachingBookingStatus.PENDING_PAYMENT },
      ...(effectiveClubId ? { clubId: effectiveClubId } : {}),
      ...(filters?.status && filters.status !== 'ALL'
        ? { status: filters.status as CoachingBookingStatus }
        : {}),
    };
    if (filters?.search?.trim()) {
      const q = filters.search.trim();
      whereBookings.OR = [
        { bookingCode: { contains: q, mode: 'insensitive' } },
        { player: { firstName: { contains: q, mode: 'insensitive' } } },
        { player: { lastName: { contains: q, mode: 'insensitive' } } },
        { pro: { firstName: { contains: q, mode: 'insensitive' } } },
        { pro: { lastName: { contains: q, mode: 'insensitive' } } },
        { service: { title: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [bookings, pros, config] = await Promise.all([
      this.prisma.coachingBooking.findMany({
        where: whereBookings,
        include: {
          service: { select: { id: true, title: true, durationMinutes: true } },
          club: { select: { id: true, name: true, logo: true } },
          pro: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
          player: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.user.findMany({
        where: {
          deletedAt: null,
          ...(effectiveClubId ? { clubId: effectiveClubId } : {}),
          OR: [
            { classification: PlayerClassification.PROFESSIONAL },
            { isPro: true },
            { isVerifiedPro: true },
          ],
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          profilePhoto: true,
          proTourId: true,
          isVerifiedPro: true,
          proBio: true,
          proSpecialties: true,
          proExperienceYears: true,
          club: { select: { id: true, name: true, logo: true } },
          _count: {
            select: {
              coachingServices: { where: { isActive: true } },
              proBookings: { where: { status: CoachingBookingStatus.COMPLETED } },
            },
          },
        },
        orderBy: [{ isVerifiedPro: 'desc' }, { firstName: 'asc' }],
      }),
      this.getPlatformConfig(),
    ]);

    const paidBookings = bookings.filter(
      (b) => b.paymentStatus === CoachingPaymentStatus.PAID,
    );
    const confirmedUpcoming = bookings.filter(
      (b) => b.status === CoachingBookingStatus.CONFIRMED,
    ).length;
    const grossVolume = paidBookings.reduce((s, b) => s + b.grossAmount, 0);
    const platformCommission = paidBookings.reduce((s, b) => s + b.platformFeeAmount, 0);

    return {
      stats: {
        totalBookings: bookings.length,
        confirmedUpcoming,
        grossVolume,
        platformCommission,
        verifiedProsCount: pros.filter((p) => p.isVerifiedPro).length,
      },
      config,
      bookings,
      pros,
    };
  }

  // ── 5. PRO PAYOUTS, TRANSACTIONS & ADMIN PRO DETAIL VIEW ──

  async getProPayoutsAndTransactions(proId: string) {
    const pro = await this.assertVerifiedPro(proId);
    const [paidBookings, payouts] = await Promise.all([
      this.prisma.coachingBooking.findMany({
        where: {
          proId: pro.id,
          paymentStatus: CoachingPaymentStatus.PAID,
        },
        include: {
          service: { select: { id: true, title: true, category: true, durationMinutes: true } },
          player: { select: { id: true, firstName: true, lastName: true, email: true } },
          club: { select: { id: true, name: true } },
        },
        orderBy: { paidAt: 'desc' },
      }),
      this.prisma.proPayoutRequest.findMany({
        where: { proId: pro.id },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const completedNet = paidBookings
      .filter((b) => b.status === CoachingBookingStatus.COMPLETED)
      .reduce((s, b) => s + b.proNetAmount, 0);
    const pendingLessonsNet = paidBookings
      .filter((b) => b.status === CoachingBookingStatus.CONFIRMED)
      .reduce((s, b) => s + b.proNetAmount, 0);
    const reservedOrPaid = payouts
      .filter((p) => p.status !== ProPayoutStatus.REJECTED)
      .reduce((s, p) => s + p.amount, 0);
    const totalPaidOut = payouts
      .filter((p) => p.status === ProPayoutStatus.PAID)
      .reduce((s, p) => s + p.amount, 0);
    const pendingPayouts = payouts
      .filter((p) => p.status === ProPayoutStatus.PENDING || p.status === ProPayoutStatus.APPROVED)
      .reduce((s, p) => s + p.amount, 0);

    return {
      summary: {
        totalEarned: completedNet + pendingLessonsNet,
        completedNet,
        availableBalance: Math.max(0, completedNet - reservedOrPaid),
        pendingLessonsNet,
        pendingPayouts,
        totalPaidOut,
        currency: paidBookings[0]?.currency || 'NGN',
      },
      transactions: paidBookings,
      payouts,
    };
  }

  async requestProPayout(
    proId: string,
    dto: {
      amount: number;
      bankName: string;
      accountNumber: string;
      accountName: string;
      idempotencyKey?: string;
    },
  ) {
    const pro = await this.assertVerifiedPro(proId);
    const amount = Number(dto.amount);
    if (!Number.isFinite(amount) || amount < 1000) {
      throw new BadRequestException('Minimum payout request is ₦1,000.');
    }
    const bankName = dto.bankName?.trim();
    const accountNumber = dto.accountNumber?.replace(/\s+/g, '').trim();
    const accountName = dto.accountName?.trim();
    if (!bankName || !accountNumber || !accountName) {
      throw new BadRequestException('Bank name, account number, and account name are required.');
    }
    if (!/^\d{10}$/.test(accountNumber)) {
      throw new BadRequestException('Account number must be a valid 10-digit NUBAN number.');
    }
    const trimmedKey = dto.idempotencyKey?.trim() || undefined;

    return this.withProWalletLock(pro.id, async () => {
      // 1. Fast-path idempotency check (prevents duplicate submissions on retries/double-taps)
      if (trimmedKey) {
        const existingByKey = await this.prisma.proPayoutRequest.findUnique({
          where: { idempotencyKey: trimmedKey },
        });
        if (existingByKey) {
          if (existingByKey.proId !== pro.id) {
            throw new ConflictException('Duplicate payout reference detected.');
          }
          return existingByKey;
        }
      }

      // 2. 60-second identical pending request deduplication
      const pendingList = await this.prisma.proPayoutRequest.findMany({
        where: { proId: pro.id, status: ProPayoutStatus.PENDING },
        orderBy: { createdAt: 'desc' },
        take: 10,
      });
      const nowMs = Date.now();
      const recentDup = pendingList.find((req) => {
        const createdMs = req.createdAt ? new Date(req.createdAt).getTime() : 0;
        const within60s = nowMs - createdMs >= 0 && nowMs - createdMs < 60_000;
        return (
          within60s &&
          Number(req.amount) === amount &&
          req.accountNumber === accountNumber &&
          req.bankName.toLowerCase() === bankName.toLowerCase()
        );
      });
      if (recentDup) {
        return recentDup;
      }

      // 3. Reconcile available balance (strictly COMPLETED lessons minus reserved/paid payouts) inside mutex lock
      const ledger = await this.getProPayoutsAndTransactions(pro.id);
      if (amount > ledger.summary.availableBalance) {
        throw new BadRequestException(
          `Requested amount exceeds your available balance (₦${Math.round(ledger.summary.availableBalance).toLocaleString()}). Upcoming uncompleted lessons remain in pending settlement.`,
        );
      }

      const ref = `PRO-PAY-${Math.floor(100000 + Math.random() * 900000)}`;
      const payout = await this.prisma.proPayoutRequest.create({
        data: {
          reference: ref,
          idempotencyKey: trimmedKey,
          proId: pro.id,
          clubId: pro.clubId || null,
          amount,
          currency: ledger.summary.currency || 'NGN',
          bankName,
          accountNumber,
          accountName,
          status: ProPayoutStatus.PENDING,
        },
      });

      try {
        await this.notifications.createNotification({
          userId: pro.id,
          title: 'Payout Request Submitted',
          body: `Your payout request of ₦${Math.round(amount).toLocaleString()} (${ref}) to ${bankName} is pending Super Admin review.`,
          type: 'WITHDRAWAL_REQUESTED' as any,
          data: { type: 'COACHING_PAYOUT', payoutId: payout.id, reference: ref },
        });
      } catch {
        // Non-blocking
      }

      return payout;
    });
  }

  async getAdminProDetails(actor: CoachingActor, memberId: string) {
    const isSuper = actor.role === UserRole.SUPER_ADMIN;
    const pro = await this.prisma.user.findUnique({
      where: { id: memberId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        profilePhoto: true,
        classification: true,
        isPro: true,
        isVerifiedPro: true,
        proTourId: true,
        proBio: true,
        proSpecialties: true,
        proExperienceYears: true,
        clubId: true,
        club: { select: { id: true, name: true, city: true, state: true, logo: true } },
      },
    });
    if (!pro) throw new NotFoundException('Professional not found.');
    if (!isSuper && pro.clubId !== actor.clubId) {
      throw new ForbiddenException('You can only inspect professionals in your own club.');
    }

    const [services, bookings, payouts] = await Promise.all([
      this.prisma.coachingService.findMany({
        where: { proId: pro.id },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.coachingBooking.findMany({
        where: {
          proId: pro.id,
          status: { not: CoachingBookingStatus.PENDING_PAYMENT },
        },
        include: {
          service: { select: { id: true, title: true, category: true, durationMinutes: true } },
          player: { select: { id: true, firstName: true, lastName: true, email: true } },
          club: { select: { id: true, name: true } },
        },
        orderBy: { scheduledStart: 'desc' },
      }),
      this.prisma.proPayoutRequest.findMany({
        where: { proId: pro.id },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const paid = bookings.filter((b) => b.paymentStatus === CoachingPaymentStatus.PAID);
    const completedNet = paid
      .filter((b) => b.status === CoachingBookingStatus.COMPLETED)
      .reduce((s, b) => s + b.proNetAmount, 0);
    const grossVolume = paid.reduce((s, b) => s + b.grossAmount, 0);
    const platformCommission = paid.reduce((s, b) => s + b.platformFeeAmount, 0);
    const netEarned = paid.reduce((s, b) => s + b.proNetAmount, 0);
    const totalPaidOut = payouts
      .filter((p) => p.status === ProPayoutStatus.PAID)
      .reduce((s, p) => s + p.amount, 0);
    const reservedOrPaid = payouts
      .filter((p) => p.status !== ProPayoutStatus.REJECTED)
      .reduce((s, p) => s + p.amount, 0);

    return {
      pro,
      services,
      bookings,
      payouts,
      earnings: {
        grossVolume,
        platformCommission,
        netEarned,
        completedNet,
        totalPaidOut,
        availableBalance: Math.max(0, completedNet - reservedOrPaid),
      },
    };
  }

  async listAdminPayoutsAndTransactions(
    actor: CoachingActor,
    filters?: { clubId?: string; status?: string },
  ) {
    const isSuper = actor.role === UserRole.SUPER_ADMIN;
    const effectiveClubId = isSuper ? filters?.clubId || undefined : actor.clubId || undefined;
    if (!isSuper && !effectiveClubId) {
      throw new ForbiddenException('No club associated with your admin account.');
    }

    const [payouts, transactions] = await Promise.all([
      this.prisma.proPayoutRequest.findMany({
        where: {
          ...(effectiveClubId ? { clubId: effectiveClubId } : {}),
          ...(filters?.status && filters.status !== 'ALL'
            ? { status: filters.status as ProPayoutStatus }
            : {}),
        },
        include: {
          pro: {
            select: { id: true, firstName: true, lastName: true, email: true, profilePhoto: true },
          },
          club: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 150,
      }),
      this.prisma.coachingBooking.findMany({
        where: {
          paymentStatus: CoachingPaymentStatus.PAID,
          ...(effectiveClubId ? { clubId: effectiveClubId } : {}),
        },
        include: {
          service: { select: { id: true, title: true, category: true, durationMinutes: true } },
          pro: { select: { id: true, firstName: true, lastName: true, email: true } },
          player: { select: { id: true, firstName: true, lastName: true, email: true } },
          club: { select: { id: true, name: true } },
        },
        orderBy: { paidAt: 'desc' },
        take: 150,
      }),
    ]);

    return {
      stats: {
        totalTransactions: transactions.length,
        totalGross: transactions.reduce((s, t) => s + t.grossAmount, 0),
        totalCommission: transactions.reduce((s, t) => s + t.platformFeeAmount, 0),
        totalProNet: transactions.reduce((s, t) => s + t.proNetAmount, 0),
        pendingPayoutsCount: payouts.filter((p) => p.status === ProPayoutStatus.PENDING).length,
        pendingPayoutsAmount: payouts
          .filter((p) => p.status === ProPayoutStatus.PENDING || p.status === ProPayoutStatus.APPROVED)
          .reduce((s, p) => s + p.amount, 0),
        paidOutAmount: payouts
          .filter((p) => p.status === ProPayoutStatus.PAID)
          .reduce((s, p) => s + p.amount, 0),
      },
      payouts,
      transactions,
    };
  }

  async processAdminPayout(
    actor: CoachingActor,
    payoutId: string,
    dto: { status: 'APPROVED' | 'PAID' | 'REJECTED'; adminNotes?: string },
  ) {
    if (actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only Super Admins can process Pro payout requests.');
    }
    const lookup = await this.prisma.proPayoutRequest.findUnique({
      where: { id: payoutId },
      select: { id: true, proId: true },
    });
    if (!lookup) throw new NotFoundException('Payout request not found.');

    return this.withProWalletLock(lookup.proId, async () => {
      const existing = await this.prisma.proPayoutRequest.findUnique({
        where: { id: payoutId },
      });
      if (!existing) throw new NotFoundException('Payout request not found.');
      if (existing.status === ProPayoutStatus.PAID || existing.status === ProPayoutStatus.REJECTED) {
        throw new BadRequestException('This payout request has already been finalized.');
      }
      if (existing.status === ProPayoutStatus.APPROVED && dto.status === 'APPROVED') {
        throw new BadRequestException('This payout request is already approved.');
      }

      const updated = await this.prisma.proPayoutRequest.update({
        where: { id: payoutId },
        data: {
          status: dto.status as ProPayoutStatus,
          adminNotes: dto.adminNotes?.trim() || existing.adminNotes,
          processedById: actor.id,
          processedAt: new Date(),
        },
      });

      try {
        const statusTitle =
          dto.status === 'PAID'
            ? 'Payout Disbursed'
            : dto.status === 'APPROVED'
              ? 'Payout Approved'
              : 'Payout Request Declined';
        const notifType =
          dto.status === 'REJECTED' ? 'WITHDRAWAL_REJECTED' : 'WITHDRAWAL_APPROVED';
        await this.notifications.createNotification({
          userId: updated.proId,
          title: statusTitle,
          body:
            dto.status === 'PAID'
              ? `Your payout of ₦${Math.round(updated.amount).toLocaleString()} (${updated.reference}) has been sent to ${updated.bankName}.`
              : dto.status === 'APPROVED'
                ? `Your payout request of ₦${Math.round(updated.amount).toLocaleString()} (${updated.reference}) was approved and queued for disbursement.`
                : `Your payout request (${updated.reference}) was declined.${dto.adminNotes ? ` Note: ${dto.adminNotes}` : ''}`,
          type: notifType as any,
          data: { type: 'COACHING_PAYOUT', payoutId: updated.id, reference: updated.reference },
        });
      } catch {
        // Non-blocking
      }

      return updated;
    });
  }

  // ── 5. PRO COACHING APPLICATIONS (PLAYER SUBMIT → SUPER ADMIN ONLY REVIEW) ──

  async getMyProApplication(userId: string) {
    const [user, latest] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          isPro: true,
          isVerifiedPro: true,
          proTourId: true,
          proBio: true,
          proSpecialties: true,
          proExperienceYears: true,
          club: { select: { name: true } },
        },
      }),
      (this.prisma as any).proCoachingApplication.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      isVerifiedPro: Boolean(user?.isVerifiedPro),
      isPro: Boolean(user?.isPro),
      clubName: user?.club?.name || null,
      application: latest || null,
    };
  }

  async submitProApplication(
    userId: string,
    dto: {
      clubName?: string;
      proTourId?: string;
      experienceYears?: number;
      specialties?: string[];
      bio: string;
      certifications?: string;
      idDocumentUrl?: string;
      idDocumentName?: string;
      proCertificateUrl?: string;
      proCertificateName?: string;
    },
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        profilePhoto: true,
        isPro: true,
        classification: true,
        isVerifiedPro: true,
        club: { select: { name: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const isProfessionalAccount =
      Boolean(user.isPro) || user.classification === PlayerClassification.PROFESSIONAL;
    if (!isProfessionalAccount) {
      throw new ForbiddenException(
        'Only players classified as Professional can apply for Pro Coaching Mode.',
      );
    }
    if (user.isVerifiedPro) {
      throw new BadRequestException('Your account is already approved as a Verified Club Pro.');
    }
    if (!user.profilePhoto || !String(user.profilePhoto).trim()) {
      throw new BadRequestException(
        'A profile picture is required before applying for Pro Coaching Mode. Please upload one in Edit Profile first.',
      );
    }

    const bio = String(dto.bio || '').trim();
    if (bio.length < 15) {
      throw new BadRequestException('Please provide a brief coaching bio (at least 15 characters).');
    }

    const rawIdDoc = String(dto.idDocumentUrl || '').trim();
    const rawCertDoc = String(dto.proCertificateUrl || '').trim();
    if (!rawIdDoc) {
      throw new BadRequestException('Please upload a valid Means of Identification.');
    }
    if (!rawCertDoc) {
      throw new BadRequestException('Please upload your Golf Professional Certificate.');
    }
    // Enforce generous object-storage limits when S3/R2/Hetzner is active, tight DB limits otherwise
    const maxPdfLen = this.uploadsService?.isConfigured() ? 28_000_000 : 2_800_000;
    const validateDocSize = (raw: string, label: string) => {
      if (raw.startsWith('data:image/')) {
        if (raw.length > 12_000_000) {
          throw new BadRequestException(`${label} image is too large. Please upload an image under 10MB.`);
        }
      } else if (raw.startsWith('data:application/pdf;base64,') && raw.length > maxPdfLen) {
        throw new BadRequestException(
          `${label} PDF exceeds maximum size limit. Please upload a compressed PDF or JPG/PNG photo.`,
        );
      }
    };
    validateDocSize(rawIdDoc, 'Means of Identification');
    validateDocSize(rawCertDoc, 'Golf Professional Certificate');

    const processDoc = async (raw: string, stem: string): Promise<string> => {
      if (this.uploadsService) {
        return (await this.uploadsService.offloadMediaValue(raw, 'document', stem)) || raw;
      }
      if (raw.startsWith('data:image/')) {
        return (await optimizeImageDataUri(raw, 'banner')) || raw;
      }
      return raw;
    };

    const existingPending = await (this.prisma as any).proCoachingApplication.findFirst({
      where: { userId, status: 'PENDING' },
    });
    if (existingPending) {
      throw new BadRequestException(
        'You already have a pending Pro Coaching application under Super Admin review.',
      );
    }

    const [optimizedIdDoc, optimizedCertDoc] = await Promise.all([
      processDoc(rawIdDoc, `id_${userId}`),
      processDoc(rawCertDoc, `cert_${userId}`),
    ]);

    const specialties = Array.isArray(dto.specialties)
      ? dto.specialties.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
      : [];

    const created = await (this.prisma as any).proCoachingApplication.create({
      data: {
        userId,
        clubName: dto.clubName?.trim() || user.club?.name || null,
        proTourId: dto.proTourId?.trim() || null,
        specialties,
        bio,
        certifications: dto.certifications?.trim() || null,
        idDocumentUrl: optimizedIdDoc,
        idDocumentName: dto.idDocumentName?.trim()?.slice(0, 140) || 'Means_of_Identification',
        proCertificateUrl: optimizedCertDoc,
        proCertificateName: dto.proCertificateName?.trim()?.slice(0, 140) || 'Golf_Professional_Certificate',
        status: 'PENDING',
      },
    });

    // Notify Super Admins ONLY
    try {
      const superAdmins = await this.prisma.user.findMany({
        where: { role: UserRole.SUPER_ADMIN, deletedAt: null },
        select: { id: true },
      });
      const applicantName =
        `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
      await Promise.all(
        superAdmins.map((admin) =>
          this.notifications.createNotification({
            userId: admin.id,
            title: 'New Pro Coaching Application',
            body: `${applicantName} applied for Verified Pro Coaching Mode${created.clubName ? ` (${created.clubName})` : ''}.`,
            type: 'SYSTEM' as any,
            data: {
              type: 'PRO_COACHING_APPLICATION',
              applicationId: created.id,
              applicantUserId: user.id,
            },
          }),
        ),
      );
    } catch {
      // Non-blocking
    }

    return created;
  }

  async listAdminProApplications(actor: any, status?: string) {
    if (actor?.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only Super Administrators can view Pro Coaching applications.',
      );
    }
    const where: any = {};
    if (status && ['PENDING', 'APPROVED', 'REJECTED'].includes(status.toUpperCase())) {
      where.status = status.toUpperCase();
    }
    const rawItems = await (this.prisma as any).proCoachingApplication.findMany({
      where,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 200,
      select: {
        id: true,
        userId: true,
        clubId: true,
        clubName: true,
        proTourId: true,
        experienceYears: true,
        certifications: true,
        specialties: true,
        bio: true,
        idDocumentName: true,
        proCertificateName: true,
        status: true,
        reviewNotes: true,
        reviewedById: true,
        reviewedAt: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            handicap: true,
            isVerifiedPro: true,
            club: { select: { id: true, name: true } },
          },
        },
      },
    });
    const items = rawItems.map((row: any) => ({
      ...row,
      hasIdDocument: Boolean(row.idDocumentName),
      hasProCertificate: Boolean(row.proCertificateName),
    }));
    return {
      items,
      pendingCount: items.filter((i: any) => i.status === 'PENDING').length,
    };
  }

  async getAdminProApplicationById(actor: any, applicationId: string) {
    if (actor?.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only Super Administrators can view Pro Coaching applications.',
      );
    }
    const app = await (this.prisma as any).proCoachingApplication.findUnique({
      where: { id: applicationId },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            profilePhoto: true,
            handicap: true,
            classification: true,
            isPro: true,
            isVerifiedPro: true,
            city: true,
            state: true,
            country: true,
            createdAt: true,
            club: { select: { id: true, name: true, city: true, state: true } },
          },
        },
      },
    });
    if (!app) {
      throw new NotFoundException('Pro Coaching application not found.');
    }
    return app;
  }

  async reviewAdminProApplication(
    actor: any,
    applicationId: string,
    dto: { status: 'APPROVED' | 'REJECTED'; reviewNotes?: string },
  ) {
    if (actor?.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only Super Administrators can review Pro Coaching applications.',
      );
    }
    const existing = await (this.prisma as any).proCoachingApplication.findUnique({
      where: { id: applicationId },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true, updatedAt: true },
        },
      },
    });
    if (!existing) {
      throw new NotFoundException('Pro Coaching application not found.');
    }

    const updated = await (this.prisma as any).proCoachingApplication.update({
      where: { id: applicationId },
      data: {
        status: dto.status,
        reviewNotes: dto.reviewNotes?.trim() || null,
        reviewedById: actor.id,
        reviewedAt: new Date(),
      },
    });

    if (dto.status === 'APPROVED') {
      await this.prisma.user.update({
        where: { id: existing.userId },
        data: {
          isVerifiedPro: true,
          isPro: true,
          proBio: existing.bio,
          proSpecialties: existing.specialties || [],
          proExperienceYears: existing.experienceYears,
          proTourId: existing.proTourId || undefined,
          updatedAt: existing.user.updatedAt,
        },
      });
    }

    try {
      await this.notifications.createNotification({
        userId: existing.userId,
        title:
          dto.status === 'APPROVED'
            ? 'Pro Coaching Mode Approved!'
            : 'Pro Coaching Application Update',
        body:
          dto.status === 'APPROVED'
            ? 'Congratulations! Your Verified Club Pro application has been approved. You can now open Coaching Studio and accept bookings.'
            : `Your Pro Coaching application was not approved at this time.${dto.reviewNotes ? ` Note: ${dto.reviewNotes}` : ''}`,
        type: 'SYSTEM' as any,
        data: {
          type: 'PRO_COACHING_APPLICATION_REVIEW',
          applicationId: updated.id,
          status: dto.status,
        },
      });
    } catch {
      // Non-blocking
    }

    return updated;
  }
}
