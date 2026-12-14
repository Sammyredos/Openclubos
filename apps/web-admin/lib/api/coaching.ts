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
    throw new Error(
      Array.isArray(err?.message)
        ? err.message[0]
        : err?.message || `Request failed (${res.status})`,
    );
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
  price: number;
  currency: string;
  isActive: boolean;
}

export interface CoachingSlot {
  startIso: string;
  endIso: string;
  label: string;
  available: boolean;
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
  paymentStatus: "PENDING" | "PAID" | "REFUNDED";
  paymentReference?: string | null;
  paidAt?: string | null;
  status: "PENDING_PAYMENT" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
  rescheduleCount: number;
  canReschedule?: boolean;
  rescheduleCutoffHours?: number;
  service: { id: string; title: string; durationMinutes: number; category?: string };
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
    payload: { serviceId: string; scheduledStart: string; notes?: string },
    token?: string | null,
  ) =>
    coachingFetch<{ booking: CoachingBookingItem; paymentReference: string; paystackAuthorizationUrl: string | null }>(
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

  // Verified Pro Studio
  getProDashboard: (token?: string | null) =>
    coachingFetch<any>(`/coaching/pro/dashboard`, {}, token),

  createService: (
    payload: {
      title: string;
      description?: string;
      category?: string;
      durationMinutes: number;
      price: number;
      currency?: string;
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
      price: number;
      isActive: boolean;
    }>,
    token?: string | null,
  ) =>
    coachingFetch<CoachingServiceItem>(
      `/coaching/pro/services/${serviceId}`,
      { method: "PATCH", body: JSON.stringify(payload) },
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
      idempotencyKey?: string;
    },
    token?: string | null,
  ) =>
    coachingFetch<any>(
      `/coaching/pro/payouts`,
      { method: "POST", body: JSON.stringify(payload) },
      token,
    ),

  getNigerianBanks: (token?: string | null) =>
    coachingFetch<Array<{ name: string; code: string; slug?: string }>>(
      `/withdrawals/banks`,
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
    payload: { status: "APPROVED" | "PAID" | "REJECTED"; adminNotes?: string },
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

  updatePlatformConfig: (payload: {
    platformFeePercent?: number;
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

  reviewAdminProApplication: (
    applicationId: string,
    payload: { status: "APPROVED" | "REJECTED"; reviewNotes?: string },
  ) =>
    coachingFetch<any>(`/coaching/admin/applications/${applicationId}/review`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
};
