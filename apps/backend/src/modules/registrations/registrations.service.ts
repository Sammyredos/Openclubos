import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  CoachingBookingStatus,
  RegistrationStatus,
  PaymentStatus,
  TournamentStatus,
  TournamentVisibility,
  NotificationType,
  WalletTransactionType,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { JobsService } from '../jobs/jobs.service';
import { NotificationsService } from '../notifications/notifications.service';
import { InvitePlayerDto } from './dto/invite-player.dto';
import { RegisterTournamentDto } from './dto/register-tournament.dto';

const MAX_PAGE_SIZE = 1000;

@Injectable()
export class RegistrationsService {
  private readonly activeLocks = new Map<string, Promise<any>>();

  constructor(
    private prisma: PrismaService,
    private jobsService: JobsService,
    private notificationsService: NotificationsService,
  ) { }

  /**
   * Serializes concurrent mutations on the same tournament or registration
   * to prevent capacity race conditions and double-crediting.
   */
  private async withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.activeLocks.get(key) || Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const chain = previous.then(() => current);
    this.activeLocks.set(key, chain);

    try {
      await previous;
      return await fn();
    } finally {
      release();
      if (this.activeLocks.get(key) === chain) {
        this.activeLocks.delete(key);
      }
    }
  }

  private async verifyGatewayPaymentReference(params: {
    paymentReference: string;
    expectedAmount: number;
    currency: string;
    tournamentId: string;
    userId: string;
  }): Promise<void> {
    const {
      paymentReference,
      expectedAmount,
      currency,
      tournamentId,
      userId,
    } = params;

    if (typeof this.prisma.registration.findFirst === 'function') {
      const reused = await this.prisma.registration.findFirst({
        where: {
          paymentReference,
          paymentStatus: PaymentStatus.PAID,
          NOT: { AND: [{ userId }, { tournamentId }] },
        },
        select: { id: true },
      });
      if (reused) {
        throw new ConflictException(
          'This payment reference has already been used for another registration.',
        );
      }
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (!paystackSecret) {
      throw new BadRequestException(
        'Payment reference could not be verified: gateway verification is required before confirming paid registration.',
      );
    }

    let response: Response;
    try {
      response = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(paymentReference)}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${paystackSecret}`,
            'Content-Type': 'application/json',
          },
        },
      );
    } catch {
      throw new BadRequestException(
        'Unable to verify payment reference with payment gateway.',
      );
    }

    if (!response.ok) {
      throw new BadRequestException(
        'Payment reference could not be verified with payment gateway.',
      );
    }

    const payload: any = await response.json().catch(() => null);
    const txData = payload?.data;
    if (!payload?.status || txData?.status !== 'success') {
      throw new BadRequestException(
        'Payment transaction is not verified as successful.',
      );
    }

    const expectedMinorUnits = Math.round(expectedAmount * 100);
    if (
      !Number.isFinite(Number(txData.amount)) ||
      Number(txData.amount) < expectedMinorUnits
    ) {
      throw new BadRequestException(
        'Verified payment amount does not cover the tournament entry fee.',
      );
    }

    if (
      txData.currency &&
      currency &&
      String(txData.currency).toUpperCase() !== currency.toUpperCase()
    ) {
      throw new BadRequestException(
        'Verified payment currency does not match tournament currency.',
      );
    }
  }

  /**
   * Computes which tournament day (1-based) a player joins on.
   * Before or on Day 1 => 1. On Day 2 of a 4-day event => 2 (clamped to totalDays).
   */
  private computeStartingDay(tournament?: {
    startDate?: Date | string | null;
    endDate?: Date | string | null;
  } | null): number {
    if (!tournament?.startDate) return 1;
    const start = new Date(tournament.startDate);
    if (Number.isNaN(start.getTime())) return 1;
    const startMidnight = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate(),
    );
    const now = new Date();
    const todayMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const diffDays = Math.floor(
      (todayMidnight.getTime() - startMidnight.getTime()) / 86400000,
    );
    if (diffDays <= 0) return 1;
    const rawDay = diffDays + 1;
    if (tournament.endDate) {
      const end = new Date(tournament.endDate);
      if (!Number.isNaN(end.getTime())) {
        const endMidnight = new Date(
          end.getFullYear(),
          end.getMonth(),
          end.getDate(),
        );
        const totalDays = Math.max(
          1,
          Math.floor((endMidnight.getTime() - startMidnight.getTime()) / 86400000) + 1,
        );
        return Math.min(rawDay, totalDays);
      }
    }
    return rawDay;
  }

  async register(
    userId: string,
    dto: RegisterTournamentDto,
    isAdmin = false,
    actor?: { id?: string; role?: UserRole | string; clubId?: string | null },
  ) {
    const {
      tournamentId,
      playerType,
      division,
      paymentReference,
      status: requestedStatus,
      paymentStatus: requestedPaymentStatus,
      idempotencyKey,
    } = dto;
    const trimmedPaymentRef = paymentReference?.trim() || undefined;
    const trimmedIdemKey = idempotencyKey?.trim() || undefined;
    const HOLD_TTL_MS = 15 * 60 * 1000;

    return this.withLock(`tournament:${tournamentId}`, async () => {
      const executeRegistration = async (tx: typeof this.prisma) => {
        // 0. Dedicated idempotency check (handles double-taps & network retries safely)
        if (trimmedIdemKey && typeof tx.registration?.findFirst === 'function') {
          const idemHit = await tx.registration.findFirst({
            where: { idempotencyKey: trimmedIdemKey },
          });
          if (idemHit) {
            if (
              idemHit.userId !== userId ||
              idemHit.tournamentId !== tournamentId
            ) {
              throw new ConflictException(
                'Idempotency key has already been used for a different registration.',
              );
            }
            return idemHit;
          }
        }

        const now = new Date();
        // 1. Fetch tournament, user details, and active (non-expired) slot count in parallel
        const [tournament, user, approvedCount] = await Promise.all([
          tx.tournament.findUnique({
            where: { id: tournamentId },
            include: { club: { select: { name: true } } },
          }),
          tx.user.findUnique({ where: { id: userId } }),
          tx.registration.count({
            where: {
              tournamentId,
              OR: [
                { status: RegistrationStatus.APPROVED },
                {
                  status: RegistrationStatus.PENDING,
                  OR: [
                    { paymentStatus: PaymentStatus.PAID },
                    { holdExpiresAt: null },
                    { holdExpiresAt: { gt: now } },
                  ],
                },
              ],
            },
          }),
        ]);

        if (!tournament) throw new NotFoundException('Tournament not found');
        if (!user) throw new NotFoundException('User not found');

        if (
          isAdmin &&
          actor &&
          actor.role !== UserRole.SUPER_ADMIN &&
          (!actor.clubId || tournament.clubId !== actor.clubId)
        ) {
          throw new ForbiddenException(
            'You do not have admin access to manage registrations for another club tournament',
          );
        }

        // 2. Validate Tournament Status
        if (tournament.status === TournamentStatus.DRAFT) {
          throw new BadRequestException(
            'Cannot register players for a draft tournament. Please publish the tournament first.',
          );
        }
        if (
          !isAdmin &&
          tournament.status !== TournamentStatus.REGISTRATION_OPEN
        ) {
          throw new BadRequestException(
            'Registration is currently closed for this tournament',
          );
        }

        // 3. Validate Registration Window (Open & Close)
        if (
          !isAdmin &&
          tournament.registrationOpenAt &&
          new Date() < new Date(tournament.registrationOpenAt)
        ) {
          throw new BadRequestException(
            'Registration has not opened yet for this tournament',
          );
        }
        if (
          !isAdmin &&
          tournament.registrationCloseAt &&
          new Date() > new Date(tournament.registrationCloseAt)
        ) {
          throw new BadRequestException('Registration deadline has passed');
        }

        // 3.5 Validate if Tournament has started (public players cannot self-register after Day 1; admins can override)
        if (!isAdmin && new Date() > new Date(tournament.startDate)) {
          throw new BadRequestException(
            'Registration is closed. The tournament has already started and we do not accept new registrations after Day 1 has commenced.',
          );
        }

        // 4. Check for existing registration
        const existing = await tx.registration.findUnique({
          where: { userId_tournamentId: { userId, tournamentId } },
        });

        // 4.1 Enforce Invite-Only visibility (uninvited players cannot self-register)
        if (
          !isAdmin &&
          tournament.visibility === TournamentVisibility.INVITE_ONLY &&
          !existing
        ) {
          throw new ForbiddenException(
            'This tournament is invite-only. Only invited players can register.',
          );
        }

        const effectiveRef =
          trimmedPaymentRef || idempotencyKey?.trim() || undefined;

        if (
          existing &&
          existing.status === RegistrationStatus.APPROVED &&
          existing.paymentStatus === PaymentStatus.PAID
        ) {
          // Idempotent retry: if caller retries with the same paymentReference or idempotencyKey, return existing
          if (effectiveRef && existing.paymentReference === effectiveRef) {
            return existing;
          }
          throw new ConflictException(
            'You are already registered for this tournament',
          );
        }

        // 4.5 Enforce Schedule Clash Hard Block (Tournament ↔ Tournament AND Tournament ↔ Pro Coaching Booking)
        if (!isAdmin && tournament.startDate) {
          const toDayStartUtc = (d: Date) =>
            new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
          const toDayEndUtc = (d: Date) =>
            new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));

          const targetStart = toDayStartUtc(new Date(tournament.startDate));
          const targetEnd = toDayEndUtc(
            new Date(tournament.endDate || tournament.startDate),
          );

          const [existingRegs, existingBookings] = await Promise.all([
            tx.registration.findMany({
              where: {
                userId,
                tournamentId: { not: tournamentId },
                status: {
                  in: [RegistrationStatus.PENDING, RegistrationStatus.APPROVED],
                },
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
                id: true,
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
            tx.coachingBooking.findMany({
              where: {
                playerId: userId,
                scheduledStart: { gte: targetStart, lte: targetEnd },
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

          const overlappingReg = existingRegs.find((r) => {
            if (!r.tournament?.startDate) return false;
            const rStart = toDayStartUtc(new Date(r.tournament.startDate));
            const rEnd = toDayEndUtc(
              new Date(r.tournament.endDate || r.tournament.startDate),
            );
            return targetStart <= rEnd && rStart <= targetEnd;
          });

          if (overlappingReg) {
            const t = overlappingReg.tournament;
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

          const overlappingBooking = existingBookings[0];
          if (overlappingBooking) {
            const proName =
              `${overlappingBooking.pro?.firstName || ''} ${overlappingBooking.pro?.lastName || ''}`.trim() ||
              'Club Pro';
            const title = overlappingBooking.service?.title || 'Pro Coaching Session';
            throw new ConflictException({
              code: 'SCHEDULE_CONFLICT',
              conflictType: 'COACHING_BOOKING',
              id: overlappingBooking.id,
              title,
              proName,
              startDate: overlappingBooking.scheduledStart,
              endDate: overlappingBooking.scheduledEnd,
              amount: Number(overlappingBooking.totalPaidAmount ?? overlappingBooking.grossAmount ?? 0),
              currency: overlappingBooking.currency || 'NGN',
              status: overlappingBooking.status,
              isOngoing: false,
              message: `You have a Pro lesson (${title} with ${proName}) booked on this day.`,
            });
          }
        }

        // 5. Validate Eligibility (Player Type)
        const isUserProEarly = Boolean(
          user.isPro || user.classification === 'PROFESSIONAL',
        );
        const effectivePlayerType = playerType || user.role;
        if (
          !isAdmin &&
          tournament.playerTypes &&
          tournament.playerTypes.length > 0
        ) {
          const normalizedAllowed = tournament.playerTypes.map((p: string) =>
            p.toUpperCase(),
          );
          const normalizedType = String(
            effectivePlayerType || '',
          ).toUpperCase();
          const isAllowed =
            normalizedAllowed.includes('ALL') ||
            normalizedAllowed.includes(normalizedType) ||
            (normalizedType === 'PLAYER' &&
              (normalizedAllowed.includes('MEMBER') ||
                normalizedAllowed.includes('AMATEUR'))) ||
            (isUserProEarly &&
              (normalizedAllowed.includes('PRO') ||
                normalizedAllowed.includes('PROFESSIONAL') ||
                normalizedAllowed.includes('PROFESSIONALS')));
          if (!isAllowed) {
            throw new BadRequestException(
              `This tournament is restricted to ${tournament.playerTypes.join(', ')} players`,
            );
          }
        }

        // 5.5 Validate Eligibility (Gender)
        if (
          tournament.genderRestriction === 'MALE_ONLY' &&
          user.gender !== 'MALE'
        ) {
          throw new BadRequestException(
            'This tournament is restricted to male players only',
          );
        }
        if (
          tournament.genderRestriction === 'FEMALE_ONLY' &&
          user.gender !== 'FEMALE'
        ) {
          throw new BadRequestException(
            'This tournament is restricted to female players only',
          );
        }

        // 5.6 Validate Eligibility (Block Professionals from Amateur-only tournaments & enforce Pro Tour rules)
        const tournamentDivisions = Array.isArray(tournament.divisions)
          ? tournament.divisions
            .map((d: string) => String(d).trim())
            .filter(Boolean)
          : [];
        const seniorProRe = /^(senior\s*pro(fessional)?s?|senior\s*pro\s*tour)$/i;
        const anyProRe =
          /^(regular\s*pro(fessional)?s?|regular\s*pro\s*tour|senior\s*pro(fessional)?s?|senior\s*pro\s*tour|pro\s*tour|pro(fessional)?s?)$/i;
        const isAmateurOnlyTournament =
          tournamentDivisions.length > 0 &&
          !tournamentDivisions.some((d: string) => anyProRe.test(d));
        const isProOnlyDivisions =
          tournamentDivisions.length > 0 &&
          tournamentDivisions.every((d: string) => anyProRe.test(d));
        const isSeniorProOnlyTournament =
          tournamentDivisions.length > 0 &&
          tournamentDivisions.every((d: string) => seniorProRe.test(d));
        const isStrictProOnly = Boolean((tournament as any).strictProOnly);
        const isUserPro = Boolean(
          user.isPro || user.classification === 'PROFESSIONAL',
        );
        if (isAmateurOnlyTournament && isUserPro) {
          throw new BadRequestException(
            'Professionals are not permitted to register for Amateur-only tournaments.',
          );
        }
        const CATEGORY_1_MAX_HANDICAP = 5.0;
        if (isProOnlyDivisions && !isUserPro) {
          if (isStrictProOnly) {
            throw new BadRequestException(
              'This tournament is strictly for Verified Professionals only. Amateur entries are not permitted.',
            );
          }
          const effectiveProTourMaxHcp =
            tournament.hasHandicapRestriction && tournament.maxHandicap !== null
              ? Math.min(CATEGORY_1_MAX_HANDICAP, tournament.maxHandicap)
              : CATEGORY_1_MAX_HANDICAP;
          if (user.handicap === null || user.handicap === undefined) {
            throw new BadRequestException(
              `This Pro-Am Tour event is open to Verified Professionals and Category 1 Amateurs (HCP ≤ ${effectiveProTourMaxHcp.toFixed(1)}) only. A verified Handicap Index is required.`,
            );
          }
          if (user.handicap > effectiveProTourMaxHcp) {
            throw new BadRequestException(
              `This Pro-Am Tour event is open to Verified Professionals and Category 1 Amateurs (HCP ≤ ${effectiveProTourMaxHcp.toFixed(1)}) only. Your Handicap Index is ${user.handicap.toFixed(1)}.`,
            );
          }
        }
        const requestedDivision = String(division || '').trim();
        if (
          requestedDivision &&
          /\bpro\b|professional/i.test(requestedDivision) &&
          !isUserPro
        ) {
          throw new BadRequestException(
            'Only verified Professionals can register in the Professional division.',
          );
        }
        const CHAMPIONSHIP_MAX_HANDICAP = 9.0;
        if (
          requestedDivision &&
          /\bchampionship\b/i.test(requestedDivision) &&
          !isUserPro
        ) {
          if (user.handicap === null || user.handicap > CHAMPIONSHIP_MAX_HANDICAP) {
            throw new BadRequestException(
              `Championship division requires a Handicap Index of ${CHAMPIONSHIP_MAX_HANDICAP.toFixed(1)} or lower (your handicap is ${user.handicap ?? 'unset'}). Please register in the Amateur division.`,
            );
          }
        }

        // 5.7 Validate Age-Based Divisions (Juniors < 18, Seniors >= 55, Amateur only)
        const computeUserAge = (dob?: Date | string | null): number | null => {
          if (!dob) return null;
          const birth = dob instanceof Date ? dob : new Date(dob);
          if (Number.isNaN(birth.getTime())) return null;
          const today = new Date();
          let age = today.getFullYear() - birth.getFullYear();
          const m = today.getMonth() - birth.getMonth();
          if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
          return age >= 0 && age < 120 ? age : null;
        };
        const userAge = computeUserAge((user as any).dob);
        if (isSeniorProOnlyTournament) {
          if (!isUserPro) {
            throw new BadRequestException(
              'This tournament is strictly for Verified Senior Professionals (age 50+) only.',
            );
          }
          if (userAge === null) {
            throw new BadRequestException(
              'Please add your Date of Birth in Profile to verify eligibility for this Senior Professional (50+) tournament.',
            );
          }
          if (userAge < 50) {
            throw new BadRequestException(
              `This tournament is for Senior Professionals aged 50 and above (your age: ${userAge}).`,
            );
          }
        }
        if (requestedDivision && seniorProRe.test(requestedDivision)) {
          if (!isUserPro) {
            throw new BadRequestException(
              'Only verified Professionals aged 50+ can register in the Senior Professional division.',
            );
          }
          if (userAge === null || userAge < 50) {
            throw new BadRequestException(
              userAge === null
                ? 'Add your Date of Birth in Profile to register for the Senior Professional (50+) division.'
                : `Senior Professional division requires age 50 or older (your age: ${userAge}). Please select Regular Professional instead.`,
            );
          }
        }
        const isSeniorsOnlyTournament =
          tournamentDivisions.length > 0 &&
          tournamentDivisions.every((d: string) =>
            /^(seniors?|veterans?)$/i.test(d),
          );
        const isJuniorsOnlyTournament =
          tournamentDivisions.length > 0 &&
          tournamentDivisions.every((d: string) => /^juniors?$/i.test(d));

        if (isSeniorsOnlyTournament) {
          if (isUserPro) {
            throw new BadRequestException(
              'This tournament is for Senior Amateurs (age 55+) only.',
            );
          }
          if (userAge === null) {
            throw new BadRequestException(
              'Please add your Date of Birth in Profile to verify eligibility for this Seniors (55+) tournament.',
            );
          }
          if (userAge < 55) {
            throw new BadRequestException(
              `This tournament is for Senior Amateurs aged 55 and above (your age: ${userAge}).`,
            );
          }
        }
        if (isJuniorsOnlyTournament) {
          if (isUserPro) {
            throw new BadRequestException(
              'This tournament is for Junior Amateurs (under 18) only.',
            );
          }
          if (userAge === null) {
            throw new BadRequestException(
              'Please add your Date of Birth in Profile to verify eligibility for this Juniors (under 18) tournament.',
            );
          }
          if (userAge >= 18) {
            throw new BadRequestException(
              `This tournament is for Junior Amateurs under 18 years old (your age: ${userAge}).`,
            );
          }
        }
        if (requestedDivision && /^(seniors?|veterans?)$/i.test(requestedDivision)) {
          if (isUserPro) {
            throw new BadRequestException(
              'Professionals cannot register in the Seniors Amateur division.',
            );
          }
          if (userAge === null || userAge < 55) {
            throw new BadRequestException(
              userAge === null
                ? 'Add your Date of Birth in Profile to register for the Seniors (55+) division.'
                : `Seniors division requires age 55 or older (your age: ${userAge}). Please select Amateur instead.`,
            );
          }
        }
        if (requestedDivision && /^juniors?$/i.test(requestedDivision)) {
          if (isUserPro) {
            throw new BadRequestException(
              'Professionals cannot register in the Juniors Amateur division.',
            );
          }
          if (userAge === null || userAge >= 18) {
            throw new BadRequestException(
              userAge === null
                ? 'Add your Date of Birth in Profile to register for the Juniors (under 18) division.'
                : `Juniors division requires age under 18 (your age: ${userAge}). Please select Amateur instead.`,
            );
          }
        }

        // 6. Validate Eligibility (Handicap — Verified Pros are exempt from Amateur handicap bands)
        if (!isUserPro && tournament.hasHandicapRestriction) {
          if (user.handicap === null) {
            throw new BadRequestException(
              'A handicap index is required to register for this tournament',
            );
          }
          if (
            tournament.minHandicap !== null &&
            user.handicap < tournament.minHandicap
          ) {
            throw new BadRequestException(
              `Your handicap (${user.handicap}) is below the minimum required (${tournament.minHandicap})`,
            );
          }
          if (
            tournament.maxHandicap !== null &&
            user.handicap > tournament.maxHandicap
          ) {
            throw new BadRequestException(
              `Your handicap (${user.handicap}) exceeds the maximum allowed (${tournament.maxHandicap})`,
            );
          }
        }
        // 6.5 Validate Platform Maximum Handicap (WHS universal max = 54.0)
        const userHandicap = user.handicap ?? 0;
        const platformMax = 54;

        if (userHandicap > platformMax) {
          throw new BadRequestException(
            `Your handicap ${userHandicap} exceeds the WHS platform maximum (${platformMax}.0). Please update your handicap in your profile.`,
          );
        }

        // 7. Check Capacity & Waitlist
        const entryFeeAmount = tournament.entryFee
          ? Number(tournament.entryFee)
          : 0;
        let verifiedPayment = false;
        if (!isAdmin && entryFeeAmount > 0 && trimmedPaymentRef) {
          await this.verifyGatewayPaymentReference({
            paymentReference: trimmedPaymentRef,
            expectedAmount: entryFeeAmount,
            currency: tournament.currency || 'NGN',
            tournamentId,
            userId,
          });
          verifiedPayment = true;
        }

        const isFreeTournament =
          tournament.requiresPayment === false || entryFeeAmount <= 0;
        const paymentStatusVal = isFreeTournament
          ? isAdmin && requestedPaymentStatus
            ? (requestedPaymentStatus as PaymentStatus)
            : PaymentStatus.UNPAID
          : isAdmin && requestedPaymentStatus
            ? (requestedPaymentStatus as PaymentStatus)
            : verifiedPayment
              ? PaymentStatus.PAID
              : PaymentStatus.UNPAID;

        let status: RegistrationStatus =
          isAdmin && requestedStatus
            ? (requestedStatus as RegistrationStatus)
            : RegistrationStatus.PENDING;

        // Auto-approve if paid or free tournament
        if (
          (isFreeTournament || paymentStatusVal === PaymentStatus.PAID) &&
          status === RegistrationStatus.PENDING
        ) {
          status = RegistrationStatus.APPROVED;
        }

        // If existing registration already has the exact target status, paymentStatus, and reference, return idempotently
        if (
          existing &&
          existing.status === status &&
          existing.paymentStatus === paymentStatusVal &&
          (!effectiveRef || existing.paymentReference === effectiveRef)
        ) {
          return existing;
        }

        const existingAlreadyConsumesSlot =
          existing &&
          (existing.status === RegistrationStatus.APPROVED ||
            (existing.status === RegistrationStatus.PENDING &&
              (existing.paymentStatus === PaymentStatus.PAID ||
                !existing.holdExpiresAt ||
                new Date(existing.holdExpiresAt) > now)));

        if (
          tournament.maxPlayers &&
          approvedCount >= tournament.maxPlayers &&
          !existingAlreadyConsumesSlot
        ) {
          if (isAdmin) {
            // Admin manual registration: Auto-increment maxPlayers if at capacity and approving
            if (
              status === RegistrationStatus.APPROVED ||
              status === RegistrationStatus.PENDING
            ) {
              await tx.tournament.update({
                where: { id: tournamentId },
                data: {
                  maxPlayers: Math.max(tournament.maxPlayers, approvedCount + 1),
                },
              });
            }
          } else {
            // Player registration
            if (tournament.enableWaitlist) {
              status = RegistrationStatus.WAITLISTED;
            } else {
              throw new BadRequestException(
                'Tournament has reached maximum capacity',
              );
            }
          }
        }

        const wasAlreadyPaid = existing?.paymentStatus === PaymentStatus.PAID;
        const previousStatus = existing?.status;
        const computedStartingDay = this.computeStartingDay(tournament);
        const holdExpiresAt =
          status === RegistrationStatus.PENDING &&
            paymentStatusVal === PaymentStatus.UNPAID
            ? new Date(Date.now() + HOLD_TTL_MS)
            : null;
        const persistedPlayerType = requestedDivision || effectivePlayerType;

        // 8. Create or Update Registration
        const registration = existing
          ? await tx.registration.update({
            where: { id: existing.id },
            data: {
              playerType: persistedPlayerType,
              status,
              paymentStatus: paymentStatusVal,
              holdExpiresAt,
              ...(trimmedPaymentRef ? { paymentReference: trimmedPaymentRef } : {}),
              ...(trimmedIdemKey ? { idempotencyKey: trimmedIdemKey } : {}),
            },
          })
          : await tx.registration.create({
            data: {
              userId,
              tournamentId,
              playerType: persistedPlayerType,
              status,
              paymentStatus: paymentStatusVal,
              paymentReference: trimmedPaymentRef,
              idempotencyKey: trimmedIdemKey,
              holdExpiresAt,
              startingDay: computedStartingDay,
            },
          });

        // If an official golf ranking division was assigned (e.g., Guest, Seniors, Veteran, Juniors, Professional, Amateur),
        // ensure it is also present in tournament.divisions so the Leaderboard division dropdown displays it immediately.
        if (effectivePlayerType) {
          const rawDiv = String(effectivePlayerType).trim();
          let normalizedDiv: string | null = null;
          if (/^(pro\s*tour|pro(fessional)?s?)$/i.test(rawDiv)) {
            normalizedDiv = 'Professional';
          } else if (/^amateurs?$/i.test(rawDiv)) {
            normalizedDiv = 'Amateur';
          } else if (/^seniors?$/i.test(rawDiv)) {
            normalizedDiv = 'Seniors';
          } else if (/^veterans?$/i.test(rawDiv)) {
            normalizedDiv = 'Veteran';
          } else if (/^juniors?$/i.test(rawDiv)) {
            normalizedDiv = 'Juniors';
          } else if (/^guests?$/i.test(rawDiv)) {
            normalizedDiv = 'Guest';
          }

          // Do not auto-append "Amateur" into a Pro-only tournament's divisions when a Category 1 Amateur enters for Low Amateur honours
          if (normalizedDiv && !(isProOnlyDivisions && normalizedDiv === 'Amateur')) {
            const currentDivs = Array.isArray(tournament.divisions)
              ? tournament.divisions
              : [];
            const hasDiv = currentDivs.some(
              (d: string) => String(d || '').trim().toLowerCase() === normalizedDiv!.toLowerCase(),
            );
            if (!hasDiv) {
              await tx.tournament.update({
                where: { id: tournamentId },
                data: {
                  divisions: [...currentDivs, normalizedDiv],
                },
              });
            }
          }
        }

        return {
          registration,
          tournament,
          user,
          status,
          previousStatus,
          paymentStatusVal,
          wasAlreadyPaid,
          effectiveRef,
        };
      };

      const txResult =
        typeof this.prisma.$transaction === 'function'
          ? await this.prisma.$transaction(async (tx: any) => {
            if (typeof tx.$queryRaw === 'function') {
              await tx.$queryRaw`SELECT id FROM "Tournament" WHERE id = ${tournamentId} FOR UPDATE`;
            }
            return executeRegistration(tx);
          })
          : await executeRegistration(this.prisma);

      // Early idempotent return (already existed with same idempotencyKey or status)
      if (!txResult || !('registration' in txResult)) {
        return txResult;
      }

      const {
        registration,
        tournament,
        user,
        status,
        previousStatus,
        paymentStatusVal,
        wasAlreadyPaid,
        effectiveRef,
      } = txResult;

      if (user?.email && previousStatus !== status) {
        if (status === RegistrationStatus.APPROVED) {
          this.jobsService
            .queueEmail('REGISTRATION_APPROVED', user.email, {
              tournamentName: tournament.name,
              organizerName: tournament.club?.name,
            })
            .catch((err) => {
              console.error(
                'Failed to queue registrationApproved email:',
                err,
              );
            });
        } else if (status === RegistrationStatus.WAITLISTED) {
          this.jobsService
            .queueEmail('WAITLIST_NOTIFICATION', user.email, {
              tournamentName: tournament.name,
              organizerName: tournament.club?.name,
            })
            .catch((err) => {
              console.error(
                'Failed to queue waitlistNotification email:',
                err,
              );
            });
        }
      }

      if (
        paymentStatusVal === PaymentStatus.PAID &&
        !wasAlreadyPaid &&
        tournament.clubId
      ) {
        await this.creditClubWalletAndNotifyIdempotent({
          clubId: tournament.clubId,
          tournamentId: tournament.id,
          tournamentName: tournament.name,
          entryFee: tournament.entryFee ? Number(tournament.entryFee) : 0,
          registrationId: registration.id,
          paymentReference: effectiveRef,
          playerName:
            `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Player',
        });
      }

      return registration;
    });
  }

  /**
   * Idempotently credits the club wallet and notifies organizers for a registration payment,
   * ensuring a given paymentReference or registrationId is never credited more than once.
   */
  private async creditClubWalletAndNotifyIdempotent(params: {
    clubId: string;
    tournamentId: string;
    tournamentName: string;
    entryFee: number;
    registrationId: string;
    paymentReference?: string;
    playerName: string;
  }) {
    const {
      clubId,
      tournamentId,
      tournamentName,
      entryFee: fee,
      registrationId,
      paymentReference,
      playerName,
    } = params;
    const txReference = paymentReference || registrationId;

    // Check if a REGISTRATION_CREDIT ledger entry already exists for this reference in PostgreSQL
    if (fee > 0) {
      const existingCredits = await this.prisma.walletTransaction.findMany({
        where: {
          type: WalletTransactionType.REGISTRATION_CREDIT,
          reference: {
            in: [txReference, registrationId].filter(Boolean) as string[],
          },
        },
      });
      if (existingCredits && existingCredits.length > 0) {
        return;
      }
    }

    const formattedFee = fee > 0 ? `₦${fee.toLocaleString()}` : 'Free';

    // 1. Notify club organizers of the payment received
    try {
      const organizers = await this.prisma.user.findMany({
        where: {
          clubId,
          role: { in: ['CLUB_ADMIN', 'MANAGER', 'STAFF'] },
          status: 'ACTIVE',
        },
        select: { id: true },
      });
      const recipientIds = new Set(organizers.map((o) => o.id));

      for (const recipientId of recipientIds) {
        await this.notificationsService
          .createNotification({
            recipientId,
            title:
              fee > 0
                ? `Payment Received: ${formattedFee}`
                : `New Registration: ${tournamentName}`,
            body: `${playerName} registered and completed payment of ${formattedFee} for ${tournamentName}. Ref: ${paymentReference || 'Direct'}`,
            type: NotificationType.PAYMENT_RECEIVED,
            data: {
              type: 'PAYMENT_RECEIVED',
              tournamentId,
              tournamentName,
              registrationId,
              amount: fee,
              paymentReference,
            },
          })
          .catch((err) => {
            console.error(
              `Failed to dispatch payment notification to recipient ${recipientId}:`,
              err,
            );
          });
      }
    } catch (notifErr) {
      console.error(
        'Failed to notify organizers of registration payment:',
        notifErr,
      );
    }

    // 2. Credit club wallet for tournament entry fee
    if (fee > 0) {
      try {
        const wallet = await this.prisma.clubWallet.findUnique({
          where: { clubId },
        });
        if (wallet) {
          const balanceBefore = wallet.balance;
          const balanceAfter = wallet.balance + fee;
          await this.prisma.$transaction([
            this.prisma.clubWallet.update({
              where: { id: wallet.id },
              data: { balance: { increment: fee } },
            }),
            this.prisma.walletTransaction.create({
              data: {
                walletId: wallet.id,
                type: WalletTransactionType.REGISTRATION_CREDIT,
                amount: fee,
                balanceBefore,
                balanceAfter,
                reference: txReference,
                description: `Entry fee payment from ${playerName} for ${tournamentName}`,
              },
            }),
          ]);
        }
      } catch (walletErr) {
        console.error(
          'Failed to credit club wallet for entry fee:',
          walletErr,
        );
      }
    }
  }

  async invitePlayer(dto: InvitePlayerDto, inviter: any) {
    const { tournamentId } = dto;
    const rawEmail = (dto.email || '').trim().toLowerCase();
    const rawPhone = (dto.phone || '').trim();
    const phoneDigits = rawPhone.replace(/\D+/g, '');

    if (!rawEmail && !rawPhone) {
      throw new BadRequestException(
        'Either an email address or phone number is required.',
      );
    }

    const isSyntheticPhoneEmail = !rawEmail;
    const lockIdentifier = rawEmail || phoneDigits || rawPhone;

    return this.withLock(
      `invite:${tournamentId}:${lockIdentifier}`,
      async () => {
        const tournament = await this.prisma.tournament.findUnique({
          where: { id: tournamentId },
          include: { club: { select: { name: true } } },
        });

        if (!tournament) throw new NotFoundException('Tournament not found');

        if (inviter.role !== 'SUPER_ADMIN') {
          if (tournament.clubId !== inviter.clubId) {
            throw new ForbiddenException(
              'You do not have access to this tournament.',
            );
          }
        }

        let user = rawEmail
          ? await this.prisma.user.findUnique({ where: { email: rawEmail } })
          : await this.prisma.user.findFirst({
            where: {
              phone: { equals: rawPhone, mode: 'insensitive' },
            },
          });
        const isNewUser = !user;

        let effectiveEmail = rawEmail;
        if (!effectiveEmail) {
          if (user?.email) {
            effectiveEmail = user.email;
          } else {
            const baseLocal = `player.${phoneDigits || require('crypto').randomBytes(4).toString('hex')}`;
            let candidate = `${baseLocal}@phone.openclub.os`;
            const collision = await this.prisma.user.findUnique({
              where: { email: candidate },
              select: { id: true },
            });
            if (collision) {
              candidate = `${baseLocal}.${require('crypto').randomBytes(3).toString('hex')}@phone.openclub.os`;
            }
            effectiveEmail = candidate;
          }
        }

        if (user) {
          if (
            ['SUPER_ADMIN', 'CLUB_ADMIN', 'MANAGER', 'STAFF'].includes(
              user.role,
            )
          ) {
            throw new BadRequestException(
              'Administrators and managers cannot be invited to tournaments as players.',
            );
          }
        }

        const now = Date.now();
        const hasFreshUnexpiredToken = Boolean(
          user &&
          user.status === 'PENDING' &&
          user.inviteToken != null &&
          user.inviteTokenExpires != null &&
          new Date(user.inviteTokenExpires).getTime() > now + 8 * 60 * 1000,
        );

        // Reuse the existing token if issued within the last 2 minutes so rapid retries do not invalidate the first email link
        const inviteToken = hasFreshUnexpiredToken
          ? user!.inviteToken!
          : require('crypto').randomBytes(32).toString('hex');
        const inviteTokenExpires = new Date(now + 10 * 60 * 1000); // 10 minutes

        const normalizedGender =
          dto.gender && ['MALE', 'FEMALE'].includes(dto.gender.trim().toUpperCase())
            ? (dto.gender.trim().toUpperCase() as 'MALE' | 'FEMALE')
            : undefined;
        const parsedHandicap =
          dto.handicap !== undefined && dto.handicap !== null && !Number.isNaN(Number(dto.handicap))
            ? Number(dto.handicap)
            : undefined;
        const normalizedClassification =
          dto.classification &&
            ['AMATEUR', 'PROFESSIONAL', 'BEGINNER'].includes(
              dto.classification.trim().toUpperCase(),
            )
            ? (dto.classification.trim().toUpperCase() as
              | 'AMATEUR'
              | 'PROFESSIONAL'
              | 'BEGINNER')
            : undefined;

        let matchedClubId: string | undefined;
        if (dto.homeClub && dto.homeClub.trim()) {
          const matchedClub = await this.prisma.club.findFirst({
            where: {
              name: { equals: dto.homeClub.trim(), mode: 'insensitive' },
            },
            select: { id: true },
          });
          if (matchedClub) matchedClubId = matchedClub.id;
        }

        if (!user) {
          // Create shadow account with any provided player details
          const randomPassword = require('crypto')
            .randomBytes(16)
            .toString('hex');
          const hashedPassword = await require('bcrypt').hash(
            randomPassword,
            10,
          );
          user = await this.prisma.user.create({
            data: {
              email: effectiveEmail,
              password: hashedPassword,
              role: 'PLAYER',
              status: 'PENDING',
              inviteToken,
              inviteTokenExpires,
              ...(dto.firstName?.trim() ? { firstName: dto.firstName.trim() } : {}),
              ...(dto.lastName?.trim() ? { lastName: dto.lastName.trim() } : {}),
              ...(dto.phone?.trim() ? { phone: dto.phone.trim() } : {}),
              ...(normalizedGender ? { gender: normalizedGender } : {}),
              ...(parsedHandicap !== undefined ? { handicap: parsedHandicap } : {}),
              ...(normalizedClassification
                ? {
                  classification: normalizedClassification,
                  isPro: normalizedClassification === 'PROFESSIONAL',
                }
                : {}),
              ...(matchedClubId ? { clubId: matchedClubId } : {}),
            },
          });
        } else if (user.status === 'PENDING') {
          // Refresh invite token (if needed) and fill in any newly supplied player details
          const updateData: any = {};
          if (!hasFreshUnexpiredToken) {
            updateData.inviteToken = inviteToken;
            updateData.inviteTokenExpires = inviteTokenExpires;
          }
          if (dto.firstName?.trim() && !user.firstName) updateData.firstName = dto.firstName.trim();
          if (dto.lastName?.trim() && !user.lastName) updateData.lastName = dto.lastName.trim();
          if (dto.phone?.trim() && !user.phone) updateData.phone = dto.phone.trim();
          if (normalizedGender && !user.gender) updateData.gender = normalizedGender;
          if (parsedHandicap !== undefined) updateData.handicap = parsedHandicap;
          if (normalizedClassification) {
            updateData.classification = normalizedClassification;
            updateData.isPro = normalizedClassification === 'PROFESSIONAL';
          }
          if (matchedClubId && !user.clubId) updateData.clubId = matchedClubId;

          if (Object.keys(updateData).length > 0) {
            user = await this.prisma.user.update({
              where: { id: user.id },
              data: updateData,
            });
          }
        }

        const existing = await this.prisma.registration.findUnique({
          where: { userId_tournamentId: { userId: user.id, tournamentId } },
        });

        if (existing) {
          // If the player is already an active user or already has an approved registration, block re-invitation
          if (
            user.status === 'ACTIVE' ||
            existing.status === RegistrationStatus.APPROVED
          ) {
            throw new ConflictException(
              'Player is already registered for this tournament',
            );
          }
          // Idempotent short-circuit if a pending invite for this tournament was just issued within the last 2 minutes
          if (hasFreshUnexpiredToken) {
            return existing;
          }
        }

        // Tournament-level duplicate guard for same Phone Number or same Full Name
        const normPhoneDigits = (dto.phone || user.phone || '').replace(/\D+/g, '');
        const normFirst = (dto.firstName || user.firstName || '').trim().toLowerCase();
        const normLast = (dto.lastName || user.lastName || '').trim().toLowerCase();
        const hasFullName = Boolean(normFirst && normLast);

        if (!existing && (normPhoneDigits.length >= 7 || hasFullName)) {
          const tournamentRegs = await this.prisma.registration.findMany({
            where: {
              tournamentId,
              userId: { not: user.id },
              status: { not: RegistrationStatus.REJECTED },
            },
            select: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  phone: true,
                },
              },
            },
          });

          for (const reg of tournamentRegs) {
            if (normPhoneDigits.length >= 7 && reg.user?.phone) {
              const existingDigits = reg.user.phone.replace(/\D+/g, '');
              if (existingDigits && existingDigits === normPhoneDigits) {
                throw new ConflictException(
                  'A player with this phone number is already registered for this tournament.',
                );
              }
            }
            if (hasFullName && reg.user?.firstName && reg.user?.lastName) {
              const exFirst = reg.user.firstName.trim().toLowerCase();
              const exLast = reg.user.lastName.trim().toLowerCase();
              if (exFirst === normFirst && exLast === normLast) {
                throw new ConflictException(
                  'A player with this full name is already registered for this tournament.',
                );
              }
            }
          }
        }

        const isFree =
          !tournament.requiresPayment ||
          !tournament.entryFee ||
          Number(tournament.entryFee) === 0;
        const isCompleteProfile = !!(user.gender && user.handicap !== null);
        const requestedPaid = dto.paymentStatus === 'PAID';
        const effectivePaymentStatus =
          isFree || requestedPaid ? PaymentStatus.PAID : PaymentStatus.UNPAID;
        const effectiveStatus =
          effectivePaymentStatus === PaymentStatus.PAID && isCompleteProfile
            ? RegistrationStatus.APPROVED
            : RegistrationStatus.PENDING;
        const effectivePlayerType = dto.playerType?.trim() || 'PLAYER';
        const computedStartingDay = this.computeStartingDay(tournament);

        const registration = existing
          ? existing
          : await this.prisma.registration.create({
            data: {
              userId: user.id,
              tournamentId,
              playerType: effectivePlayerType,
              status: effectiveStatus,
              paymentStatus: effectivePaymentStatus,
              ...(dto.paymentReference?.trim()
                ? { paymentReference: dto.paymentReference.trim() }
                : {}),
              startingDay: computedStartingDay,
            },
          });

        // Auto-sync official golf ranking divisions (e.g., Guest, Seniors, Veteran, Juniors, Professional, Amateur)
        // into tournament.divisions so invited late-entry players rank immediately on the leaderboard dropdown.
        const rawDiv = String(effectivePlayerType).trim();
        let normalizedDiv: string | null = null;
        if (/^(pro\s*tour|pro(fessional)?s?)$/i.test(rawDiv)) {
          normalizedDiv = 'Professional';
        } else if (/^amateurs?$/i.test(rawDiv)) {
          normalizedDiv = 'Amateur';
        } else if (/^seniors?$/i.test(rawDiv)) {
          normalizedDiv = 'Seniors';
        } else if (/^veterans?$/i.test(rawDiv)) {
          normalizedDiv = 'Veteran';
        } else if (/^juniors?$/i.test(rawDiv)) {
          normalizedDiv = 'Juniors';
        } else if (/^guests?$/i.test(rawDiv)) {
          normalizedDiv = 'Guest';
        }

        if (normalizedDiv) {
          const currentDivs = Array.isArray(tournament.divisions)
            ? tournament.divisions
            : [];
          const hasDiv = currentDivs.some(
            (d) =>
              String(d || '').trim().toLowerCase() ===
              normalizedDiv!.toLowerCase(),
          );
          if (!hasDiv) {
            await this.prisma.tournament.update({
              where: { id: tournamentId },
              data: {
                divisions: [...currentDivs, normalizedDiv],
              },
            });
          }
        }

        return registration;
      },
    );
  }

  /**
   * Public external player entry (no login required).
   * Registers a player strictly for this tournament (does not create an active app player account),
   * enforces tournament handicap limits, capacity/waitlist, and duplicate checks.
   */
  async publicEntry(dto: InvitePlayerDto) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: dto.tournamentId },
      select: {
        id: true,
        name: true,
        status: true,
        deletedAt: true,
        registrationOpenAt: true,
        registrationCloseAt: true,
        requiresPayment: true,
        entryFee: true,
        currency: true,
        maxPlayers: true,
        enableWaitlist: true,
        hasHandicapRestriction: true,
        minHandicap: true,
        maxHandicap: true,
        genderRestriction: true,
        divisions: true,
        strictProOnly: true,
      },
    });

    if (!tournament || tournament.deletedAt) {
      throw new NotFoundException('Tournament not found.');
    }
    if (tournament.status === 'CANCELLED' || tournament.status === 'COMPLETED') {
      throw new BadRequestException(
        'Registration is closed because this tournament has concluded or been cancelled.',
      );
    }

    const now = new Date();
    if (
      tournament.registrationOpenAt &&
      now < new Date(tournament.registrationOpenAt)
    ) {
      throw new BadRequestException(
        'Registration for this tournament has not opened yet.',
      );
    }
    if (
      tournament.registrationCloseAt &&
      now > new Date(tournament.registrationCloseAt)
    ) {
      throw new BadRequestException(
        'Registration for this tournament is closed (deadline has passed).',
      );
    }

    // Look up existing user by email/phone BEFORE evaluating Gender & Pro/Amateur eligibility
    // so an existing account can never bypass genderRestriction or strictProOnly by spoofing form fields
    const normalizedEmail = dto.email?.trim().toLowerCase() || null;
    const normalizedPhone = dto.phone?.trim() || null;
    const existingPublicUser =
      normalizedEmail || normalizedPhone
        ? await this.prisma.user.findFirst({
            where: {
              OR: [
                ...(normalizedEmail ? [{ email: normalizedEmail }] : []),
                ...(normalizedPhone ? [{ phone: normalizedPhone }] : []),
              ],
            },
            select: {
              id: true,
              gender: true,
              isPro: true,
              classification: true,
              handicap: true,
            },
          })
        : null;

    // Gender restriction check (strictly enforced against existing account gender if present, and never bypassed when omitted)
    const normGender = (
      existingPublicUser?.gender ||
      dto.gender?.trim() ||
      ''
    ).toUpperCase();
    if (tournament.genderRestriction === 'MALE_ONLY' && normGender !== 'MALE') {
      throw new BadRequestException(
        'This tournament is restricted to Male players.',
      );
    }
    if (
      tournament.genderRestriction === 'FEMALE_ONLY' &&
      normGender !== 'FEMALE'
    ) {
      throw new BadRequestException(
        'This tournament is restricted to Female players.',
      );
    }

    // Division & Pro Tour eligibility check (Option A: Pros & Cat. 1 Amateurs HCP <= 5.0 or Strict Pro-Only)
    const pubAnyProRe =
      /^(regular\s*pro(fessional)?s?|regular\s*pro\s*tour|senior\s*pro(fessional)?s?|senior\s*pro\s*tour|pro\s*tour|pro(fessional)?s?)$/i;
    const claimedPro =
      String(dto.classification || '').toUpperCase() === 'PROFESSIONAL' ||
      pubAnyProRe.test(String(dto.playerType || '').trim());
    const isPro = existingPublicUser
      ? Boolean(
          existingPublicUser.isPro ||
            existingPublicUser.classification === 'PROFESSIONAL',
        )
      : claimedPro;
    const effectivePublicHandicap =
      existingPublicUser &&
      existingPublicUser.handicap !== null &&
      existingPublicUser.handicap !== undefined
        ? Number(existingPublicUser.handicap)
        : dto.handicap !== undefined && dto.handicap !== null
          ? Number(dto.handicap)
          : null;
    const pubTournamentDivisions = Array.isArray(tournament.divisions)
      ? tournament.divisions
          .map((d: string) => String(d).trim())
          .filter(Boolean)
      : [];
    const isPubAmateurOnly =
      pubTournamentDivisions.length > 0 &&
      !pubTournamentDivisions.some((d: string) => pubAnyProRe.test(d));
    const isPubProOnly =
      pubTournamentDivisions.length > 0 &&
      pubTournamentDivisions.every((d: string) => pubAnyProRe.test(d));
    const isPubStrictProOnly = Boolean((tournament as any).strictProOnly);
    if (isPubAmateurOnly && isPro) {
      throw new BadRequestException(
        'Professionals are not permitted to register for Amateur-only tournaments.',
      );
    }
    if (isPubProOnly) {
      if (isPubStrictProOnly) {
        if (!existingPublicUser || !isPro) {
          throw new BadRequestException(
            'This tournament is strictly for Verified Professionals only. Amateur entries are not permitted.',
          );
        }
      } else if (!isPro) {
        const CATEGORY_1_MAX_HANDICAP = 5.0;
        const effectiveProTourMaxHcp =
          tournament.hasHandicapRestriction &&
          tournament.maxHandicap !== null &&
          tournament.maxHandicap !== undefined
            ? Math.min(CATEGORY_1_MAX_HANDICAP, Number(tournament.maxHandicap))
            : CATEGORY_1_MAX_HANDICAP;
        if (effectivePublicHandicap === null || Number.isNaN(effectivePublicHandicap)) {
          throw new BadRequestException(
            `This Pro-Am Tour event is open to Verified Professionals and Category 1 Amateurs (HCP ≤ ${effectiveProTourMaxHcp.toFixed(1)}) only. A verified Handicap Index is required.`,
          );
        }
        if (effectivePublicHandicap > effectiveProTourMaxHcp) {
          throw new BadRequestException(
            `This Pro-Am Tour event is open to Verified Professionals and Category 1 Amateurs (HCP ≤ ${effectiveProTourMaxHcp.toFixed(1)}) only. Your Handicap Index is ${effectivePublicHandicap.toFixed(1)}.`,
          );
        }
      }
    }

    // Handicap restriction check (non-Pro divisions)
    if (
      !isPro &&
      tournament.hasHandicapRestriction &&
      dto.handicap !== undefined &&
      dto.handicap !== null
    ) {
      const hcp = Number(dto.handicap);
      if (
        tournament.minHandicap !== null &&
        tournament.minHandicap !== undefined &&
        hcp < Number(tournament.minHandicap)
      ) {
        throw new BadRequestException(
          `Handicap (${hcp}) is below the minimum allowed (${tournament.minHandicap}) for this tournament.`,
        );
      }
      if (
        tournament.maxHandicap !== null &&
        tournament.maxHandicap !== undefined &&
        hcp > Number(tournament.maxHandicap)
      ) {
        throw new BadRequestException(
          `Handicap (${hcp}) exceeds the maximum allowed (${tournament.maxHandicap}) for this tournament.`,
        );
      }
    }

    // Capacity & waitlist check
    let waitlisted = false;
    if (tournament.maxPlayers && tournament.maxPlayers > 0) {
      const approvedCount = await this.prisma.registration.count({
        where: {
          tournamentId: tournament.id,
          status: RegistrationStatus.APPROVED,
        },
      });
      if (approvedCount >= tournament.maxPlayers) {
        if (!tournament.enableWaitlist) {
          throw new ConflictException(
            'This tournament has reached maximum player capacity.',
          );
        }
        waitlisted = true;
      }
    }

    const isFree =
      !tournament.requiresPayment ||
      !tournament.entryFee ||
      Number(tournament.entryFee) === 0;

    // Never allow public callers to spoof paymentStatus = 'PAID' on paid tournaments
    const safeDto: InvitePlayerDto = {
      ...dto,
      paymentStatus: isFree && !waitlisted ? 'PAID' : 'UNPAID',
      paymentReference: undefined,
    };

    const registration = await this.invitePlayer(safeDto, {
      role: UserRole.SUPER_ADMIN,
    });

    // If waitlisted on a free tournament, ensure status is PENDING (waitlisted)
    if (waitlisted && registration.status !== RegistrationStatus.PENDING) {
      await this.prisma.registration.update({
        where: { id: registration.id },
        data: { status: RegistrationStatus.PENDING },
      });
    }

    return {
      registration: {
        ...registration,
        status: waitlisted ? RegistrationStatus.PENDING : registration.status,
      },
      waitlisted,
      isFree,
      entryFee: Number(tournament.entryFee || 0),
      currency: tournament.currency || 'NGN',
      tournamentName: tournament.name,
    };
  }

  /**
   * Computes a player's per-round official tournament phase (strictly for Official Club Tournaments,
   * never Mini Tournaments or Casual Rounds):
   * - 0 holes scored within 1 hour of tee time -> CAN_START ("Start Round")
   * - 0 holes scored > 1 hour past tee time -> NR (No Return, closes entire tournament for player)
   * - 1..totalHoles-1 holes scored within 6h (18-hole) / 3h (9-hole) -> IN_PROGRESS ("Resume Round")
   * - totalHoles scored -> COMPLETED
   */
  private computeOfficialRoundState(params: {
    registrationStatus: RegistrationStatus;
    tournamentStatus: TournamentStatus;
    tournamentStartDate?: Date | null;
    tournamentHoles?: number | null;
    groupings?: Array<{ group?: { id: string; day?: number | null; startTime?: Date | null } | null }>;
    holesCompleted: number;
    now?: Date;
  }) {
    const now = params.now || new Date();
    const totalHoles = Math.max(9, Number(params.tournamentHoles || 18));
    const startWindowMs = 60 * 60 * 1000; // Strict 1-hour start window
    const finishWindowMs = totalHoles <= 9 ? 3 * 60 * 60 * 1000 : 6 * 60 * 60 * 1000;

    // Determine player's tee time for their active/earliest group, falling back to 08:00 UTC on tournament startDate
    const sortedGroups = [...(params.groupings || [])]
      .map((g) => g?.group)
      .filter((g): g is NonNullable<typeof g> => Boolean(g))
      .sort((a, b) => Number(b.day ?? 1) - Number(a.day ?? 1));
    const activeGroup = sortedGroups[0] || null;

    let teeTime: Date | null = activeGroup?.startTime ? new Date(activeGroup.startTime) : null;
    if (!teeTime || isNaN(teeTime.getTime())) {
      if (params.tournamentStartDate) {
        const s = new Date(params.tournamentStartDate);
        if (!isNaN(s.getTime())) {
          // If startDate was stored at midnight, default tee-off to 08:00 UTC
          const hasExplicitTime = s.getUTCHours() !== 0 || s.getUTCMinutes() !== 0;
          teeTime = hasExplicitTime
            ? s
            : new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate(), 8, 0, 0, 0));
        }
      }
    }

    const holesCompleted = Math.max(0, Number(params.holesCompleted || 0));
    const startWindowEndsAt = teeTime ? new Date(teeTime.getTime() + startWindowMs) : null;
    const finishWindowEndsAt = teeTime ? new Date(teeTime.getTime() + finishWindowMs) : null;

    let phase: 'BEFORE_TEE_TIME' | 'CAN_START' | 'IN_PROGRESS' | 'COMPLETED' | 'NR' | 'DQ' =
      'BEFORE_TEE_TIME';

    if (params.registrationStatus === RegistrationStatus.NO_RETURN) {
      phase = 'NR';
    } else if (params.registrationStatus === RegistrationStatus.DISQUALIFIED) {
      phase = 'DQ';
    } else if (params.tournamentStatus === TournamentStatus.COMPLETED) {
      phase = holesCompleted >= totalHoles ? 'COMPLETED' : 'NR';
    } else if (params.tournamentStatus !== TournamentStatus.ONGOING) {
      phase = 'BEFORE_TEE_TIME';
    } else if (holesCompleted >= totalHoles) {
      phase = 'COMPLETED';
    } else if (holesCompleted > 0) {
      if (finishWindowEndsAt && now.getTime() > finishWindowEndsAt.getTime()) {
        phase = 'NR';
      } else {
        phase = 'IN_PROGRESS';
      }
    } else {
      // 0 holes scored on an ONGOING official tournament
      if (teeTime && now.getTime() < teeTime.getTime() - 15 * 60 * 1000) {
        phase = 'BEFORE_TEE_TIME';
      } else if (startWindowEndsAt && now.getTime() > startWindowEndsAt.getTime()) {
        phase = 'NR';
      } else {
        phase = 'CAN_START';
      }
    }

    return {
      phase,
      holesCompleted,
      totalHoles,
      nextHole: Math.min(totalHoles, holesCompleted + 1),
      teeTime: teeTime ? teeTime.toISOString() : null,
      startWindowEndsAt: startWindowEndsAt ? startWindowEndsAt.toISOString() : null,
    };
  }

  /**
   * Every 10 minutes, closes Official Club Tournament registrations as NO_RETURN (NR)
   * if the player did not start within 1 hour of their tee time (or abandoned mid-round past cutoff).
   * Strictly applies ONLY to Official Tournaments — Mini Tournaments & Normal Rounds are untouched.
   */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async enforceOfficialTournamentNoReturn() {
    const now = new Date();
    const ongoingRegs = await this.prisma.registration.findMany({
      where: {
        status: RegistrationStatus.APPROVED,
        tournament: { status: TournamentStatus.ONGOING, deletedAt: null },
      },
      select: {
        id: true,
        userId: true,
        tournamentId: true,
        status: true,
        groupings: {
          select: {
            group: { select: { id: true, day: true, startTime: true } },
          },
        },
        tournament: {
          select: { id: true, name: true, status: true, startDate: true, holes: true },
        },
      },
    });
    if (ongoingRegs.length === 0) return;

    const userIds = Array.from(new Set(ongoingRegs.map((r) => r.userId)));
    const tournIds = Array.from(new Set(ongoingRegs.map((r) => r.tournamentId)));
    const scores = await this.prisma.score.findMany({
      where: {
        userId: { in: userIds },
        group: { tournamentId: { in: tournIds } },
      },
      select: {
        userId: true,
        hole: { select: { number: true } },
        group: { select: { tournamentId: true, day: true } },
      },
    });

    const scoresByKey = new Map<string, Array<{ holeNum: number; day: number }>>();
    for (const s of scores) {
      const tId = s.group?.tournamentId;
      if (!tId) continue;
      const k = `${s.userId}:${tId}`;
      const list = scoresByKey.get(k) || [];
      list.push({ holeNum: s.hole.number, day: Number(s.group?.day ?? 1) });
      scoresByKey.set(k, list);
    }

    for (const reg of ongoingRegs) {
      const all = scoresByKey.get(`${reg.userId}:${reg.tournamentId}`) || [];
      let holesCompleted = 0;
      if (all.length > 0) {
        const maxDay = Math.max(...all.map((x) => x.day));
        holesCompleted = new Set(all.filter((x) => x.day === maxDay).map((x) => x.holeNum)).size;
      }
      const state = this.computeOfficialRoundState({
        registrationStatus: reg.status,
        tournamentStatus: reg.tournament.status,
        tournamentStartDate: reg.tournament.startDate,
        tournamentHoles: reg.tournament.holes,
        groupings: reg.groupings,
        holesCompleted,
        now,
      });

      if (state.phase === 'NR') {
        await this.prisma.registration.updateMany({
          where: { id: reg.id, status: RegistrationStatus.APPROVED },
          data: { status: RegistrationStatus.NO_RETURN },
        });
        await this.notificationsService
          .createNotification({
            userId: reg.userId,
            title: 'No Return (NR) Recorded',
            body:
              holesCompleted === 0
                ? `You did not start ${reg.tournament.name} within 1 hour of your tee time. Your event has been closed as No Return (NR).`
                : `Your round in ${reg.tournament.name} was not completed before cutoff and has been closed as No Return (NR).`,
            type: NotificationType.TOURNAMENT_UPDATE,
            data: { tournamentId: reg.tournamentId, status: 'NO_RETURN' },
          })
          .catch(() => {});
      }
    }
  }

  async getMyRegistrations(userId: string, skip = 0, take = 100) {
    const safeTake = Math.min(take, 100);
    const regs = await this.prisma.registration.findMany({
      where: { userId },
      skip,
      take: safeTake,
      select: {
        id: true,
        registeredAt: true,
        status: true,
        playerType: true,
        paymentStatus: true,
        paymentReference: true,
        extraStrokes: true,
        userId: true,
        tournamentId: true,
        groupings: {
          select: {
            group: {
              select: {
                id: true,
                name: true,
                day: true,
                startTime: true,
              },
            },
          },
          orderBy: {
            group: {
              day: 'asc',
            },
          },
        },
        tournament: {
          select: {
            id: true,
            name: true,
            startDate: true,
            endDate: true,
            holes: true,
            status: true,
            club: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    const ongoingTournIds = regs
      .filter((r) => r.tournament?.status === TournamentStatus.ONGOING)
      .map((r) => r.tournamentId);

    const holesByTourn = new Map<string, number>();
    if (ongoingTournIds.length > 0) {
      const userScores = await this.prisma.score.findMany({
        where: {
          userId,
          group: { tournamentId: { in: ongoingTournIds } },
        },
        select: {
          hole: { select: { number: true } },
          group: { select: { tournamentId: true, day: true } },
        },
      });
      const grouped = new Map<string, Array<{ holeNum: number; day: number }>>();
      for (const s of userScores) {
        const tId = s.group?.tournamentId;
        if (!tId) continue;
        const arr = grouped.get(tId) || [];
        arr.push({ holeNum: s.hole.number, day: Number(s.group?.day ?? 1) });
        grouped.set(tId, arr);
      }
      for (const [tId, arr] of grouped.entries()) {
        const maxDay = Math.max(...arr.map((x) => x.day));
        holesByTourn.set(
          tId,
          new Set(arr.filter((x) => x.day === maxDay).map((x) => x.holeNum)).size,
        );
      }
    }

    const now = new Date();
    const enriched = await Promise.all(
      regs.map(async (r) => {
        const holesCompleted = holesByTourn.get(r.tournamentId) || 0;
        const officialRoundState = this.computeOfficialRoundState({
          registrationStatus: r.status,
          tournamentStatus: r.tournament.status,
          tournamentStartDate: r.tournament.startDate,
          tournamentHoles: r.tournament.holes,
          groupings: r.groupings,
          holesCompleted,
          now,
        });

        let effectiveStatus = r.status;
        // Immediately persist NR if 1-hour no-start or completion window already elapsed
        if (
          r.status === RegistrationStatus.APPROVED &&
          r.tournament.status === TournamentStatus.ONGOING &&
          officialRoundState.phase === 'NR'
        ) {
          effectiveStatus = RegistrationStatus.NO_RETURN;
          await this.prisma.registration
            .updateMany({
              where: { id: r.id, status: RegistrationStatus.APPROVED },
              data: { status: RegistrationStatus.NO_RETURN },
            })
            .catch(() => {});
        }

        return {
          ...r,
          status: effectiveStatus,
          officialRoundState,
        };
      }),
    );

    return enriched;
  }

  async findAll(query: {
    clubId?: string;
    tournamentId?: string;
    q?: string;
    status?: RegistrationStatus;
    disqualified?: boolean;
    paymentStatus?: PaymentStatus;
    userId?: string;
    excludeWaitlist?: boolean;
    waitlistOnly?: boolean;
    skip?: number;
    take?: number;
    orderBy?: 'registeredAt' | 'updatedAt';
  }) {
    const where: any = {};
    if (query.status) {
      where.status = query.status;
    } else if (typeof query.disqualified === 'boolean') {
      if (query.disqualified) {
        where.status = RegistrationStatus.DISQUALIFIED;
      } else {
        where.status = query.excludeWaitlist
          ? {
            notIn: [
              RegistrationStatus.DISQUALIFIED,
              RegistrationStatus.WAITLISTED,
              RegistrationStatus.REJECTED,
            ],
          }
          : { not: RegistrationStatus.DISQUALIFIED };
      }
    } else if (query.waitlistOnly) {
      where.status = {
        in: [RegistrationStatus.WAITLISTED, RegistrationStatus.REJECTED],
      };
    } else if (query.excludeWaitlist) {
      where.status = {
        notIn: [RegistrationStatus.WAITLISTED, RegistrationStatus.REJECTED],
      };
    }
    if (query.paymentStatus) where.paymentStatus = query.paymentStatus;
    if (query.clubId) where.tournament = { clubId: query.clubId };
    if (query.tournamentId) where.tournamentId = query.tournamentId;
    if (query.userId) where.userId = query.userId;
    if (query.q?.trim()) {
      const q = query.q.trim();
      const regCodeMatch = q.match(/^OC-\d{2}-([a-zA-Z0-9]+)$/i);
      if (regCodeMatch) {
        where.id = { contains: regCodeMatch[1], mode: 'insensitive' };
      } else {
        const tokens = q.split(/[\s-]+/).filter(Boolean);

        if (tokens.length > 0) {
          where.AND = tokens.map((token) => ({
            OR: [
              { id: { contains: token, mode: 'insensitive' } },
              { user: { email: { contains: token, mode: 'insensitive' } } },
              { user: { firstName: { contains: token, mode: 'insensitive' } } },
              { user: { lastName: { contains: token, mode: 'insensitive' } } },
              { tournament: { name: { contains: token, mode: 'insensitive' } } },
              {
                tournament: {
                  club: { name: { contains: token, mode: 'insensitive' } },
                },
              },
            ],
          }));
        }
      }
    }

    const [items, total] = await Promise.all([
      this.prisma.registration.findMany({
        where,
        skip: query.skip ? +query.skip : 0,
        take: query.take ? Math.min(+query.take, MAX_PAGE_SIZE) : 10,
        orderBy: (query.orderBy === 'updatedAt'
          ? { updatedAt: 'desc' }
          : { registeredAt: 'desc' }) as any,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
              profilePhoto: true,
              gender: true,
              dob: true,
              handicap: true,
              classification: true,
              isPro: true,
              proTourId: true,
              club: { select: { id: true, name: true } },
            },
          },
          tournament: {
            select: {
              id: true,
              name: true,
              entryFee: true,
              startDate: true,
              club: { select: { id: true, name: true } },
            },
          },
        },
      }),
      this.prisma.registration.count({ where }),
    ]);

    return { items, total };
  }

  private isWaivedReference(ref?: string | null): boolean {
    return /^(SUPER_ADMIN_)?WAIVED_/i.test(String(ref || '').trim());
  }

  async getStats(clubId?: string) {
    const where = clubId ? { tournament: { clubId } } : {};

    // Total transactions
    const totalTransactions = await this.prisma.registration.count({ where });

    // Aggregate entry fees
    const registrations = await this.prisma.registration.findMany({
      where,
      select: {
        paymentStatus: true,
        paymentReference: true,
        registeredAt: true,
        tournament: {
          select: {
            entryFee: true,
          },
        },
      },
    });

    let totalRevenue = 0;
    let pendingAmount = 0;
    let refundsAmount = 0;
    let waivedAmount = 0;
    let waivedCount = 0;

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(
      thirtyDaysAgo.getTime() - 30 * 24 * 60 * 60 * 1000,
    );

    let currentPeriodTxns = 0;
    let previousPeriodTxns = 0;
    let currentPeriodRev = 0;
    let previousPeriodRev = 0;

    for (const reg of registrations) {
      const fee = Number(reg.tournament?.entryFee || 0);
      const isWaived =
        reg.paymentStatus === 'PAID' &&
        this.isWaivedReference(reg.paymentReference);

      if (isWaived) {
        waivedAmount += fee;
        waivedCount += 1;
      } else if (reg.paymentStatus === 'PAID') {
        totalRevenue += fee;
      }
      if (reg.paymentStatus === 'UNPAID') pendingAmount += fee;
      if (reg.paymentStatus === 'REFUNDED') refundsAmount += fee;

      // Trend calculations (waived entries do not count toward collected revenue)
      const isCurrentPeriod = reg.registeredAt >= thirtyDaysAgo;
      const isPreviousPeriod =
        reg.registeredAt >= sixtyDaysAgo && reg.registeredAt < thirtyDaysAgo;

      if (isCurrentPeriod) {
        currentPeriodTxns++;
        if (reg.paymentStatus === 'PAID' && !isWaived) currentPeriodRev += fee;
      } else if (isPreviousPeriod) {
        previousPeriodTxns++;
        if (reg.paymentStatus === 'PAID' && !isWaived) previousPeriodRev += fee;
      }
    }

    const calcChange = (current: number, previous: number) => {
      if (previous === 0) return current > 0 ? 100 : 0;
      return ((current - previous) / previous) * 100;
    };

    return {
      totalTransactions,
      totalRevenue,
      pendingAmount,
      refundsAmount,
      waivedAmount,
      waivedCount,
      transactionsChange: parseFloat(
        calcChange(currentPeriodTxns, previousPeriodTxns).toFixed(1),
      ),
      revenueChange: parseFloat(
        calcChange(currentPeriodRev, previousPeriodRev).toFixed(1),
      ),
    };
  }

  async updateStatus(registrationId: string, status: RegistrationStatus) {
    return this.withLock(`registration:${registrationId}`, async () => {
      try {
        const registration = await this.prisma.registration.findUnique({
          where: { id: registrationId },
        });

        if (!registration)
          throw new NotFoundException('Registration not found');

        // Idempotency guard: if registration is already in the target status, return immediately without side effects
        if (registration.status === status) {
          return registration;
        }

        // If moving to a slot-consuming status from a non-consuming status
        const takesSlot = (s: RegistrationStatus) =>
          s === RegistrationStatus.APPROVED || s === RegistrationStatus.PENDING;

        if (takesSlot(status) && !takesSlot(registration.status)) {
          const [tournament, approvedCount] = await Promise.all([
            this.prisma.tournament.findUnique({
              where: { id: registration.tournamentId },
            }),
            this.prisma.registration.count({
              where: {
                tournamentId: registration.tournamentId,
                status: {
                  in: [RegistrationStatus.APPROVED, RegistrationStatus.PENDING],
                },
              },
            }),
          ]);

          if (
            tournament &&
            (tournament.status === TournamentStatus.COMPLETED ||
              tournament.status === TournamentStatus.CANCELLED)
          ) {
            throw new BadRequestException(
              'Cannot approve waitlist. The tournament is already completed or cancelled.',
            );
          }

          if (
            registration.status === RegistrationStatus.WAITLISTED &&
            tournament &&
            (tournament.status === TournamentStatus.ONGOING ||
              (Array.isArray(tournament.lockedGroupingsDays) &&
                tournament.lockedGroupingsDays.length > 0))
          ) {
            throw new BadRequestException(
              'Cannot approve waitlisted players once the tournament has started or flights are locked.',
            );
          }

          if (
            tournament &&
            tournament.maxPlayers &&
            approvedCount >= tournament.maxPlayers
          ) {
            // Auto-increment maxPlayers if at capacity to fit the new total
            await this.prisma.tournament.update({
              where: { id: tournament.id },
              data: {
                maxPlayers: Math.max(tournament.maxPlayers, approvedCount + 1),
              },
            });
          }
        }

        const tournamentForDay =
          takesSlot(status) && !takesSlot(registration.status)
            ? await this.prisma.tournament.findUnique({
              where: { id: registration.tournamentId },
              select: { startDate: true, endDate: true },
            })
            : null;
        const waitlistStartingDay = tournamentForDay
          ? this.computeStartingDay(tournamentForDay)
          : undefined;

        const updated = await this.prisma.registration.update({
          where: { id: registrationId },
          data: {
            status,
            ...(waitlistStartingDay !== undefined
              ? { startingDay: waitlistStartingDay }
              : {}),
          },
        });

        // Queue status-change emails only when status actually transitions
        if (
          status === RegistrationStatus.APPROVED ||
          status === RegistrationStatus.REJECTED ||
          status === RegistrationStatus.DISQUALIFIED
        ) {
          const [statusUser, statusTournament] = await Promise.all([
            this.prisma.user.findUnique({
              where: { id: registration.userId },
              select: { email: true, firstName: true },
            }),
            this.prisma.tournament.findUnique({
              where: { id: registration.tournamentId },
              select: { name: true, club: { select: { name: true } } },
            }),
          ]);

          if (statusUser?.email && statusTournament) {
            let template = 'REGISTRATION_REJECTED';
            if (status === RegistrationStatus.APPROVED)
              template = 'REGISTRATION_APPROVED';
            else if (status === RegistrationStatus.DISQUALIFIED)
              template = 'PLAYER_DISQUALIFIED';

            this.jobsService
              .queueEmail(template, statusUser.email, {
                tournamentName: statusTournament.name,
                organizerName: statusTournament.club?.name,
              })
              .catch((err) => {
                console.error(`Failed to queue ${template} email:`, err);
              });
          }
        }

        return updated;
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : '';
        if (
          status === RegistrationStatus.DISQUALIFIED &&
          message.toLowerCase().includes('invalid input value for enum') &&
          message.includes('RegistrationStatus')
        ) {
          throw new BadRequestException(
            'Database is missing DISQUALIFIED status. Apply the latest Prisma migrations and try again.',
          );
        }
        throw e;
      }
    });
  }

  async findOne(id: string) {
    const registration = await this.prisma.registration.findUnique({
      where: { id },
      include: {
        tournament: {
          select: { id: true, clubId: true, isRefundable: true },
        },
      },
    });
    if (!registration) throw new NotFoundException('Registration not found');
    return registration;
  }

  async addStrokes(
    registrationId: string,
    delta: number,
    idempotencyKey?: string,
  ): Promise<any> {
    if (!Number.isFinite(delta) || !Number.isInteger(delta)) {
      throw new BadRequestException('Delta must be an integer');
    }
    if (delta < 1 || delta > 4) {
      throw new BadRequestException('Delta must be between 1 and 4');
    }

    return this.withLock(`registration:${registrationId}`, async () => {
      const trimmedKey = idempotencyKey?.trim();
      const now = Date.now();
      const resourceKey = `Registration:${registrationId}`;

      // Query PostgreSQL AuditLog directly for recent stroke penalty or clear events on this registration
      const recentLogs = await this.prisma.auditLog.findMany({
        where: {
          resource: resourceKey,
          action: { in: ['STROKE_PENALTY', 'CLEAR_STROKES'] },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });

      const activePenaltyLogs: typeof recentLogs = [];
      for (const log of recentLogs) {
        if (log.action === 'CLEAR_STROKES') {
          break;
        }
        activePenaltyLogs.push(log);
      }

      const isDuplicateInDb = trimmedKey
        ? activePenaltyLogs.some(
          (log) => (log.after as any)?.idempotencyKey === trimmedKey,
        )
        : activePenaltyLogs.length > 0 &&
        (activePenaltyLogs[0].after as any)?.delta === delta &&
        activePenaltyLogs[0].createdAt &&
        now - new Date(activePenaltyLogs[0].createdAt).getTime() < 15_000;

      if (isDuplicateInDb) {
        const existingRegistration = await this.prisma.registration.findUnique({
          where: { id: registrationId },
          include: {
            user: { select: { email: true } },
            tournament: {
              select: { name: true, club: { select: { name: true } } },
            },
          },
        });
        if (!existingRegistration) {
          throw new NotFoundException('Registration not found');
        }
        return existingRegistration;
      }

      const updated = await this.prisma.registration.update({
        where: { id: registrationId },
        data: { extraStrokes: { increment: delta } },
        include: {
          user: { select: { email: true } },
          tournament: {
            select: { name: true, club: { select: { name: true } } },
          },
        },
      });

      await this.prisma.auditLog.create({
        data: {
          action: 'STROKE_PENALTY',
          resource: resourceKey,
          before: {
            extraStrokes: (updated.extraStrokes ?? delta) - delta,
          },
          after: {
            extraStrokes: updated.extraStrokes,
            delta,
            ...(trimmedKey ? { idempotencyKey: trimmedKey } : {}),
          },
        },
      });

      if (updated.user?.email && updated.tournament) {
        this.jobsService
          .queueEmail('PLAYER_STROKE_PENALTY', updated.user.email, {
            tournamentName: updated.tournament.name,
            strokes: delta,
            organizerName: updated.tournament.club?.name,
          })
          .catch((err) => {
            console.error(`Failed to queue PLAYER_STROKE_PENALTY email:`, err);
          });
      }

      return updated;
    });
  }

  async clearStrokes(registrationId: string) {
    return this.withLock(`registration:${registrationId}`, async () => {
      const updated = await this.prisma.registration.update({
        where: { id: registrationId },
        data: { extraStrokes: 0 },
      });

      await this.prisma.auditLog.create({
        data: {
          action: 'CLEAR_STROKES',
          resource: `Registration:${registrationId}`,
          after: { extraStrokes: 0 },
        },
      });

      return updated;
    });
  }

  async confirmPayment(registrationId: string, paymentReference: string) {
    const normalizedRef = paymentReference?.trim();
    if (!normalizedRef) {
      throw new BadRequestException('Payment reference is required');
    }

    return this.withLock(`registration:${registrationId}`, async () => {
      const existingRegistration = await this.prisma.registration.findUnique({
        where: { id: registrationId },
        include: {
          user: { select: { email: true, firstName: true, lastName: true } },
          tournament: {
            select: {
              id: true,
              clubId: true,
              name: true,
              entryFee: true,
              currency: true,
              club: { select: { name: true } },
            },
          },
        },
      });

      if (!existingRegistration)
        throw new NotFoundException('Registration not found');

      // Idempotency guard: if already PAID with the same (or no new) reference, return existing without duplicate emails or wallet credits
      if (
        existingRegistration.paymentStatus === PaymentStatus.PAID &&
        (!existingRegistration.paymentReference ||
          existingRegistration.paymentReference === normalizedRef)
      ) {
        return existingRegistration;
      }

      const newStatus =
        existingRegistration.status === RegistrationStatus.PENDING
          ? RegistrationStatus.APPROVED
          : existingRegistration.status;

      const registration = await this.prisma.registration.update({
        where: { id: registrationId },
        data: {
          paymentStatus: PaymentStatus.PAID,
          paymentReference: normalizedRef,
          status: newStatus,
        },
        include: {
          user: { select: { email: true, firstName: true, lastName: true } },
          tournament: {
            select: {
              id: true,
              clubId: true,
              name: true,
              entryFee: true,
              currency: true,
              club: { select: { name: true } },
            },
          },
        },
      });

      const isWaived = this.isWaivedReference(normalizedRef);

      if (registration.tournament?.clubId && !isWaived) {
        const playerName =
          `${registration.user?.firstName || ''} ${registration.user?.lastName || ''}`.trim() ||
          'Player';
        await this.creditClubWalletAndNotifyIdempotent({
          clubId: registration.tournament.clubId,
          tournamentId:
            registration.tournament.id || existingRegistration.tournamentId,
          tournamentName: registration.tournament.name,
          entryFee: registration.tournament.entryFee
            ? Number(registration.tournament.entryFee)
            : 0,
          registrationId: registration.id,
          paymentReference: normalizedRef,
          playerName,
        });
      }

      if (registration.user?.email && registration.tournament) {
        this.jobsService
          .queueEmail('PAYMENT_RECEIPT', registration.user.email, {
            tournamentName: registration.tournament.name,
            amount: isWaived ? 0 : Number(registration.tournament.entryFee || 0),
            currency: registration.tournament.currency || 'USD',
            reference: normalizedRef,
          })
          .catch((err) => {
            console.error('Failed to queue paymentReceipt email:', err);
          });

        if (
          existingRegistration.status === RegistrationStatus.PENDING &&
          newStatus === RegistrationStatus.APPROVED
        ) {
          this.jobsService
            .queueEmail('REGISTRATION_APPROVED', registration.user.email, {
              tournamentName: registration.tournament.name,
              organizerName: registration.tournament.club?.name,
            })
            .catch((err) => {
              console.error(
                'Failed to queue REGISTRATION_APPROVED email:',
                err,
              );
            });
        }
      }

      return registration;
    });
  }

  /**
   * Processes a payment gateway webhook event (Paystack, Flutterwave, Stripe) idempotently
   * using the WebhookLog (provider, eventId) unique constraint.
   */
  async processPaymentWebhook(params: {
    provider: string;
    eventId: string;
    type: string;
    registrationId: string;
    paymentReference: string;
    payload?: Record<string, any>;
  }) {
    const {
      provider,
      eventId,
      type,
      registrationId,
      paymentReference,
      payload = {},
    } = params;
    const normalizedProvider = provider.trim().toUpperCase();
    const normalizedEventId = eventId.trim();

    return this.withLock(
      `webhook:${normalizedProvider}:${normalizedEventId}`,
      async () => {
        const existingLog = await this.prisma.webhookLog.findUnique({
          where: {
            provider_eventId: {
              provider: normalizedProvider,
              eventId: normalizedEventId,
            },
          },
        });

        if (existingLog && existingLog.status === 'PROCESSED') {
          return {
            deduplicated: true,
            webhookLog: existingLog,
          };
        }

        const logRecord = existingLog
          ? existingLog
          : await this.prisma.webhookLog.create({
            data: {
              provider: normalizedProvider,
              eventId: normalizedEventId,
              type,
              status: 'PENDING',
              payload,
            },
          });

        try {
          const registration = await this.confirmPayment(
            registrationId,
            paymentReference,
          );
          const updatedLog = await this.prisma.webhookLog.update({
            where: { id: logRecord.id },
            data: { status: 'PROCESSED', error: null },
          });
          return {
            deduplicated: false,
            webhookLog: updatedLog,
            registration,
          };
        } catch (err: any) {
          await this.prisma.webhookLog.update({
            where: { id: logRecord.id },
            data: {
              status: 'FAILED',
              error: err instanceof Error ? err.message : String(err),
            },
          });
          throw err;
        }
      },
    );
  }

  async overridePaymentStatus(
    id: string,
    paymentStatus: 'PAID' | 'UNPAID' | 'REFUNDED',
  ) {
    const registration = await this.prisma.registration.findUnique({
      where: { id },
    });
    if (!registration) {
      throw new NotFoundException('Registration not found');
    }
    if (
      registration.status === RegistrationStatus.DISQUALIFIED ||
      (registration.extraStrokes ?? 0) > 0
    ) {
      throw new BadRequestException(
        'Payment actions are disabled for players with committee actions or disqualifications.',
      );
    }
    return this.prisma.registration.update({
      where: { id },
      data: {
        paymentStatus: paymentStatus as PaymentStatus,
        ...(paymentStatus === 'UNPAID'
          ? { status: RegistrationStatus.PENDING }
          : {}),
      },
    });
  }

  async remove(id: string) {
    const registration = await this.prisma.registration.findUnique({
      where: { id },
      include: {
        user: { select: { email: true } },
        tournament: {
          select: { name: true, club: { select: { name: true } } },
        },
      },
    });

    if (!registration) throw new NotFoundException('Registration not found');

    // Remove the user from any tournament groupings (flights/tee times) by deleting their scores in this tournament
    await this.prisma.score.deleteMany({
      where: {
        userId: registration.userId,
        group: {
          tournamentId: registration.tournamentId,
        },
      },
    });

    const deleted = await this.prisma.registration.delete({
      where: { id },
    });

    if (registration?.user?.email && registration?.tournament?.name) {
      if (
        registration.status === RegistrationStatus.WAITLISTED ||
        registration.status === RegistrationStatus.PENDING ||
        registration.status === RegistrationStatus.APPROVED
      ) {
        this.jobsService
          .queueEmail('REGISTRATION_REJECTED', registration.user.email, {
            tournamentName: registration.tournament.name,
            organizerName: registration.tournament.club?.name,
          })
          .catch((err) => {
            console.error(
              'Failed to queue REGISTRATION_REJECTED email on removal:',
              err,
            );
          });
      }
    }

    return deleted;
  }
}
