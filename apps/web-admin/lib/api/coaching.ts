const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

async function coachingFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    const error = new Error(
      Array.isArray(err?.message)
        ? err.message[0]
        : err?.message || `Request failed (${res.status})`,
    );
    if (err?.code === "SCHEDULE_CONFLICT") {
      (error as any).conflict = err;
    }
    throw error;
  }
  return res.json();
}

export interface CoachingClubItem {
  id: string;
  name: string;
  city?: string | null;
  state?: string | null;
  location: string;
  logo?: string | null;
  verifiedProsCount: number;
  bookableProsCount: number;
}

export interface CoachingProSummary {
  id: string;
  name: string;
  firstName?: string | null;
  lastName?: string | null;
  profilePhoto?: string | null;
  proTourId?: string | null;
  proBio?: string | null;
  proSpecialties: string[];
  proExperienceYears?: number | null;
  isFeaturedPro?: boolean;
  isYearlyPro?: boolean;
  proPlanType?: string | null;
  clubName: string;
  clubLogo?: string | null;
  servicesCount: number;
  startingPrice: number | null;
  currency: string;
  completedLessonsCount: number;
}

export interface CoachingServiceItem {
  id: string;
  proId: string;
  clubId: string;
  title: string;
  description?: string | null;
  category: string;
  durationMinutes: number;
  bufferMinutes?: number;
  maxPlayers?: number;
  sessionCount?: number;
  packValidityDays?: number | null;
  price: number;
  currency: string;
  paymentMode?: "ADVANCE" | "ONSITE";
  isActive: boolean;
}

export interface CoachingSlot {
  startIso: string;
  endIso: string;
  label: string;
  available: boolean;
  spotsLeft?: number;
  maxPlayers?: number;
}

export interface CoachingPackItem {
  id: string;
  serviceId: string;
  proId: string;
  playerId: string;
  clubId: string;
  totalSessions: number;
  usedSessions: number;
  remainingSessions: number;
  expiresAt?: string | null;
  isExpired: boolean;
  service: { id: string; title: string; category?: string; durationMinutes: number; price: number; currency: string };
  pro: { id: string; firstName?: string | null; lastName?: string | null; profilePhoto?: string | null };
  club: { id: string; name: string; logo?: string | null };
}

export interface CoachingBookingItem {
  id: string;
  bookingCode: string;
  serviceId: string;
  proId: string;
  playerId: string;
  clubId: string;
  scheduledStart: string;
  scheduledEnd: string;
  durationMinutes: number;
  grossAmount: number;
  platformFeePercent: number;
  platformFeeAmount: number;
  totalPaidAmount: number;
  proNetAmount: number;
  currency: string;
  paymentMode?: "ADVANCE" | "ONSITE";
  paymentStatus: "PENDING" | "PAID" | "REFUNDED";
  paymentReference?: string | null;
  paidAt?: string | null;
  status: "PENDING_PAYMENT" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
  rescheduleCount: number;
  canReschedule?: boolean;
  isTeaching?: boolean;
  rescheduleCutoffHours?: number;
  proposedStart?: string | null;
  proposedEnd?: string | null;
  proposedAt?: string | null;
  hasPendingProposal?: boolean;
  canDispute?: boolean;
  coachNotes?: string | null;
  completedAt?: string | null;
  disputedAt?: string | null;
  disputeReason?: string | null;
  cancelReason?: string | null;
  cancelledBy?: string | null;
  packId?: string | null;
  review?: { id: string; rating: number; comment?: string | null; createdAt: string } | null;
  pack?: { id: string; totalSessions: number; usedSessions: number; expiresAt?: string | null } | null;
  service: { id: string; title: string; durationMinutes: number; category?: string; sessionCount?: number; maxPlayers?: number };
  club: { id: string; name: string; logo?: string | null };
  pro: { id: string; firstName?: string | null; lastName?: string | null; profilePhoto?: string | null };
  player?: { id: string; firstName?: string | null; lastName?: string | null; email?: string; profilePhoto?: string | null; handicap?: number };
}

