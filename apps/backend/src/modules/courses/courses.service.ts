import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Inject,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { CourseStatus, UserRole } from '@prisma/client';
import { CacheService } from '../../common/cache/cache.service';
import { PrismaService } from '../../common/prisma.service';
import { inferTeeBoxDivision } from '../../common/utils/handicap.util';
import { optimizeImageDataUri } from '../../common/utils/image-optimizer.util';
import { LeaderboardGateway } from '../scores/leaderboard.gateway';
import { UploadsService } from '../uploads/uploads.service';

let coursesDataVersion = 0;

export function getCoursesDataVersion(): number {
  return coursesDataVersion;
}

export function bumpCoursesDataVersion(): void {
  coursesDataVersion += 1;
}

/**
 * Convert an inline base64 `Course.coverImage` into a lightweight cacheable
 * binary endpoint URL (`/api/courses/:id/logo?v=<ms>`) so list APIs stay fast
 * and compact even with hundreds of golf courses.
 */
export function buildCourseLogoUrl(
  courseId: string,
  coverImage?: string | null,
  updatedAt?: Date | string | null,
): string | null {
  if (!coverImage) return null;
  if (coverImage === '__DATA_URI__' || coverImage.startsWith('data:image/')) {
    const ver = updatedAt ? new Date(updatedAt).getTime() : 0;
    return `/api/courses/${courseId}/logo${ver ? `?v=${ver}` : ''}`;
  }
  return coverImage;
}

