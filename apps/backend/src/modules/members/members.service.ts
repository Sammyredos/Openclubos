import { randomBytes } from 'crypto';
import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  Optional,
} from '@nestjs/common';
import { MemberStatus, UserRole, Gender } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import {
  formatUtcDateToIso,
  parseIsoDateToUtcDate,
} from '../../common/utils/date-money.util';
import { PrismaService } from '../../common/prisma.service';
import { optimizeImageDataUri } from '../../common/utils/image-optimizer.util';
import { toTitleCase } from '../../common/utils/string.util';
import { JobsService } from '../jobs/jobs.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailService } from '../email/email.service';
import { UploadsService } from '../uploads/uploads.service';
import { CreateMemberDto } from './dto/create-member.dto';
import { UpdateMemberDto } from './dto/update-member.dto';

export interface MemberActor {
  id?: string;
  userId?: string;
  role?: UserRole | string;
  clubId?: string | null;
  managerScope?: string | null;
}

/** Marks a confirmed home-club change that should clear the club (Independent Golfer). */
const INDEPENDENT_CLUB_SENTINEL = '__INDEPENDENT__';

@Injectable()
export class MembersService {
  constructor(
    private prisma: PrismaService,
    private jobsService: JobsService,
    private notificationsService: NotificationsService,
    private emailService: EmailService,
    @Optional() private uploadsService?: UploadsService,
  ) { }

  private async storeImageMedia(
    raw: string | null | undefined,
    kind: 'avatar' | 'logo',
    stem?: string,
  ): Promise<string | null> {
    if (!raw) return null;
    if (this.uploadsService) {
      return this.uploadsService.offloadMediaValue(raw, kind, stem);
    }
    return (await optimizeImageDataUri(raw, kind)) || null;
  }

  private sanitizeMember<T extends Record<string, any> | null | undefined>(
    member: T,
  ): Omit<
    NonNullable<T>,
    | 'password'
    | 'passwordResetToken'
    | 'passwordResetExpires'
    | 'emailVerificationToken'
    | 'emailVerificationExpires'
    | 'inviteToken'
    | 'inviteTokenExpires'
  > | T {
    if (!member) return member;
    const {
      password: _password,
      passwordResetToken: _passwordResetToken,
      passwordResetExpires: _passwordResetExpires,
      emailVerificationToken: _emailVerificationToken,
      emailVerificationExpires: _emailVerificationExpires,
      inviteToken: _inviteToken,
      inviteTokenExpires: _inviteTokenExpires,
      ...safe
    } = member;
    return safe;
  }

  private assertClubAdminActor(actor: MemberActor): string {
    if (actor.role !== UserRole.CLUB_ADMIN) {
      throw new ForbiddenException(
        'Access denied: Insufficient privileges to manage members.',
      );
    }
    if (actor.managerScope && actor.managerScope.trim() !== '') {
      throw new ForbiddenException(
        'Access denied: Scoped managers cannot manage member accounts.',
      );
    }
    if (!actor.clubId) {
      throw new ForbiddenException(
        'Access denied: You must be associated with a club.',
      );
    }
    return actor.clubId;
  }

