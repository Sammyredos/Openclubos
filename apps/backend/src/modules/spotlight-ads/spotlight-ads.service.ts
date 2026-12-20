import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { SpotlightAdStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { optimizeImageDataUri } from '../../common/utils/image-optimizer.util';
import { UploadsService } from '../uploads/uploads.service';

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
      imageUrl: ad.imageUrl || fallbackLogo || null,
      customImageUrl: ad.imageUrl || null,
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
      status: ad.status,
      priority: ad.priority,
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
}
