import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  CoachingBookingStatus,
  CoachingPaymentStatus,
  Gender,
  PlayerClassification,
  ProPayoutStatus,
  RegistrationStatus,
  TournamentStatus,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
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
const RESCHEDULE_PROPOSAL_TTL_MS = 48 * 60 * 60 * 1000; // Pro-proposed new times expire after 48h
const DISPUTE_WINDOW_MS = 48 * 60 * 60 * 1000; // 48h student dispute window after completion
const AUTO_COMPLETE_AFTER_MS = 24 * 60 * 60 * 1000; // Auto-complete unmarked lessons 24h after end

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
        platformFeePercent: 0.0,
        monthlyPlanPrice: 10000.0,
        midYearlyPlanPrice: 55000.0,
        yearlyPlanPrice: 100000.0,
        flatBookingFee: 500.0,
        rescheduleCutoffHours: 0,
        maxReschedules: 99,
      },
    });
  }

  async updatePlatformConfig(
    actor: CoachingActor,
    dto: {
      platformFeePercent?: number;
      monthlyPlanPrice?: number;
      midYearlyPlanPrice?: number;
      yearlyPlanPrice?: number;
      flatBookingFee?: number;
      rescheduleCutoffHours?: number;
      maxReschedules?: number;
    },
  ) {
    if (actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only a Super Administrator can update coaching pricing and plan settings.',
      );
    }
    const monthly =
      dto.monthlyPlanPrice !== undefined
        ? Math.max(0, Math.round(Number(dto.monthlyPlanPrice)))
        : undefined;
    const midYearly =
      dto.midYearlyPlanPrice !== undefined
        ? Math.max(0, Math.round(Number(dto.midYearlyPlanPrice)))
        : undefined;
    const yearly =
      dto.yearlyPlanPrice !== undefined
        ? Math.max(0, Math.round(Number(dto.yearlyPlanPrice)))
        : undefined;
    const flatFee =
      dto.flatBookingFee !== undefined
        ? Math.max(0, Math.round(Number(dto.flatBookingFee)))
        : undefined;
    const cutoff =
      dto.rescheduleCutoffHours !== undefined
        ? Math.max(0, Math.min(168, Math.round(Number(dto.rescheduleCutoffHours))))
        : undefined;
    const maxRes =
      dto.maxReschedules !== undefined
        ? Math.max(0, Math.min(99, Math.round(Number(dto.maxReschedules))))
        : undefined;

    await this.getPlatformConfig();
    this.platformConfigCache = null;
    this.proProfileCache.clear();
    return this.prisma.coachingPlatformConfig.update({
      where: { id: 'default' },
      data: {
        platformFeePercent: 0,
        ...(monthly !== undefined ? { monthlyPlanPrice: monthly } : {}),
        ...(midYearly !== undefined ? { midYearlyPlanPrice: midYearly } : {}),
        ...(yearly !== undefined ? { yearlyPlanPrice: yearly } : {}),
        ...(flatFee !== undefined ? { flatBookingFee: flatFee } : {}),
        ...(cutoff !== undefined ? { rescheduleCutoffHours: cutoff } : {}),
        ...(maxRes !== undefined ? { maxReschedules: maxRes } : {}),
      },
    });
  }

  async initializeProPlanPayment(proId: string, planType: 'MONTHLY' | 'MID_YEARLY' | 'YEARLY') {
    const pro = await this.assertVerifiedPro(proId);
    const config = await this.getPlatformConfig();
    const upper = String(planType || '').toUpperCase();
    const normalized: 'MONTHLY' | 'MID_YEARLY' | 'YEARLY' =
      upper === 'YEARLY' ? 'YEARLY' : upper === 'MID_YEARLY' ? 'MID_YEARLY' : 'MONTHLY';
    const amount =
      normalized === 'YEARLY'
        ? Number((config as any).yearlyPlanPrice ?? 100000)
        : normalized === 'MID_YEARLY'
          ? Number((config as any).midYearlyPlanPrice ?? 55000)
          : Number((config as any).monthlyPlanPrice ?? 10000);
    const paymentReference = `OC_PROPLAN_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

    const payment = await this.prisma.proPlanPayment.create({
      data: {
        proId: pro.id,
        planType: normalized,
        amount,
        currency: 'NGN',
        paymentStatus: CoachingPaymentStatus.PENDING,
        paymentReference,
      },
    });

    let paystackAuthorizationUrl: string | null = null;
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    const hasRealPaystackKey = this.isUsablePaystackSecret(paystackSecret);

    if (hasRealPaystackKey && amount > 0 && pro.email) {
      try {
        const resp = await fetch('https://api.paystack.co/transaction/initialize', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${paystackSecret}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: pro.email,
            amount: Math.round(amount * 100),
            currency: 'NGN',
            reference: paymentReference,
            metadata: {
              type: 'PRO_COACHING_PLAN',
              kind: 'PRO_COACHING_PLAN',
              proId: pro.id,
              planType: normalized,
              custom_fields: [
                { display_name: 'Payment Category', variable_name: 'payment_category', value: 'Pro Coaching Plan' },
                {
                  display_name: 'Plan Tier',
                  variable_name: 'plan_tier',
                  value:
                    normalized === 'YEARLY'
                      ? 'Yearly (365 Days)'
                      : normalized === 'MID_YEARLY'
                        ? 'Mid-Yearly (180 Days)'
                        : 'Monthly (30 Days)',
                },
                { display_name: 'Pro Email', variable_name: 'pro_email', value: pro.email },
              ],
            },
          }),
        });
        const psData = (await resp.json().catch(() => null)) as any;
        if (resp.ok && psData?.status && psData?.data?.authorization_url) {
          paystackAuthorizationUrl = psData.data.authorization_url;
        }
      } catch {
        // Fall back to reference verification if Paystack unreachable
      }
    }

    return {
      payment,
      paymentReference,
      paystackAuthorizationUrl,
      mode: paystackAuthorizationUrl ? 'PAYSTACK' : 'SANDBOX',
      amount,
      planType: normalized,
      currency: 'NGN',
    };
  }

  async verifyProPlanPayment(proId: string, paymentReference: string) {
    const ref = String(paymentReference || '').trim();
    if (!ref) throw new BadRequestException('Payment reference is required.');

    const payment = await this.prisma.proPlanPayment.findUnique({
      where: { paymentReference: ref },
    });
    if (!payment) throw new NotFoundException('Plan payment record not found.');
    if (payment.proId !== proId) {
      throw new ForbiddenException('You can only verify your own subscription payment.');
    }

    if (payment.paymentStatus === CoachingPaymentStatus.PAID) {
      return {
        alreadyPaid: true,
        payment,
        hasActivePlan: true,
      };
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    const hasRealPaystackKey = this.isUsablePaystackSecret(paystackSecret);

    if (hasRealPaystackKey && payment.amount > 0) {
      const resp = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`,
        {
          headers: { Authorization: `Bearer ${paystackSecret}` },
        },
      );
      const psData = (await resp.json().catch(() => null)) as any;
      const verifiedStatus = psData?.data?.status;
      const verifiedAmountKobo = Number(psData?.data?.amount ?? 0);
      const expectedKobo = Math.round(payment.amount * 100);
      if (!resp.ok || !psData?.status || verifiedStatus !== 'success') {
        throw new BadRequestException(
          psData?.message || 'Paystack payment has not been completed yet.',
        );
      }
      if (verifiedAmountKobo < expectedKobo) {
        throw new BadRequestException('Verified payment amount does not match plan price.');
      }
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { id: proId },
      select: { proPlanExpiresAt: true, updatedAt: true },
    });
    const now = new Date();
    const baseStart =
      existingUser?.proPlanExpiresAt && existingUser.proPlanExpiresAt.getTime() > now.getTime()
        ? existingUser.proPlanExpiresAt
        : now;
    const durationDays =
      payment.planType === 'YEARLY' ? 365 : payment.planType === 'MID_YEARLY' ? 180 : 30;
    const periodEnd = new Date(baseStart.getTime() + durationDays * 24 * 60 * 60 * 1000);

    const [updatedPayment, updatedUser] = await this.prisma.$transaction([
      this.prisma.proPlanPayment.update({
        where: { id: payment.id },
        data: {
          paymentStatus: CoachingPaymentStatus.PAID,
          paidAt: now,
          periodStart: baseStart,
          periodEnd,
        },
      }),
      this.prisma.user.update({
        where: { id: proId },
        data: {
          proPlanType: payment.planType,
          proPlanPaidAt: now,
          proPlanExpiresAt: periodEnd,
          proPlanAmount: payment.amount,
          ...(existingUser?.updatedAt ? { updatedAt: existingUser.updatedAt } : {}),
        },
        select: {
          id: true,
          proPlanType: true,
          proPlanPaidAt: true,
          proPlanExpiresAt: true,
          proPlanAmount: true,
        },
      }),
    ]);

    this.proProfileCache.clear();
    this.clubProsCache.clear();

    return {
      alreadyPaid: false,
      payment: updatedPayment,
      pro: updatedUser,
      hasActivePlan: true,
      currency: 'NGN',
    };
  }

  async confirmProPlanFromWebhook(payload: { reference: string; amountKobo?: number }) {
    const ref = String(payload.reference || '').trim();
    if (!ref) return { received: true, ignored: true };
    const payment = await this.prisma.proPlanPayment.findUnique({
      where: { paymentReference: ref },
    });
    if (!payment) return { received: true, ignored: true };
    if (payment.paymentStatus === CoachingPaymentStatus.PAID) {
      return { received: true, alreadyPaid: true, paymentId: payment.id };
    }
    const expectedKobo = Math.round(payment.amount * 100);
    if (payload.amountKobo != null && payload.amountKobo < expectedKobo) {
      return { received: true, ignored: true, reason: 'UNDERPAID' };
    }
    const existingUser = await this.prisma.user.findUnique({
      where: { id: payment.proId },
      select: { proPlanExpiresAt: true, updatedAt: true },
    });
    const now = new Date();
    const baseStart =
      existingUser?.proPlanExpiresAt && existingUser.proPlanExpiresAt.getTime() > now.getTime()
        ? existingUser.proPlanExpiresAt
        : now;
    const durationDays =
      payment.planType === 'YEARLY' ? 365 : payment.planType === 'MID_YEARLY' ? 180 : 30;
    const periodEnd = new Date(baseStart.getTime() + durationDays * 24 * 60 * 60 * 1000);
    await this.prisma.$transaction([
      this.prisma.proPlanPayment.update({
        where: { id: payment.id },
        data: {
          paymentStatus: CoachingPaymentStatus.PAID,
          paidAt: now,
          periodStart: baseStart,
          periodEnd,
        },
      }),
      this.prisma.user.update({
        where: { id: payment.proId },
        data: {
          proPlanType: payment.planType,
          proPlanPaidAt: now,
          proPlanExpiresAt: periodEnd,
          proPlanAmount: payment.amount,
          ...(existingUser?.updatedAt ? { updatedAt: existingUser.updatedAt } : {}),
        },
      }),
    ]);
    this.proProfileCache.clear();
    this.clubProsCache.clear();
    return { received: true, activated: true, paymentId: payment.id };
  }

  async toggleFeaturedPro(
    actor: CoachingActor,
    proId: string,
    featured: boolean,
    days = 30,
  ) {
    if (actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only a Super Administrator can feature Club Pros.');
    }
    const existing = await this.prisma.user.findUnique({
      where: { id: proId },
      select: { id: true, isVerifiedPro: true, updatedAt: true },
    });
    if (!existing) throw new NotFoundException('Club Pro not found.');

    const safeDays = Math.max(1, Math.min(365, Math.round(Number(days) || 30)));
    const featuredProUntil = featured
      ? new Date(Date.now() + safeDays * 24 * 60 * 60 * 1000)
      : null;

    const updated = await this.prisma.user.update({
      where: { id: proId },
      data: {
        isFeaturedPro: Boolean(featured),
        featuredProUntil,
        updatedAt: existing.updatedAt,
      },
      select: {
        id: true,
        isFeaturedPro: true,
        featuredProUntil: true,
      },
    });
    this.clubProsCache.clear();
    this.proProfileCache.clear();
    return updated;
  }

  async subscribeProPlan(proId: string, planType: 'MONTHLY' | 'MID_YEARLY' | 'YEARLY') {
    const init = await this.initializeProPlanPayment(proId, planType);
    if (init.paystackAuthorizationUrl) {
      return init;
    }
    return this.verifyProPlanPayment(proId, init.paymentReference);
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
        // Project base64 club logos to a tiny sentinel so we never pull MBs of image data on list loads
        this.prisma.$queryRaw<
          Array<{
            id: string;
            name: string;
            city: string | null;
            state: string | null;
            country: string | null;
            logo: string | null;
            type: string | null;
          }>
        >`
          SELECT id, name, city, state, country, type,
            CASE WHEN logo LIKE 'data:image/%' THEN '__DATA_URI__' ELSE logo END AS logo
          FROM "Club"
          WHERE "deletedAt" IS NULL AND status = 'ACTIVE'
          ORDER BY name ASC
        `,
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
        if (fallbackLogo === '__DATA_URI__') {
          return `/api/coaching/clubs/${clubId}/logo`;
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

      const rawClubEntries = clubs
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

      // Deduplicate Club rows that share the same normalized name (e.g. "Ikoyi Club Golf Course" vs "Ikoyi Club Golf Club"),
      // keeping the entry with more verified pros, bookable pros, or richer city/state metadata.
      const dedupedClubMap = new Map<string, (typeof rawClubEntries)[number]>();
      for (const entry of rawClubEntries) {
        const key = normKey(entry.name) || entry.name.trim().toLowerCase();
        const existing = dedupedClubMap.get(key);
        if (!existing) {
          dedupedClubMap.set(key, entry);
          continue;
        }
        const entryLocScore = (entry.city ? 1 : 0) + (entry.state ? 1 : 0);
        const existingLocScore = (existing.city ? 1 : 0) + (existing.state ? 1 : 0);
        const entryWins =
          entry.verifiedProsCount > existing.verifiedProsCount ||
          (entry.verifiedProsCount === existing.verifiedProsCount &&
            entry.bookableProsCount > existing.bookableProsCount) ||
          (entry.verifiedProsCount === existing.verifiedProsCount &&
            entry.bookableProsCount === existing.bookableProsCount &&
            entryLocScore > existingLocScore);
        if (entryWins) {
          dedupedClubMap.set(key, entry);
        }
      }
      const clubEntries = Array.from(dedupedClubMap.values());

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

  /** Hard-blocks Pro coaching bookings/reschedules on any calendar day the player has an active tournament. */
  private async assertNoTournamentConflictForDate(playerId: string, lessonDate: Date) {
    const toDayStartUtc = (d: Date) =>
      new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
    const toDayEndUtc = (d: Date) =>
      new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));

    const lessonStart = toDayStartUtc(lessonDate);
    const lessonEnd = toDayEndUtc(lessonDate);

    const regs = await this.prisma.registration.findMany({
      where: {
        userId: playerId,
        status: { in: [RegistrationStatus.PENDING, RegistrationStatus.APPROVED] },
        tournament: {
          deletedAt: null,
          status: {
            in: [
              TournamentStatus.REGISTRATION_OPEN,
              TournamentStatus.ONGOING,
            ],
          },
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
    });

    const clash = regs.find((r) => {
      if (!r.tournament?.startDate) return false;
      const tStart = toDayStartUtc(new Date(r.tournament.startDate));
      const tEnd = toDayEndUtc(new Date(r.tournament.endDate || r.tournament.startDate));
      return lessonStart <= tEnd && tStart <= lessonEnd;
    });

    if (clash) {
      const t = clash.tournament;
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
  }

  /** Serves a Club's logo image (decoded from data URI or 302 redirect) with immutable-friendly ETag caching. */
  async getClubLogo(clubId: string): Promise<{
    buffer?: Buffer;
    contentType?: string;
    redirectUrl?: string;
    etag?: string;
  } | null> {
    const club = await this.prisma.club.findUnique({
      where: { id: clubId },
      select: { id: true, logo: true, updatedAt: true },
    });
    const raw = club?.logo?.trim();
    if (!club || !raw) return null;
    if (/^https?:\/\//i.test(raw)) {
      return { redirectUrl: raw };
    }
    const match = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) return null;
    const buffer = Buffer.from(match[2], 'base64');
    const etag = `"club-logo-${club.id}-${club.updatedAt.getTime()}"`;
    return { buffer, contentType: match[1], etag };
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
        createdAt: true,
        proCoachingApplications: {
          where: { status: 'APPROVED' },
          select: { reviewedAt: true },
          orderBy: { reviewedAt: 'desc' },
          take: 1,
        },
        isFeaturedPro: true,
        featuredProUntil: true,
        proPlanType: true,
        proPlanExpiresAt: true,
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

    const nowMs = Date.now();
    const rankedPros = filtered
      .map((p) => {
        const minService = p.coachingServices[0] || null;
        const isFeaturedActive = Boolean(
          p.isFeaturedPro && (!p.featuredProUntil || p.featuredProUntil.getTime() > nowMs),
        );
        const isYearlyActive = Boolean(
          p.proPlanType === 'YEARLY' &&
            p.proPlanExpiresAt &&
            p.proPlanExpiresAt.getTime() > nowMs,
        );
        return {
          id: p.id,
          name: `${p.firstName || ''} ${p.lastName || ''}`.trim() || 'Club Pro',
          firstName: p.firstName,
          lastName: p.lastName,
          profilePhoto: p.profilePhoto,
          proTourId: p.proTourId,
          proBio: p.proBio,
          proSpecialties: p.proSpecialties || [],
          proExperienceYears: this.computeLiveProExperienceYears(
            p.proExperienceYears,
            p.proCoachingApplications?.[0]?.reviewedAt || p.createdAt,
          ),
          isFeaturedPro: isFeaturedActive,
          proPlanType: p.proPlanType ?? null,
          isYearlyPro: isYearlyActive,
          clubName: club.name,
          clubLogo: resolvedClubLogo,
          servicesCount: p.coachingServices.length,
          startingPrice: minService ? minService.price : null,
          currency: minService?.currency || 'NGN',
          completedLessonsCount: p._count.proBookings,
        };
      })
      .sort((a, b) => {
        if (a.isFeaturedPro !== b.isFeaturedPro) return a.isFeaturedPro ? -1 : 1;
        if (a.isYearlyPro !== b.isYearlyPro) return a.isYearlyPro ? -1 : 1;
        if (b.completedLessonsCount !== a.completedLessonsCount) {
          return b.completedLessonsCount - a.completedLessonsCount;
        }
        return a.name.localeCompare(b.name);
      });

    return {
      club: { ...club, logo: resolvedClubLogo },
      pros: rankedPros,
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
        createdAt: true,
        proCoachingApplications: {
          where: { status: 'APPROVED' },
          select: { reviewedAt: true },
          orderBy: { reviewedAt: 'desc' },
          take: 1,
        },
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

    const [config, reviewAgg, recentReviews] = await Promise.all([
      this.getPlatformConfig(),
      this.prisma.coachingReview.aggregate({
        where: { proId: pro.id },
        _avg: { rating: true },
        _count: { rating: true },
      }),
      this.prisma.coachingReview.findMany({
        where: { proId: pro.id },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          player: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
        },
      }),
    ]);

    return {
      id: pro.id,
      name: `${pro.firstName || ''} ${pro.lastName || ''}`.trim() || 'Club Pro',
      profilePhoto: pro.profilePhoto,
      proTourId: pro.proTourId,
      proBio:
        pro.proBio ||
        'Verified Club Professional helping golfers improve swing mechanics, short game, and on-course strategy.',
      proSpecialties: pro.proSpecialties || [],
      proExperienceYears:
        this.computeLiveProExperienceYears(
          pro.proExperienceYears,
          pro.proCoachingApplications?.[0]?.reviewedAt || pro.createdAt,
        ) ?? 5,
      completedLessonsCount: pro._count.proBookings,
      averageRating:
        reviewAgg._avg.rating != null
          ? Math.round(reviewAgg._avg.rating * 10) / 10
          : null,
      reviewCount: reviewAgg._count.rating || 0,
      reviews: recentReviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        playerName:
          `${r.player?.firstName || ''} ${r.player?.lastName || ''}`.trim() || 'Golfer',
        playerPhoto: r.player?.profilePhoto || null,
      })),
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
        select: {
          serviceId: true,
          scheduledStart: true,
          scheduledEnd: true,
          service: { select: { bufferMinutes: true } },
        },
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

    const bufferMs = Math.max(0, service.bufferMinutes || 0) * 60 * 1000;
    const maxPlayers = Math.max(1, service.maxPlayers || 1);
    const startMin = parseTimeToMinutes(scheduleRow.startTime);
    const endMin = parseTimeToMinutes(scheduleRow.endTime);
    const step = Math.max(
      30,
      Math.min(120, service.durationMinutes + (service.bufferMinutes || 0)),
    );
    const now = new Date();
    const slots: Array<{
      startIso: string;
      endIso: string;
      label: string;
      available: boolean;
      spotsLeft: number;
      maxPlayers: number;
    }> = [];

    for (let m = startMin; m + service.durationMinutes <= endMin; m += step) {
      const slotStart = new Date(
        Date.UTC(year, month - 1, day, Math.floor(m / 60), m % 60, 0),
      );
      const slotEnd = new Date(
        slotStart.getTime() + service.durationMinutes * 60 * 1000,
      );
      const slotEndWithBuffer = new Date(slotEnd.getTime() + bufferMs);

      const isPast = slotStart.getTime() <= now.getTime();
      const sameGroupCount = existingBookings.filter(
        (b) =>
          b.serviceId === service.id &&
          b.scheduledStart.getTime() === slotStart.getTime(),
      ).length;
      const overlapsOtherBooking = existingBookings.some((b) => {
        if (
          maxPlayers > 1 &&
          b.serviceId === service.id &&
          b.scheduledStart.getTime() === slotStart.getTime()
        ) {
          return false;
        }
        const bBufferMs = Math.max(0, b.service?.bufferMinutes || 0) * 60 * 1000;
        const bEndWithBuffer = new Date(b.scheduledEnd.getTime() + bBufferMs);
        return slotStart < bEndWithBuffer && slotEndWithBuffer > b.scheduledStart;
      });
      const overlapsBlock = blockedSlots.some(
        (b) => slotStart < b.endAt && slotEnd > b.startAt,
      );
      const spotsLeft =
        isPast || overlapsOtherBooking || overlapsBlock
          ? 0
          : Math.max(0, maxPlayers - sameGroupCount);

      slots.push({
        startIso: slotStart.toISOString(),
        endIso: slotEnd.toISOString(),
        label: formatMinutes12h(m),
        available: spotsLeft > 0,
        spotsLeft,
        maxPlayers,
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
      packId?: string;
      callbackUrl?: string;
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
    const bufferMs = Math.max(0, service.bufferMinutes || 0) * 60 * 1000;
    const endWithBuffer = new Date(end.getTime() + bufferMs);
    const maxPlayers = Math.max(1, service.maxPlayers || 1);

    // Check slot conflict (CONFIRMED or active 15-min PENDING_PAYMENT hold), respecting group capacity & buffer
    const holdCutoff = new Date(Date.now() - HOLD_MINUTES * 60 * 1000);
    const overlapping = await this.prisma.coachingBooking.findMany({
      where: {
        proId: service.proId,
        scheduledStart: { lt: endWithBuffer },
        scheduledEnd: { gt: new Date(start.getTime() - 60 * 60 * 1000) },
        OR: [
          { status: CoachingBookingStatus.CONFIRMED },
          {
            status: CoachingBookingStatus.PENDING_PAYMENT,
            createdAt: { gte: holdCutoff },
          },
        ],
      },
      select: {
        id: true,
        serviceId: true,
        playerId: true,
        scheduledStart: true,
        scheduledEnd: true,
        service: { select: { bufferMinutes: true } },
      },
    });
    const sameGroupBookings = overlapping.filter(
      (b) => b.serviceId === service.id && b.scheduledStart.getTime() === start.getTime(),
    );
    if (sameGroupBookings.some((b) => b.playerId === playerId)) {
      throw new ConflictException('You already have a booking for this exact time slot.');
    }
    if (maxPlayers > 1 && sameGroupBookings.length >= maxPlayers) {
      throw new ConflictException(
        `This group session is full (${maxPlayers}/${maxPlayers} spots taken).`,
      );
    }
    const otherConflict = overlapping.some((b) => {
      if (
        maxPlayers > 1 &&
        b.serviceId === service.id &&
        b.scheduledStart.getTime() === start.getTime()
      ) {
        return false;
      }
      const bBufMs = Math.max(0, b.service?.bufferMinutes || 0) * 60 * 1000;
      return start < new Date(b.scheduledEnd.getTime() + bBufMs) && endWithBuffer > b.scheduledStart;
    });
    if (otherConflict) {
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

    await this.assertNoTournamentConflictForDate(playerId, start);

    // Optional redemption of an existing multi-session CoachingPack credit (free instant booking)
    if (dto.packId) {
      const pack = await this.prisma.coachingPack.findFirst({
        where: { id: dto.packId, playerId, proId: service.proId },
      });
      if (!pack) {
        throw new NotFoundException('Lesson pack not found.');
      }
      if (pack.usedSessions >= pack.totalSessions) {
        throw new BadRequestException('All sessions in this lesson pack have been used.');
      }
      if (pack.expiresAt && pack.expiresAt.getTime() < Date.now()) {
        throw new BadRequestException('This lesson pack has expired.');
      }
      let packBookingCode = generateBookingCode();
      for (let i = 0; i < 5; i++) {
        const exists = await this.prisma.coachingBooking.findUnique({
          where: { bookingCode: packBookingCode },
          select: { id: true },
        });
        if (!exists) break;
        packBookingCode = generateBookingCode();
      }
      const [packBooking] = await this.prisma.$transaction([
        this.prisma.coachingBooking.create({
          data: {
            bookingCode: packBookingCode,
            serviceId: service.id,
            proId: service.proId,
            playerId,
            clubId: service.clubId,
            packId: pack.id,
            scheduledStart: start,
            scheduledEnd: end,
            durationMinutes: service.durationMinutes,
            grossAmount: 0,
            platformFeePercent: 0,
            platformFeeAmount: 0,
            totalPaidAmount: 0,
            proNetAmount: 0,
            currency: service.currency || 'NGN',
            paymentStatus: CoachingPaymentStatus.PAID,
            paymentReference: `OC_PACK_${pack.id.slice(0, 8)}_${Date.now()}`,
            paidAt: new Date(),
            status: CoachingBookingStatus.CONFIRMED,
            notes: dto.notes?.trim() || null,
          },
          include: {
            service: true,
            club: { select: { id: true, name: true, logo: true } },
            pro: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
          },
        }),
        this.prisma.coachingPack.update({
          where: { id: pack.id },
          data: { usedSessions: { increment: 1 } },
        }),
      ]);
      this.notifications
        .createNotification({
          userId: service.proId,
          title: 'Pack Lesson Booked',
          body: `A student redeemed session ${pack.usedSessions + 1}/${pack.totalSessions} of "${service.title}" for ${this.formatLessonWhen(start)} (${packBooking.bookingCode}).`,
          type: 'TOURNAMENT_UPDATE' as any,
          data: { type: 'COACHING_BOOKING', bookingId: packBooking.id },
        })
        .catch(() => {});
      return {
        booking: packBooking,
        paymentReference: packBooking.paymentReference || '',
        paystackAuthorizationUrl: null,
        redeemedFromPack: true,
      };
    }

    const config = await this.getPlatformConfig();
    const grossAmount = Number(service.price);
    const paymentMode =
      String((service as any).paymentMode || 'ADVANCE').toUpperCase() === 'ONSITE'
        ? 'ONSITE'
        : 'ADVANCE';
    // 0% commission taken from Pros; Pay Onsite collects ₦0 online and confirms immediately
    const platformFeePercent = 0;
    const configuredFlatFee = Math.max(0, Math.round(Number((config as any).flatBookingFee ?? 500)));
    const platformFeeAmount = paymentMode === 'ONSITE' ? 0 : configuredFlatFee;
    const isOnsiteNoUpfront = paymentMode === 'ONSITE';
    const totalPaidAmount =
      paymentMode === 'ONSITE'
        ? 0
        : grossAmount + platformFeeAmount;
    // For Onsite lessons, player pays the Pro directly at the club (0 online escrow)
    const proNetAmount = paymentMode === 'ONSITE' ? 0 : grossAmount;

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
        paymentMode,
        paymentStatus: CoachingPaymentStatus.PENDING,
        paymentReference,
        status: isOnsiteNoUpfront
          ? CoachingBookingStatus.CONFIRMED
          : CoachingBookingStatus.PENDING_PAYMENT,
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

    if (isOnsiteNoUpfront) {
      const proPlanActive = await this.hasActiveProPlan(service.proId);
      this.notifications
        .createNotification({
          userId: service.proId,
          title: proPlanActive ? 'New Onsite Lesson Booked' : 'New Lesson Booked · Renew Plan',
          body: proPlanActive
            ? `A golfer booked "${service.title}" (Pay Onsite · ${booking.bookingCode}) for ${this.formatLessonWhen(start)}.`
            : `A golfer booked "${service.title}" for ${this.formatLessonWhen(start)}. Renew your Pro Plan or redeem a coupon to view Golfer's Details.`,
          type: 'TOURNAMENT_UPDATE' as any,
          data: {
            type: 'COACHING_BOOKING',
            bookingId: booking.id,
            bookingCode: booking.bookingCode,
            requiresPlanRenewal: !proPlanActive,
          },
        })
        .catch(() => {});
      return {
        booking,
        paymentReference,
        paystackAuthorizationUrl: null,
        confirmedOnsite: true,
      };
    }

    // Optional Paystack initialization if a real (non-placeholder) key is configured
    let paystackAuthorizationUrl: string | null = null;
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    const isProduction = process.env.NODE_ENV === 'production';
    const hasRealPaystackKey = this.isUsablePaystackSecret(paystackSecret);

    if (hasRealPaystackKey && totalPaidAmount > 0) {
      try {
        const player = await this.prisma.user.findUnique({
          where: { id: playerId },
          select: { email: true },
        });
        if (player?.email) {
          let resolvedCallbackUrl: string | undefined;
          if (dto.callbackUrl && /^https?:\/\//i.test(dto.callbackUrl.trim())) {
            try {
              const cb = new URL(dto.callbackUrl.trim());
              cb.searchParams.set('bookingId', booking.id);
              resolvedCallbackUrl = cb.toString();
            } catch {
              resolvedCallbackUrl = undefined;
            }
          }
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
              ...(resolvedCallbackUrl ? { callback_url: resolvedCallbackUrl } : {}),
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
        // Fallback to dev simulation below when not in production
      }
    }

    // In non-production dev/preview environments, if Paystack isn't configured or unreachable,
    // mark the reference as simulated so in-app test checkout can complete smoothly.
    let finalReference = paymentReference;
    if (!isProduction && !paystackAuthorizationUrl) {
      finalReference = `OC_SIM_${paymentReference}`;
      await this.prisma.coachingBooking.update({
        where: { id: booking.id },
        data: { paymentReference: finalReference },
      });
      booking.paymentReference = finalReference;
    }

    return {
      booking,
      paymentReference: finalReference,
      paystackAuthorizationUrl,
    };
  }

  private isUsablePaystackSecret(secret?: string | null): boolean {
    if (!secret) return false;
    const trimmed = secret.trim();
    if (trimmed.length < 20) return false;
    if (trimmed.includes('...') || /your-|placeholder|example/i.test(trimmed)) {
      return false;
    }
    return trimmed.startsWith('sk_live_') || trimmed.startsWith('sk_test_');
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
    const hasRealPaystackKey = this.isUsablePaystackSecret(paystackSecret);

    if (isProduction && ref.startsWith('OC_SIM_')) {
      throw new BadRequestException(
        'Simulated payment references are not accepted in production.',
      );
    }

    if (hasRealPaystackKey && !ref.startsWith('OC_SIM_')) {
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
    } else if (isProduction) {
      throw new BadRequestException(
        'Payment gateway verification is required before confirming booking.',
      );
    }

    return this.finalizeBookingPayment(booking.id, ref);
  }

  /**
   * Idempotent Paystack webhook handler for `charge.success` on coaching bookings.
   * Ensures a booking is confirmed even if the player closes the app mid-checkout.
   */
  async confirmBookingFromWebhook(payload: {
    reference: string;
    bookingId?: string;
    amountKobo?: number;
  }) {
    const booking = await this.prisma.coachingBooking.findFirst({
      where: payload.bookingId
        ? { id: payload.bookingId }
        : { paymentReference: payload.reference },
      select: { id: true, status: true, paymentStatus: true, totalPaidAmount: true },
    });
    if (!booking) {
      return { received: true, ignored: true, reason: 'coaching_booking_not_found' };
    }
    if (
      booking.status === CoachingBookingStatus.CONFIRMED &&
      booking.paymentStatus === CoachingPaymentStatus.PAID
    ) {
      return { received: true, duplicate: true, bookingId: booking.id };
    }
    const expectedKobo = Math.round(booking.totalPaidAmount * 100);
    if (payload.amountKobo && payload.amountKobo < expectedKobo) {
      throw new BadRequestException('Webhook payment amount is less than the booking total.');
    }
    const confirmed = await this.finalizeBookingPayment(booking.id, payload.reference);
    return { received: true, confirmed: true, bookingId: confirmed.id };
  }

  private async finalizeBookingPayment(bookingId: string, ref: string) {
    const confirmed = await this.prisma.coachingBooking.update({
      where: { id: bookingId },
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

    // If this service is a multi-session lesson pack (e.g. 5-Lesson Series), mint the CoachingPack
    // with 1 session already used for this initial booking and (sessionCount - 1) credits remaining.
    if ((confirmed.service?.sessionCount || 1) > 1 && !confirmed.packId) {
      const rawValidity = (confirmed.service as any)?.packValidityDays;
      const expiresAt =
        rawValidity === null
          ? null
          : new Date(
              Date.now() +
                Math.max(1, Number(rawValidity ?? 180)) * 24 * 60 * 60 * 1000,
            );
      const pack = await this.prisma.coachingPack.create({
        data: {
          serviceId: confirmed.serviceId,
          proId: confirmed.proId,
          playerId: confirmed.playerId,
          clubId: confirmed.clubId,
          totalSessions: confirmed.service.sessionCount,
          usedSessions: 1,
          expiresAt,
        },
      });
      await this.prisma.coachingBooking.update({
        where: { id: confirmed.id },
        data: { packId: pack.id },
      });
      (confirmed as any).packId = pack.id;
    }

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
      const proPlanActive = await this.hasActiveProPlan(confirmed.proId);
      await Promise.all([
        this.notifications.createNotification({
          userId: confirmed.proId,
          title: proPlanActive ? 'New Lesson Booking' : 'New Lesson Booked · Renew Plan',
          body: proPlanActive
            ? `${playerName} booked "${confirmed.service.title}" for ${whenLabel} (${confirmed.bookingCode}).`
            : `A golfer booked "${confirmed.service.title}" for ${whenLabel}. Renew your Pro Plan or redeem a coupon to view Golfer's Details.`,
          type: 'PAYMENT_RECEIVED' as any,
          data: {
            type: 'COACHING_BOOKING',
            bookingId: confirmed.id,
            bookingCode: confirmed.bookingCode,
            serviceTitle: confirmed.service.title,
            ...(proPlanActive ? { playerName } : { requiresPlanRenewal: true }),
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

  async getMyPlayerBookings(userId: string) {
    const config = await this.getPlatformConfig();
    const bookings = await this.prisma.coachingBooking.findMany({
      where: {
        OR: [{ playerId: userId }, { proId: userId }],
        status: { not: CoachingBookingStatus.PENDING_PAYMENT },
      },
      include: {
        service: { select: { id: true, title: true, durationMinutes: true, category: true, sessionCount: true, maxPlayers: true } },
        club: { select: { id: true, name: true, logo: true } },
        pro: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
        player: { select: { id: true, firstName: true, lastName: true, email: true, profilePhoto: true, handicap: true } },
        review: true,
        pack: { select: { id: true, totalSessions: true, usedSessions: true, expiresAt: true } },
      },
      orderBy: { scheduledStart: 'desc' },
    });

    const nowMs = Date.now();

    return bookings.map((b) => {
      const isTeaching = b.proId === userId;
      const msUntil = b.scheduledStart.getTime() - nowMs;
      // Both coach and player can reschedule anytime before the session starts
      const canReschedule = b.status === CoachingBookingStatus.CONFIRMED && msUntil > 0;
      const completedRef = b.completedAt || b.updatedAt;
      const canDispute =
        !isTeaching &&
        b.status === CoachingBookingStatus.COMPLETED &&
        !b.disputedAt &&
        nowMs - completedRef.getTime() <= DISPUTE_WINDOW_MS;
      return {
        ...b,
        isTeaching,
        canReschedule,
        canDispute,
        rescheduleCutoffHours: 0,
        hasPendingProposal: false,
      };
    });
  }

  async rescheduleBooking(
    bookingId: string,
    playerId: string,
    newScheduledStart: string,
  ) {
    const booking = await this.prisma.coachingBooking.findUnique({
      where: { id: bookingId },
      include: { service: true },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    const isBookingPro = booking.proId === playerId;
    if (booking.playerId !== playerId && !isBookingPro) {
      throw new ForbiddenException('You can only reschedule your own bookings.');
    }
    if (booking.status !== CoachingBookingStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed bookings can be rescheduled.');
    }
    if (booking.scheduledStart.getTime() <= Date.now()) {
      throw new BadRequestException('This session has already started and cannot be rescheduled.');
    }

    const nextStart = new Date(newScheduledStart);
    if (Number.isNaN(nextStart.getTime()) || nextStart.getTime() <= Date.now()) {
      throw new BadRequestException('Please choose a valid future time slot.');
    }
    const nextEnd = new Date(
      nextStart.getTime() + booking.durationMinutes * 60 * 1000,
    );

    await this.assertRescheduleSlotFree(booking.id, booking.proId, nextStart, nextEnd);

    if (!isBookingPro) {
      await this.assertNoTournamentConflictForDate(booking.playerId, nextStart);
    }

    const bookingInclude = {
      service: true,
      club: { select: { id: true, name: true, logo: true } },
      pro: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
      player: { select: { id: true, firstName: true, lastName: true } },
    } as const;
    const newWhenLabel = this.formatLessonWhen(nextStart);

    // Direct instant reschedule for BOTH coach and player (no agree/disagree wait)
    const updated = await this.prisma.coachingBooking.update({
      where: { id: booking.id },
      data: {
        originalScheduledStart: booking.originalScheduledStart || booking.scheduledStart,
        scheduledStart: nextStart,
        scheduledEnd: nextEnd,
        rescheduleCount: booking.rescheduleCount + 1,
        proposedStart: null,
        proposedEnd: null,
        proposedAt: null,
      },
      include: bookingInclude,
    });

    try {
      if (isBookingPro) {
        const proName =
          `${updated.pro?.firstName || ''} ${updated.pro?.lastName || ''}`.trim() || 'Your Pro';
        await this.notifications.createNotification({
          userId: updated.playerId,
          title: 'Lesson Time Updated',
          body: `${proName} rescheduled "${updated.service.title}" (${updated.bookingCode}) to ${newWhenLabel}.`,
          type: 'TOURNAMENT_UPDATE' as any,
          data: {
            type: 'COACHING_BOOKING',
            bookingId: updated.id,
            bookingCode: updated.bookingCode,
            serviceTitle: updated.service.title,
            scheduledStart: updated.scheduledStart,
          },
        });
      } else {
        const playerName =
          `${updated.player?.firstName || ''} ${updated.player?.lastName || ''}`.trim() || 'A player';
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
      }
    } catch {
      // Non-blocking
    }

    return updated;
  }

  /** A Pro proposal is valid for 48h and only while the proposed time is still in the future. */
  private isProposalActive(b: { proposedStart: Date | null; proposedAt: Date | null }) {
    if (!b.proposedStart || !b.proposedAt) return false;
    const now = Date.now();
    return b.proposedStart.getTime() > now && now - b.proposedAt.getTime() < RESCHEDULE_PROPOSAL_TTL_MS;
  }

  private formatLessonWhen(d: Date) {
    return d.toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  private async assertRescheduleSlotFree(bookingId: string, proId: string, start: Date, end: Date) {
    const holdCutoff = new Date(Date.now() - HOLD_MINUTES * 60 * 1000);
    const conflict = await this.prisma.coachingBooking.findFirst({
      where: {
        id: { not: bookingId },
        proId,
        scheduledStart: { lt: end },
        scheduledEnd: { gt: start },
        OR: [
          { status: CoachingBookingStatus.CONFIRMED },
          { status: CoachingBookingStatus.PENDING_PAYMENT, createdAt: { gte: holdCutoff } },
        ],
      },
    });
    if (conflict) {
      throw new ConflictException('That time slot is no longer available.');
    }
    const blocked = await this.prisma.proBlockedSlot.findFirst({
      where: { proId, startAt: { lt: end }, endAt: { gt: start } },
    });
    if (blocked) {
      throw new ConflictException('The Pro is unavailable during this time slot.');
    }
  }

  /**
   * Booker accepts/declines a Pro's proposed new time. The Pro may also "decline" to withdraw it.
   */
  async respondToRescheduleProposal(bookingId: string, userId: string, accept: boolean) {
    const booking = await this.prisma.coachingBooking.findUnique({
      where: { id: bookingId },
      include: {
        service: true,
        pro: { select: { id: true, firstName: true, lastName: true } },
        player: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    const isPlayer = booking.playerId === userId;
    const isPro = booking.proId === userId;
    if (!isPlayer && !isPro) {
      throw new ForbiddenException('You are not part of this booking.');
    }
    if (accept && !isPlayer) {
      throw new ForbiddenException('Only the player who booked can accept a new time.');
    }
    if (!booking.proposedStart || !booking.proposedEnd) {
      throw new BadRequestException('There is no pending time change for this lesson.');
    }
    if (booking.status !== CoachingBookingStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed bookings can be rescheduled.');
    }

    const clearProposal = { proposedStart: null, proposedEnd: null, proposedAt: null };
    const include = {
      service: true,
      club: { select: { id: true, name: true, logo: true } },
      pro: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
      player: { select: { id: true, firstName: true, lastName: true } },
    } as const;
    const playerName =
      `${booking.player?.firstName || ''} ${booking.player?.lastName || ''}`.trim() || 'The player';
    const proName = `${booking.pro?.firstName || ''} ${booking.pro?.lastName || ''}`.trim() || 'Your Pro';

    if (accept) {
      if (!this.isProposalActive(booking)) {
        await this.prisma.coachingBooking.update({ where: { id: booking.id }, data: clearProposal });
        throw new BadRequestException('This proposed time has expired. Your original lesson time is unchanged.');
      }
      await this.assertRescheduleSlotFree(booking.id, booking.proId, booking.proposedStart, booking.proposedEnd);
      await this.assertNoTournamentConflictForDate(booking.playerId, booking.proposedStart);

      const updated = await this.prisma.coachingBooking.update({
        where: { id: booking.id },
        data: {
          originalScheduledStart: booking.originalScheduledStart || booking.scheduledStart,
          scheduledStart: booking.proposedStart,
          scheduledEnd: booking.proposedEnd,
          ...clearProposal,
        },
        include,
      });
      this.notifications
        .createNotification({
          userId: booking.proId,
          title: 'Lesson Rescheduled',
          body: `${playerName} accepted your new time for "${booking.service.title}" (${booking.bookingCode}): ${this.formatLessonWhen(updated.scheduledStart)}.`,
          type: 'TOURNAMENT_UPDATE' as any,
          data: { type: 'COACHING_BOOKING', bookingId: booking.id, bookingCode: booking.bookingCode },
        })
        .catch(() => {});
      return updated;
    }

    const updated = await this.prisma.coachingBooking.update({
      where: { id: booking.id },
      data: clearProposal,
      include,
    });
    this.notifications
      .createNotification({
        userId: isPlayer ? booking.proId : booking.playerId,
        title: isPlayer ? 'New Lesson Time Declined' : 'Proposed Time Withdrawn',
        body: isPlayer
          ? `${playerName} declined your proposed time for "${booking.service.title}" (${booking.bookingCode}). The original time stands.`
          : `${proName} withdrew the proposed time for "${booking.service.title}" (${booking.bookingCode}). The original time stands.`,
        type: 'TOURNAMENT_UPDATE' as any,
        data: { type: 'COACHING_BOOKING', bookingId: booking.id, bookingCode: booking.bookingCode },
      })
      .catch(() => {});
    return updated;
  }

  // ── 3. VERIFIED PRO STUDIO ENDPOINTS ──

  async getProDashboard(proId: string) {
    const pro = await this.assertVerifiedPro(proId);
    await this.autoCompleteElapsedLessons(proId);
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
      (b) =>
        (b.status === CoachingBookingStatus.COMPLETED ||
          b.status === CoachingBookingStatus.NO_SHOW) &&
        b.paymentStatus === CoachingPaymentStatus.PAID &&
        !b.disputedAt,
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

    const proPlanRow = await this.prisma.user.findUnique({
      where: { id: pro.id },
      select: {
        proPlanType: true,
        proPlanPaidAt: true,
        proPlanExpiresAt: true,
        proPlanAmount: true,
        proBio: true,
        proSpecialties: true,
        proExperienceYears: true,
        createdAt: true,
        proCoachingApplications: {
          where: { status: 'APPROVED' },
          select: { reviewedAt: true },
          orderBy: { reviewedAt: 'desc' },
          take: 1,
        },
      },
    });
    const planTypeNormalized =
      proPlanRow?.proPlanType === 'MONTHLY' ||
      proPlanRow?.proPlanType === 'MID_YEARLY' ||
      proPlanRow?.proPlanType === 'YEARLY'
        ? proPlanRow.proPlanType
        : null;
    const hasActivePlan = Boolean(
      planTypeNormalized &&
        proPlanRow?.proPlanExpiresAt &&
        proPlanRow.proPlanExpiresAt.getTime() > Date.now(),
    );

    return {
      pro: {
        id: pro.id,
        clubId: pro.clubId,
        isVerifiedPro: pro.isVerifiedPro,
        proPlanType: planTypeNormalized,
        proPlanPaidAt: proPlanRow?.proPlanPaidAt ?? null,
        proPlanExpiresAt: proPlanRow?.proPlanExpiresAt ?? null,
        proPlanAmount: proPlanRow?.proPlanAmount ?? null,
        proBio: proPlanRow?.proBio ?? '',
        proSpecialties: Array.isArray(proPlanRow?.proSpecialties) ? proPlanRow.proSpecialties : [],
        proExperienceYears: this.computeLiveProExperienceYears(
          proPlanRow?.proExperienceYears,
          proPlanRow?.proCoachingApplications?.[0]?.reviewedAt || proPlanRow?.createdAt,
        ),
        hasActivePlan,
      },
      pricing: {
        monthlyPlanPrice: Number((config as any).monthlyPlanPrice ?? 10000),
        midYearlyPlanPrice: Number((config as any).midYearlyPlanPrice ?? 55000),
        yearlyPlanPrice: Number((config as any).yearlyPlanPrice ?? 100000),
        flatBookingFee: Number((config as any).flatBookingFee ?? 500),
        platformFeePercent: 0,
      },
      earnings: {
        availableEarnings,
        pendingEarnings,
        totalCompletedNet,
        totalPaidOut,
        pendingPayouts,
        completedLessonsCount: completedBookings.length,
        upcomingLessonsCount: upcomingConfirmed.length,
        platformFeePercent: 0,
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

  private computeLiveProExperienceYears(
    baseYears?: number | null,
    anchorDate?: Date | string | null,
  ): number | null {
    if (baseYears == null || !Number.isFinite(Number(baseYears))) return null;
    const base = Math.max(0, Math.floor(Number(baseYears)));
    if (!anchorDate) return Math.min(70, base);
    const anchorMs = new Date(anchorDate).getTime();
    if (Number.isNaN(anchorMs) || anchorMs >= Date.now()) {
      return Math.min(70, base);
    }
    const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;
    const fullYearsElapsed = Math.floor((Date.now() - anchorMs) / MS_PER_YEAR);
    return Math.min(70, base + Math.max(0, fullYearsElapsed));
  }

  async updateOwnProProfile(
    proId: string,
    dto: {
      proBio?: string;
      proSpecialties?: string[];
    },
  ) {
    await this.assertVerifiedPro(proId);
    const data: Record<string, any> = {};

    if (dto.proBio !== undefined) {
      const cleaned = String(dto.proBio || '').trim();
      if (cleaned.length < 15) {
        throw new BadRequestException('Coaching bio must be at least 15 characters.');
      }
      if (cleaned.length > 1000) {
        throw new BadRequestException('Coaching bio cannot exceed 1,000 characters.');
      }
      data.proBio = cleaned;
    }

    if (dto.proSpecialties !== undefined) {
      const list = Array.isArray(dto.proSpecialties)
        ? dto.proSpecialties
            .map((s) => String(s || '').trim())
            .filter(Boolean)
            .slice(0, 8)
        : [];
      data.proSpecialties = list;
    }

    const updated = await this.prisma.user.update({
      where: { id: proId },
      data,
      select: {
        id: true,
        proBio: true,
        proSpecialties: true,
      },
    });

    return updated;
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
      bufferMinutes?: number;
      maxPlayers?: number;
      sessionCount?: number;
      packValidityDays?: number | null;
      price: number;
      currency?: string;
      paymentMode?: 'ADVANCE' | 'ONSITE';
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
    const bufferMinutes = Math.max(0, Math.min(60, Math.round(Number(dto.bufferMinutes ?? 0))));
    const maxPlayers = Math.max(1, Math.min(20, Math.round(Number(dto.maxPlayers ?? 1))));
    const sessionCount = Math.max(1, Math.min(20, Math.round(Number(dto.sessionCount ?? 1))));
    // Expiry applies strictly to multi-lesson packs (sessionCount > 1); null = No expiry
    const packValidityDays =
      sessionCount > 1
        ? dto.packValidityDays === null
          ? null
          : dto.packValidityDays !== undefined
            ? Math.max(7, Math.min(730, Math.round(Number(dto.packValidityDays))))
            : 180
        : null;
    const paymentMode =
      String(dto.paymentMode || 'ADVANCE').toUpperCase() === 'ONSITE' ? 'ONSITE' : 'ADVANCE';

    const created = await this.prisma.coachingService.create({
      data: {
        proId: pro.id,
        clubId: pro.clubId!,
        title,
        description: dto.description?.trim() || null,
        category: dto.category?.trim() || 'Full Swing',
        durationMinutes: Math.round(duration),
        bufferMinutes,
        maxPlayers,
        sessionCount,
        packValidityDays,
        price,
        currency: (dto.currency || 'NGN').toUpperCase(),
        paymentMode,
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
      bufferMinutes?: number;
      maxPlayers?: number;
      sessionCount?: number;
      packValidityDays?: number | null;
      price?: number;
      paymentMode?: 'ADVANCE' | 'ONSITE';
      isActive?: boolean;
    },
  ) {
    await this.assertVerifiedPro(proId);
    const existing = await this.prisma.coachingService.findFirst({
      where: { id: serviceId, proId },
    });
    if (!existing) throw new NotFoundException('Service not found.');

    const nextSessionCount =
      dto.sessionCount !== undefined
        ? Math.max(1, Math.min(20, Math.round(Number(dto.sessionCount))))
        : existing.sessionCount;

    const nextPackValidityDays =
      nextSessionCount <= 1
        ? null
        : dto.packValidityDays !== undefined
          ? dto.packValidityDays === null
            ? null
            : Math.max(7, Math.min(730, Math.round(Number(dto.packValidityDays))))
          : (existing as any).packValidityDays ?? 180;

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
        ...(dto.bufferMinutes !== undefined
          ? { bufferMinutes: Math.max(0, Math.min(60, Math.round(Number(dto.bufferMinutes)))) }
          : {}),
        ...(dto.maxPlayers !== undefined
          ? { maxPlayers: Math.max(1, Math.min(20, Math.round(Number(dto.maxPlayers)))) }
          : {}),
        ...(dto.sessionCount !== undefined ? { sessionCount: nextSessionCount } : {}),
        ...(dto.sessionCount !== undefined || dto.packValidityDays !== undefined
          ? { packValidityDays: nextPackValidityDays }
          : {}),
        ...(dto.price !== undefined
          ? { price: Math.max(1, Number(dto.price)) }
          : {}),
        ...(dto.paymentMode !== undefined
          ? {
              paymentMode:
                String(dto.paymentMode).toUpperCase() === 'ONSITE' ? 'ONSITE' : 'ADVANCE',
            }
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

  async markBookingCompleted(proId: string, bookingId: string, coachNotes?: string) {
    await this.assertVerifiedPro(proId);
    const booking = await this.prisma.coachingBooking.findFirst({
      where: { id: bookingId, proId },
      include: {
        service: {
          select: { title: true, sessionCount: true, packValidityDays: true },
        },
      },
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

    const updated = await this.prisma.coachingBooking.update({
      where: { id: bookingId },
      data: {
        status: CoachingBookingStatus.COMPLETED,
        completedAt: new Date(),
        ...(coachNotes !== undefined ? { coachNotes: coachNotes.trim() || null } : {}),
      },
    });

    // Pay Onsite Multi-Lesson Pack: mint the CoachingPack once Session #1 is completed/paid onsite
    let unlockedPackRemaining = 0;
    if (
      (booking.service?.sessionCount || 1) > 1 &&
      !booking.packId &&
      String((booking as any).paymentMode || '').toUpperCase() === 'ONSITE'
    ) {
      const rawValidity = (booking.service as any)?.packValidityDays;
      const expiresAt =
        rawValidity === null
          ? null
          : new Date(
              Date.now() +
                Math.max(1, Number(rawValidity ?? 180)) * 24 * 60 * 60 * 1000,
            );
      const pack = await this.prisma.coachingPack.create({
        data: {
          serviceId: booking.serviceId,
          proId: booking.proId,
          playerId: booking.playerId,
          clubId: booking.clubId,
          totalSessions: booking.service!.sessionCount,
          usedSessions: 1,
          expiresAt,
        },
      });
      await this.prisma.coachingBooking.update({
        where: { id: booking.id },
        data: { packId: pack.id },
      });
      unlockedPackRemaining = Math.max(0, pack.totalSessions - 1);
    }

    this.notifications
      .createNotification({
        userId: booking.playerId,
        title: 'Lesson Completed',
        body:
          unlockedPackRemaining > 0
            ? `Your "${booking.service?.title || 'Coaching'}" session (${booking.bookingCode}) is complete! Your ${unlockedPackRemaining} remaining pack ${unlockedPackRemaining === 1 ? 'credit is' : 'credits are'} now active in My Lessons.`
            : `Your "${booking.service?.title || 'Coaching'}" session (${booking.bookingCode}) is complete. Leave a review or view your coach's notes in My Lessons.`,
        type: 'TOURNAMENT_UPDATE' as any,
        data: { type: 'COACHING_BOOKING', bookingId: booking.id, bookingCode: booking.bookingCode },
      })
      .catch(() => {});
    return updated;
  }

  /**
   * Pro or Player cancels an upcoming CONFIRMED booking.
   * Pro cancellation always refunds the player; Player cancellation is allowed outside the cutoff window.
   */
  async cancelBooking(bookingId: string, actorId: string, reason?: string) {
    const booking = await this.prisma.coachingBooking.findUnique({
      where: { id: bookingId },
      include: {
        service: { select: { title: true } },
        pro: { select: { id: true, firstName: true, lastName: true } },
        player: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    if (!booking) throw new NotFoundException('Booking not found.');
    const isPro = booking.proId === actorId;
    const isPlayer = booking.playerId === actorId;
    if (!isPro && !isPlayer) {
      throw new ForbiddenException('You are not part of this booking.');
    }
    if (booking.status !== CoachingBookingStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed bookings can be cancelled.');
    }
    if (booking.scheduledStart.getTime() <= Date.now()) {
      throw new BadRequestException('Sessions that have already started cannot be cancelled.');
    }

    if (isPlayer) {
      const config = await this.getPlatformConfig();
      const cutoffMs = config.rescheduleCutoffHours * 60 * 60 * 1000;
      if (booking.scheduledStart.getTime() - Date.now() < cutoffMs) {
        throw new BadRequestException(
          `Cancellation is locked within ${config.rescheduleCutoffHours} hours of the session.`,
        );
      }
    }

    const updated = await this.prisma.coachingBooking.update({
      where: { id: booking.id },
      data: {
        status: CoachingBookingStatus.CANCELLED,
        paymentStatus:
          booking.paymentStatus === CoachingPaymentStatus.PAID && isPro
            ? CoachingPaymentStatus.REFUNDED
            : booking.paymentStatus,
        cancelledBy: isPro ? 'PRO' : 'PLAYER',
        cancelReason: reason?.trim() || null,
        proposedStart: null,
        proposedEnd: null,
        proposedAt: null,
      },
    });

    // Return pack session credit if this booking was redeemed from a pack
    if (booking.packId) {
      await this.prisma.coachingPack
        .updateMany({
          where: { id: booking.packId, usedSessions: { gt: 0 } },
          data: { usedSessions: { decrement: 1 } },
        })
        .catch(() => {});
    }

    const proName = `${booking.pro?.firstName || ''} ${booking.pro?.lastName || ''}`.trim() || 'Your Pro';
    const playerName = `${booking.player?.firstName || ''} ${booking.player?.lastName || ''}`.trim() || 'Your student';
    this.notifications
      .createNotification({
        userId: isPro ? booking.playerId : booking.proId,
        title: 'Lesson Cancelled',
        body: isPro
          ? `${proName} cancelled "${booking.service?.title}" (${booking.bookingCode})${reason?.trim() ? `: ${reason.trim()}` : ''}. Your payment has been marked for refund.`
          : `${playerName} cancelled "${booking.service?.title}" (${booking.bookingCode})${reason?.trim() ? `: ${reason.trim()}` : ''}.`,
        type: 'TOURNAMENT_UPDATE' as any,
        data: { type: 'COACHING_BOOKING', bookingId: booking.id, bookingCode: booking.bookingCode },
      })
      .catch(() => {});

    return updated;
  }

  /**
   * Pro marks a student as NO_SHOW after the scheduled start time.
   * Unlocks the Pro's payout for the missed slot while logging the event.
   */
  async markBookingNoShow(proId: string, bookingId: string, reason?: string) {
    await this.assertVerifiedPro(proId);
    const booking = await this.prisma.coachingBooking.findFirst({
      where: { id: bookingId, proId },
      include: { service: { select: { title: true } } },
    });
    if (!booking) throw new NotFoundException('Booking not found.');
    if (booking.status !== CoachingBookingStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed bookings can be marked as No-Show.');
    }
    if (Date.now() < booking.scheduledStart.getTime()) {
      throw new BadRequestException('Cannot mark No-Show before the scheduled start time.');
    }
    const updated = await this.prisma.coachingBooking.update({
      where: { id: booking.id },
      data: {
        status: CoachingBookingStatus.NO_SHOW,
        completedAt: new Date(),
        cancelReason: reason?.trim() || 'Student did not attend scheduled session',
      },
    });
    this.notifications
      .createNotification({
        userId: booking.playerId,
        title: 'Lesson Marked No-Show',
        body: `Your Pro marked "${booking.service?.title || 'Coaching'}" (${booking.bookingCode}) as a no-show.`,
        type: 'TOURNAMENT_UPDATE' as any,
        data: { type: 'COACHING_BOOKING', bookingId: booking.id, bookingCode: booking.bookingCode },
      })
      .catch(() => {});
    return updated;
  }

  /** Pro saves or updates post-lesson coaching notes / practice drills. */
  async saveCoachNotes(proId: string, bookingId: string, coachNotes: string) {
    await this.assertVerifiedPro(proId);
    const booking = await this.prisma.coachingBooking.findFirst({
      where: { id: bookingId, proId },
      include: { service: { select: { title: true } } },
    });
    if (!booking) throw new NotFoundException('Booking not found.');
    const trimmed = String(coachNotes || '').trim();
    const updated = await this.prisma.coachingBooking.update({
      where: { id: booking.id },
      data: { coachNotes: trimmed || null },
    });
    if (trimmed) {
      this.notifications
        .createNotification({
          userId: booking.playerId,
          title: 'New Lesson Notes & Drills',
          body: `Your Pro added practice notes for "${booking.service?.title || 'Coaching'}" (${booking.bookingCode}).`,
          type: 'TOURNAMENT_UPDATE' as any,
          data: { type: 'COACHING_BOOKING', bookingId: booking.id, bookingCode: booking.bookingCode },
        })
        .catch(() => {});
    }
    return updated;
  }

  /** Verified student submits a 1–5 star rating & review on a completed lesson. */
  async submitBookingReview(
    playerId: string,
    bookingId: string,
    rating: number,
    comment?: string,
  ) {
    const cleanRating = Math.round(Number(rating));
    if (!Number.isInteger(cleanRating) || cleanRating < 1 || cleanRating > 5) {
      throw new BadRequestException('Rating must be between 1 and 5 stars.');
    }
    const booking = await this.prisma.coachingBooking.findFirst({
      where: { id: bookingId, playerId },
      include: { review: true, service: { select: { title: true } } },
    });
    if (!booking) throw new NotFoundException('Booking not found.');
    if (booking.status !== CoachingBookingStatus.COMPLETED) {
      throw new BadRequestException('You can only review a completed lesson.');
    }
    if (booking.review) {
      throw new ConflictException('You have already reviewed this lesson.');
    }
    const review = await this.prisma.coachingReview.create({
      data: {
        bookingId: booking.id,
        proId: booking.proId,
        playerId,
        rating: cleanRating,
        comment: comment?.trim() || null,
      },
    });
    this.proProfileCache.delete(booking.proId);
    this.notifications
      .createNotification({
        userId: booking.proId,
        title: `New ${cleanRating}-Star Review`,
        body: `A student rated "${booking.service?.title || 'your lesson'}" ${cleanRating}/5 stars${comment?.trim() ? `: "${comment.trim().slice(0, 80)}"` : ''}.`,
        type: 'TOURNAMENT_UPDATE' as any,
        data: { type: 'COACHING_BOOKING', bookingId: booking.id },
      })
      .catch(() => {});
    return review;
  }

  /** Student disputes a completed lesson within 48 hours of completion, pausing Pro payout. */
  async disputeBooking(playerId: string, bookingId: string, reason: string) {
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 5) {
      throw new BadRequestException('Please briefly explain the issue (at least 5 characters).');
    }
    const booking = await this.prisma.coachingBooking.findFirst({
      where: { id: bookingId, playerId },
      include: { service: { select: { title: true } } },
    });
    if (!booking) throw new NotFoundException('Booking not found.');
    if (booking.status !== CoachingBookingStatus.COMPLETED) {
      throw new BadRequestException('Only completed lessons can be disputed.');
    }
    if (booking.disputedAt) {
      throw new ConflictException('This lesson is already under review.');
    }
    const completedRef = booking.completedAt || booking.updatedAt;
    if (Date.now() - completedRef.getTime() > DISPUTE_WINDOW_MS) {
      throw new BadRequestException('The 48-hour dispute window for this lesson has closed.');
    }
    const updated = await this.prisma.coachingBooking.update({
      where: { id: booking.id },
      data: { disputedAt: new Date(), disputeReason: cleanReason },
    });
    this.notifications
      .createNotification({
        userId: booking.proId,
        title: 'Lesson Under Review',
        body: `A student raised a dispute on "${booking.service?.title || 'Coaching'}" (${booking.bookingCode}). Payout for this lesson is held pending review.`,
        type: 'TOURNAMENT_UPDATE' as any,
        data: { type: 'COACHING_BOOKING', bookingId: booking.id, bookingCode: booking.bookingCode },
      })
      .catch(() => {});
    return updated;
  }

  /** Returns the authenticated player's active multi-session CoachingPacks with remaining credits. */
  async getMyPacks(playerId: string) {
    const packs = await this.prisma.coachingPack.findMany({
      where: { playerId },
      include: {
        service: {
          select: {
            id: true,
            title: true,
            category: true,
            durationMinutes: true,
            price: true,
            currency: true,
          },
        },
        pro: { select: { id: true, firstName: true, lastName: true, profilePhoto: true } },
        club: { select: { id: true, name: true, logo: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return packs.map((p) => ({
      ...p,
      remainingSessions: Math.max(0, p.totalSessions - p.usedSessions),
      isExpired: Boolean(p.expiresAt && p.expiresAt.getTime() < Date.now()),
    }));
  }

  /**
   * Periodic maintenance (every 10 minutes):
   *  1. Sends idempotent 24h and 1h lesson reminders to both Player and Pro.
   *  2. Auto-completes unmarked CONFIRMED + PAID lessons 24h after scheduledEnd.
   */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async runCoachingMaintenance() {
    const now = new Date();
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const in1h = new Date(now.getTime() + 60 * 60 * 1000);
    const autoCompleteCutoff = new Date(now.getTime() - AUTO_COMPLETE_AFTER_MS);

    try {
      // 1. 24-hour reminders
      const due24h = await this.prisma.coachingBooking.findMany({
        where: {
          status: CoachingBookingStatus.CONFIRMED,
          paymentStatus: CoachingPaymentStatus.PAID,
          reminded24hAt: null,
          scheduledStart: { gt: in1h, lte: in24h },
        },
        include: {
          service: { select: { title: true } },
          pro: { select: { firstName: true, lastName: true } },
          player: { select: { firstName: true, lastName: true } },
        },
        take: 50,
      });
      for (const b of due24h) {
        const when = this.formatLessonWhen(b.scheduledStart);
        await this.prisma.coachingBooking.update({
          where: { id: b.id },
          data: { reminded24hAt: now },
        });
        await Promise.allSettled([
          this.notifications.createNotification({
            userId: b.playerId,
            title: 'Lesson Reminder (Tomorrow)',
            body: `Reminder: "${b.service?.title}" with Pro ${b.pro?.firstName || ''} on ${when} (${b.bookingCode}).`,
            type: 'TOURNAMENT_UPDATE' as any,
            data: { type: 'COACHING_BOOKING', bookingId: b.id },
          }),
          this.notifications.createNotification({
            userId: b.proId,
            title: 'Upcoming Lesson (24h)',
            body: `Reminder: "${b.service?.title}" with ${b.player?.firstName || 'your student'} on ${when} (${b.bookingCode}).`,
            type: 'TOURNAMENT_UPDATE' as any,
            data: { type: 'COACHING_BOOKING', bookingId: b.id },
          }),
        ]);
      }

      // 2. 1-hour reminders
      const due1h = await this.prisma.coachingBooking.findMany({
        where: {
          status: CoachingBookingStatus.CONFIRMED,
          paymentStatus: CoachingPaymentStatus.PAID,
          reminded1hAt: null,
          scheduledStart: { gt: now, lte: in1h },
        },
        include: {
          service: { select: { title: true } },
          pro: { select: { firstName: true, lastName: true } },
          player: { select: { firstName: true, lastName: true } },
        },
        take: 50,
      });
      for (const b of due1h) {
        const when = this.formatLessonWhen(b.scheduledStart);
        await this.prisma.coachingBooking.update({
          where: { id: b.id },
          data: { reminded1hAt: now },
        });
        await Promise.allSettled([
          this.notifications.createNotification({
            userId: b.playerId,
            title: 'Lesson Starting in 1 Hour',
            body: `"${b.service?.title}" with Pro ${b.pro?.firstName || ''} starts at ${when}. See you at the club!`,
            type: 'TOURNAMENT_UPDATE' as any,
            data: { type: 'COACHING_BOOKING', bookingId: b.id },
          }),
          this.notifications.createNotification({
            userId: b.proId,
            title: 'Lesson Starting in 1 Hour',
            body: `"${b.service?.title}" with ${b.player?.firstName || 'your student'} starts at ${when}.`,
            type: 'TOURNAMENT_UPDATE' as any,
            data: { type: 'COACHING_BOOKING', bookingId: b.id },
          }),
        ]);
      }

      // 3. Auto-complete unmarked past lessons 24h after scheduledEnd
      const stalePast = await this.prisma.coachingBooking.findMany({
        where: {
          status: CoachingBookingStatus.CONFIRMED,
          paymentStatus: CoachingPaymentStatus.PAID,
          scheduledEnd: { lte: autoCompleteCutoff },
        },
        include: { service: { select: { title: true } } },
        take: 50,
      });
      for (const b of stalePast) {
        await this.prisma.coachingBooking.update({
          where: { id: b.id },
          data: { status: CoachingBookingStatus.COMPLETED, completedAt: now },
        });
        await Promise.allSettled([
          this.notifications.createNotification({
            userId: b.proId,
            title: 'Lesson Auto-Completed',
            body: `"${b.service?.title}" (${b.bookingCode}) was automatically marked completed and added to your available balance.`,
            type: 'TOURNAMENT_UPDATE' as any,
            data: { type: 'COACHING_BOOKING', bookingId: b.id },
          }),
          this.notifications.createNotification({
            userId: b.playerId,
            title: 'Lesson Completed',
            body: `"${b.service?.title}" (${b.bookingCode}) is complete. Rate your Pro or report an issue within 48 hours in My Lessons.`,
            type: 'TOURNAMENT_UPDATE' as any,
            data: { type: 'COACHING_BOOKING', bookingId: b.id },
          }),
        ]);
      }
    } catch (err: any) {
      new Logger(CoachingService.name).warn(`Coaching maintenance sweep warning: ${err?.message || err}`);
    }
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
      select: { id: true, clubId: true, classification: true, isPro: true, deletedAt: true, updatedAt: true },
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
        updatedAt: member.updatedAt,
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
          proPlanType: true,
          proPlanExpiresAt: true,
          proPlanPaidAt: true,
          proPlanAmount: true,
          isFeaturedPro: true,
          featuredProUntil: true,
          club: { select: { id: true, name: true, logo: true } },
          proCoachingApplications: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              id: true,
              status: true,
              clubEndorsedAt: true,
              idDocumentUrl: true,
              proCertificateUrl: true,
            },
          },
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
    const flatFeesCollected = paidBookings.reduce((s, b) => s + b.platformFeeAmount, 0);
    const proPlanRevenue = pros.reduce((s, p) => s + Number((p as any).proPlanAmount || 0), 0);
    const platformCommission = proPlanRevenue + flatFeesCollected;

    return {
      stats: {
        totalBookings: bookings.length,
        confirmedUpcoming,
        grossVolume,
        platformCommission,
        proPlanRevenue,
        flatFeesCollected,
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
    await this.autoCompleteElapsedLessons(pro.id);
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
      .filter(
        (b) =>
          (b.status === CoachingBookingStatus.COMPLETED ||
            b.status === CoachingBookingStatus.NO_SHOW) &&
          !b.disputedAt,
      )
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
      countryCode?: string;
      routingCode?: string;
      idempotencyKey?: string;
    },
  ) {
    const pro = await this.assertVerifiedPro(proId);
    const amount = Number(dto.amount);
    if (!Number.isFinite(amount) || amount < 10000) {
      throw new BadRequestException('Minimum payout request is ₦10,000.');
    }
    const countryCode = String(dto.countryCode || 'NG').trim().toUpperCase();
    const rawBankName = dto.bankName?.trim();
    const routingCode = dto.routingCode?.trim();
    const bankName = routingCode
      ? `${rawBankName} (${routingCode})`
      : rawBankName;
    const accountNumber =
      countryCode === 'NG'
        ? dto.accountNumber?.replace(/\s+/g, '').trim()
        : dto.accountNumber?.replace(/\s+/g, '').toUpperCase().trim();
    const accountName = dto.accountName?.trim();
    if (!bankName || !accountNumber || !accountName) {
      throw new BadRequestException('Bank name, account number, and account name are required.');
    }
    if (countryCode === 'NG') {
      if (!/^\d{10}$/.test(accountNumber)) {
        throw new BadRequestException('Account number must be a valid 10-digit NUBAN number.');
      }
    } else if (!/^[A-Z0-9-]{6,34}$/i.test(accountNumber)) {
      throw new BadRequestException(
        'Please enter a valid bank account number or IBAN (6–34 characters).',
      );
    }

    // Verify payout bank account holder name tallies with the Pro's registered profile name
    const HONORIFICS = new Set([
      'PRO',
      'MR',
      'MRS',
      'MS',
      'MISS',
      'DR',
      'CHIEF',
      'ENGR',
      'ARC',
      'ALH',
      'ALHAJI',
      'PASTOR',
      'REV',
      'SIR',
      'LADY',
    ]);
    const tokenizeName = (raw: string) =>
      String(raw || '')
        .toUpperCase()
        .replace(/[^A-Z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 2 && !HONORIFICS.has(t));
    const ownerTokens = tokenizeName(`${pro.firstName || ''} ${pro.lastName || ''}`);
    const bankTokens = new Set(tokenizeName(accountName));
    const ownerNameDisplay =
      `${pro.firstName || ''} ${pro.lastName || ''}`.trim() || pro.email;
    const matchedOwnerTokens = ownerTokens.filter((t) => bankTokens.has(t)).length;
    const requiredMatches = Math.min(2, ownerTokens.length);
    const ownerMatchesBank =
      ownerTokens.length === 0 || matchedOwnerTokens >= requiredMatches;
    if (!ownerMatchesBank) {
      throw new BadRequestException(
        `Payout account name (${accountName}) does not match your registered profile name (${ownerNameDisplay}). Payouts can only be sent to a bank account in your own name.`,
      );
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
          body: `Your payout request of ₦${Math.round(amount).toLocaleString()} (${ref}) to ${bankName} has been received and is being processed.`,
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
      .filter(
        (b) =>
          (b.status === CoachingBookingStatus.COMPLETED ||
            b.status === CoachingBookingStatus.NO_SHOW) &&
          !b.disputedAt,
      )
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

    // Build per-pro wallet audit summary (strictly COMPLETED/NO_SHOW non-disputed lessons vs reserved/paid payouts)
    const proIds = Array.from(new Set(payouts.map((p) => p.proId).filter(Boolean)));
    const proWalletMap = new Map<
      string,
      { completedNet: number; reservedOrPaid: number; availableBalance: number; lockedBalance: number }
    >();
    if (proIds.length > 0) {
      const [proBookings, proAllPayouts] = await Promise.all([
        this.prisma.coachingBooking.findMany({
          where: {
            proId: { in: proIds },
            paymentStatus: CoachingPaymentStatus.PAID,
            status: { in: [CoachingBookingStatus.COMPLETED, CoachingBookingStatus.NO_SHOW] },
            disputedAt: null,
          },
          select: { proId: true, proNetAmount: true },
        }),
        this.prisma.proPayoutRequest.findMany({
          where: { proId: { in: proIds } },
          select: { proId: true, amount: true, status: true },
        }),
      ]);

      for (const pid of proIds) {
        const completedNet = proBookings
          .filter((b) => b.proId === pid)
          .reduce((s, b) => s + Number(b.proNetAmount || 0), 0);
        const reservedOrPaid = proAllPayouts
          .filter((p) => p.proId === pid && p.status !== ProPayoutStatus.REJECTED)
          .reduce((s, p) => s + Number(p.amount || 0), 0);
        const lockedBalance = proAllPayouts
          .filter(
            (p) =>
              p.proId === pid &&
              (p.status === ProPayoutStatus.PENDING || p.status === ProPayoutStatus.APPROVED),
          )
          .reduce((s, p) => s + Number(p.amount || 0), 0);
        proWalletMap.set(pid, {
          completedNet,
          reservedOrPaid,
          availableBalance: Math.max(0, completedNet - reservedOrPaid),
          lockedBalance,
        });
      }
    }

    const enrichedPayouts = payouts.map((p) => ({
      ...p,
      proWallet: proWalletMap.get(p.proId) || {
        completedNet: 0,
        reservedOrPaid: 0,
        availableBalance: 0,
        lockedBalance: 0,
      },
    }));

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
      payouts: enrichedPayouts,
      transactions,
    };
  }

  async processAdminPayout(
    actor: CoachingActor,
    payoutId: string,
    dto: { status: 'APPROVED' | 'PAID' | 'REJECTED'; adminNotes?: string; reference?: string },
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

      // Verify pro's completed-lesson net earnings cover this payout before marking PAID
      if (dto.status === 'PAID') {
        const ledger = await this.getProPayoutsAndTransactions(existing.proId);
        const totalCommitted = ledger.summary.completedNet;
        const otherNonRejected = ledger.payouts
          .filter((p) => p.id !== existing.id && p.status !== ProPayoutStatus.REJECTED)
          .reduce((s, p) => s + Number(p.amount || 0), 0);
        if (totalCommitted - otherNonRejected < Number(existing.amount || 0)) {
          throw new BadRequestException(
            'Insufficient pro completed-lesson balance to disburse this payout.',
          );
        }
      }

      const trimmedRef = dto.reference?.trim();
      const updated = await this.prisma.proPayoutRequest.update({
        where: { id: payoutId },
        data: {
          status: dto.status as ProPayoutStatus,
          ...(trimmedRef ? { reference: trimmedRef } : {}),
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
        clubId: true,
        club: { select: { id: true, name: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');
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
      if (raw.startsWith('data:application/pdf;base64,')) {
        const b64 = raw.slice('data:application/pdf;base64,'.length);
        const buf = Buffer.from(b64, 'base64');
        if (buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
          throw new BadRequestException('Invalid PDF signature. Please upload a real PDF document.');
        }
      }
      return raw;
    };

    const existingPending = await (this.prisma as any).proCoachingApplication.findFirst({
      where: { userId, status: 'PENDING' },
    });
    if (existingPending) {
      throw new BadRequestException(
        'You already have a pending Pro Coaching application currently under review.',
      );
    }

    const [optimizedIdDoc, optimizedCertDoc] = await Promise.all([
      processDoc(rawIdDoc, `id_${userId}`),
      processDoc(rawCertDoc, `cert_${userId}`),
    ]);

    const specialties = Array.isArray(dto.specialties)
      ? dto.specialties.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
      : [];

    const resolvedClubName = dto.clubName?.trim() || user.club?.name || null;
    let resolvedClubId: string | null = (user as any).clubId || null;
    if (resolvedClubName) {
      const matchedClub = await this.prisma.club.findFirst({
        where: { name: { equals: resolvedClubName, mode: 'insensitive' }, deletedAt: null },
        select: { id: true },
      });
      if (matchedClub) {
        resolvedClubId = matchedClub.id;
      }
    }

    const created = await (this.prisma as any).proCoachingApplication.create({
      data: {
        userId,
        clubId: resolvedClubId,
        clubName: resolvedClubName,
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

    // Notify Super Admins AND the selected Club's Admins for endorsement
    try {
      const [superAdmins, clubAdmins] = await Promise.all([
        this.prisma.user.findMany({
          where: { role: UserRole.SUPER_ADMIN, deletedAt: null },
          select: { id: true },
        }),
        resolvedClubId
          ? this.prisma.user.findMany({
              where: { role: UserRole.CLUB_ADMIN, clubId: resolvedClubId, deletedAt: null },
              select: { id: true },
            })
          : Promise.resolve([]),
      ]);
      const applicantName =
        `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
      await Promise.all([
        ...superAdmins.map((admin) =>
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
        ...clubAdmins.map((admin) =>
          this.notifications.createNotification({
            userId: admin.id,
            title: 'Pro Affiliation Confirmation Needed',
            body: `${applicantName} applied as a Resident Pro at ${created.clubName || 'your club'}. Please confirm their club affiliation.`,
            type: 'SYSTEM' as any,
            data: {
              type: 'PRO_CLUB_ENDORSEMENT',
              applicationId: created.id,
              applicantUserId: user.id,
            },
          }),
        ),
      ]);
    } catch {
      // Non-blocking
    }

    return created;
  }

  async listAdminProApplications(actor: any, status?: string) {
    const isSuper = actor?.role === UserRole.SUPER_ADMIN;
    const isClubAdmin = actor?.role === UserRole.CLUB_ADMIN && Boolean(actor?.clubId);
    if (!isSuper && !isClubAdmin) {
      throw new ForbiddenException(
        'Only Super Administrators or Club Administrators can view Pro Coaching applications.',
      );
    }
    const where: any = {};
    if (!isSuper) {
      where.clubId = actor.clubId;
    }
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
        clubEndorsedById: true,
        clubEndorsedAt: true,
        clubEndorsementNotes: true,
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
      let verifiedClubId: string | undefined = existing.clubId || undefined;
      if (!verifiedClubId && existing.clubName) {
        const matchedClub = await this.prisma.club.findFirst({
          where: { name: { equals: existing.clubName.trim(), mode: 'insensitive' }, deletedAt: null },
          select: { id: true },
        });
        if (matchedClub) verifiedClubId = matchedClub.id;
      }
      await this.prisma.user.update({
        where: { id: existing.userId },
        data: {
          classification: PlayerClassification.PROFESSIONAL,
          isVerifiedPro: true,
          isPro: true,
          handicap: 0,
          proBio: existing.bio,
          proSpecialties: existing.specialties || [],
          proExperienceYears: existing.experienceYears,
          proTourId: existing.proTourId || undefined,
          ...(verifiedClubId
            ? {
                clubId: verifiedClubId,
                clubMembershipStatus: 'VERIFIED',
                clubMembershipVerifiedAt: new Date(),
                clubMembershipVerifiedById: actor.id,
              }
            : {}),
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
            ? 'Congratulations! Your Verified Club Pro application has been approved. Your player division has been upgraded to Professional (PRO.), and you can now open Coaching Studio and accept bookings.'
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

  /**
   * Club Admin / Super Admin endorsement confirming a Pro applicant truly teaches at the club.
   */
  async endorseProApplication(
    actor: any,
    applicationId: string,
    dto: { endorsed: boolean; notes?: string },
  ) {
    const isSuper = actor?.role === UserRole.SUPER_ADMIN;
    const isClubAdmin = actor?.role === UserRole.CLUB_ADMIN && Boolean(actor?.clubId);
    if (!isSuper && !isClubAdmin) {
      throw new ForbiddenException('Only Club Administrators or Super Administrators can endorse Pro applications.');
    }

    const existing = await (this.prisma as any).proCoachingApplication.findUnique({
      where: { id: applicationId },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
    if (!existing) {
      throw new NotFoundException('Pro Coaching application not found.');
    }
    if (!isSuper && existing.clubId !== actor.clubId) {
      throw new ForbiddenException('You can only endorse Pro applications affiliated with your own club.');
    }

    const updated = await (this.prisma as any).proCoachingApplication.update({
      where: { id: applicationId },
      data: {
        clubEndorsedById: dto.endorsed ? actor.id : null,
        clubEndorsedAt: dto.endorsed ? new Date() : null,
        clubEndorsementNotes: dto.notes?.trim() || null,
      },
    });

    if (dto.endorsed) {
      try {
        const superAdmins = await this.prisma.user.findMany({
          where: { role: UserRole.SUPER_ADMIN, deletedAt: null },
          select: { id: true },
        });
        const proName =
          `${existing.user?.firstName || ''} ${existing.user?.lastName || ''}`.trim() ||
          existing.user?.email ||
          'Pro';
        await Promise.all(
          superAdmins.map((admin) =>
            this.notifications.createNotification({
              userId: admin.id,
              title: 'Club Confirmed Resident Pro',
              body: `${existing.clubName || 'Club'} confirmed ${proName} is a Resident Pro and ready for final verification.`,
              type: 'SYSTEM' as any,
              data: {
                type: 'PRO_COACHING_APPLICATION',
                applicationId: updated.id,
              },
            }),
          ),
        );
      } catch {
        // Non-blocking
      }
    }

    return updated;
  }

  /**
   * Lists golfers who previously booked with this Pro or are registered members of the Pro's club,
   * so the Pro can quickly book a lesson on behalf of a busy player in 1 tap.
   */
  async listProStudents(proId: string, search?: string) {
    const pro = await this.prisma.user.findUnique({
      where: { id: proId },
      select: { id: true, isVerifiedPro: true, clubId: true },
    });
    if (!pro || !pro.isVerifiedPro) {
      throw new ForbiddenException('Only Verified Club Pros can access their student list.');
    }

    const q = (search || '').trim().toLowerCase();

    // 1. Previously booked students (highest priority)
    const pastBookings = await this.prisma.coachingBooking.findMany({
      where: { proId },
      orderBy: { createdAt: 'desc' },
      take: 250,
      select: {
        createdAt: true,
        player: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            profilePhoto: true,
            gender: true,
            club: { select: { name: true } },
          },
        },
      },
    });

    const byId = new Map<
      string,
      {
        id: string;
        firstName: string;
        lastName: string;
        name: string;
        email: string;
        phone: string | null;
        profilePhoto: string | null;
        clubName: string | null;
        bookingsCount: number;
        lastBookedAt: string | null;
        source: 'PREVIOUS_STUDENT' | 'CLUB_MEMBER';
      }
    >();

    for (const row of pastBookings) {
      const p = row.player;
      if (!p || p.id === proId) continue;
      const existing = byId.get(p.id);
      if (existing) {
        existing.bookingsCount += 1;
      } else {
        const name = `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.email;
        byId.set(p.id, {
          id: p.id,
          firstName: p.firstName || '',
          lastName: p.lastName || '',
          name,
          email: p.email,
          phone: p.phone || null,
          profilePhoto: p.profilePhoto || null,
          clubName: p.club?.name || null,
          bookingsCount: 1,
          lastBookedAt: row.createdAt.toISOString(),
          source: 'PREVIOUS_STUDENT',
        });
      }
    }

    // 2. Registered golfers at the Pro's home club
    if (pro.clubId) {
      const clubMembers = await this.prisma.user.findMany({
        where: {
          clubId: pro.clubId,
          deletedAt: null,
          id: { not: proId },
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
        },
        take: 80,
        orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          profilePhoto: true,
          club: { select: { name: true } },
        },
      });
      for (const m of clubMembers) {
        if (byId.has(m.id)) continue;
        const name = `${m.firstName || ''} ${m.lastName || ''}`.trim() || m.email;
        byId.set(m.id, {
          id: m.id,
          firstName: m.firstName || '',
          lastName: m.lastName || '',
          name,
          email: m.email,
          phone: m.phone || null,
          profilePhoto: m.profilePhoto || null,
          clubName: m.club?.name || null,
          bookingsCount: 0,
          lastBookedAt: null,
          source: 'CLUB_MEMBER',
        });
      }
    }

    let list = Array.from(byId.values());
    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          (s.phone || '').toLowerCase().includes(q),
      );
    }

    // Sort: previous students first (by most recent booking), then club members alphabetically
    list.sort((a, b) => {
      if (a.bookingsCount !== b.bookingsCount) return b.bookingsCount - a.bookingsCount;
      return a.name.localeCompare(b.name);
    });

    return list.slice(0, 60);
  }

  /**
   * Allows a Verified Club Pro to book a coaching session on behalf of a busy player
   * (either an existing registered/previously-booked golfer OR a brand-new walk-in golfer),
   * and immediately notifies the player via Email (Resend) and in-app Notification.
   */
  async bookOnBehalfOfPlayer(
    proId: string,
    dto: {
      serviceId: string;
      scheduledStart: string;
      playerId?: string;
      newPlayer?: {
        firstName: string;
        lastName: string;
        email: string;
        phone?: string;
        gender?: 'MALE' | 'FEMALE';
        homeClub?: string;
      };
      notes?: string;
    },
  ) {
    const pro = await this.prisma.user.findUnique({
      where: { id: proId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        isVerifiedPro: true,
        clubId: true,
        club: { select: { id: true, name: true } },
      },
    });
    if (!pro || !pro.isVerifiedPro) {
      throw new ForbiddenException('Only Verified Club Pros can book on behalf of players.');
    }

    const service = await this.prisma.coachingService.findUnique({
      where: { id: dto.serviceId },
      include: { club: { select: { id: true, name: true } } },
    });
    if (!service || service.proId !== proId) {
      throw new ForbiddenException('You can only book your own coaching services.');
    }

    let targetPlayer: {
      id: string;
      firstName: string | null;
      lastName: string | null;
      email: string;
    } | null = null;

    let claimAccountUrl: string | null = null;

    if (dto.playerId) {
      targetPlayer = await this.prisma.user.findUnique({
        where: { id: dto.playerId },
        select: { id: true, firstName: true, lastName: true, email: true },
      });
      if (!targetPlayer) {
        throw new NotFoundException('Selected player account was not found.');
      }
    } else if (dto.newPlayer) {
      const email = String(dto.newPlayer.email || '').trim().toLowerCase();
      const firstName = String(dto.newPlayer.firstName || '').trim();
      const lastName = String(dto.newPlayer.lastName || '').trim();
      const phone = String(dto.newPlayer.phone || '').trim();
      const genderRaw = dto.newPlayer.gender;
      const homeClubRaw = String(dto.newPlayer.homeClub || '').trim();
      if (!email || !email.includes('@') || !firstName || !lastName) {
        throw new BadRequestException('First name, last name, and valid email are required.');
      }
      if (!phone) {
        throw new BadRequestException('Phone number is required for new golfers.');
      }
      if (genderRaw !== 'MALE' && genderRaw !== 'FEMALE') {
        throw new BadRequestException('Gender is required for new golfers.');
      }
      if (!homeClubRaw) {
        throw new BadRequestException('Home golf club (or "None") is required for new golfers.');
      }

      const existing = await this.prisma.user.findFirst({
        where: { email: { equals: email, mode: 'insensitive' }, deletedAt: null },
        select: { id: true, firstName: true, lastName: true, email: true },
      });

      if (existing) {
        targetPlayer = existing;
      } else {
        let resolvedClubId: string | null = pro.clubId || service.clubId || null;
        if (homeClubRaw.toLowerCase() !== 'none') {
          const matchedClub = await this.prisma.club.findFirst({
            where: { name: { equals: homeClubRaw, mode: 'insensitive' } },
            select: { id: true },
          });
          if (matchedClub) resolvedClubId = matchedClub.id;
        } else {
          resolvedClubId = null;
        }
        const tempPasswordHash = await bcrypt.hash(
          `OpenClub@${Math.random().toString(36).slice(-8)}`,
          10,
        );
        const rawClaimToken = crypto.randomBytes(32).toString('hex');
        const claimTokenHash = crypto
          .createHash('sha256')
          .update(rawClaimToken)
          .digest('hex');
        const claimExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        const frontendUrl = (
          process.env.FRONTEND_URL ||
          process.env.NEXT_PUBLIC_APP_URL ||
          'http://localhost:3000'
        ).replace(/\/+$/, '');
        claimAccountUrl = `${frontendUrl}/reset-password?token=${rawClaimToken}`;

        targetPlayer = await this.prisma.user.create({
          data: {
            email,
            firstName,
            lastName,
            phone,
            gender: genderRaw === 'MALE' ? Gender.MALE : Gender.FEMALE,
            clubId: resolvedClubId,
            password: tempPasswordHash,
            passwordResetToken: claimTokenHash,
            passwordResetExpires: claimExpires,
            role: UserRole.PLAYER,
            emailVerified: true,
          },
          select: { id: true, firstName: true, lastName: true, email: true },
        });
      }
    } else {
      throw new BadRequestException('Select an existing player or enter new golfer details.');
    }

    // Auto-detect an active multi-lesson CoachingPack for this player + service
    const now = new Date();
    const activePack = await this.prisma.coachingPack.findFirst({
      where: {
        playerId: targetPlayer.id,
        serviceId: service.id,
        proId,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { createdAt: 'asc' },
    });
    const usablePackId =
      activePack && activePack.usedSessions < activePack.totalSessions
        ? activePack.id
        : undefined;

    const result = await this.createBooking(targetPlayer.id, {
      serviceId: service.id,
      scheduledStart: dto.scheduledStart,
      notes: dto.notes,
      packId: usablePackId,
    });

    const proName =
      `${pro.firstName || ''} ${pro.lastName || ''}`.trim() || 'Your Club Pro';
    const playerName =
      `${targetPlayer.firstName || ''} ${targetPlayer.lastName || ''}`.trim() ||
      targetPlayer.email;
    const clubName = service.club?.name || pro.club?.name || 'Your Golf Club';
    const whenLabel = this.formatLessonWhen(new Date(dto.scheduledStart));
    const amountFormatted = `₦${Math.round(Number(service.price || 0)).toLocaleString('en-US')}`;
    const paymentStatusLabel = result.redeemedFromPack
      ? 'Redeemed from Lesson Pack (Paid)'
      : service.paymentMode === 'ONSITE' || result.booking?.status === 'CONFIRMED'
        ? 'Confirmed · Pay Onsite (Cash / POS at Club)'
        : 'Pending Online Payment (Paystack)';

    // 1. In-app Notification to the Player
    this.notifications
      .createNotification({
        userId: targetPlayer.id,
        title: 'Lesson Booked by Your Coach',
        body: `Pro ${proName} booked "${service.title}" for you on ${whenLabel} (${result.booking.bookingCode}).`,
        type: 'TOURNAMENT_UPDATE' as any,
        data: {
          type: 'COACHING_BOOKING',
          bookingId: result.booking.id,
          bookingCode: result.booking.bookingCode,
        },
      })
      .catch(() => {});

    // 2. Email Notification to the Player (Resend)
    if (targetPlayer.email) {
      this.emailService
        .sendCoachBookedOnBehalfEmail({
          to: targetPlayer.email,
          playerName,
          proName,
          serviceTitle: service.title,
          clubName,
          whenLabel,
          bookingCode: result.booking.bookingCode,
          amountFormatted,
          paymentStatusLabel,
          paystackUrl: result.paystackAuthorizationUrl,
          claimAccountUrl,
          notes: dto.notes?.trim() || null,
        })
        .catch(() => {});
    }

    return {
      ...result,
      player: targetPlayer,
      emailNotified: Boolean(targetPlayer.email),
    };
  }

  private async hasActiveProPlan(proId: string): Promise<boolean> {
    const row = await this.prisma.user.findUnique({
      where: { id: proId },
      select: { proPlanType: true, proPlanExpiresAt: true },
    });
    return Boolean(
      row?.proPlanType &&
        row?.proPlanExpiresAt &&
        row.proPlanExpiresAt.getTime() > Date.now(),
    );
  }

  /**
   * 24-hour post-lesson auto-complete safety net:
   * Automatically marks confirmed paid lessons COMPLETED 24h after scheduledEnd
   * when there is no cancellation or dispute, releasing earnings to availableBalance.
   */
  private async autoCompleteElapsedLessons(proId: string): Promise<void> {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await this.prisma.coachingBooking
      .updateMany({
        where: {
          proId,
          status: CoachingBookingStatus.CONFIRMED,
          paymentStatus: CoachingPaymentStatus.PAID,
          disputedAt: null,
          scheduledEnd: { lt: cutoff },
        },
        data: {
          status: CoachingBookingStatus.COMPLETED,
          completedAt: new Date(),
        },
      })
      .catch(() => {});
  }

  // ── SuperAdmin Pro Plan Coupons & Pro Redemption ──

  async listAdminCoupons(actor: any) {
    if (String(actor?.role || '').toUpperCase() !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Super Admins can manage Pro Plan coupons.');
    }
    return this.prisma.proPlanCoupon.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        redemptions: {
          orderBy: { redeemedAt: 'desc' },
          take: 25,
          include: {
            pro: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
      },
    });
  }

  async createAdminCoupon(
    actor: any,
    dto: {
      code?: string;
      validityMonths: number;
      maxUses?: number;
      expiresAt?: string | null;
      note?: string | null;
    },
  ) {
    if (String(actor?.role || '').toUpperCase() !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Super Admins can create Pro Plan coupons.');
    }
    const validityMonths = Math.round(Number(dto.validityMonths || 0));
    if (!Number.isFinite(validityMonths) || validityMonths < 1 || validityMonths > 36) {
      throw new BadRequestException('Coupon validity must be between 1 and 36 months.');
    }
    const maxUses = Math.max(1, Math.min(10000, Math.round(Number(dto.maxUses || 1))));
    const rawCode = (dto.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const code =
      rawCode ||
      `OCPRO-${validityMonths}M-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    if (code.length < 4) {
      throw new BadRequestException('Coupon code must be at least 4 alphanumeric characters.');
    }

    const existing = await this.prisma.proPlanCoupon.findUnique({ where: { code } });
    if (existing) {
      throw new BadRequestException(`Coupon code "${code}" already exists.`);
    }

    let expiresAt: Date | null = null;
    if (dto.expiresAt) {
      const parsed = new Date(dto.expiresAt);
      if (isNaN(parsed.getTime())) {
        throw new BadRequestException('Invalid coupon expiry date.');
      }
      expiresAt = parsed;
    }

    return this.prisma.proPlanCoupon.create({
      data: {
        code,
        validityMonths,
        maxUses,
        expiresAt,
        note: dto.note?.trim() || null,
        isActive: true,
        createdById: actor?.id || null,
      },
      include: { redemptions: true },
    });
  }

  async updateAdminCoupon(
    actor: any,
    id: string,
    dto: {
      isActive?: boolean;
      maxUses?: number;
      expiresAt?: string | null;
      note?: string | null;
    },
  ) {
    if (String(actor?.role || '').toUpperCase() !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Super Admins can update Pro Plan coupons.');
    }
    const existing = await this.prisma.proPlanCoupon.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Coupon not found.');

    const data: any = {};
    if (typeof dto.isActive === 'boolean') data.isActive = dto.isActive;
    if (dto.maxUses !== undefined) {
      const m = Math.max(existing.usedCount || 1, Math.min(10000, Math.round(Number(dto.maxUses))));
      data.maxUses = m;
    }
    if (dto.expiresAt !== undefined) {
      data.expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    }
    if (dto.note !== undefined) {
      data.note = dto.note?.trim() || null;
    }

    return this.prisma.proPlanCoupon.update({
      where: { id },
      data,
      include: {
        redemptions: {
          orderBy: { redeemedAt: 'desc' },
          take: 25,
          include: {
            pro: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
      },
    });
  }

  async deleteAdminCoupon(actor: any, id: string) {
    if (String(actor?.role || '').toUpperCase() !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Super Admins can delete Pro Plan coupons.');
    }
    const existing = await this.prisma.proPlanCoupon.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Coupon not found.');
    if (existing.usedCount > 0) {
      return this.prisma.proPlanCoupon.update({
        where: { id },
        data: { isActive: false },
      });
    }
    await this.prisma.proPlanCoupon.delete({ where: { id } });
    return { deleted: true, id };
  }

  async redeemProPlanCoupon(proId: string, rawCode: string) {
    await this.assertVerifiedPro(proId);
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) {
      throw new BadRequestException('Please enter a coupon code.');
    }

    const coupon = await this.prisma.proPlanCoupon.findUnique({ where: { code } });
    if (!coupon || !coupon.isActive) {
      throw new BadRequestException('Invalid or inactive coupon code.');
    }
    const now = new Date();
    if (coupon.expiresAt && coupon.expiresAt.getTime() < now.getTime()) {
      throw new BadRequestException('This coupon code has expired.');
    }
    if (coupon.usedCount >= coupon.maxUses) {
      throw new BadRequestException('This coupon code has reached its maximum number of redemptions.');
    }

    const alreadyRedeemed = await this.prisma.proPlanCouponRedemption.findUnique({
      where: { couponId_proId: { couponId: coupon.id, proId } },
    });
    if (alreadyRedeemed) {
      throw new BadRequestException('You have already redeemed this coupon code.');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { id: proId },
      select: { proPlanExpiresAt: true, updatedAt: true },
    });
    const baseStart =
      existingUser?.proPlanExpiresAt && existingUser.proPlanExpiresAt.getTime() > now.getTime()
        ? existingUser.proPlanExpiresAt
        : now;
    const durationDays =
      coupon.validityMonths === 12
        ? 365
        : coupon.validityMonths === 6
          ? 180
          : coupon.validityMonths * 30;
    const periodEnd = new Date(baseStart.getTime() + durationDays * 24 * 60 * 60 * 1000);
    const planType: 'MONTHLY' | 'MID_YEARLY' | 'YEARLY' =
      coupon.validityMonths >= 12
        ? 'YEARLY'
        : coupon.validityMonths >= 6
          ? 'MID_YEARLY'
          : 'MONTHLY';
    const paymentReference = `COUPON-${coupon.code}-${Date.now().toString(36).toUpperCase()}`;

    const [, , , updatedUser] = await this.prisma.$transaction([
      this.prisma.proPlanCoupon.update({
        where: { id: coupon.id },
        data: { usedCount: { increment: 1 } },
      }),
      this.prisma.proPlanCouponRedemption.create({
        data: {
          couponId: coupon.id,
          proId,
          validityMonths: coupon.validityMonths,
          periodStart: baseStart,
          periodEnd,
        },
      }),
      this.prisma.proPlanPayment.create({
        data: {
          proId,
          planType,
          amount: 0,
          currency: 'NGN',
          paymentStatus: CoachingPaymentStatus.PAID,
          paymentReference,
          paidAt: now,
          periodStart: baseStart,
          periodEnd,
        },
      }),
      this.prisma.user.update({
        where: { id: proId },
        data: {
          proPlanType: planType,
          proPlanPaidAt: now,
          proPlanExpiresAt: periodEnd,
          proPlanAmount: 0,
          ...(existingUser?.updatedAt ? { updatedAt: existingUser.updatedAt } : {}),
        },
        select: {
          id: true,
          proPlanType: true,
          proPlanPaidAt: true,
          proPlanExpiresAt: true,
          proPlanAmount: true,
        },
      }),
    ]);

    this.proProfileCache.clear();

    this.notifications
      .createNotification({
        userId: proId,
        title: 'Pro Coaching Plan Activated!',
        body: `Coupon ${coupon.code} redeemed! Your Pro Plan is active for ${coupon.validityMonths} ${coupon.validityMonths === 1 ? 'month' : 'months'} (valid through ${periodEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}).`,
        type: 'TOURNAMENT_UPDATE' as any,
        data: { type: 'PRO_PLAN_COUPON', couponCode: coupon.code, validityMonths: coupon.validityMonths },
      })
      .catch(() => {});

    return {
      pro: updatedUser,
      hasActivePlan: true,
      couponCode: coupon.code,
      validityMonths: coupon.validityMonths,
      periodEnd,
    };
  }
}
