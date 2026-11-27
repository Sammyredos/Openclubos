import {
  Gender,
  MemberStatus,
  NotificationType,
  PaymentStatus,
  PrismaClient,
  RegistrationStatus,
  ScoreStatus,
  ScoringType,
  TournamentFormat,
  TournamentStartType,
  TournamentStatus,
  TournamentVisibility,
  UserRole,
  WalletTransactionType,
} from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env') });

const connectionString = `${process.env.DATABASE_URL}`;
const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const TOURNAMENT_NAME = 'OpenClub Masters Invitational 2026';

// Deterministic PRNG for reproducible realistic golf scores
let seed = 20261127;
function rand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
function randInt(min: number, max: number) {
  return Math.floor(rand() * (max - min + 1)) + min;
}
function shuffle<T>(arr: T[]): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const FIRST_NAMES_MALE = [
  'Tunde', 'Chinedu', 'Emeka', 'Adebayo', 'Oluwaseun', 'Ibrahim', 'Musa', 'Segun',
  'Babajide', 'Femi', 'Kolawole', 'Nnamdi', 'Uche', 'Damilola', 'Sadiq', 'Yusuf',
  'Gbenga', 'Rotimi', 'Chukwuma', 'Obinna', 'Tobi', 'Kayode', 'Olamide', 'Babatunde',
  'James', 'Michael', 'David', 'Daniel', 'Liam', 'Noah', 'Oliver', 'William',
  'Henry', 'Lucas', 'Alexander', 'Sebastian', 'Jack', 'Owen', 'Samuel', 'Matthew',
];

const FIRST_NAMES_FEMALE = [
  'Adaeze', 'Ngozi', 'Funke', 'Bimbo', 'Chidinma', 'Zainab', 'Amina', 'Folake',
  'Kemi', 'Yemi', 'Ifeoma', 'Amaka', 'Tolu', 'Sade', 'Halima', 'Damilare',
  'Olivia', 'Emma', 'Charlotte', 'Amelia', 'Sophia', 'Isabella', 'Mia', 'Evelyn',
  'Harper', 'Grace', 'Chloe', 'Victoria', 'Hannah', 'Zoe',
];

const LAST_NAMES = [
  'Adeyemi', 'Okafor', 'Balogun', 'Nwosu', 'Akinola', 'Ogunleye', 'Eze', 'Bello',
  'Abubakar', 'Oladipo', 'Okonkwo', 'Fashola', 'Adeleke', 'Nwachukwu', 'Suleiman',
  'Danjuma', 'Williams', 'Anderson', 'Thompson', 'Robinson', 'Clark', 'Lewis',
  'Walker', 'Hall', 'Allen', 'Young', 'King', 'Wright', 'Scott', 'Green',
  'Baker', 'Adams', 'Nelson', 'Carter', 'Mitchell', 'Roberts', 'Turner', 'Phillips',
  'Campbell', 'Parker', 'Evans', 'Edwards', 'Collins', 'Stewart', 'Morris', 'Rogers',
];

const CITIES = ['Lagos', 'Abuja', 'Port Harcourt', 'Ibadan', 'Kano', 'Enugu', 'Calabar', 'Uyo'];
const STATES = ['Lagos', 'FCT', 'Rivers', 'Oyo', 'Kano', 'Enugu', 'Cross River', 'Akwa Ibom'];

function generateHandicap(index: number): number {
  // Realistic golf field handicap distribution across 216 players
  if (index < 20) {
    // Scratch / Pro / Elite Amateur (0.00 - 4.40)
    return Number((rand() * 4.4).toFixed(2));
  } else if (index < 75) {
    // Category 1 (4.50 - 11.40)
    return Number((4.5 + rand() * 6.9).toFixed(2));
  } else if (index < 140) {
    // Category 2 (11.50 - 18.40)
    return Number((11.5 + rand() * 6.9).toFixed(2));
  } else if (index < 185) {
    // Category 3 (18.50 - 26.40)
    return Number((18.5 + rand() * 7.9).toFixed(2));
  } else {
    // Category 4/5 (26.50 - 36.00)
    return Number((26.5 + rand() * 9.5).toFixed(2));
  }
}