function normalizeCourseClubKey(name?: string | null): string {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(golf|club|course|country|estate|international|resort|1938|the)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

@Injectable()
export class CoursesService {
  constructor(
    private prisma: PrismaService,
    @Optional()
    @Inject(forwardRef(() => LeaderboardGateway))
    private readonly leaderboardGateway?: LeaderboardGateway,
    @Optional()
    private readonly cacheService?: CacheService,
    @Optional()
    private readonly uploadsService?: UploadsService,
  ) {}

  private async storeCourseImage(raw: string | null | undefined, stem: string): Promise<string | null> {
    if (!raw) return null;
    if (this.uploadsService) {
      return this.uploadsService.offloadMediaValue(raw, 'logo', stem);
    }
    return (await optimizeImageDataUri(raw, 'logo')) || null;
  }

  private assertSuperAdmin(actor?: { role?: UserRole | string }) {
    if (actor && actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only Super Administrators can manage golf courses',
      );
    }
  }

  // Authoritative list of ACTIVE courses managed by Super Admin (used across mobile & web)
  async findAll(query: { skip?: number; take?: number }) {
    const MAX_PAGE_SIZE = 500;
    const take = Math.min(query.take ?? 500, MAX_PAGE_SIZE);
    const skip = query.skip ?? 0;

    // Cache versioned by coursesDataVersion so create/update/remove bust instantly without Redis KEYS
    const cacheKey = `courses:active:v${coursesDataVersion}:${skip}:${take}`;
    if (this.cacheService) {
      const cached = await this.cacheService.get<any[]>(cacheKey);
      if (cached) return cached;
    }

    let courses: any[] | null = null;

    // Avoid streaming megabytes of TOASTed base64 coverImage strings over the DB wire:
    // replace `data:image/%` with a 12-byte sentinel in SQL before transferring to Node.js.
    if (typeof this.prisma.$queryRaw === 'function') {
      try {
        courses = await this.prisma.$queryRaw<any[]>`
          SELECT
            id, name, "alsoKnownAs", "holesCount", address, city, state, country,
            par, "courseRating", "slopeRating", type, status,
            CASE
              WHEN "coverImage" LIKE 'data:image/%' THEN '__DATA_URI__'
              ELSE "coverImage"
            END AS "coverImage",
            phone, email, website, "isFeatured", "updatedAt"
          FROM "Course"
          WHERE status = 'ACTIVE'::"CourseStatus"
          ORDER BY "isFeatured" DESC, name ASC
          LIMIT ${take} OFFSET ${skip}
        `;
      } catch {
        courses = null;
      }
    }

    if (!courses) {
      courses = await this.prisma.course.findMany({
        where: { status: CourseStatus.ACTIVE },
        take,
        skip,
        select: {
          id: true,
          name: true,
          alsoKnownAs: true,
          holesCount: true,
          address: true,
          city: true,
          state: true,
          country: true,
          par: true,
          courseRating: true,
          slopeRating: true,
          type: true,
          status: true,
          coverImage: true,
          phone: true,
          email: true,
          website: true,
          isFeatured: true,
          updatedAt: true,
        },
        orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
      });
    }

    const result = courses
      .filter((c) => !/^openclub golf club \d+$/i.test(String(c.name || '').trim()))
      .map((c) => {
        const logoUrl = buildCourseLogoUrl(c.id, c.coverImage, c.updatedAt);
        return {
          ...c,
          coverImage: logoUrl,
          holes: c.holesCount,
          logo: logoUrl,
          clubLogo: logoUrl,
        };
      });

    if (this.cacheService) {
      await this.cacheService.set(cacheKey, result, 300);
    }

    return result;
  }

  /**
   * Serve a Golf Course's logo as binary image bytes with ETag caching.
   */
  async getCourseLogo(id: string): Promise<{
    buffer?: Buffer;
    contentType?: string;
    etag?: string;
    redirectUrl?: string;
  } | null> {
    const course = await this.prisma.course.findUnique({
      where: { id },
      select: { id: true, coverImage: true, updatedAt: true },
    });
    if (!course?.coverImage) return null;

    if (!course.coverImage.startsWith('data:image/')) {
      return { redirectUrl: course.coverImage };
    }

    const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(course.coverImage);
    if (!match) return null;

    const contentType = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    const etag = `"course-logo-${course.id}-${course.updatedAt.getTime()}"`;
    return { buffer, contentType, etag };
  }

  /**
   * Keep any linked/matching Club record in sync with Super Admin Golf Course updates
   * (logo / coverImage, address, city, state, country, website) and auto-bind Course.clubId
   * so future course renames never break the Club ↔ Course relationship.
   */
  private async syncCourseToMatchingClubs(course: {
    id: string;
    clubId?: string | null;
    name: string;
    coverImage?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    country?: string | null;
    website?: string | null;
  }) {
    try {
      let matchedIds: string[] = [];
      if (course.clubId) {
        matchedIds = [course.clubId];
      } else {
        const clubs = await this.prisma.club.findMany({
          where: { deletedAt: null },
          select: { id: true, name: true },
        });
        const exactLower = course.name.trim().toLowerCase();
        const normalized = normalizeCourseClubKey(course.name);
        matchedIds = clubs
          .filter((club) => {
            const cLower = club.name.trim().toLowerCase();
            if (cLower === exactLower) return true;
            const cNorm = normalizeCourseClubKey(club.name);
            return Boolean(normalized && cNorm && cNorm === normalized);
          })
          .map((club) => club.id);

        if (matchedIds.length > 0) {
          await this.prisma.course.update({
            where: { id: course.id },
            data: { clubId: matchedIds[0] },
          });
        }
      }

      if (matchedIds.length === 0) return;

      const updateData: Record<string, any> = {};
      if (course.coverImage !== undefined) updateData.logo = course.coverImage || null;
      if (course.address !== undefined && course.address !== null) updateData.address = course.address;
      if (course.city !== undefined && course.city !== null) updateData.city = course.city;
      if (course.state !== undefined && course.state !== null) updateData.state = course.state;
      if (course.country !== undefined && course.country !== null) updateData.country = course.country;
      if (course.website !== undefined && course.website !== null) updateData.website = course.website;

      if (Object.keys(updateData).length > 0) {
        await this.prisma.club.updateMany({
          where: { id: { in: matchedIds } },
          data: updateData,
        });
      }
    } catch {
      // Non-fatal: course save already succeeded
    }
  }

  // Paginated admin list with stats for the Golf Courses management page
  async findAllAdmin(query: {
    skip?: number;
    take?: number;
    search?: string;
    country?: string;
    status?: string;
    type?: string;
    includeStats?: boolean;
  }) {
    const skip = query.skip ?? 0;
    const take = query.take ?? 10;
    const search = query.search?.trim();

    const where: any = {};
    if (search) {
      const q = search.trim();
      const tokens = q.split(/[\s-]+/).filter(Boolean);

      if (tokens.length > 0) {
        where.AND = tokens.map((token) => ({
          OR: [
            { name: { contains: token, mode: 'insensitive' } },
            { alsoKnownAs: { contains: token, mode: 'insensitive' } },
            { city: { contains: token, mode: 'insensitive' } },
            { state: { contains: token, mode: 'insensitive' } },
          ],
        }));
      }
    }
    if (query.country) where.country = query.country;
    if (query.status) where.status = query.status as CourseStatus;
    if (query.type) where.type = query.type;

    let [courses, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        skip,
        take,
        include: {
          _count: { select: { tournaments: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.course.count({ where }),
    ]);

    // Typo-tolerant pg_trgm similarity fallback when exact ILIKE search finds 0 rows
    if (search && search.length >= 3 && total === 0 && typeof this.prisma.$queryRaw === 'function') {
      try {
        const fuzzyRows = await this.prisma.$queryRaw<Array<{ id: string }>>`
          SELECT id
          FROM "Course"
          WHERE word_similarity(${search}, COALESCE(name, '') || ' ' || COALESCE("alsoKnownAs", '') || ' ' || COALESCE(city, '') || ' ' || COALESCE(state, '')) > 0.35
          ORDER BY word_similarity(${search}, COALESCE(name, '') || ' ' || COALESCE("alsoKnownAs", '') || ' ' || COALESCE(city, '') || ' ' || COALESCE(state, '')) DESC
          LIMIT 50
        `;
        const fuzzyIds = fuzzyRows.map((r) => r.id);
        if (fuzzyIds.length > 0) {
          const fuzzyWhere: any = { id: { in: fuzzyIds } };
          if (query.country) fuzzyWhere.country = query.country;
          if (query.status) fuzzyWhere.status = query.status as CourseStatus;
          if (query.type) fuzzyWhere.type = query.type;

          [courses, total] = await Promise.all([
            this.prisma.course.findMany({
              where: fuzzyWhere,
              skip,
              take,
              include: { _count: { select: { tournaments: true } } },
            }),
            this.prisma.course.count({ where: fuzzyWhere }),
          ]);
          const orderMap = new Map(fuzzyIds.map((id, i) => [id, i]));
          courses.sort((a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999));
        }
      } catch {
        // Fallback gracefully if pg_trgm is unavailable in a test/mock environment
      }
    }

    const items = courses.map((c) => {
      const logoUrl = buildCourseLogoUrl(c.id, c.coverImage, c.updatedAt);
      return {
        ...c,
        coverImage: logoUrl,
        logo: logoUrl,
        holes: c.holesCount,
        tournamentCount: c._count.tournaments,
      };
    });

    if (query.includeStats === false) {
      return { items, total };
    }

    const statsCacheKey = `courses:admin:stats:v${coursesDataVersion}`;
    let stats = this.cacheService
      ? await this.cacheService.get<{
          totalCourses: number;
          countries: number;
          cities: number;
          activeCourses: number;
          inactiveCourses: number;
        }>(statsCacheKey)
      : null;

    if (!stats) {
      const [totalCourses, activeCourses, uniqueCountries, uniqueCities] =
        await Promise.all([
          this.prisma.course.count(),
          this.prisma.course.count({ where: { status: CourseStatus.ACTIVE } }),
          this.prisma.course.groupBy({ by: ['country'], _count: true }),
          this.prisma.course.groupBy({
            by: ['city'],
            where: { city: { not: null } },
            _count: true,
          }),
        ]);

      stats = {
        totalCourses,
        countries: uniqueCountries.length,
        cities: uniqueCities.length,
        activeCourses,
        inactiveCourses: totalCourses - activeCourses,
      };

      if (this.cacheService) {
        await this.cacheService.set(statsCacheKey, stats, 300);
      }
    }

    return {
      items,
      total,
      stats,
    };
  }

  async findOne(id: string) {
    const course = await this.prisma.course.findUnique({
      where: { id },
      include: {
        teeBoxes: true,
        holes: true,
        _count: { select: { tournaments: true } },
      },
    });
    if (!course) throw new NotFoundException('Course not found');

    return {
      ...course,
      holes: course.holesCount,
      holeDetails: course.holes,
      tournamentCount: course._count.tournaments,
    };
  }

  private mapPayloadToData(dto: any) {
    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.alsoKnownAs !== undefined) data.alsoKnownAs = dto.alsoKnownAs;
    if (dto.type !== undefined) data.type = dto.type;
    if (dto.country !== undefined) data.country = dto.country;
    if (dto.state !== undefined) data.state = dto.state;
    if (dto.city !== undefined) data.city = dto.city;
    if (dto.address !== undefined) data.address = dto.address;
    if (dto.latitude !== undefined) {
      if (dto.latitude === null || dto.latitude === '') {
        data.latitude = null;
      } else if (typeof dto.latitude === 'string') {
        const val = parseFloat(dto.latitude.replace(/[°NSEW]/g, '').trim());
        const isNegative = /[SW]/i.test(dto.latitude);
        data.latitude = Number.isFinite(val) ? (isNegative ? -val : val) : null;
      } else {
        data.latitude = Number.isFinite(dto.latitude) ? dto.latitude : null;
      }
    }
    if (dto.longitude !== undefined) {
      if (dto.longitude === null || dto.longitude === '') {
        data.longitude = null;
      } else if (typeof dto.longitude === 'string') {
        const val = parseFloat(dto.longitude.replace(/[°NSEW]/g, '').trim());
        const isNegative = /[SW]/i.test(dto.longitude);
        data.longitude = Number.isFinite(val) ? (isNegative ? -val : val) : null;
      } else {
        data.longitude = Number.isFinite(dto.longitude) ? dto.longitude : null;
      }
    }
    if (dto.holes !== undefined) data.holesCount = dto.holes;
    if (dto.par !== undefined) data.par = dto.par;
    if (dto.yearEstablished !== undefined)
      data.yearEstablished = dto.yearEstablished;
    if (dto.architect !== undefined) data.architect = dto.architect;
    if (dto.courseRating !== undefined) data.courseRating = dto.courseRating;
    if (dto.slopeRating !== undefined) data.slopeRating = dto.slopeRating;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.website !== undefined) data.website = dto.website;
    if (dto.bookingUrl !== undefined) data.bookingUrl = dto.bookingUrl;
    if (dto.amenities !== undefined) data.amenities = dto.amenities;
    if (dto.coverImage !== undefined) data.coverImage = dto.coverImage;
    if (dto.galleryImages !== undefined) data.galleryImages = dto.galleryImages;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.isFeatured !== undefined) data.isFeatured = dto.isFeatured;
    return data;
  }

  async create(dto: any, actor?: { role?: UserRole | string }) {
    this.assertSuperAdmin(actor);
    const data = this.mapPayloadToData(dto);
    if (data.coverImage) {
      data.coverImage = await this.storeCourseImage(data.coverImage, 'course_logo');
    }
    if (Array.isArray(data.galleryImages) && data.galleryImages.length > 0) {
      data.galleryImages = (
        await Promise.all(
          data.galleryImages.map((img: string, idx: number) =>
            this.uploadsService
              ? this.uploadsService.offloadMediaValue(img, 'banner', `course_gallery_${idx}`)
              : optimizeImageDataUri(img, 'banner'),
          ),
        )
      ).filter(Boolean);
    }

    // Uniqueness checks
    if (data.email) {
      const existingEmail = await this.prisma.course.findFirst({
        where: { email: data.email },
      });
      if (existingEmail)
        throw new BadRequestException(
          'Email is already in use by another course',
        );
    }
    if (data.phone) {
      const existingPhone = await this.prisma.course.findFirst({
        where: { phone: data.phone },
      });
      if (existingPhone)
        throw new BadRequestException(
          'Phone number is already in use by another course',
        );
    }

    // Duplication check (Name + City + Country)
    const createCity = typeof data.city === 'string' && data.city.trim() ? data.city.trim() : null;
    const duplicate = await this.prisma.course.findFirst({
      where: {
        name: { equals: data.name, mode: 'insensitive' },
        city: createCity ? { equals: createCity, mode: 'insensitive' } : null,
        country: data.country,
      },
    });
    if (duplicate)
      throw new BadRequestException(
        `A course named "${data.name}" already exists in ${data.city}, ${data.country}`,
      );

    // Handle teeBoxes
    if (dto.teeBoxes && Array.isArray(dto.teeBoxes)) {
      data.teeBoxes = {
        create: dto.teeBoxes.map((tb: any) => ({
          name: tb.name,
          color: tb.color,
          gender: tb.gender || 'Mixed',
          division: inferTeeBoxDivision(tb, dto.teeBoxes),
          yardage: tb.yardage,
          rating: tb.rating,
          slope: tb.slope,
        })),
      };
    }

    // Handle per-hole configuration
    if (dto.holeDetails && Array.isArray(dto.holeDetails)) {
      data.holes = {
        create: dto.holeDetails.map((h: any) => ({
          number: h.number,
          par: h.par,
          index: h.index,
          distance: h.distance,
        })),
      };
    }

    const course = await this.prisma.course.create({
      data,
      include: {
        teeBoxes: true,
        holes: true,
      },
    });

    await this.syncCourseToMatchingClubs(course);
    bumpCoursesDataVersion();
    this.leaderboardGateway?.broadcastCoursesUpdate({
      action: 'create',
      courseId: course.id,
    });

    return { ...course, holes: course.holesCount, holeDetails: course.holes };
  }

  async update(id: string, dto: any, actor?: { role?: UserRole | string }) {
    this.assertSuperAdmin(actor);
    const existing = await this.prisma.course.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Course not found');

    const data = this.mapPayloadToData(dto);
    if (data.coverImage) {
      data.coverImage = await this.storeCourseImage(data.coverImage, `course_${id}`);
    }
    if (Array.isArray(data.galleryImages) && data.galleryImages.length > 0) {
      data.galleryImages = (
        await Promise.all(
          data.galleryImages.map((img: string, idx: number) =>
            this.uploadsService
              ? this.uploadsService.offloadMediaValue(img, 'banner', `course_${id}_${idx}`)
              : optimizeImageDataUri(img, 'banner'),
          ),
        )
      ).filter(Boolean);
    }

    // Uniqueness checks
    if (data.email && data.email !== existing.email) {
      const existingEmail = await this.prisma.course.findFirst({
        where: { email: data.email },
      });
      if (existingEmail)
        throw new BadRequestException(
          'Email is already in use by another course',
        );
    }
    if (data.phone && data.phone !== existing.phone) {
      const existingPhone = await this.prisma.course.findFirst({
        where: { phone: data.phone },
      });
      if (existingPhone)
        throw new BadRequestException(
          'Phone number is already in use by another course',
        );
    }

    // Duplication check (Name + City + Country)
    if (data.name || data.city !== undefined || data.country) {
      const effectiveCityRaw =
        data.city !== undefined ? data.city : existing.city;
      const effectiveCity =
        typeof effectiveCityRaw === 'string' && effectiveCityRaw.trim()
          ? effectiveCityRaw.trim()
          : null;
      const duplicate = await this.prisma.course.findFirst({
        where: {
          id: { not: id },
          name: { equals: data.name || existing.name, mode: 'insensitive' },
          city: effectiveCity
            ? { equals: effectiveCity, mode: 'insensitive' }
            : null,
          country: data.country || existing.country,
        },
      });
      if (duplicate)
        throw new BadRequestException(
          'A course with this name already exists in this location',
        );
    }

    const course = await this.prisma.$transaction(async (tx) => {
      // Update teeBoxes in place by id so Tournament.divisionTeeMap references stay intact
      if (dto.teeBoxes && Array.isArray(dto.teeBoxes)) {
        const existingTees = await tx.teeBox.findMany({
          where: { courseId: id },
        });
        const existingById = new Map(existingTees.map((t) => [t.id, t]));
        const keptIds = new Set<string>();

        for (const tb of dto.teeBoxes) {
          const division = inferTeeBoxDivision(tb, dto.teeBoxes);
          if (tb.id && existingById.has(tb.id)) {
            keptIds.add(tb.id);
            await tx.teeBox.update({
              where: { id: tb.id },
              data: {
                name: tb.name,
                color: tb.color,
                gender: tb.gender || 'Mixed',
                division,
                yardage: tb.yardage,
                rating: tb.rating,
                slope: tb.slope,
              },
            });
          } else {
            const created = await tx.teeBox.create({
              data: {
                courseId: id,
                name: tb.name,
                color: tb.color,
                gender: tb.gender || 'Mixed',
                division,
                yardage: tb.yardage,
                rating: tb.rating,
                slope: tb.slope,
              },
            });
            keptIds.add(created.id);
          }
        }

        const teesToDelete = existingTees.filter((t) => !keptIds.has(t.id));
        if (teesToDelete.length > 0) {
          await tx.teeBox.deleteMany({
            where: { id: { in: teesToDelete.map((t) => t.id) } },
          });
        }
      }

      // Update holes in place by hole number so existing Score rows referencing Hole.id remain intact
      if (dto.holeDetails && Array.isArray(dto.holeDetails)) {
        const existingHoles = await tx.hole.findMany({
          where: { courseId: id },
          include: { _count: { select: { scores: true } } },
        });
        const existingByNumber = new Map<number, (typeof existingHoles)[number]>();
        for (const h of existingHoles) {
          if (!existingByNumber.has(h.number)) {
            existingByNumber.set(h.number, h);
          }
        }

        const incomingNumbers = new Set<number>();
        for (const h of dto.holeDetails) {
          const num = Number(h.number);
          if (!Number.isFinite(num)) continue;
          incomingNumbers.add(num);
          const match = existingByNumber.get(num);
          if (match) {
            await tx.hole.update({
              where: { id: match.id },
              data: {
                par: h.par,
                index: h.index,
                distance: h.distance,
              },
            });
          } else {
            await tx.hole.create({
              data: {
                courseId: id,
                number: num,
                par: h.par,
                index: h.index,
                distance: h.distance,
              },
            });
          }
        }

        const holesToRemove = existingHoles.filter(
          (h) => !incomingNumbers.has(h.number),
        );
        if (holesToRemove.length > 0) {
          const blocked = holesToRemove.some((h) => h._count.scores > 0);
          if (blocked) {
            throw new BadRequestException(
              'Cannot remove holes that already have recorded scores.',
            );
          }
          await tx.hole.deleteMany({
            where: { id: { in: holesToRemove.map((h) => h.id) } },
          });
        }
      }

      return tx.course.update({
        where: { id },
        data,
        include: {
          teeBoxes: true,
          holes: { orderBy: { number: 'asc' } },
        },
      });
    });

    await this.syncCourseToMatchingClubs(course);
    bumpCoursesDataVersion();
    this.leaderboardGateway?.broadcastCoursesUpdate({
      action: 'update',
      courseId: course.id,
    });

    return { ...course, holes: course.holesCount, holeDetails: course.holes };
  }

  async remove(id: string, actor?: { role?: UserRole | string }) {
    this.assertSuperAdmin(actor);
    const existing = await this.prisma.course.findUnique({
      where: { id },
      select: {
        id: true,
        _count: { select: { tournaments: true } },
      },
    });
    if (!existing) throw new NotFoundException('Course not found');

    if (existing._count.tournaments > 0) {
      throw new BadRequestException(
        `Cannot delete course. It is currently associated with ${existing._count.tournaments} tournament(s). Deactivate the course instead.`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const holes = await tx.hole.findMany({
        where: { courseId: id },
        select: { id: true },
      });
      const holeIds = holes.map((h) => h.id);
      if (holeIds.length) {
        await tx.score.deleteMany({ where: { holeId: { in: holeIds } } });
        await tx.hole.deleteMany({ where: { courseId: id } });
      }

      // TeeBoxes will be deleted via Cascade in Prisma, or we can manually delete them:
      await tx.teeBox.deleteMany({ where: { courseId: id } });
      await tx.course.delete({ where: { id } });
    });

    bumpCoursesDataVersion();
    this.leaderboardGateway?.broadcastCoursesUpdate({
      action: 'delete',
      courseId: id,
    });

    return { id, deleted: true };
  }
}
