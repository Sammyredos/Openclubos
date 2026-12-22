import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { SpotlightAdStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { optimizeImageDataUri } from '../../common/utils/image-optimizer.util';
import { UploadsService } from '../uploads/uploads.service';

export type SpotlightSponsorshipTierKey = 'BRONZE' | 'SILVER' | 'GOLD';

export const SPOTLIGHT_SPONSORSHIP_TIERS: Record<
  SpotlightSponsorshipTierKey,
  {
    key: SpotlightSponsorshipTierKey;
    name: string;
    durationDays: number;
    price: number;
    priority: number;
    badge: string;
    description: string;
  }
> = {
  BRONZE: {
    key: 'BRONZE',
    name: 'Bronze Boost',
    durationDays: 7,
    price: 15000,
    priority: 40,
    badge: '7 DAYS',
    description: 'Standard Spotlight placement for 7 days.',
  },
  SILVER: {
    key: 'SILVER',
    name: 'Silver Boost',
    durationDays: 14,
    price: 25000,
    priority: 60,
    badge: '14 DAYS · POPULAR',
    description: 'Higher carousel priority above Bronze for 14 days.',
  },
  GOLD: {
    key: 'GOLD',
    name: 'Gold Priority Boost',
    durationDays: 30,
    price: 45000,
    priority: 80,
    badge: '30 DAYS · TOP SLOT',
    description: 'Top organizer Spotlight slot (#1) for 30 days.',
  },
};

export interface OrganizerSponsorDto {
  tournamentId: string;
  tier: SpotlightSponsorshipTierKey;
  eyebrow?: string;
  headline?: string;
  subtitle?: string;
  ctaLabel?: string;
  theme?: string;
}

export interface UpsertSpotlightAdDto {
  eyebrow?: string;
  badgeText?: string;
  headline?: string;
  subtitle?: string;
  ctaLabel?: string;
  theme?: string;
  imageUrl?: string | null;
  tournamentId?: string | null;
  targetUrl?: string | null;
  targetCountry?: string | null;
  status?: SpotlightAdStatus;
  priority?: number;
  startsAt?: string | null;
  endsAt?: string | null;
}

const MAX_LENGTHS = {
  eyebrow: 16,
  badgeText: 8,
  headline: 24,
  subtitle: 26,
  ctaLabel: 14,
};

const ALLOWED_THEMES = new Set([
  'WARM_PAPER',
  'CLUBHOUSE_FOREST',
  'REGAL_NAVY',
  'HERITAGE_GOLD',
  'INVITATIONAL_BURGUNDY',
]);

function normalizeTheme(raw?: string | null): string {
  const key = String(raw || '').trim().toUpperCase();
  return ALLOWED_THEMES.has(key) ? key : 'WARM_PAPER';
}

function clip(val: string | undefined | null, max: number, fallback = ''): string {
  const cleaned = String(val ?? '').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, max);
}

function parseOptionalDate(raw?: string | null): Date | null {
  if (!raw || !String(raw).trim()) return null;
  const d = new Date(raw);
  if (isNaN(d.getTime())) {
    throw new BadRequestException('Invalid schedule date provided.');
  }
  return d;
}