function generateHoleScore(par: number, handicap: number): { strokes: number; putts: number } {
  // Expected over-par per hole roughly scales with handicap / 18
  const expectedOver = handicap / 18;
  const r = rand();

  let delta = 0;
  if (expectedOver < 0.25) {
    // Scratch / low handicap: ~18% birdie, ~62% par, ~17% bogey, ~3% double
    if (r < 0.02 && par >= 5) delta = -2;
    else if (r < 0.20) delta = -1;
    else if (r < 0.80) delta = 0;
    else if (r < 0.97) delta = 1;
    else delta = 2;
  } else if (expectedOver < 0.7) {
    // Cat 1: ~9% birdie, ~48% par, ~34% bogey, ~9% double
    if (r < 0.09) delta = -1;
    else if (r < 0.57) delta = 0;
    else if (r < 0.91) delta = 1;
    else delta = 2;
  } else if (expectedOver < 1.15) {
    // Cat 2: ~4% birdie, ~32% par, ~46% bogey, ~15% double, ~3% triple
    if (r < 0.04) delta = -1;
    else if (r < 0.36) delta = 0;
    else if (r < 0.82) delta = 1;
    else if (r < 0.97) delta = 2;
    else delta = 3;
  } else if (expectedOver < 1.55) {
    // Cat 3: ~2% birdie, ~20% par, ~46% bogey, ~25% double, ~7% triple
    if (r < 0.02) delta = -1;
    else if (r < 0.22) delta = 0;
    else if (r < 0.68) delta = 1;
    else if (r < 0.93) delta = 2;
    else delta = 3;
  } else {
    // Cat 4/5: ~12% par, ~38% bogey, ~34% double, ~16% triple
    if (r < 0.12) delta = 0;
    else if (r < 0.50) delta = 1;
    else if (r < 0.84) delta = 2;
    else delta = 3;
  }

  const strokes = Math.max(1, par + delta);
  const putts = Math.min(strokes - 1, Math.max(1, delta <= -1 ? 1 : delta === 0 ? (rand() < 0.7 ? 2 : 1) : (rand() < 0.65 ? 2 : 3)));
  return { strokes, putts };
}