  private assertCanManageExistingMember(
    existing: { role: UserRole | string; clubId: string | null },
    actor?: MemberActor,
  ): void {
    if (!actor || actor.role === UserRole.SUPER_ADMIN) {
      return;
    }
    const actorClubId = this.assertClubAdminActor(actor);
    if (existing.role === UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Access denied: Cannot access or modify super admin accounts.',
      );
    }
    if (!existing.clubId || existing.clubId !== actorClubId) {
      throw new ForbiddenException(
        'Access denied: Cannot access or modify members outside your club.',
      );
    }
  }

  private validateHandicap(
    handicap: number,
    gender?: Gender | null,
    currentHandicap?: number | null,
  ): void {
    if (handicap < 0) {
      throw new BadRequestException(
        'Handicap cannot be negative. Minimum is 0 (scratch).',
      );
    }
    const max = 54;
    if (handicap > max) {
      throw new BadRequestException(
        `Handicap exceeds maximum WHS allowance (54.0). Provided: ${handicap}`,
      );
    }
  }

  async create(createMemberDto: CreateMemberDto, actor?: MemberActor) {
    if (actor && actor.role !== UserRole.SUPER_ADMIN) {
      const actorClubId = this.assertClubAdminActor(actor);
      if (createMemberDto.role === UserRole.SUPER_ADMIN) {
        throw new ForbiddenException(
          'Only super admins can assign super admin privileges.',
        );
      }
      if (createMemberDto.clubPlan !== undefined) {
        throw new ForbiddenException(
          'Only super admins can set or modify organization plans.',
        );
      }
      if (createMemberDto.clubId && createMemberDto.clubId !== actorClubId) {
        throw new ForbiddenException(
          'Access denied: Cannot create members for another club.',
        );
      }
      if (!createMemberDto.clubId && createMemberDto.clubName) {
        throw new ForbiddenException(
          'Only super admins can create new organizations.',
        );
      }
    }

    if (createMemberDto.role === UserRole.MARKER) {
      throw new BadRequestException(
        'Markers can only be invited by organizer admins.',
      );
    }

    createMemberDto.email = createMemberDto.email?.trim().toLowerCase();
    const existing = await this.prisma.user.findFirst({
      where: {
        email: { equals: createMemberDto.email, mode: 'insensitive' },
        deletedAt: null,
      },
    });

    if (existing) {
      throw new ConflictException('Member with this email already exists');
    }

    const phone =
      typeof createMemberDto.phone === 'string'
        ? createMemberDto.phone.trim() || null
        : undefined;

    if (phone) {
      const existingPhone = await this.prisma.user.findFirst({
        where: {
          phone,
          deletedAt: null,
        },
      });
      if (existingPhone) {
        throw new ConflictException(
          'Member with this phone number already exists',
        );
      }
    }

    const plainPassword = createMemberDto.password;
    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    let clubId =
      actor && actor.role !== UserRole.SUPER_ADMIN
        ? actor.clubId || null
        : createMemberDto.clubId || null;

    if (
      !clubId &&
      createMemberDto.clubName &&
      ((createMemberDto.role as any) === UserRole.CLUB_ADMIN ||
        (createMemberDto.role as any) === UserRole.MARKER)
    ) {
      const existingClub = await this.prisma.club.findFirst({
        where: {
          name: {
            equals: createMemberDto.clubName.trim(),
            mode: 'insensitive',
          },
          deletedAt: null,
        },
      });
      if (existingClub) {
        throw new ConflictException(
          'An organization with this name already exists',
        );
      }

      const newClub = await this.prisma.club.create({
        data: {
          name: createMemberDto.clubName.trim(),
          address: createMemberDto.clubAddress?.trim() || null,
          state: createMemberDto.orgState || null,
          city: createMemberDto.orgCity || null,
          logo: (await this.storeImageMedia(createMemberDto.clubLogo, 'logo', 'club_logo')) || null,
          plan: (createMemberDto.clubPlan as 'PRO' | 'BASIC') || 'BASIC',
          type: createMemberDto.clubType || 'Golf Club',
          website: createMemberDto.clubWebsite || null,
          about: createMemberDto.clubAbout || null,
          facebook: createMemberDto.clubFacebook || null,
          instagram: createMemberDto.clubInstagram || null,
          country: createMemberDto.clubCountry || 'NG',
        },
      });
      clubId = newClub.id;
    }

    if (clubId) {
      const isManagerRole = (
        [
          UserRole.CLUB_ADMIN,
          UserRole.STAFF,
          UserRole.MARKER,
          UserRole.MANAGER,
        ] as UserRole[]
      ).includes(createMemberDto.role || UserRole.PLAYER);

      if (isManagerRole) {
        const totalUsersCount = await this.prisma.user.count({
          where: {
            clubId,
            role: {
              in: [
                UserRole.CLUB_ADMIN,
                UserRole.STAFF,
                UserRole.MARKER,
                UserRole.MANAGER,
              ],
            },
            deletedAt: null,
          },
        });
        if (totalUsersCount >= 30) {
          throw new BadRequestException(
            'An organizer cannot have more than 30 users.',
          );
        }
      }
    }

    this.validateHandicap(
      createMemberDto.handicap ?? 0,
      createMemberDto.gender,
    );

    const user = await this.prisma.user.create({
      data: {
        email: createMemberDto.email,
        firstName: createMemberDto.firstName,
        lastName: createMemberDto.lastName,
        status: createMemberDto.status,
        handicap: createMemberDto.handicap,
        password: hashedPassword,
        role: createMemberDto.role || UserRole.PLAYER,
        profilePhoto:
          (await this.storeImageMedia(createMemberDto.profilePhoto, 'avatar', 'avatar')) ||
          undefined,
        dob: parseIsoDateToUtcDate(createMemberDto.dob),
        gender: createMemberDto.gender || null,
        state: createMemberDto.state || null,
        city: createMemberDto.city || null,
        address: createMemberDto.address || null,
        ...(phone !== undefined ? { phone } : undefined),
        clubId,
      },
    });

    // Queue member created email with temporary password
    if (user.email) {
      this.jobsService
        .queueEmail('MEMBER_CREATED', user.email, {
          firstName: user.firstName,
          tempPassword: plainPassword,
        })
        .catch((err) => {
          console.error('Failed to queue memberCreated email:', err);
        });
    }

    return this.sanitizeMember(user);
  }

  async findAll(query: {
    skip?: number;
    take?: number;
    search?: string;
    status?: MemberStatus;
    clubId?: string;
    role?: string;
    viewerId?: string;
  }) {
    const { skip, take, search, status, clubId, role, viewerId } = query;

    const where: any = {};

    // Exclude mutually blocked users if viewer is identified
    if (viewerId) {
      try {
        const blocks = await this.prisma.blockedUser.findMany({
          where: {
            OR: [{ blockerId: viewerId }, { blockedId: viewerId }],
          },
          select: { blockerId: true, blockedId: true },
        });
        if (blocks.length > 0) {
          const blockedIds = new Set<string>();
          for (const b of blocks) {
            if (b.blockerId === viewerId) blockedIds.add(b.blockedId);
            if (b.blockedId === viewerId) blockedIds.add(b.blockerId);
          }
          if (blockedIds.size > 0) {
            where.id = { notIn: Array.from(blockedIds) };
          }
        }
      } catch (_) { }
    }

    // Filter by role: if specific role requested use it, otherwise exclude SUPER_ADMIN
    if (clubId) {
      where.clubId = clubId;
      if (role) {
        if (role === UserRole.SUPER_ADMIN) {
          where.role = { in: [] };
        } else {
          where.role = role as UserRole;
        }
      } else {
        where.role = {
          in: [
            UserRole.CLUB_ADMIN,
            UserRole.STAFF,
            UserRole.MARKER,
            UserRole.MANAGER,
          ],
        };
      }
    } else {
      if (role) {
        where.role = role as UserRole;
      } else {
        where.role = UserRole.PLAYER;
      }
    }

    if (search) {
      const q = search.trim();
      const tokens = q.split(/[\s,;-]+/).filter(Boolean);

      if (tokens.length > 0) {
        where.AND = tokens.map((token) => ({
          OR: [
            { firstName: { contains: token, mode: 'insensitive' } },
            { lastName: { contains: token, mode: 'insensitive' } },
            { email: { contains: token, mode: 'insensitive' } },
            { club: { name: { contains: token, mode: 'insensitive' } } },
          ],
        }));
      }
    }

    if (status) {
      where.status = status;
    } else if (where.role === UserRole.PLAYER) {
      // Only include real mobile-app registered players; exclude tournament-only (PENDING) entrants
      where.status = { not: MemberStatus.PENDING };
    }

    // Auto-purge expired unactivated invitations (never delete tournament-only entrants who have registrations)
    const now = new Date();
    await this.prisma.user
      .deleteMany({
        where: {
          status: MemberStatus.PENDING,
          inviteTokenExpires: { lt: now },
          registrations: { none: {} },
        },
      })
      .catch(() => { });

    const baseWhere = {
      ...where,
      deletedAt: null,
      NOT: {
        AND: [
          {
            OR: [
              { firstName: null },
              { firstName: '' },
              { firstName: '-' },
              { firstName: '—' },
            ],
          },
          {
            OR: [
              { lastName: null },
              { lastName: '' },
              { lastName: '-' },
              { lastName: '—' },
            ],
          },
        ],
      },
    };

    const [items, total, activeCount, suspendedCount, roleCounts] =
      await Promise.all([
        this.prisma.user.findMany({
          where: baseWhere,
          skip: skip ? +skip : 0,
          take: take ? +take : 10,
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
            status: true,
            classification: true,
            isPro: true,
            proTourId: true,
            handicap: true,
            phone: true,
            profilePhoto: true,
            createdAt: true,
            clubId: true,
            clubMembershipStatus: true,
            clubMemberNumber: true,
            clubMembershipVerifiedAt: true,
            managerScope: true,
            club: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.user.count({ where: baseWhere }),
        this.prisma.user.count({
          where: { ...baseWhere, status: MemberStatus.ACTIVE },
        }),
        this.prisma.user.count({
          where: { ...baseWhere, status: MemberStatus.SUSPENDED },
        }),
        this.prisma.user.groupBy({
          by: ['role'],
          where: baseWhere,
          _count: true,
        }),
      ]);

    const roles: Record<string, number> = {};
    for (const g of roleCounts) {
      roles[g.role] = g._count;
    }

    return {
      items,
      total,
      stats: {
        totalUsers: total,
        activeUsers: activeCount,
        suspendedUsers: suspendedCount,
        newThisMonth: 0,
        superAdmins: 0,
        roles,
      },
    };
  }

  async findAllUsers(query: {
    skip?: number;
    take?: number;
    search?: string;
    status?: MemberStatus;
    clubId?: string;
    role?: UserRole;
    handicap?: string;
    isPrimaryOrganizer?: boolean;
  }) {
    const {
      skip,
      take,
      search,
      status,
      clubId,
      role,
      handicap,
      isPrimaryOrganizer,
    } = query;
    const where: any = { deletedAt: null };

    if (isPrimaryOrganizer) {
      where.managerScope = null;
    }

    if (search) {
      const q = search.trim();
      const tokens = q.split(/[\s,;-]+/).filter(Boolean);

      if (tokens.length > 0) {
        where.AND = tokens.map((token) => ({
          OR: [
            { firstName: { contains: token, mode: 'insensitive' } },
            { lastName: { contains: token, mode: 'insensitive' } },
            { email: { contains: token, mode: 'insensitive' } },
            { club: { name: { contains: token, mode: 'insensitive' } } },
          ],
        }));
      }
    }

    if (status) {
      where.status = status;
    } else if (!role || role === UserRole.PLAYER) {
      // Exclude tournament-only (PENDING) players added via Manual Entry / Email Invite / Excel Import
      where.NOT = {
        AND: [{ role: UserRole.PLAYER }, { status: MemberStatus.PENDING }],
      };
    }
    if (clubId) where.clubId = clubId;
    if (role) {
      if (role.includes(',')) {
        where.role = { in: role.split(',') };
      } else {
        where.role = role;
      }
    }
    if (handicap) {
      if (handicap === '0 - 9.9') {
        where.handicap = { gte: 0, lte: 9.9 };
      } else if (handicap === '10 - 19.9') {
        where.handicap = { gte: 10, lte: 19.9 };
      } else if (handicap === '20 - 29.9') {
        where.handicap = { gte: 20, lte: 29.9 };
      } else if (handicap === '30+') {
        where.handicap = { gte: 30 };
      }
    }

    const now = new Date();
    const startThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const baseStatsWhere: any = {
      deletedAt: null,
      NOT: {
        AND: [{ role: UserRole.PLAYER }, { status: MemberStatus.PENDING }],
      },
    };
    if (clubId) baseStatsWhere.clubId = clubId;
    if (role) {
      if (role.includes(',')) {
        baseStatsWhere.role = { in: role.split(',') };
      } else {
        baseStatsWhere.role = role;
      }
    }
    if (isPrimaryOrganizer) {
      baseStatsWhere.managerScope = null;
    }

    const [
      items,
      total,
      totalUsers,
      activeUsers,
      suspendedUsers,
      newThisMonth,
      superAdmins,
      roleCounts,
    ] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip: skip ? +skip : 0,
        take: take ? +take : 10,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          status: true,
          classification: true,
          isPro: true,
          proTourId: true,
          handicap: true,
          phone: true,
          profilePhoto: true,
          dob: true,
          gender: true,
          state: true,
          city: true,
          address: true,
          createdAt: true,
          clubId: true,
          clubMembershipStatus: true,
          clubMemberNumber: true,
          clubMembershipVerifiedAt: true,
          managerScope: true,
          club: {
            select: {
              id: true,
              name: true,
              logo: true,
              address: true,
              state: true,
              city: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
      this.prisma.user.count({ where: baseStatsWhere }),
      this.prisma.user.count({
        where: { ...baseStatsWhere, status: MemberStatus.ACTIVE },
      }),
      this.prisma.user.count({
        where: { ...baseStatsWhere, status: MemberStatus.SUSPENDED },
      }),
      this.prisma.user.count({
        where: {
          ...baseStatsWhere,
          createdAt: { gte: startThisMonth, lt: startNextMonth },
        },
      }),
      this.prisma.user.count({
        where: { deletedAt: null, role: UserRole.SUPER_ADMIN }, // Keep global for Super Admins stat card
      }),
      this.prisma.user.groupBy({
        by: ['role', 'managerScope'],
        where: { deletedAt: null }, // Keep global so all roles are returned
        _count: { role: true },
      }),
    ]);

    const roles: Record<string, number> = {};
    let totalManagers = 0;
    for (const r of roleCounts) {
      const count = r._count.role;

      // Breakdown manager scopes specifically
      if (r.role === 'CLUB_ADMIN' && r.managerScope !== null) {
        const scope = r.managerScope.trim().toUpperCase() || 'UNKNOWN';
        roles[`CLUB_ADMIN_${scope}`] =
          (roles[`CLUB_ADMIN_${scope}`] || 0) + count;
        totalManagers += count; // Accumulate all managers
      } else {
        roles[r.role] = (roles[r.role] || 0) + count;
      }
    }

    // Also add to totalManagers if we want SUPER_ADMINs as well? User said "count of managers".
    // Usually "managers" means the sub-managers created by organizers. Let's return totalManagers.

    return {
      items,
      total,
      stats: {
        totalUsers,
        activeUsers,
        suspendedUsers,
        newThisMonth,
        superAdmins,
        totalManagers,
        roles,
      },
    };
  }

  async findOne(id: string, actor?: MemberActor) {
    const member = await this.prisma.user.findUnique({
      where: { id },
      include: {
        club: true,
      },
    });

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    this.assertCanManageExistingMember(member, actor);

    return this.sanitizeMember(member);
  }

  async forceLogout(id: string) {
    const existing = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, email: true, updatedAt: true },
    });
    if (!existing) throw new NotFoundException('Member not found');

    const bumpFrom = existing.updatedAt?.getTime?.() ?? 0;
    const nextUat = Math.max(Date.now(), bumpFrom + 1);
    await this.prisma.user.update({
      where: { id },
      data: { updatedAt: new Date(nextUat) },
    });

    // Queue security alert email
    if (existing.email) {
      this.jobsService
        .queueEmail('SECURITY_ALERT', existing.email, {
          action: 'force_logout',
        })
        .catch((err) => {
          console.error('Failed to queue securityAlert email:', err);
        });
    }

    return { success: true };
  }

  async update(
    id: string,
    updateMemberDto: UpdateMemberDto,
    actor?: MemberActor,
  ) {
    const existing = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        role: true,
        clubId: true,
        handicap: true,
        gender: true,
      },
    });
    if (!existing) throw new NotFoundException('Member not found');

    this.assertCanManageExistingMember(existing, actor);

    if (actor && actor.role !== UserRole.SUPER_ADMIN) {
      if (updateMemberDto.role === UserRole.SUPER_ADMIN) {
        throw new ForbiddenException(
          'Only super admins can assign super admin privileges.',
        );
      }
      if (updateMemberDto.clubPlan !== undefined) {
        throw new ForbiddenException(
          'Only super admins can modify organization plans.',
        );
      }
      if (
        updateMemberDto.clubId !== undefined &&
        updateMemberDto.clubId !== actor.clubId
      ) {
        throw new ForbiddenException(
          'Access denied: Cannot move members to another club.',
        );
      }
    }

    if (updateMemberDto.password) {
      updateMemberDto.password = await bcrypt.hash(
        updateMemberDto.password,
        10,
      );
    }

    if (
      updateMemberDto.role === UserRole.MARKER &&
      existing.role !== UserRole.MARKER
    ) {
      throw new BadRequestException(
        'Markers can only be invited by organizer admins.',
      );
    }

    if (updateMemberDto.email) {
      const email = updateMemberDto.email.trim().toLowerCase();
      const existingEmail = await this.prisma.user.findFirst({
        where: {
          email: { equals: email, mode: 'insensitive' },
          id: { not: id },
          deletedAt: null,
        },
      });
      if (existingEmail) {
        throw new ConflictException('Member with this email already exists');
      }
    }

    const phone =
      typeof updateMemberDto.phone === 'string'
        ? updateMemberDto.phone.trim() || null
        : undefined;

    if (phone) {
      const existingPhone = await this.prisma.user.findFirst({
        where: {
          phone,
          id: { not: id },
          deletedAt: null,
        },
      });
      if (existingPhone) {
        throw new ConflictException(
          'Member with this phone number already exists',
        );
      }
    }

    const nextRole = updateMemberDto.role ?? existing.role;
    const isNextRoleManager = (
      [
        UserRole.CLUB_ADMIN,
        UserRole.STAFF,
        UserRole.MARKER,
        UserRole.MANAGER,
      ] as UserRole[]
    ).includes(nextRole);

    const isCurrentRoleManager = (
      [
        UserRole.CLUB_ADMIN,
        UserRole.STAFF,
        UserRole.MARKER,
        UserRole.MANAGER,
      ] as UserRole[]
    ).includes(existing.role);

    if (isNextRoleManager && !isCurrentRoleManager && existing.clubId) {
      const totalUsersCount = await this.prisma.user.count({
        where: {
          clubId: existing.clubId,
          role: {
            in: [
              UserRole.CLUB_ADMIN,
              UserRole.STAFF,
              UserRole.MARKER,
              UserRole.MANAGER,
            ],
          },
          deletedAt: null,
        },
      });
      if (totalUsersCount >= 30) {
        throw new BadRequestException(
          'An organizer cannot have more than 30 users.',
        );
      }
    }

    let clubId = existing.clubId;

    if (nextRole === UserRole.CLUB_ADMIN || nextRole === UserRole.MARKER) {
      if (updateMemberDto.clubName) {
        const targetName = updateMemberDto.clubName.trim();
        const existingClub = await this.prisma.club.findFirst({
          where: {
            name: { equals: targetName, mode: 'insensitive' },
            deletedAt: null,
            ...(clubId ? { id: { not: clubId } } : {}),
          },
        });
        if (existingClub) {
          throw new ConflictException(
            'An organization with this name already exists',
          );
        }

        if (clubId) {
          await this.prisma.club.update({
            where: { id: clubId },
            data: {
              name: targetName,
              ...(updateMemberDto.clubAddress !== undefined
                ? { address: updateMemberDto.clubAddress?.trim() || null }
                : {}),
              ...(updateMemberDto.orgState !== undefined
                ? { state: updateMemberDto.orgState || null }
                : {}),
              ...(updateMemberDto.orgCity !== undefined
                ? { city: updateMemberDto.orgCity || null }
                : {}),
              ...(updateMemberDto.clubLogo !== undefined
                ? {
                    logo:
                      (await this.storeImageMedia(
                        updateMemberDto.clubLogo,
                        'logo',
                        'club_logo',
                      )) || null,
                  }
                : {}),
              ...(updateMemberDto.clubPlan !== undefined
                ? { plan: updateMemberDto.clubPlan }
                : {}),
              ...(updateMemberDto.clubType !== undefined
                ? { type: updateMemberDto.clubType || 'Golf Club' }
                : {}),
              ...(updateMemberDto.clubWebsite !== undefined
                ? { website: updateMemberDto.clubWebsite || null }
                : {}),
              ...(updateMemberDto.clubAbout !== undefined
                ? { about: updateMemberDto.clubAbout || null }
                : {}),
              ...(updateMemberDto.clubFacebook !== undefined
                ? { facebook: updateMemberDto.clubFacebook || null }
                : {}),
              ...(updateMemberDto.clubInstagram !== undefined
                ? { instagram: updateMemberDto.clubInstagram || null }
                : {}),
              ...(updateMemberDto.clubCountry !== undefined
                ? { country: updateMemberDto.clubCountry || 'NG' }
                : {}),
            },
          });
        } else {
          const newClub = await this.prisma.club.create({
            data: {
              name: targetName,
              address: updateMemberDto.clubAddress?.trim() || null,
              state: updateMemberDto.orgState || null,
              city: updateMemberDto.orgCity || null,
              logo:
                (await this.storeImageMedia(
                  updateMemberDto.clubLogo,
                  'logo',
                  'club_logo',
                )) || null,
              plan: updateMemberDto.clubPlan || 'BASIC',
              type: updateMemberDto.clubType || 'Golf Club',
              website: updateMemberDto.clubWebsite || null,
              about: updateMemberDto.clubAbout || null,
              facebook: updateMemberDto.clubFacebook || null,
              instagram: updateMemberDto.clubInstagram || null,
              country: updateMemberDto.clubCountry || 'NG',
            },
          });
          clubId = newClub.id;
        }
      }
    } else if (nextRole === UserRole.PLAYER) {
      if (updateMemberDto.clubName !== undefined) {
        const targetName = (updateMemberDto.clubName || '').trim();
        // Never detach a player from their attached club on blank or legacy "Independent Golfer" values
        if (targetName && !/^independent(\s+golf(er)?)?$/i.test(targetName)) {
          const existingClub = await this.prisma.club.findFirst({
            where: {
              name: { equals: targetName, mode: 'insensitive' },
              deletedAt: null,
            },
          });
          if (existingClub) {
            clubId = existingClub.id;
          } else {
            const matchedCourse = await this.prisma.course.findFirst({
              where: { name: { equals: targetName, mode: 'insensitive' } },
              select: { city: true, state: true, country: true },
            });
            const createdClub = await this.prisma.club.create({
              data: {
                name: targetName,
                city: matchedCourse?.city || updateMemberDto.city || null,
                state: matchedCourse?.state || updateMemberDto.state || null,
                country: matchedCourse?.country || 'NG',
              },
            });
            clubId = createdClub.id;
          }
        }
      } else if (updateMemberDto.clubId !== undefined && String(updateMemberDto.clubId || '').trim()) {
        clubId = String(updateMemberDto.clubId).trim();
      }
    }

    const data: any = { ...updateMemberDto };
    if (typeof data.profilePhoto === 'string' && data.profilePhoto) {
      data.profilePhoto = await this.storeImageMedia(
        data.profilePhoto,
        'avatar',
        `avatar_${id}`,
      );
    }
    if (typeof data.phone === 'string') data.phone = data.phone.trim() || null;
    if (
      nextRole !== UserRole.CLUB_ADMIN &&
      nextRole !== UserRole.MARKER &&
      nextRole !== UserRole.PLAYER
    ) {
      data.clubId = null;
    } else {
      data.clubId = clubId;
    }

    delete data.clubName;
    delete data.clubAddress;
    delete data.orgState;
    delete data.orgCity;
    delete data.clubLogo;
    delete data.clubPlan;
    delete data.clubType;
    delete data.clubWebsite;
    delete data.clubAbout;
    delete data.clubFacebook;
    delete data.clubInstagram;
    delete data.clubCountry;
    delete data.homeClub;
    delete data.roles;

    if (data.dob !== undefined) {
      if (data.dob === null || String(data.dob).trim() === '') {
        data.dob = null;
      } else if (!(data.dob instanceof Date)) {
        const rawDob = String(data.dob).trim();
        const parsedDob = new Date(
          /^\d{4}-\d{2}-\d{2}$/.test(rawDob) ? `${rawDob}T00:00:00.000Z` : rawDob,
        );
        if (Number.isNaN(parsedDob.getTime())) {
          throw new BadRequestException('Invalid date of birth format');
        }
        data.dob = parsedDob;
      }
    }

    if (
      updateMemberDto.handicap !== undefined ||
      updateMemberDto.gender !== undefined
    ) {
      const newHandicap = updateMemberDto.handicap ?? existing.handicap ?? 0;
      const newGender =
        (updateMemberDto.gender as Gender) ?? (existing.gender as Gender);
      this.validateHandicap(newHandicap, newGender, existing.handicap);
    }

    if (data.managerScope === '') {
      data.managerScope = null;
    }

    if (data.classification !== undefined) {
      data.isPro = data.classification === 'PROFESSIONAL';
    } else if (typeof data.isPro === 'boolean') {
      data.classification = data.isPro ? 'PROFESSIONAL' : 'AMATEUR';
    }
    if (data.proTourId === '') {
      data.proTourId = null;
    }

    if (
      nextRole === UserRole.CLUB_ADMIN &&
      (updateMemberDto.managerScope === '' ||
        updateMemberDto.managerScope === null) &&
      clubId
    ) {
      const existingAdmins = await this.prisma.user.findMany({
        where: {
          clubId,
          role: UserRole.CLUB_ADMIN,
          OR: [{ managerScope: null }, { managerScope: '' }],
          id: { not: id },
          deletedAt: null,
        },
      });

      if (existingAdmins.length > 0) {
        await this.prisma.user.updateMany({
          where: {
            id: { in: existingAdmins.map((a) => a.id) },
          },
          data: {
            managerScope: 'FULL',
          },
        });
      }
    }

    try {
      const updated = await this.prisma.user.update({
        where: { id },
        data,
        include: { club: { select: { name: true } } },
      });

      // Notify Pro via Mobile App Notification + Email whenever their verification status changes
      if (
        updateMemberDto.isVerifiedPro !== undefined &&
        Boolean(updateMemberDto.isVerifiedPro) !== Boolean((existing as any).isVerifiedPro)
      ) {
        const nextVerified = Boolean(updateMemberDto.isVerifiedPro);
        const clubName = updated.club?.name || 'your Golf Club';
        const firstName = updated.firstName || 'Pro';
        try {
          await this.notificationsService.createNotification({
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
          // Non-blocking
        }
        if (updated.email) {
          void this.emailService
            .sendProVerificationStatusEmail(updated.email, firstName, nextVerified, clubName)
            .catch(() => null);
        }
      }

      return this.sanitizeMember(updated);
    } catch (error: any) {
      if (error?.code === 'P2025') {
        throw new NotFoundException('Member not found');
      }
      if (error?.code === 'P2002') {
        const target = Array.isArray(error?.meta?.target)
          ? error.meta.target.join(', ')
          : String(error?.meta?.target || 'email or phone');
        throw new ConflictException(
          `A member with this ${target} already exists`,
        );
      }
      if (error?.code === 'P2003') {
        throw new BadRequestException('Invalid club or relation reference');
      }
      console.error(`[MembersService] Failed to update member ${id}:`, error?.message || error);
      throw new BadRequestException(
        error?.message || 'Unable to update member profile',
      );
    }
  }

  async remove(id: string, actor?: MemberActor) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, role: true, clubId: true },
    });
    if (!existing) throw new NotFoundException('Member not found');

    this.assertCanManageExistingMember(existing, actor);

    const email = existing.email?.trim().toLowerCase();
    const toDelete = await this.prisma.user.findMany({
      where: {
        email: { equals: email, mode: 'insensitive' },
        ...(actor && actor.role !== UserRole.SUPER_ADMIN
          ? { clubId: actor.clubId, role: { not: UserRole.SUPER_ADMIN } }
          : {}),
      },
      select: {
        id: true,
        role: true,
        clubId: true,
        club: { select: { name: true } },
      },
    });
    const ids = toDelete.map((u) => u.id);

    // Validate that we are not leaving any organizer blank without a CLUB_ADMIN user
    const adminsToValidate = toDelete.filter(
      (u) => u.role === UserRole.CLUB_ADMIN && u.clubId,
    );
    for (const admin of adminsToValidate) {
      const remainingAdminsCount = await this.prisma.user.count({
        where: {
          clubId: admin.clubId,
          role: UserRole.CLUB_ADMIN,
          id: { notIn: ids },
          deletedAt: null,
        },
      });
      if (remainingAdminsCount === 0) {
        throw new ConflictException(
          `Cannot delete this user. You must have at least one organizer administrator for "${admin.club?.name || 'this organizer'}".`,
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.score.deleteMany({ where: { userId: { in: ids } } });
      await tx.registration.deleteMany({ where: { userId: { in: ids } } });
      await tx.user.deleteMany({ where: { id: { in: ids } } });
    });

    return { id, deleted: true, deletedCount: ids.length };
  }

  async inviteManager(dto: {
    email: string;
    firstName: string;
    middleName?: string;
    lastName: string;
    scope?: string;
    clubId: string;
    clubName: string;
  }) {
    const email = dto.email.trim().toLowerCase();

    // Check if email already exists
    const existing = await this.prisma.user.findFirst({
      where: { email, deletedAt: null },
    });
    if (existing) {
      if (
        existing.status === MemberStatus.PENDING &&
        existing.inviteTokenExpires &&
        existing.inviteTokenExpires < new Date()
      ) {
        // Expired pending invite: purge automatically so user can be re-invited cleanly
        await this.prisma
          .$transaction(async (tx) => {
            await tx.score.deleteMany({ where: { userId: existing.id } });
            await tx.registration.deleteMany({
              where: { userId: existing.id },
            });
            await tx.user.delete({ where: { id: existing.id } });
          })
          .catch(() => { });
      } else {
        throw new ConflictException(
          'A user with this email already exists. Please use a different email address.',
        );
      }
    }

    // Check if the organizer already has 30 users (managers/markers)
    const totalUsersCount = await this.prisma.user.count({
      where: {
        clubId: dto.clubId,
        role: {
          in: [
            UserRole.CLUB_ADMIN,
            UserRole.STAFF,
            UserRole.MARKER,
            UserRole.MANAGER,
          ],
        },
        deletedAt: null,
      },
    });

    if (totalUsersCount >= 30) {
      throw new BadRequestException(
        'An organizer cannot have more than 30 users.',
      );
    }

    // Generate secure token
    const inviteToken = randomBytes(32).toString('hex');
    const inviteTokenExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Create a placeholder password (user will set their own on acceptance)
    const placeholderPassword = await bcrypt.hash(
      randomBytes(32).toString('hex'),
      12,
    );

    const first = dto.firstName.trim();
    const middle = dto.middleName?.trim() || '';
    const finalFirstName = middle ? `${first} ${middle}` : first;

    const isMarker = dto.scope === 'MARKER';
    const user = await this.prisma.user.create({
      data: {
        email,
        firstName: finalFirstName,
        lastName: dto.lastName.trim(),
        password: placeholderPassword,
        role: isMarker ? UserRole.MARKER : UserRole.CLUB_ADMIN,
        status: MemberStatus.PENDING,
        clubId: dto.clubId,
        managerScope: isMarker ? null : dto.scope,
        inviteToken,
        inviteTokenExpires,
        emailVerified: true, // Skip email verification for invited managers
      },
    });

    // Fetch actual club name if default is provided
    let finalClubName = dto.clubName;
    if (!finalClubName || finalClubName === 'Your Club') {
      const club = await this.prisma.club.findUnique({
        where: { id: dto.clubId },
        select: { name: true },
      });
      if (club) {
        finalClubName = club.name;
      }
    }

    // Queue the invitation email
    const inviteUrl = `${process.env.FRONTEND_URL}/accept-invite?token=${inviteToken}`;
    await this.jobsService.queueEmail('MANAGER_INVITE', email, {
      firstName: dto.firstName,
      inviteUrl,
      clubName: finalClubName,
      expiresIn: '10 minutes',
    });

    return this.sanitizeMember(user);
  }

  /**
   * Safe public golf profile for any authenticated player viewing themselves or another golfer.
   * Deliberately omits private PII (email, phone, address, auth tokens).
   */
  async getPublicGolfProfile(id: string, viewerId?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        profilePhoto: true,
        handicap: true,
        city: true,
        state: true,
        isPro: true,
        isVerifiedPro: true,
        classification: true,
        createdAt: true,
        preferredTees: true,
        favouriteFormat: true,
        showHandicapOnProfile: true,
        club: { select: { id: true, name: true } },
      },
    });
    if (!user) {
      throw new NotFoundException('Player profile not found');
    }
    const isSelf = Boolean(viewerId && viewerId === user.id);
    let friendshipStatus: 'ACCEPTED' | 'PENDING_SENT' | 'PENDING_RECEIVED' | 'NONE' = 'NONE';
    if (viewerId && !isSelf) {
      const rel = await this.prisma.friendship.findFirst({
        where: {
          OR: [
            { senderId: viewerId, receiverId: user.id },
            { senderId: user.id, receiverId: viewerId },
          ],
        },
        select: { senderId: true, status: true },
      });
      if (rel) {
        if (rel.status === 'ACCEPTED') {
          friendshipStatus = 'ACCEPTED';
        } else if (rel.status === 'PENDING') {
          friendshipStatus = rel.senderId === viewerId ? 'PENDING_SENT' : 'PENDING_RECEIVED';
        }
      }
    }
    const isFriend = friendshipStatus === 'ACCEPTED';
    if (user.showHandicapOnProfile === false && !isSelf) {
      return {
        ...user,
        handicap: null,
        handicapHidden: true,
        isFriend,
        friendshipStatus,
      };
    }
    return {
      ...user,
      handicapHidden: false,
      isFriend,
      friendshipStatus,
    };
  }

  /**
   * Self-service profile update for the signed-in player (mobile Profile Hub -> Edit Profile).
   * Keeps clubName/clubId, profilePhoto, and personal details synced across the entire platform.
   */
  async updateMyProfile(
    userId: string,
    body: {
      firstName?: string;
      lastName?: string;
      phone?: string;
      dob?: string;
      gender?: string;
      country?: string;
      city?: string;
      state?: string;
      address?: string;
      profilePhoto?: string | null;
      clubName?: string;
      clubId?: string;
      clubMemberNumber?: string;
      handicap?: number;
      preferredTees?: string;
      favouriteFormat?: string;
      defaultHolesMode?: string;
      distanceUnit?: string;
      preferredCurrency?: string;
      preferredLanguage?: string;
      liveScorecardVisibility?: string;
      allowFriendRequests?: boolean;
      showHandicapOnProfile?: boolean;
      notifyTournaments?: boolean;
      notifySocial?: boolean;
      notifyMiniTours?: boolean;
    },
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        clubId: true,
        handicap: true,
        dob: true,
        gender: true,
        updatedAt: true,
      },
    });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const data: any = {
      // Preserve updatedAt so non-security profile/preference updates never revoke the user's active JWT
      updatedAt: existing.updatedAt,
    };
    if (body.handicap !== undefined && body.handicap !== null && String(body.handicap).trim() !== '') {
      const requestedHcp = Number(body.handicap);
      if (!Number.isFinite(requestedHcp) || requestedHcp < 0 || requestedHcp > 54) {
        throw new BadRequestException('Handicap index must be a valid number between 0.0 and 54.0.');
      }
      const currentHcp = existing.handicap ?? 0;
      if (requestedHcp > currentHcp + 0.0001) {
        throw new BadRequestException(
          'You can only reduce your handicap. Increasing handicap requires attested rounds or a club administrator.',
        );
      }
      data.handicap = Math.round(requestedHcp * 10) / 10;
    }
    if (body.firstName !== undefined && String(body.firstName).trim()) {
      data.firstName = toTitleCase(String(body.firstName).trim());
    }
    if (body.lastName !== undefined) {
      data.lastName = toTitleCase(String(body.lastName).trim());
    }
    if (body.phone !== undefined) {
      data.phone = String(body.phone).trim() || null;
    }

    // Date of Birth & Gender require email confirmation before applying
    const requestedDob =
      body.dob !== undefined ? String(body.dob).trim().slice(0, 10) || null : undefined;
    const requestedGender =
      body.gender !== undefined ? String(body.gender).trim().toUpperCase() || null : undefined;
    const existingDobNorm = formatUtcDateToIso(existing.dob);
    const existingGenderNorm = existing.gender ? String(existing.gender).trim().toUpperCase() : null;

    const dobChanged = requestedDob !== undefined && requestedDob !== existingDobNorm;
    const genderChanged =
      requestedGender !== undefined &&
      (requestedGender === 'MALE' || requestedGender === 'FEMALE') &&
      requestedGender !== existingGenderNorm;

    let identityChangePending = false;
    let pendingToken: string | null = null;
    const pendingChanges: Array<{ label: string; from: string; to: string }> = [];

    if (dobChanged || genderChanged) {
      identityChangePending = true;
      pendingToken = crypto.randomBytes(24).toString('hex');
      data.identityChangeToken = pendingToken;
      data.identityChangeExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
      if (dobChanged) {
        data.pendingDob = parseIsoDateToUtcDate(requestedDob);
        pendingChanges.push({
          label: 'Date of Birth',
          from: existingDobNorm || 'Not set',
          to: requestedDob || 'Cleared',
        });
      }
      if (genderChanged) {
        data.pendingGender = requestedGender;
        pendingChanges.push({
          label: 'Gender',
          from: existingGenderNorm || 'Not set',
          to: requestedGender === 'FEMALE' ? 'Female' : 'Male',
        });
      }
    }
    if (body.country !== undefined) {
      data.country = String(body.country).trim() || null;
    }
    if (body.city !== undefined) {
      data.city = String(body.city).trim() || null;
    }
    if (body.state !== undefined) {
      data.state = String(body.state).trim() || null;
    }
    if (body.address !== undefined) {
      data.address = String(body.address).trim() || null;
    }
    if (body.preferredTees !== undefined && String(body.preferredTees).trim()) {
      data.preferredTees = String(body.preferredTees).trim();
    }
    if (body.favouriteFormat !== undefined && String(body.favouriteFormat).trim()) {
      data.favouriteFormat = String(body.favouriteFormat).trim();
    }
    if (body.defaultHolesMode !== undefined && String(body.defaultHolesMode).trim()) {
      data.defaultHolesMode = String(body.defaultHolesMode).trim();
    }
    if (body.distanceUnit !== undefined && String(body.distanceUnit).trim()) {
      data.distanceUnit = String(body.distanceUnit).trim();
    }
    if (body.preferredCurrency !== undefined && String(body.preferredCurrency).trim()) {
      data.preferredCurrency = String(body.preferredCurrency).trim().toUpperCase().slice(0, 8);
    }
    if (body.preferredLanguage !== undefined && String(body.preferredLanguage).trim()) {
      data.preferredLanguage = String(body.preferredLanguage).trim().toLowerCase().slice(0, 8);
    }
    if (body.liveScorecardVisibility !== undefined && String(body.liveScorecardVisibility).trim()) {
      data.liveScorecardVisibility = String(body.liveScorecardVisibility).trim();
    }
    if (typeof body.allowFriendRequests === 'boolean') {
      data.allowFriendRequests = body.allowFriendRequests;
    }
    if (typeof body.showHandicapOnProfile === 'boolean') {
      data.showHandicapOnProfile = body.showHandicapOnProfile;
    }
    if (typeof body.notifyTournaments === 'boolean') {
      data.notifyTournaments = body.notifyTournaments;
    }
    if (typeof body.notifySocial === 'boolean') {
      data.notifySocial = body.notifySocial;
    }
    if (typeof body.notifyMiniTours === 'boolean') {
      data.notifyMiniTours = body.notifyMiniTours;
    }
    if (body.profilePhoto !== undefined) {
      if (!body.profilePhoto) {
        data.profilePhoto = null;
      } else {
        data.profilePhoto = await this.storeImageMedia(
          body.profilePhoto,
          'avatar',
          `avatar_${userId}`,
        );
      }
    }

    if (body.clubMemberNumber !== undefined) {
      data.clubMemberNumber = String(body.clubMemberNumber || '').trim() || null;
    }

    if (body.clubName !== undefined || body.clubId !== undefined) {
      const requestedClubId = String(body.clubId || '').trim();
      const requestedClub = String(body.clubName || '').trim();
      let nextClubId: string | null = null;
      let nextClubName = '';

      if (requestedClubId) {
        const clubById = await this.prisma.club.findFirst({
          where: { id: requestedClubId, deletedAt: null },
        });
        if (clubById) {
          nextClubId = clubById.id;
          nextClubName = clubById.name;
        }
      } else if (requestedClub && !/^independent(\s+golf(er)?)?$/i.test(requestedClub)) {
        let club = await this.prisma.club.findFirst({
          where: { name: { equals: requestedClub, mode: 'insensitive' }, deletedAt: null },
        });
        if (!club) {
          club = await this.prisma.club.create({
            data: {
              name: requestedClub,
              city: data.city || undefined,
              state: data.state || undefined,
            },
          });
        }
        nextClubId = club.id;
        nextClubName = club.name;
      }

      if (nextClubId && nextClubId !== (existing.clubId || null)) {
        if (!existing.clubId) {
          // First-time club attachment for previously unattached player: attach immediately
          data.clubId = nextClubId;
          data.clubMembershipStatus = 'PENDING';
        } else {
          // Switching from an existing Home Golf Club requires email confirmation
          const currentClub = await this.prisma.club.findUnique({
            where: { id: existing.clubId },
            select: { name: true },
          });
          identityChangePending = true;
          if (!pendingToken) {
            pendingToken = crypto.randomBytes(24).toString('hex');
            data.identityChangeToken = pendingToken;
            data.identityChangeExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
          }
          data.pendingClubId = nextClubId;
          pendingChanges.push({
            label: 'Home Golf Club',
            from: currentClub?.name || 'Previous Club',
            to: nextClubName,
          });
        }
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data,
      include: { club: { select: { id: true, name: true } } },
    });

    if (identityChangePending && pendingToken && existing.email) {
      const webBase = (
        process.env.FRONTEND_URL ||
        process.env.WEB_ADMIN_URL ||
        'http://localhost:3000'
      ).replace(/\/$/, '');
      const confirmUrl = `${webBase}/confirm-identity-change?token=${encodeURIComponent(pendingToken)}&action=approve`;
      const rejectUrl = `${webBase}/confirm-identity-change?token=${encodeURIComponent(pendingToken)}&action=reject`;
      void this.emailService
        .sendIdentityChangeConfirmation(
          existing.email,
          existing.firstName || 'Golfer',
          pendingChanges,
          confirmUrl,
          rejectUrl,
        )
        .catch(() => null);
    }

    return {
      ...this.sanitizeMember(updated),
      identityChangePending,
      pendingChangeLabels: pendingChanges.map((c) => c.label),
    };
  }

  async confirmIdentityChange(token: string, action: 'approve' | 'reject' = 'approve') {
    const cleanToken = String(token || '').trim();
    if (!cleanToken) {
      throw new BadRequestException('Confirmation token is required.');
    }

    const user = await (this.prisma.user as any).findFirst({
      where: {
        identityChangeToken: cleanToken,
        deletedAt: null,
      },
      select: {
        id: true,
        firstName: true,
        email: true,
        pendingDob: true,
        pendingGender: true,
        pendingClubId: true,
        identityChangeExpires: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('This confirmation link is invalid or has already been used.');
    }

    if (user.identityChangeExpires && new Date(user.identityChangeExpires).getTime() < Date.now()) {
      await (this.prisma.user as any).update({
        where: { id: user.id },
        data: {
          pendingDob: null,
          pendingGender: null,
          pendingClubId: null,
          identityChangeToken: null,
          identityChangeExpires: null,
          updatedAt: user.updatedAt,
        },
      });
      throw new BadRequestException(
        'This confirmation link has expired. Please submit the change again from Edit Profile.',
      );
    }

    if (action === 'reject') {
      await (this.prisma.user as any).update({
        where: { id: user.id },
        data: {
          pendingDob: null,
          pendingGender: null,
          pendingClubId: null,
          identityChangeToken: null,
          identityChangeExpires: null,
          updatedAt: user.updatedAt,
        },
      });
      return {
        status: 'REJECTED',
        message: 'Your pending profile change request has been cancelled. Your existing details remain unchanged.',
      };
    }

    const updateData: any = {
      pendingDob: null,
      pendingGender: null,
      pendingClubId: null,
      identityChangeToken: null,
      identityChangeExpires: null,
      updatedAt: user.updatedAt,
    };
    if (user.pendingDob !== null && user.pendingDob !== undefined) {
      updateData.dob = user.pendingDob;
    }
    if (user.pendingGender === 'MALE' || user.pendingGender === 'FEMALE') {
      updateData.gender = user.pendingGender;
    }
    if (user.pendingClubId) {
      updateData.clubId =
        user.pendingClubId === INDEPENDENT_CLUB_SENTINEL ? null : user.pendingClubId;
    }

    await (this.prisma.user as any).update({
      where: { id: user.id },
      data: updateData,
    });

    try {
      await this.notificationsService.createNotification({
        userId: user.id,
        title: 'Profile Update Confirmed',
        body: 'Your confirmed profile change has been applied to your Openclub Golf profile.',
        type: 'SYSTEM' as any,
      });
    } catch {
      // Non-blocking
    }

    return {
      status: 'APPROVED',
      message: 'Confirmed! Your profile change has been applied to your Openclub Golf profile.',
    };
  }

  /**
   * Club Admin / Super Admin verification of a player's club membership.
   * Tenant-isolated: CLUB_ADMIN may only verify players attached to their own clubId.
   */
  async verifyClubMembership(
    id: string,
    dto: { status: 'VERIFIED' | 'UNVERIFIED'; clubMemberNumber?: string },
    actor: MemberActor,
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        role: true,
        clubId: true,
        firstName: true,
        lastName: true,
        club: { select: { name: true } },
      },
    });
    if (!existing) {
      throw new NotFoundException('Player not found.');
    }
    if (actor.role !== UserRole.SUPER_ADMIN) {
      const actorClubId = this.assertClubAdminActor(actor);
      if (!existing.clubId || existing.clubId !== actorClubId) {
        throw new ForbiddenException('You can only verify players attached to your own golf club.');
      }
    }
    const nextStatus = dto.status === 'VERIFIED' ? 'VERIFIED' : 'UNVERIFIED';
    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        clubMembershipStatus: nextStatus,
        clubMembershipVerifiedAt: nextStatus === 'VERIFIED' ? new Date() : null,
        clubMembershipVerifiedById: nextStatus === 'VERIFIED' ? actor.id : null,
        ...(dto.clubMemberNumber !== undefined
          ? { clubMemberNumber: String(dto.clubMemberNumber || '').trim() || null }
          : {}),
      },
      select: {
        id: true,
        clubId: true,
        clubMembershipStatus: true,
        clubMemberNumber: true,
        clubMembershipVerifiedAt: true,
      },
    });

    if (nextStatus === 'VERIFIED') {
      try {
        await this.notificationsService.createNotification({
          userId: existing.id,
          title: 'Club Membership Verified',
          body: `Your membership at ${existing.club?.name || 'your home golf club'} has been verified by your club administrator.`,
          type: 'SYSTEM' as any,
          data: { type: 'CLUB_MEMBERSHIP_VERIFIED', clubId: existing.clubId },
        });
      } catch {
        // Non-blocking
      }
    }

    return updated;
  }

  /**
   * App Store / Google Play compliant self-service account deletion.
   * Marks account suspended, clears push tokens, and anonymizes login credentials while preserving tournament integrity.
   */
  async deleteMyAccount(userId: string) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true },
    });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    await this.prisma.$transaction([
      this.prisma.deviceToken.deleteMany({ where: { userId } }),
      this.prisma.user.update({
        where: { id: userId },
        data: {
          status: MemberStatus.SUSPENDED,
          deletedAt: new Date(),
          email: `deleted_${Date.now()}_${userId.slice(0, 8)}@deleted.openclubos.local`,
          phone: null,
          profilePhoto: null,
          address: null,
          passwordResetToken: null,
          emailVerificationToken: null,
        },
      }),
    ]);

    return { deleted: true };
  }
}
