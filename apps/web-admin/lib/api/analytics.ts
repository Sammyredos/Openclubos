import { getAuthToken, handleAuthFailure } from './auth';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

export interface AnalyticsKPIs {
  totalTournaments: number;
  tournamentsGrowth: string;
  totalPlayers: number;
  playersGrowth: string;
  totalRegistrations: number;
  registrationsGrowth: string;
  totalRevenue: number;
  revenueGrowth: string;
}

export interface AnalyticsEngagement {
  avgRegistrationsPerTournament: number;
  playerRetentionRate: number;
  repeatPlayers: number;
  avgRating?: string | number;
  supportTickets?: number;
  emailOpenRate?: number;
  [key: string]: any;
}

export interface AnalyticsPlatformFinance {
  grossEntryFees: number;
  platformCommission: number;
  takeRate: number;
  subscriptionMrr: number;
  activeSubscriptionsCount: number;
  organizerPlansCount: number;
  playerPlansCount: number;
  pendingPayoutsAmount: number;
  pendingPayoutsCount: number;
  pendingPayoutsClubsCount: number;
}

export interface AnalyticsRevenueSplitPoint {
  label: string;
  gmv: number;
  commission: number;
  mrr: number;
}

export interface AnalyticsPaymentFunnel {
  registered: number;
  approved: number;
  paid: number;
  unpaid: number;
  unpaidApprovedCount: number;
  unpaidValue: number;
  refunded: number;
  refundedValue: number;
  waitlisted: number;
  disqualified: number;
  conversionRate: number;
  approvedToPaidLeakPct: number;
}

export interface AnalyticsTopOrganizer {
  id: string;
  name: string;
  logo: string | null;
  tournamentsCount: number;
  totalRegistrations: number;
  totalRevenue: number;
  avgFillRate: number;
  lastEventDaysAgo: number;
  lastEventLabel: string;
  health: 'HEALTHY' | 'AT_RISK' | 'INACTIVE';
}

export interface AnalyticsFillRateEvent {
  id: string;
  name: string;
  shortName: string;
  fillRate: number;
  waitlistCount: number;
  registered: number;
  maxPlayers: number;
}

export interface AnalyticsOperationsHealth {
  avgFillRate: number;
  waitlistedTotal: number;
  cancelledTournaments: number;
  cancellationRate: number;
  withdrawalRate: number;
  noShowRate: number;
  disqualificationRate: number;
  openPlayerReports: number;
  totalPlayerReports: number;
  avgResolveDays: number;
}

export interface AnalyticsHandicapBucket {
  label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface AnalyticsFormatItem {
  format: string;
  label: string;
  tournaments: number;
  registrations: number;
  teeTimeTurnout: number;
  shotgunTurnout: number;
  teeTimeRevenue: number;
  shotgunRevenue: number;
}

export interface AnalyticsLiveScoring {
  adoptionRate: number;
  liveRounds: number;
  manualRounds: number;
}

export interface AnalyticsSafetyPoint {
  label: string;
  cancelledEvents: number;
  withdrawals: number;
  noShows: number;
  openReports: number;
}

export interface AnalyticsFlaggedEvent {
  id: string;
  name: string;
  detail: string;
  severity: 'HIGH' | 'MEDIUM';
}

export interface AnalyticsOverviewResponse {
  period?: {
    startDate: string;
    endDate: string;
    days: number;
  };
  kpis: AnalyticsKPIs;
  engagement: AnalyticsEngagement;
  platformFinance?: AnalyticsPlatformFinance;
  revenueSplitSeries?: AnalyticsRevenueSplitPoint[];
  paymentFunnel?: AnalyticsPaymentFunnel;
  topOrganizers?: AnalyticsTopOrganizer[];
  fillRateEvents?: AnalyticsFillRateEvent[];
  fullEventsWithWaitlistCount?: number;
  operationsHealth?: AnalyticsOperationsHealth;
  handicapDistribution?: AnalyticsHandicapBucket[];
  formatBreakdown?: AnalyticsFormatItem[];
  formatTeePopularity?: AnalyticsFormatItem[];
  liveScoring?: AnalyticsLiveScoring;
  safetySeries?: AnalyticsSafetyPoint[];
  flaggedEvents?: AnalyticsFlaggedEvent[];
  filterOptions: {
    tournaments: { id: string; name: string }[];
    clubs: { id: string; name: string }[];
  };
  registrationsOverTime: any[];
  registrationsBySource: {
    sources: any[];
    total?: number;
    [key: string]: any;
  };
  demographics: {
    gender: any[];
    ageGroups: any[];
  };
  topTournaments: any[];
  revenueTrends?: any[];
  revenueOverview?: any;
  [key: string]: any;
}

export async function getSuperAdminAnalytics(params?: {
  dateRange?: string;
  startDate?: string;
  endDate?: string;
  clubId?: string;
  format?: string;
  frequency?: string;
}): Promise<AnalyticsOverviewResponse> {
  const searchParams = new URLSearchParams();
  if (params?.dateRange) searchParams.set('dateRange', params.dateRange);
  if (params?.startDate) searchParams.set('startDate', params.startDate);
  if (params?.endDate) searchParams.set('endDate', params.endDate);
  if (params?.clubId) searchParams.set('clubId', params.clubId);
  if (params?.format) searchParams.set('format', params.format);
  if (params?.frequency) searchParams.set('frequency', params.frequency);

  const qs = searchParams.toString();
  const token = getAuthToken();
  const res = await fetch(
    `${API_BASE}/super-admin/dashboard/analytics-overview${qs ? `?${qs}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    },
  );