async function main() {
  console.log('🏌️  Starting 4-Day Championship Simulation (200+ Players, Day 2 Cut)...\n');

  // 1. Find primary active Club & 18-hole Course
  const clubs = await prisma.club.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: 'asc' },
    take: 10,
  });
  if (clubs.length === 0) {
    throw new Error('No active Club found in the database. Run base seed first.');
  }
  const club = clubs[0];

  let course = await prisma.course.findFirst({
    where: { holesCount: 18 },
    include: { holes: { orderBy: { number: 'asc' } } },
  });
  if (!course) {
    course = await prisma.course.findFirst({
      include: { holes: { orderBy: { number: 'asc' } } },
    });
  }
  if (!course) {
    throw new Error('No Course found in the database. Create a course first.');
  }

  // Ensure the course has all 18 holes
  let holes = course.holes;
  if (holes.length < 18) {
    const standardPars = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 5, 3, 4, 4, 4, 3, 4, 5]; // Par 72
    const existingNums = new Set(holes.map((h) => h.number));
    for (let i = 1; i <= 18; i++) {
      if (!existingNums.has(i)) {
        await prisma.hole.create({
          data: {
            courseId: course.id,
            number: i,
            par: standardPars[i - 1],
            index: i,
            distance: standardPars[i - 1] === 3 ? 175 : standardPars[i - 1] === 5 ? 520 : 405,
          },
        });
      }
    }
    holes = await prisma.hole.findMany({
      where: { courseId: course.id },
      orderBy: { number: 'asc' },
    });
  }
  const coursePar = holes.reduce((sum, h) => sum + h.par, 0);
  console.log(`✅ Using Club: "${club.name}" & Course: "${course.name}" (${holes.length} holes, Par ${coursePar})`);

  // 2. Clean up any prior run of this exact simulated tournament
  const existingTournament = await prisma.tournament.findFirst({
    where: { clubId: club.id, name: TOURNAMENT_NAME },
  });
  if (existingTournament) {
    console.log(`🧹 Cleaning up existing "${TOURNAMENT_NAME}" (${existingTournament.id})...`);
    const existingGroups = await prisma.group.findMany({
      where: { tournamentId: existingTournament.id },
      select: { id: true },
    });
    const groupIds = existingGroups.map((g) => g.id);
    if (groupIds.length > 0) {
      await prisma.score.deleteMany({ where: { groupId: { in: groupIds } } });
      await prisma.groupPlayer.deleteMany({ where: { groupId: { in: groupIds } } });
      await prisma.group.deleteMany({ where: { id: { in: groupIds } } });
    }
    await prisma.registration.deleteMany({ where: { tournamentId: existingTournament.id } });
    await prisma.tournamentEmailLog.deleteMany({ where: { tournamentId: existingTournament.id } });
    await prisma.tournament.delete({ where: { id: existingTournament.id } });
  }

  // 3. Create the 4-Day Tournament (Day 1 = yesterday, Day 2 = today, Day 3 = tomorrow, Day 4 = +2 days)
  const now = new Date();
  const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1, 7, 0, 0));
  const endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 2, 18, 0, 0));
  const registrationOpenAt = new Date(startDate.getTime() - 30 * 24 * 60 * 60 * 1000);
  const registrationCloseAt = new Date(startDate.getTime() - 24 * 60 * 60 * 1000);

  const ENTRY_FEE = 50000;

  const tournament = await prisma.tournament.create({
    data: {
      name: TOURNAMENT_NAME,
      clubId: club.id,
      courseId: course.id,
      description:
        'Flagship 4-day 72-hole championship featuring over 200 amateur and professional golfers across all handicap divisions, with a 36-hole cut after Round 2.',
      venue: club.country || 'NG',
      location: club.state || 'Lagos',
      startDate,
      endDate,
      registrationOpenAt,
      registrationCloseAt,
      status: TournamentStatus.ONGOING,
      format: TournamentFormat.STROKE_PLAY,
      scoringType: ScoringType.BOTH,
      holes: 18,
      allowRegisteredPlayers: true,
      allowGuests: true,
      allowExternalPlayers: true,
      hasHandicapRestriction: false,
      playerTypes: ['MEMBER', 'EXTERNAL', 'GUEST'],
      genderRestriction: 'MIXED',
      enableCut: true,
      cutAfterRound: 2,
      cutLine: 100,
      maxPlayers: 210,
      maxPlayersPerGroup: 4,
      enableWaitlist: true,
      requiresPayment: true,
      entryFee: ENTRY_FEE,
      currency: 'NGN',
      isRefundable: false,
      divisions: ['Professional', 'Category 1', 'Category 2', 'Category 3', 'Category 4'],
      autoGrouping: true,
      startType: TournamentStartType.TEE_TIMES,
      teeStartTime: '07:00',
      teeIntervalMinutes: 10,
      publishImmediately: true,
      visibility: TournamentVisibility.PUBLIC,
      lockedGroupingsDays: [1, 2],
    },
  });

  console.log(`🏆 Created Tournament: "${tournament.name}" (ID: ${tournament.id})`);

  // 4. Create / Ensure 216 Players with diverse handicaps
  const TOTAL_PLAYERS = 216;
  const ACTIVE_COUNT = 204; // 51 four-balls exactly!
  const DQ_COUNT = 2;
  const WAITLIST_COUNT = 10;

  const hashedPassword = await bcrypt.hash('Player@2026!', 10);
  const existingSimUsers = await prisma.user.findMany({
    where: {
      email: { startsWith: 'masters26.player', endsWith: '@openclubos.sim' },
      deletedAt: null,
    },
    orderBy: { email: 'asc' },
  });

  const existingEmailSet = new Set(existingSimUsers.map((u) => u.email.toLowerCase()));
  const usersToCreate: any[] = [];

  for (let i = 1; i <= TOTAL_PLAYERS; i++) {
    const email = `masters26.player${String(i).padStart(3, '0')}@openclubos.sim`;
    if (existingEmailSet.has(email)) continue;

    const isFemale = i % 4 === 0;
    const firstName = isFemale
      ? FIRST_NAMES_FEMALE[i % FIRST_NAMES_FEMALE.length]
      : FIRST_NAMES_MALE[i % FIRST_NAMES_MALE.length];
    const lastName = LAST_NAMES[(i * 7 + 3) % LAST_NAMES.length];
    const cityIdx = i % CITIES.length;
    const birthYear = 1962 + (i % 42);
    const dob = `${birthYear}-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 27) + 1).padStart(2, '0')}`;

    usersToCreate.push({
      email,
      password: hashedPassword,
      firstName,
      lastName,
      role: UserRole.PLAYER,
      status: MemberStatus.ACTIVE,
      handicap: generateHandicap(i - 1),
      gender: isFemale ? Gender.FEMALE : Gender.MALE,
      dob,
      city: CITIES[cityIdx],
      state: STATES[cityIdx],
      phone: `+23480${String(10000000 + i * 137).slice(0, 8)}`,
      emailVerified: true,
      clubId: club.id,
    });
  }

  if (usersToCreate.length > 0) {
    await prisma.user.createMany({ data: usersToCreate, skipDuplicates: true });
    console.log(`👥 Created ${usersToCreate.length} simulated player accounts`);
  }

  const simUsers = await prisma.user.findMany({
    where: {
      email: { startsWith: 'masters26.player', endsWith: '@openclubos.sim' },
      deletedAt: null,
    },
    orderBy: { email: 'asc' },
    take: TOTAL_PLAYERS,
  });

  console.log(`👥 Loaded ${simUsers.length} players for tournament registration`);

  // 5. Register all 216 players (204 APPROVED+PAID, 2 DISQUALIFIED, 10 WAITLISTED)
  const activeUsers = simUsers.slice(0, ACTIVE_COUNT);
  const dqUsers = simUsers.slice(ACTIVE_COUNT, ACTIVE_COUNT + DQ_COUNT);
  const waitlistUsers = simUsers.slice(ACTIVE_COUNT + DQ_COUNT, ACTIVE_COUNT + DQ_COUNT + WAITLIST_COUNT);

  const penaltyIndices = new Map<number, number>([
    [14, 1],
    [47, 2],
    [118, 2],
  ]);

  const regPayload: any[] = [];
  activeUsers.forEach((u, idx) => {
    regPayload.push({
      userId: u.id,
      tournamentId: tournament.id,
      status: RegistrationStatus.APPROVED,
      paymentStatus: PaymentStatus.PAID,
      playerType: idx % 5 === 0 ? 'EXTERNAL' : 'MEMBER',
      paymentReference: `PAY-OCM26-${String(idx + 1).padStart(4, '0')}`,
      extraStrokes: penaltyIndices.get(idx) ?? 0,
      madeCut: null,
    });
  });

  dqUsers.forEach((u, idx) => {
    regPayload.push({
      userId: u.id,
      tournamentId: tournament.id,
      status: RegistrationStatus.DISQUALIFIED,
      paymentStatus: PaymentStatus.PAID,
      playerType: 'MEMBER',
      paymentReference: `PAY-OCM26-DQ${idx + 1}`,
      extraStrokes: 0,
      madeCut: false,
    });
  });

  waitlistUsers.forEach((u) => {
    regPayload.push({
      userId: u.id,
      tournamentId: tournament.id,
      status: RegistrationStatus.WAITLISTED,
      paymentStatus: PaymentStatus.UNPAID,
      playerType: 'EXTERNAL',
      extraStrokes: 0,
      madeCut: null,
    });
  });

  await prisma.registration.createMany({ data: regPayload, skipDuplicates: true });

  const allRegistrations = await prisma.registration.findMany({
    where: { tournamentId: tournament.id },
    include: { user: true },
  });

  const activeRegs = allRegistrations.filter((r) => r.status === RegistrationStatus.APPROVED);
  const dqRegs = allRegistrations.filter((r) => r.status === RegistrationStatus.DISQUALIFIED);
  console.log(
    `📝 Registered ${activeRegs.length} APPROVED+PAID, ${dqRegs.length} DISQUALIFIED, and ${waitlistUsers.length} WAITLISTED players`,
  );

  // 6. Create Day 1 & Day 2 Groupings (51 four-balls each day, staggered 10 mins from 07:00)
  const createDayGroupings = async (day: number, regsList: typeof activeRegs) => {
    const dayDate = new Date(startDate.getTime() + (day - 1) * 24 * 60 * 60 * 1000);
    const ordered = day === 1 ? [...regsList].sort((a, b) => (a.user.handicap || 0) - (b.user.handicap || 0)) : shuffle(regsList);

    const groupsCreated: Array<{ groupId: string; name: string; startTime: Date; regs: typeof activeRegs }> = [];
    const groupPlayersBatch: Array<{ groupId: string; registrationId: string }> = [];

    const numFlights = Math.ceil(ordered.length / 4);
    for (let f = 0; f < numFlights; f++) {
      const flightRegs = ordered.slice(f * 4, (f + 1) * 4);
      const teeTime = new Date(dayDate.getTime() + f * 10 * 60 * 1000);
      const groupName = `Flight ${f + 1}`;

      const grp = await prisma.group.create({
        data: {
          tournamentId: tournament.id,
          day,
          name: groupName,
          startTime: teeTime,
        },
      });

      flightRegs.forEach((r) => {
        groupPlayersBatch.push({ groupId: grp.id, registrationId: r.id });
      });

      groupsCreated.push({ groupId: grp.id, name: groupName, startTime: teeTime, regs: flightRegs });
    }

    await prisma.groupPlayer.createMany({ data: groupPlayersBatch, skipDuplicates: true });
    console.log(`🚩 Day ${day}: Created ${groupsCreated.length} four-ball flights (${groupPlayersBatch.length} player assignments)`);
    return groupsCreated;
  };

  const day1Groups = await createDayGroupings(1, activeRegs);
  const day2Groups = await createDayGroupings(2, activeRegs);

  // 7. Generate Realistic Hole-by-Hole Scores for Day 1 & Day 2
  const scoresBatch: Array<{
    userId: string;
    holeId: string;
    groupId: string;
    strokes: number;
    putts: number;
    status: ScoreStatus;
    recordedAt: Date;
    confirmedAt: Date;
  }> = [];

  const grossTotals = new Map<string, number>();

  for (const [dayIdx, dayGroups] of [day1Groups, day2Groups].entries()) {
    const dayNum = dayIdx + 1;
    for (const grp of dayGroups) {
      for (const reg of grp.regs) {
        const hcp = reg.user.handicap || 0;
        let roundTotal = 0;
        for (const hole of holes) {
          const { strokes, putts } = generateHoleScore(hole.par, hcp);
          roundTotal += strokes;
          const recordedAt = new Date(grp.startTime.getTime() + hole.number * 12 * 60 * 1000);
          scoresBatch.push({
            userId: reg.userId,
            holeId: hole.id,
            groupId: grp.groupId,
            strokes,
            putts,
            status: ScoreStatus.CONFIRMED,
            recordedAt,
            confirmedAt: recordedAt,
          });
        }
        grossTotals.set(reg.id, (grossTotals.get(reg.id) || 0) + roundTotal + (dayNum === 2 ? reg.extraStrokes : 0));
      }
    }
  }

  // Also add partial Day 1 scores for the 2 DQ players (attached to Flight 51 on Day 1)
  const lastDay1Group = day1Groups[day1Groups.length - 1];
  for (const dqReg of dqRegs) {
    for (const hole of holes.slice(0, 9)) {
      const { strokes, putts } = generateHoleScore(hole.par, dqReg.user.handicap || 12);
      scoresBatch.push({
        userId: dqReg.userId,
        holeId: hole.id,
        groupId: lastDay1Group.groupId,
        strokes,
        putts,
        status: ScoreStatus.CONFIRMED,
        recordedAt: lastDay1Group.startTime,
        confirmedAt: lastDay1Group.startTime,
      });
    }
  }

  // Insert scores in chunks of 1000 for speed
  for (let i = 0; i < scoresBatch.length; i += 1000) {
    await prisma.score.createMany({
      data: scoresBatch.slice(i, i + 1000),
      skipDuplicates: true,
    });
  }
  console.log(`⛳ Inserted ${scoresBatch.length} hole-by-hole scores across Day 1 & Day 2`);

  // 8. Apply Day 2 Cut (Top 100 + ties advance -> madeCut: true, rest -> madeCut: false)
  const rankedActive = [...activeRegs].sort((a, b) => {
    const scoreA = grossTotals.get(a.id) ?? 999;
    const scoreB = grossTotals.get(b.id) ?? 999;
    return scoreA - scoreB;
  });

  const cutThresholdScore = grossTotals.get(rankedActive[Math.min(99, rankedActive.length - 1)].id) ?? 160;
  const madeCutIds: string[] = [];
  const missedCutIds: string[] = [];

  for (const reg of rankedActive) {
    const score = grossTotals.get(reg.id) ?? 999;
    if (score <= cutThresholdScore) {
      madeCutIds.push(reg.id);
    } else {
      missedCutIds.push(reg.id);
    }
  }

  await prisma.registration.updateMany({
    where: { id: { in: madeCutIds } },
    data: { madeCut: true },
  });
  await prisma.registration.updateMany({
    where: { id: { in: missedCutIds } },
    data: { madeCut: false },
  });

  const leaderReg = rankedActive[0];
  const leaderGross = grossTotals.get(leaderReg.id) ?? 0;
  console.log(
    `✂️  Applied Round 2 Cut (threshold: ${cutThresholdScore} gross): ${madeCutIds.length} Made Cut, ${missedCutIds.length} Missed Cut. Leader: ${leaderReg.user.firstName} ${leaderReg.user.lastName} (${leaderGross}, ${leaderGross - coursePar * 2 >= 0 ? '+' : ''}${leaderGross - coursePar * 2})`,
  );

  // 9. Update Club Wallet & Record Entry Fee Transactions
  let wallet = await prisma.clubWallet.findUnique({ where: { clubId: club.id } });
  if (!wallet) {
    wallet = await prisma.clubWallet.create({
      data: { clubId: club.id, currency: 'NGN', balance: 0, lockedBalance: 0, totalWithdrawn: 0 },
    });
  }

  let runningBalance = wallet.balance;
  const walletTxBatch: any[] = [];
  for (const reg of activeRegs) {
    const before = runningBalance;
    runningBalance += ENTRY_FEE;
    walletTxBatch.push({
      walletId: wallet.id,
      type: WalletTransactionType.REGISTRATION_CREDIT,
      amount: ENTRY_FEE,
      balanceBefore: before,
      balanceAfter: runningBalance,
      reference: reg.paymentReference,
      description: `Tournament Entry Fee — ${TOURNAMENT_NAME} (${reg.user.firstName} ${reg.user.lastName})`,
      metadata: { tournamentId: tournament.id, registrationId: reg.id, userId: reg.userId },
    });
  }

  await prisma.walletTransaction.createMany({ data: walletTxBatch });
  await prisma.clubWallet.update({
    where: { id: wallet.id },
    data: { balance: runningBalance },
  });
  console.log(`💰 Credited ₦${(activeRegs.length * ENTRY_FEE).toLocaleString()} (${activeRegs.length} paid entries) to "${club.name}" wallet`);

  // 10. Create Email Logs & Flight Grouping Notifications
  await prisma.tournamentEmailLog.createMany({
    data: [
      { tournamentId: tournament.id, emailType: 'STARTED', recipientCount: activeRegs.length },
      { tournamentId: tournament.id, emailType: 'TEE_TIME_DAY_1', recipientCount: activeRegs.length },
      { tournamentId: tournament.id, emailType: 'TEE_TIME_DAY_2', recipientCount: activeRegs.length },
    ],
  });

  // Create Flight Grouping notifications for the first 40 players + any existing admin users
  const notifBatch: any[] = [];
  for (const grp of day2Groups.slice(0, 10)) {
    const teeLabel = grp.startTime.toISOString().slice(11, 16);
    for (const reg of grp.regs) {
      const partners = grp.regs
        .filter((p) => p.id !== reg.id)
        .map((p) => `${p.user.firstName} ${p.user.lastName}`);
      notifBatch.push({
        userId: reg.userId,
        title: `Day 2 Flight Grouping — ${grp.name}`,
        body: `You are grouped in ${grp.name} at ${teeLabel} for ${TOURNAMENT_NAME} with ${partners.join(', ')}.`,
        type: NotificationType.TOURNAMENT_UPDATE,
        data: {
          type: 'FLIGHT_GROUPING',
          tournamentId: tournament.id,
          tournamentName: TOURNAMENT_NAME,
          flightName: grp.name,
          day: 2,
          teeTime: teeLabel,
          partners,
        },
      });
    }
  }

  const adminUsers = await prisma.user.findMany({
    where: { role: { in: [UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN] }, deletedAt: null },
    select: { id: true },
    take: 5,
  });
  for (const admin of adminUsers) {
    notifBatch.push({
      userId: admin.id,
      title: `Round 2 Cut Completed — ${TOURNAMENT_NAME}`,
      body: `All ${activeRegs.length} players completed 36 holes. ${madeCutIds.length} players made the cut (≤ ${cutThresholdScore}) and ${missedCutIds.length} missed the cut.`,
      type: NotificationType.TOURNAMENT_UPDATE,
      data: { tournamentId: tournament.id, madeCut: madeCutIds.length, missedCut: missedCutIds.length },
    });
  }

  if (notifBatch.length > 0) {
    await prisma.notification.createMany({ data: notifBatch });
  }
  console.log(`🔔 Created ${notifBatch.length} flight & cut notifications + 3 tournament email logs`);

  console.log('\n🎉 SIMULATION COMPLETE!');
  console.log(`   Tournament ID:    ${tournament.id}`);
  console.log(`   Tournament Name:  ${tournament.name}`);
  console.log(`   Club:             ${club.name}`);
  console.log(`   Course:           ${course.name} (Par ${coursePar})`);
  console.log(`   Super Admin URL:  /super-admin/tournaments/${tournament.id}`);
  console.log(`   Leaderboard URL:  /super-admin/leaderboard/${tournament.id}`);
  console.log(`   TV Mode URL:      /tv/leaderboard/${tournament.id}`);
}

main()
  .catch((err) => {
    console.error('❌ Simulation failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