export const coachingApi = {
  listClubs: (search?: string) =>
    coachingFetch<CoachingClubItem[]>(
      `/coaching/clubs${search ? `?search=${encodeURIComponent(search)}` : ""}`,
    ),

  listClubPros: (clubId: string, specialty?: string) =>
    coachingFetch<{ club: { id: string; name: string; city?: string; state?: string; logo?: string | null }; pros: CoachingProSummary[] }>(
      `/coaching/clubs/${clubId}/pros${specialty && specialty !== "All" ? `?specialty=${encodeURIComponent(specialty)}` : ""}`,
    ),

  getProProfile: (proId: string) =>
    coachingFetch<any>(`/coaching/pros/${proId}`),

  getAvailableSlots: (proId: string, serviceId: string, date: string) =>
    coachingFetch<{ date: string; durationMinutes: number; slots: CoachingSlot[] }>(
      `/coaching/pros/${proId}/slots?serviceId=${encodeURIComponent(serviceId)}&date=${encodeURIComponent(date)}`,
    ),

  createBooking: (
    payload: {
      serviceId: string;
      scheduledStart: string;
      notes?: string;
      packId?: string;
      callbackUrl?: string;
    },
    token?: string | null,
  ) =>
    coachingFetch<{
      booking: CoachingBookingItem;
      paymentReference: string;
      paystackAuthorizationUrl: string | null;
      redeemedFromPack?: boolean;
    }>(
      `/coaching/bookings`,
      { method: "POST", body: JSON.stringify(payload) },
      token,
    ),

  verifyBookingPayment: (
    bookingId: string,
    paymentReference?: string,
    token?: string | null,
  ) =>
    coachingFetch<CoachingBookingItem>(
      `/coaching/bookings/${bookingId}/verify-payment`,
      { method: "POST", body: JSON.stringify({ paymentReference }) },
      token,
    ),

  getMyBookings: (token?: string | null) =>
    coachingFetch<CoachingBookingItem[]>(`/coaching/bookings/me`, {}, token),

  getUnavailableDates: (proId: string, days = 30) =>
    coachingFetch<{ unavailableDates: string[] }>(
      `/coaching/pros/${proId}/unavailable-dates?days=${days}`,
    ),

  rescheduleBooking: (
    bookingId: string,
    scheduledStart: string,
    token?: string | null,
  ) =>
    coachingFetch<CoachingBookingItem>(
      `/coaching/bookings/${bookingId}/reschedule`,
      { method: "PATCH", body: JSON.stringify({ scheduledStart }) },
      token,
    ),

  respondToReschedule: (bookingId: string, accept: boolean, token?: string | null) =>
    coachingFetch<CoachingBookingItem>(
      `/coaching/bookings/${bookingId}/reschedule/respond`,
      { method: "POST", body: JSON.stringify({ accept }) },
      token,
    ),

  cancelBooking: (bookingId: string, reason?: string, token?: string | null) =>
    coachingFetch<CoachingBookingItem>(
      `/coaching/bookings/${bookingId}/cancel`,
      { method: "PATCH", body: JSON.stringify({ reason }) },
      token,
    ),

  submitReview: (
    bookingId: string,
    payload: { rating: number; comment?: string },
    token?: string | null,
  ) =>
    coachingFetch<any>(
      `/coaching/bookings/${bookingId}/review`,
      { method: "POST", body: JSON.stringify(payload) },
      token,
    ),

  disputeBooking: (bookingId: string, reason: string, token?: string | null) =>
    coachingFetch<CoachingBookingItem>(
      `/coaching/bookings/${bookingId}/dispute`,
      { method: "POST", body: JSON.stringify({ reason }) },
      token,
    ),

  getMyPacks: (token?: string | null) =>
    coachingFetch<CoachingPackItem[]>(`/coaching/packs/me`, {}, token),

  markBookingNoShow: (bookingId: string, reason?: string, token?: string | null) =>
    coachingFetch<CoachingBookingItem>(
      `/coaching/pro/bookings/${bookingId}/no-show`,
      { method: "PATCH", body: JSON.stringify({ reason }) },
      token,
    ),

  saveCoachNotes: (bookingId: string, coachNotes: string, token?: string | null) =>
    coachingFetch<CoachingBookingItem>(
      `/coaching/pro/bookings/${bookingId}/notes`,
      { method: "PATCH", body: JSON.stringify({ coachNotes }) },
      token,
    ),

  // Verified Pro Studio
  getProDashboard: (token?: string | null) =>
    coachingFetch<any>(`/coaching/pro/dashboard`, {}, token),

  updateOwnProProfile: (
    payload: {
      proBio?: string;
      proSpecialties?: string[];
    },
    token?: string | null,
  ) =>
    coachingFetch<{
      id: string;
      proBio: string | null;
      proSpecialties: string[];
    }>(
      `/coaching/pro/profile`,
      { method: "PATCH", body: JSON.stringify(payload) },
      token,
    ),

  listProStudents: (search?: string, token?: string | null) =>
    coachingFetch<
      Array<{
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
        source: "PREVIOUS_STUDENT" | "CLUB_MEMBER";
      }>
    >(
      `/coaching/pro/students${search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : ""}`,
      {},
      token,
    ),

  bookOnBehalfOfPlayer: (
    payload: {
      serviceId: string;
      scheduledStart: string;
      playerId?: string;
      newPlayer?: {
        firstName: string;
        lastName: string;
        email: string;
        phone?: string;
        gender?: "MALE" | "FEMALE";
        homeClub?: string;
      };
      notes?: string;
    },
    token?: string | null,
  ) =>
    coachingFetch<{
      booking: CoachingBookingItem;
      paymentReference: string;
      paystackAuthorizationUrl: string | null;
      redeemedFromPack?: boolean;
      emailNotified?: boolean;
    }>(
      `/coaching/pro/bookings/on-behalf`,
      { method: "POST", body: JSON.stringify(payload) },
      token,
    ),

  createService: (
    payload: {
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
      paymentMode?: "ADVANCE" | "ONSITE";
    },
    token?: string | null,
  ) =>
    coachingFetch<CoachingServiceItem>(
      `/coaching/pro/services`,
      { method: "POST", body: JSON.stringify(payload) },
      token,
    ),

  updateService: (
    serviceId: string,
    payload: Partial<{
      title: string;
      description: string;
      category: string;
      durationMinutes: number;
      bufferMinutes: number;
      maxPlayers: number;
      sessionCount: number;
      packValidityDays: number | null;
      price: number;
      paymentMode: "ADVANCE" | "ONSITE";
      isActive: boolean;
    }>,
    token?: string | null,
  ) =>
    coachingFetch<CoachingServiceItem>(
      `/coaching/pro/services/${serviceId}`,
      { method: "PATCH", body: JSON.stringify(payload) },
      token,
    ),

  subscribeProPlan: (
    planType: "MONTHLY" | "MID_YEARLY" | "YEARLY",
    token?: string | null,
  ) =>
    coachingFetch<{
      id: string;
      proPlanType: "MONTHLY" | "MID_YEARLY" | "YEARLY";
      proPlanPaidAt: string;
      proPlanExpiresAt: string | null;
      proPlanAmount: number;
      hasActivePlan: boolean;
      currency: string;
    }>(
      `/coaching/pro/plan`,
      { method: "POST", body: JSON.stringify({ planType }) },
      token,
    ),

  initializeProPlanPayment: (
    planType: "MONTHLY" | "MID_YEARLY" | "YEARLY",
    token?: string | null,
  ) =>
    coachingFetch<{
      payment: any;
      paymentReference: string;
      paystackAuthorizationUrl: string | null;
      mode: "PAYSTACK" | "SANDBOX";
      amount: number;
      planType: "MONTHLY" | "MID_YEARLY" | "YEARLY";
      currency: string;
    }>(
      `/coaching/pro/plan/initialize`,
      { method: "POST", body: JSON.stringify({ planType }) },
      token,
    ),

  verifyProPlanPayment: (paymentReference: string, token?: string | null) =>
    coachingFetch<{
      alreadyPaid: boolean;
      payment: any;
      pro?: any;
      hasActivePlan: boolean;
      currency?: string;
    }>(
      `/coaching/pro/plan/verify`,
      { method: "POST", body: JSON.stringify({ paymentReference }) },
      token,
    ),

  upsertAvailability: (
    slots: Array<{ dayOfWeek: number; startTime: string; endTime: string; isActive: boolean }>,
    token?: string | null,
  ) =>
    coachingFetch<any>(
      `/coaching/pro/availability`,
      { method: "PUT", body: JSON.stringify({ slots }) },
      token,
    ),

  createBlockedSlot: (
    payload: {
      startDate: string;
      endDate?: string;
      fullDay?: boolean;
      startTime?: string;
      endTime?: string;
      reason?: string;
    },
    token?: string | null,
  ) =>
    coachingFetch<any>(
      `/coaching/pro/blocked-slots`,
      { method: "POST", body: JSON.stringify(payload) },
      token,
    ),

  deleteBlockedSlot: (slotId: string, token?: string | null) =>
    coachingFetch<any>(
      `/coaching/pro/blocked-slots/${slotId}`,
      { method: "DELETE" },
      token,
    ),

  markBookingCompleted: (bookingId: string, token?: string | null) =>
    coachingFetch<any>(
      `/coaching/pro/bookings/${bookingId}/complete`,
      { method: "PATCH" },
      token,
    ),

  getProPayouts: (token?: string | null) =>
    coachingFetch<any>(`/coaching/pro/payouts`, {}, token),

  requestProPayout: (
    payload: {
      amount: number;
      bankName: string;
      accountNumber: string;
      accountName: string;
      countryCode?: string;
      routingCode?: string;
      idempotencyKey?: string;
    },
    token?: string | null,
  ) =>
    coachingFetch<any>(
      `/coaching/pro/payouts`,
      { method: "POST", body: JSON.stringify(payload) },
      token,
    ),

  getNigerianBanks: (token?: string | null, country = "NG") =>
    coachingFetch<Array<{ name: string; code: string; slug?: string }>>(
      `/withdrawals/banks${country ? `?country=${encodeURIComponent(country)}` : ""}`,
      {},
      token,
    ),

  resolveBankAccount: (
    payload: { bankCode: string; accountNumber: string },
    token?: string | null,
  ) =>
    coachingFetch<{ accountName: string; accountNumber: string }>(
      `/withdrawals/resolve-account`,
      { method: "POST", body: JSON.stringify(payload) },
      token,
    ),

  // Admin
  getAdminProDetails: (memberId: string) =>
    coachingFetch<any>(`/coaching/admin/pros/${memberId}/details`),

  getAdminPayouts: (filters?: { clubId?: string; status?: string }) => {
    const params = new URLSearchParams();
    if (filters?.clubId && filters.clubId !== "ALL") params.set("clubId", filters.clubId);
    if (filters?.status && filters.status !== "ALL") params.set("status", filters.status);
    const qs = params.toString();
    return coachingFetch<any>(`/coaching/admin/payouts${qs ? `?${qs}` : ""}`);
  },

  processAdminPayout: (
    payoutId: string,
    payload: { status: "APPROVED" | "PAID" | "REJECTED"; adminNotes?: string; reference?: string },
  ) =>
    coachingFetch<any>(`/coaching/admin/payouts/${payoutId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getAdminOverview: (filters?: { clubId?: string; status?: string; search?: string }) => {
    const params = new URLSearchParams();
    if (filters?.clubId) params.set("clubId", filters.clubId);
    if (filters?.status && filters.status !== "ALL") params.set("status", filters.status);
    if (filters?.search) params.set("search", filters.search);
    const qs = params.toString();
    return coachingFetch<any>(`/coaching/admin/overview${qs ? `?${qs}` : ""}`);
  },

  verifyProStatus: (
    memberId: string,
    payload: {
      isVerifiedPro: boolean;
      proBio?: string;
      proSpecialties?: string[];
      proExperienceYears?: number | null;
      proTourId?: string | null;
    },
  ) =>
    coachingFetch<any>(`/coaching/admin/pros/${memberId}/verify`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  toggleFeaturedPro: (memberId: string, featured: boolean, days = 30) =>
    coachingFetch<{ id: string; isFeaturedPro: boolean; featuredProUntil: string | null }>(
      `/coaching/admin/pros/${memberId}/feature`,
      { method: "PATCH", body: JSON.stringify({ featured, days }) },
    ),

  updatePlatformConfig: (payload: {
    platformFeePercent?: number;
    monthlyPlanPrice?: number;
    midYearlyPlanPrice?: number;
    yearlyPlanPrice?: number;
    flatBookingFee?: number;
    rescheduleCutoffHours?: number;
    maxReschedules?: number;
  }) =>
    coachingFetch<any>(`/coaching/admin/config`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // Pro Coaching Applications (Player → Super Admin ONLY)
  getMyProApplication: (token?: string | null) =>
    coachingFetch<any>(`/coaching/applications/me`, {}, token),

  submitProApplication: (
    payload: {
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
    token?: string | null,
  ) =>
    coachingFetch<any>(
      `/coaching/applications`,
      { method: "POST", body: JSON.stringify(payload) },
      token,
    ),

  getAdminProApplications: (status?: string) => {
    const qs = status && status !== "ALL" ? `?status=${encodeURIComponent(status)}` : "";
    return coachingFetch<{ items: any[]; pendingCount: number }>(
      `/coaching/admin/applications${qs}`,
    );
  },

  getAdminProApplicationById: (applicationId: string) =>
    coachingFetch<any>(`/coaching/admin/applications/${applicationId}`),

  endorseAdminProApplication: (
    applicationId: string,
    payload: { endorsed: boolean; notes?: string },
  ) =>
    coachingFetch<any>(`/coaching/admin/applications/${applicationId}/endorse`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  reviewAdminProApplication: (
    applicationId: string,
    payload: { status: "APPROVED" | "REJECTED"; reviewNotes?: string },
  ) =>
    coachingFetch<any>(`/coaching/admin/applications/${applicationId}/review`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // Pro Plan Coupons (SuperAdmin CRUD + Pro Redemption)
  redeemProPlanCoupon: (code: string, token?: string | null) =>
    coachingFetch<{
      pro: any;
      hasActivePlan: boolean;
      couponCode: string;
      validityMonths: number;
      periodEnd: string;
    }>(
      `/coaching/pro/plan/redeem-coupon`,
      { method: "POST", body: JSON.stringify({ code }) },
      token,
    ),

  listAdminCoupons: () => coachingFetch<any[]>(`/coaching/admin/coupons`),

  createAdminCoupon: (payload: {
    code?: string;
    validityMonths: number;
    maxUses?: number;
    expiresAt?: string | null;
    note?: string | null;
  }) =>
    coachingFetch<any>(`/coaching/admin/coupons`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateAdminCoupon: (
    id: string,
    payload: {
      isActive?: boolean;
      maxUses?: number;
      expiresAt?: string | null;
      note?: string | null;
    },
  ) =>
    coachingFetch<any>(`/coaching/admin/coupons/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteAdminCoupon: (id: string) =>
    coachingFetch<any>(`/coaching/admin/coupons/${id}`, {
      method: "DELETE",
    }),
};