  if (!res.ok) {
    await handleAuthFailure(res);
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || 'Failed to load analytics data');
  }

  return res.json();
}

export interface OrganizerAnalyticsOverviewResponse {
  club: { id: string; name: string; logo: string | null } | null;
  dateRange: string;
  kpis: {
    totalTournaments: number;
    tournamentsGrowth: string;
    totalRegistrations: number;
    registrationsGrowth: string;
    grossEntryRevenue: number;
    revenueGrowth: string;
    netClubEarnings: number;
    platformFeeAmount: number;
    takeRatePct: number;
    repeatPlayerRate: number;
    repeatPlayersCount: number;
    totalUniquePlayers: number;
    pendingPayoutsAmount: number;
    pendingPayoutsCount: number;
    completedPayoutsAmount: number;
    avgFillRate: number;
    waitlistedTotal: number;
    liveScoringAdoption: number;
    dropOffRate: number;
    dropOffCount: number;
  };
  revenueSeries: Array<{
    label: string;
    gross: number;
    net: number;
    registrations: number;
  }>;
  paymentFunnel: AnalyticsPaymentFunnel;
  topTournaments: Array<{
    id: string;
    name: string;
    shortName: string;
    status: string;
    startDate: string;
    registrationsCount: number;
    paidCount: number;
    revenue: number;
    fillRate: number;
    waitlistCount: number;
    maxPlayers: number;
    registered: number;
  }>;
  fillRateEvents: Array<{
    id: string;
    name: string;
    shortName: string;
    fillRate: number;
    waitlistCount: number;
    registered: number;
    maxPlayers: number;
  }>;
  fullEventsWithWaitlistCount: number;
  handicapDistribution: AnalyticsHandicapBucket[];
  playerTypeMix: Array<{ label: string; count: number; color: string }>;
  formatTeePopularity: AnalyticsFormatItem[];
  liveScoring: {
    adoptionRate: number;
    liveRounds: number;
    manualRounds: number;
    totalScoresCount: number;
    confirmedScoresCount: number;
  };
  healthSummary: {
    unpaidApprovedCount: number;
    penaltiesCount: number;
    disqualifiedCount: number;
    cutEliminationRate: number;
    cutMissedCount: number;
    cutEvaluatedCount: number;
    refundedCount: number;
  };
  flaggedEvents: Array<{
    id: string;
    name: string;
    status: string;
    dqCount: number;
    unpaidCount: number;
    penaltiesCount: number;
    issueCount: number;
  }>;
}

export async function getOrganizerAnalytics(params?: {
  dateRange?: string;
  startDate?: string;
  endDate?: string;
  format?: string;
}): Promise<OrganizerAnalyticsOverviewResponse> {
  const searchParams = new URLSearchParams();
  if (params?.dateRange) searchParams.set('dateRange', params.dateRange);
  if (params?.startDate) searchParams.set('startDate', params.startDate);
  if (params?.endDate) searchParams.set('endDate', params.endDate);
  if (params?.format) searchParams.set('format', params.format);

  const qs = searchParams.toString();
  const token = getAuthToken();
  const res = await fetch(
    `${API_BASE}/organizer/analytics/overview${qs ? `?${qs}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    },
  );

  if (!res.ok) {
    await handleAuthFailure(res);
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || 'Failed to load organizer analytics data');
  }

  return res.json();
}