@Injectable()
export class SpotlightAdsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
    @Optional() private readonly uploadsService?: UploadsService,
  ) {}

  private formatAd(ad: any) {
    const course = ad.tournament?.course;
    const club = ad.tournament?.club;
    const fallbackLogo =
      club?.logo ||
      (course?.id && course?.coverImage
        ? `/api/courses/${course.id}/logo?v=${new Date(course.updatedAt || Date.now()).getTime()}`
        : null);
    const isBannerFallback =
      Boolean(ad.imageUrl) &&
      Boolean(ad.tournament?.bannerUrl) &&
      ad.imageUrl === ad.tournament.bannerUrl;
    const resolvedImageUrl = isBannerFallback
      ? fallbackLogo || ad.imageUrl
      : ad.imageUrl || fallbackLogo || null;
    const impressions = Number(ad.impressions || 0);
    const clicks = Number(ad.clicks || 0);
    const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(1)) : 0;

    return {
      id: ad.id,
      eyebrow: ad.eyebrow,
      badgeText: ad.badgeText,
      headline: ad.headline,
      subtitle: ad.subtitle,
      ctaLabel: ad.ctaLabel,
      theme: normalizeTheme(ad.theme),
      imageUrl: resolvedImageUrl,
      customImageUrl: isBannerFallback ? null : ad.imageUrl || null,
      tournamentId: ad.tournamentId || null,
      tournament: ad.tournament
        ? {
            id: ad.tournament.id,
            name: ad.tournament.name,
            status: ad.tournament.status,
            startDate: ad.tournament.startDate,
            clubName: club?.name || null,
            courseName: course?.name || null,
          }
        : null,
      targetUrl: ad.targetUrl || null,
      targetCountry: ad.targetCountry || null,
      clubId: ad.clubId || null,
      status: ad.status,
      priority: ad.priority,
      sponsorshipTier: ad.sponsorshipTier || null,
      amountPaid: ad.amountPaid ?? null,
      currency: ad.currency || 'NGN',
      paymentStatus: ad.paymentStatus || 'FREE',
      paymentReference: ad.paymentReference || null,
      paidAt: ad.paidAt || null,
      startsAt: ad.startsAt,
      endsAt: ad.endsAt,
      impressions,
      clicks,
      ctr,
      createdAt: ad.createdAt,
      updatedAt: ad.updatedAt,
    };
  }

  private get includeConfig() {
    return {
      tournament: {
        select: {
          id: true,
          name: true,
          status: true,
          startDate: true,
          bannerUrl: true,
          club: { select: { id: true, name: true, logo: true } },
          course: { select: { id: true, name: true, coverImage: true, updatedAt: true } },
        },
      },
    };
  }

  async listActive(country?: string) {
    const normalizedCountry = String(country || '').trim().toUpperCase();
    const cacheKey = `spotlight-ads:active:${normalizedCountry || 'ALL'}`;
    const cached = await this.cacheService.get<any[]>(cacheKey).catch(() => null);
    if (Array.isArray(cached)) {
      return cached;
    }

    const now = new Date();
    const ads = await this.prisma.spotlightAd.findMany({
      where: {
        status: SpotlightAdStatus.ACTIVE,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
          {
            OR: [
              { tournamentId: null },
              {
                tournament: {
                  deletedAt: null,
                  status: { notIn: ['ONGOING', 'COMPLETED', 'CANCELLED'] },
                },
              },
            ],
          },
          ...(normalizedCountry
            ? [
                {
                  OR: [
                    { targetCountry: null },
                    { targetCountry: '' },
                    { targetCountry: { equals: normalizedCountry, mode: 'insensitive' as const } },
                  ],
                },
              ]
            : []),
        ],
      },
      include: this.includeConfig,
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      take: 6,
    });
    const formatted = ads.map((a) => this.formatAd(a));
    await this.cacheService.set(cacheKey, formatted, 30).catch(() => {});
    return formatted;
  }

  async listAdmin(params?: { status?: string; search?: string }) {
    const where: any = {};
    const statusParam = String(params?.status || '').trim().toUpperCase();
    if (statusParam && statusParam !== 'ALL' && statusParam in SpotlightAdStatus) {
      where.status = statusParam as SpotlightAdStatus;
    }
    const q = String(params?.search || '').trim();
    if (q) {
      where.OR = [
        { headline: { contains: q, mode: 'insensitive' } },
        { subtitle: { contains: q, mode: 'insensitive' } },
        { eyebrow: { contains: q, mode: 'insensitive' } },
        { tournament: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [items, allStats] = await Promise.all([
      this.prisma.spotlightAd.findMany({
        where,
        include: this.includeConfig,
        orderBy: [{ status: 'asc' }, { priority: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.spotlightAd.findMany({
        select: { status: true, impressions: true, clicks: true, startsAt: true, endsAt: true },
      }),
    ]);

    const now = new Date();
    let activeCount = 0;
    let totalImpressions = 0;
    let totalClicks = 0;
    for (const s of allStats) {
      totalImpressions += Number(s.impressions || 0);
      totalClicks += Number(s.clicks || 0);
      const withinWindow =
        (!s.startsAt || s.startsAt <= now) && (!s.endsAt || s.endsAt >= now);
      if (s.status === SpotlightAdStatus.ACTIVE && withinWindow) {
        activeCount += 1;
      }
    }
    const avgCtr =
      totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(1)) : 0;

    return {
      items: items.map((a) => this.formatAd(a)),
      summary: {
        total: allStats.length,
        activeCount,
        totalImpressions,
        totalClicks,
        avgCtr,
      },
    };
  }

  async create(dto: UpsertSpotlightAdDto, createdById?: string) {
    const headline = clip(dto.headline, MAX_LENGTHS.headline);
    const subtitle = clip(dto.subtitle, MAX_LENGTHS.subtitle);
    if (!headline || headline.length < 2) {
      throw new BadRequestException('Headline is required (2–24 characters).');
    }
    if (!subtitle || subtitle.length < 2) {
      throw new BadRequestException('Subtitle is required (2–26 characters).');
    }

    const startsAt = parseOptionalDate(dto.startsAt);
    const endsAt = parseOptionalDate(dto.endsAt);
    if (startsAt && endsAt && endsAt < startsAt) {
      throw new BadRequestException('End date must be after start date.');
    }

    const tournamentId = dto.tournamentId ? String(dto.tournamentId).trim() : null;
    if (tournamentId) {
      const exists = await this.prisma.tournament.findUnique({
        where: { id: tournamentId },
        select: { id: true, status: true, deletedAt: true },
      });
      if (!exists || exists.deletedAt) {
        throw new BadRequestException('Selected tournament was not found.');
      }
      if (['ONGOING', 'COMPLETED', 'CANCELLED'].includes(String(exists.status || '').toUpperCase())) {
        throw new BadRequestException(
          'Ongoing, completed, or cancelled tournaments cannot be sponsored on Spotlight. Only upcoming tournaments can be promoted.',
        );
      }
    }

    const optimizedImage = dto.imageUrl
      ? (this.uploadsService
          ? await this.uploadsService.offloadMediaValue(dto.imageUrl, 'logo', 'spotlight')
          : (await optimizeImageDataUri(dto.imageUrl, 'logo')) ?? null)
      : null;

    const created = await this.prisma.spotlightAd.create({
      data: {
        eyebrow: clip(dto.eyebrow, MAX_LENGTHS.eyebrow, 'FEATURED TOUR'),
        badgeText: clip(dto.badgeText, MAX_LENGTHS.badgeText, 'AD'),
        headline,
        subtitle,
        ctaLabel: clip(dto.ctaLabel, MAX_LENGTHS.ctaLabel, 'REGISTER NOW'),
        theme: normalizeTheme(dto.theme),
        imageUrl: optimizedImage,
        tournamentId,
        targetUrl: dto.targetUrl ? String(dto.targetUrl).trim() : null,
        targetCountry: dto.targetCountry ? String(dto.targetCountry).trim().toUpperCase() : null,
        status: dto.status && dto.status in SpotlightAdStatus ? dto.status : SpotlightAdStatus.ACTIVE,
        priority: Math.max(1, Math.min(100, Math.round(Number(dto.priority) || 1))),
        startsAt,
        endsAt,
        createdById: createdById || null,
      },
      include: this.includeConfig,
    });

    await this.cacheService.invalidatePattern('spotlight-ads:active:*').catch(() => {});
    return this.formatAd(created);
  }

  async update(id: string, dto: UpsertSpotlightAdDto) {
    const existing = await this.prisma.spotlightAd.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Spotlight Ad not found.');

    const data: any = {};
    if (dto.eyebrow !== undefined) data.eyebrow = clip(dto.eyebrow, MAX_LENGTHS.eyebrow, 'FEATURED TOUR');
    if (dto.badgeText !== undefined) data.badgeText = clip(dto.badgeText, MAX_LENGTHS.badgeText, 'AD');
    if (dto.headline !== undefined) {
      const h = clip(dto.headline, MAX_LENGTHS.headline);
      if (!h || h.length < 2) throw new BadRequestException('Headline must be 2–24 characters.');
      data.headline = h;
    }
    if (dto.subtitle !== undefined) {
      const s = clip(dto.subtitle, MAX_LENGTHS.subtitle);
      if (!s || s.length < 2) throw new BadRequestException('Subtitle must be 2–26 characters.');
      data.subtitle = s;
    }
    if (dto.ctaLabel !== undefined) data.ctaLabel = clip(dto.ctaLabel, MAX_LENGTHS.ctaLabel, 'REGISTER NOW');
    if (dto.theme !== undefined) data.theme = normalizeTheme(dto.theme);
    if (dto.imageUrl !== undefined) {
      data.imageUrl = dto.imageUrl
        ? (this.uploadsService
            ? await this.uploadsService.offloadMediaValue(dto.imageUrl, 'logo', `spotlight_${id}`)
            : (await optimizeImageDataUri(dto.imageUrl, 'logo')) ?? null)
        : null;
    }
    if (dto.tournamentId !== undefined) {
      const nextTournamentId = dto.tournamentId ? String(dto.tournamentId).trim() : null;
      if (nextTournamentId) {
        const exists = await this.prisma.tournament.findUnique({
          where: { id: nextTournamentId },
          select: { id: true, status: true, deletedAt: true },
        });
        if (!exists || exists.deletedAt) {
          throw new BadRequestException('Selected tournament was not found.');
        }
        if (['ONGOING', 'COMPLETED', 'CANCELLED'].includes(String(exists.status || '').toUpperCase())) {
          throw new BadRequestException(
            'Ongoing, completed, or cancelled tournaments cannot be sponsored on Spotlight. Only upcoming tournaments can be promoted.',
          );
        }
      }
      data.tournamentId = nextTournamentId;
    }
    if (dto.targetUrl !== undefined) {
      data.targetUrl = dto.targetUrl ? String(dto.targetUrl).trim() : null;
    }
    if (dto.targetCountry !== undefined) {
      data.targetCountry = dto.targetCountry ? String(dto.targetCountry).trim().toUpperCase() : null;
    }
    if (dto.status !== undefined && dto.status in SpotlightAdStatus) {
      data.status = dto.status;
    }
    if (dto.priority !== undefined) {
      data.priority = Math.max(1, Math.min(100, Math.round(Number(dto.priority) || 1)));
    }
    if (dto.startsAt !== undefined) data.startsAt = parseOptionalDate(dto.startsAt);
    if (dto.endsAt !== undefined) data.endsAt = parseOptionalDate(dto.endsAt);

    const nextStarts = data.startsAt !== undefined ? data.startsAt : existing.startsAt;
    const nextEnds = data.endsAt !== undefined ? data.endsAt : existing.endsAt;
    if (nextStarts && nextEnds && nextEnds < nextStarts) {
      throw new BadRequestException('End date must be after start date.');
    }

    const updated = await this.prisma.spotlightAd.update({
      where: { id },
      data,
      include: this.includeConfig,
    });
    await this.cacheService.invalidatePattern('spotlight-ads:active:*').catch(() => {});
    return this.formatAd(updated);
  }

  async remove(id: string) {
    const existing = await this.prisma.spotlightAd.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Spotlight Ad not found.');
    await this.prisma.spotlightAd.delete({ where: { id } });
    await this.cacheService.invalidatePattern('spotlight-ads:active:*').catch(() => {});
    return { deleted: true, id };
  }

  async recordImpression(id: string) {
    await this.prisma.spotlightAd
      .update({
        where: { id },
        data: { impressions: { increment: 1 } },
      })
      .catch(() => {});
    return { ok: true };
  }

  async recordClick(id: string) {
    await this.prisma.spotlightAd
      .update({
        where: { id },
        data: { clicks: { increment: 1 } },
      })
      .catch(() => {});
    return { ok: true };
  }

  private isUsablePaystackSecret(secret?: string | null): boolean {
    const s = String(secret || '').trim();
    if (!s || s.length < 20) return false;
    if (!s.startsWith('sk_live_') && !s.startsWith('sk_test_')) return false;
    if (/your[_-]?|placeholder|example|changeme|xxxx/i.test(s)) return false;
    return true;
  }

  getSponsorshipTiers() {
    return Object.values(SPOTLIGHT_SPONSORSHIP_TIERS);
  }

  async listForClub(
    actor: { id: string; role: UserRole; clubId?: string | null },
    filters?: { status?: string; search?: string },
  ) {
    const clubId = actor.clubId;
    if (!clubId && actor.role !== UserRole.SUPER_ADMIN) {
      return [];
    }
    const where: any = clubId ? { clubId } : {};
    if (filters?.status && filters.status !== 'ALL' && filters.status in SpotlightAdStatus) {
      where.status = filters.status as SpotlightAdStatus;
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { headline: { contains: q, mode: 'insensitive' } },
        { subtitle: { contains: q, mode: 'insensitive' } },
        { tournament: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }
    const ads = await this.prisma.spotlightAd.findMany({
      where,
      include: this.includeConfig,
      orderBy: [{ createdAt: 'desc' }],
    });
    return ads.map((a) => this.formatAd(a));
  }

  async initializeOrganizerSponsorship(
    actor: { id: string; email?: string; role: UserRole; clubId?: string | null },
    dto: OrganizerSponsorDto,
  ) {
    const tierKey = String(dto.tier || 'SILVER').toUpperCase() as SpotlightSponsorshipTierKey;
    const tier = SPOTLIGHT_SPONSORSHIP_TIERS[tierKey];
    if (!tier) {
      throw new BadRequestException('Please select a valid Spotlight tier (BRONZE, SILVER, or GOLD).');
    }
    const tournamentId = String(dto.tournamentId || '').trim();
    if (!tournamentId) {
      throw new BadRequestException('Please select an upcoming tournament to sponsor.');
    }

    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      include: {
        club: { select: { id: true, name: true, logo: true } },
        course: { select: { id: true, name: true, country: true } },
      },
    });
    if (!tournament || tournament.deletedAt) {
      throw new NotFoundException('Tournament not found.');
    }
    if (actor.role !== UserRole.SUPER_ADMIN && tournament.clubId !== actor.clubId) {
      throw new ForbiddenException('You can only sponsor tournaments owned by your golf club.');
    }
    if (['ONGOING', 'COMPLETED', 'CANCELLED'].includes(String(tournament.status || '').toUpperCase())) {
      throw new BadRequestException(
        'Ongoing, completed, or cancelled tournaments cannot be sponsored on Spotlight. Only upcoming tournaments can be promoted.',
      );
    }

    const paymentReference = `OC_SPOT_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
    const headline = clip(dto.headline || tournament.name, MAX_LENGTHS.headline, 'Club Championship');
    const subtitle = clip(
      dto.subtitle || tournament.course?.name || tournament.club?.name || 'Register now on Openclub Golf',
      MAX_LENGTHS.subtitle,
      'Register now',
    );
    const eyebrow = clip(dto.eyebrow || 'FEATURED TOUR', MAX_LENGTHS.eyebrow, 'FEATURED TOUR');
    const ctaLabel = clip(dto.ctaLabel || 'REGISTER NOW', MAX_LENGTHS.ctaLabel, 'REGISTER NOW');
    const theme = normalizeTheme(dto.theme || 'CLUBHOUSE_FOREST');

    const ad = await this.prisma.spotlightAd.create({
      data: {
        clubId: tournament.clubId,
        eyebrow,
        badgeText: 'AD',
        headline,
        subtitle,
        ctaLabel,
        theme,
        imageUrl: null,
        tournamentId: tournament.id,
        targetCountry: tournament.course?.country ? String(tournament.course.country).toUpperCase() : null,
        status: SpotlightAdStatus.PAUSED, // Stays paused until Paystack payment verifies
        priority: tier.priority,
        sponsorshipTier: tier.key,
        amountPaid: tier.price,
        currency: 'NGN',
        paymentStatus: 'PENDING',
        paymentReference,
        createdById: actor.id,
      },
      include: this.includeConfig,
    });

    let paystackAuthorizationUrl: string | null = null;
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    const hasRealPaystackKey = this.isUsablePaystackSecret(paystackSecret);

    let payerEmail = actor.email;
    if (!payerEmail) {
      const u = await this.prisma.user.findUnique({ where: { id: actor.id }, select: { email: true } });
      payerEmail = u?.email;
    }

    if (hasRealPaystackKey && tier.price > 0 && payerEmail) {
      try {
        const resp = await fetch('https://api.paystack.co/transaction/initialize', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${paystackSecret}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: payerEmail,
            amount: Math.round(tier.price * 100),
            currency: 'NGN',
            reference: paymentReference,
            metadata: {
              type: 'SPOTLIGHT_SPONSORSHIP',
              adId: ad.id,
              clubId: tournament.clubId,
              tournamentId: tournament.id,
              tier: tier.key,
              custom_fields: [
                { display_name: 'Payment Category', variable_name: 'payment_category', value: 'Spotlight Sponsorship' },
                { display_name: 'Sponsorship Tier', variable_name: 'sponsorship_tier', value: `${tier.name} (${tier.durationDays} Days)` },
                { display_name: 'Tournament', variable_name: 'tournament_name', value: tournament.name },
                { display_name: 'Golf Club', variable_name: 'club_name', value: tournament.club?.name || 'Openclub Golf Club' },
              ],
            },
          }),
        });
        const psData = (await resp.json().catch(() => null)) as any;
        if (resp.ok && psData?.status && psData?.data?.authorization_url) {
          paystackAuthorizationUrl = psData.data.authorization_url;
        }
      } catch {
        // Fallback to reference verification if Paystack unreachable
      }
    }

    return {
      ad: this.formatAd(ad),
      paymentReference,
      paystackAuthorizationUrl,
      mode: paystackAuthorizationUrl ? 'PAYSTACK' : 'SANDBOX',
      amount: tier.price,
      tier,
      currency: 'NGN',
    };
  }

  async verifyOrganizerSponsorship(
    actor: { id: string; role: UserRole; clubId?: string | null },
    paymentReference: string,
  ) {
    const ref = String(paymentReference || '').trim();
    if (!ref) throw new BadRequestException('Payment reference is required.');

    const ad = await this.prisma.spotlightAd.findUnique({
      where: { paymentReference: ref },
      include: this.includeConfig,
    });
    if (!ad) throw new NotFoundException('Spotlight sponsorship record not found.');
    if (actor.role !== UserRole.SUPER_ADMIN && ad.clubId !== actor.clubId) {
      throw new ForbiddenException('You can only verify your own club spotlight payments.');
    }
    if (ad.paymentStatus === 'PAID') {
      return { alreadyPaid: true, ad: this.formatAd(ad) };
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    const hasRealPaystackKey = this.isUsablePaystackSecret(paystackSecret);
    if (hasRealPaystackKey && (ad.amountPaid ?? 0) > 0) {
      const resp = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`,
        { headers: { Authorization: `Bearer ${paystackSecret}` } },
      );
      const psData = (await resp.json().catch(() => null)) as any;
      const verifiedStatus = psData?.data?.status;
      const verifiedAmountKobo = Number(psData?.data?.amount ?? 0);
      const expectedKobo = Math.round(Number(ad.amountPaid ?? 0) * 100);
      if (!resp.ok || !psData?.status || verifiedStatus !== 'success') {
        throw new BadRequestException(
          psData?.message || 'Paystack payment has not been completed yet.',
        );
      }
      if (verifiedAmountKobo < expectedKobo) {
        throw new BadRequestException('Verified payment amount does not match tier price.');
      }
    }

    const activated = await this.activatePaidSponsorship(ad.id, ad.sponsorshipTier);
    return { alreadyPaid: false, ad: this.formatAd(activated) };
  }

  async confirmSponsorshipFromWebhook(payload: { reference: string; amountKobo?: number }) {
    const ref = String(payload.reference || '').trim();
    if (!ref) return { received: true, ignored: true };
    const ad = await this.prisma.spotlightAd.findUnique({
      where: { paymentReference: ref },
    });
    if (!ad) return { received: true, ignored: true };
    if (ad.paymentStatus === 'PAID') {
      return { received: true, alreadyPaid: true, adId: ad.id };
    }
    const expectedKobo = Math.round(Number(ad.amountPaid ?? 0) * 100);
    if (payload.amountKobo != null && payload.amountKobo < expectedKobo) {
      return { received: true, ignored: true, reason: 'UNDERPAID' };
    }
    const activated = await this.activatePaidSponsorship(ad.id, ad.sponsorshipTier);
    return { received: true, activated: true, adId: activated.id };
  }

  private async activatePaidSponsorship(adId: string, tierKeyRaw?: string | null) {
    const tierKey = String(tierKeyRaw || 'SILVER').toUpperCase() as SpotlightSponsorshipTierKey;
    const tier = SPOTLIGHT_SPONSORSHIP_TIERS[tierKey] || SPOTLIGHT_SPONSORSHIP_TIERS.SILVER;
    const now = new Date();
    const endsAt = new Date(now.getTime() + tier.durationDays * 24 * 60 * 60 * 1000);
    const updated = await this.prisma.spotlightAd.update({
      where: { id: adId },
      data: {
        paymentStatus: 'PAID',
        paidAt: now,
        status: SpotlightAdStatus.ACTIVE,
        priority: tier.priority,
        startsAt: now,
        endsAt,
      },
      include: this.includeConfig,
    });
    await this.cacheService.invalidatePattern('spotlight-ads:active:*').catch(() => {});
    return updated;
  }

  async toggleOrganizerAdStatus(
    actor: { id: string; role: UserRole; clubId?: string | null },
    adId: string,
    nextStatus: 'ACTIVE' | 'PAUSED',
  ) {
    const ad = await this.prisma.spotlightAd.findUnique({ where: { id: adId } });
    if (!ad) throw new NotFoundException('Spotlight Ad not found.');
    if (actor.role !== UserRole.SUPER_ADMIN && ad.clubId !== actor.clubId) {
      throw new ForbiddenException('You can only manage your own club Spotlight campaigns.');
    }
    if (nextStatus === 'ACTIVE' && ad.paymentStatus !== 'PAID' && ad.paymentStatus !== 'FREE') {
      throw new BadRequestException('Complete sponsorship payment before activating this Spotlight campaign.');
    }
    const updated = await this.prisma.spotlightAd.update({
      where: { id: adId },
      data: { status: nextStatus === 'ACTIVE' ? SpotlightAdStatus.ACTIVE : SpotlightAdStatus.PAUSED },
      include: this.includeConfig,
    });
    await this.cacheService.invalidatePattern('spotlight-ads:active:*').catch(() => {});
    return this.formatAd(updated);
  }
}
