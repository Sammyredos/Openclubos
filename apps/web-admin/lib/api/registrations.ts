import { getAuthToken, handleAuthFailure } from './auth';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

export interface Registration {
  id: string;
  registeredAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'WAITLISTED' | 'DISQUALIFIED';
  paymentStatus: 'UNPAID' | 'PAID' | 'REFUNDED';
  playerType: string;
  paymentReference?: string;
  tournamentId: string;
  userId: string;
  extraStrokes?: number;
}

export type RegistrationListItem = Registration & {
  paymentReference?: string | null;
  user?: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    profilePhoto?: string | null;
    division?: string | null;
    gender?: string | null;
    dob?: string | null;
    handicap?: number | null;
    club?: { id: string; name: string } | null;
  };
  tournament?: { id: string; name: string; entryFee: number | null; startDate: string; club?: { id: string; name: string } };
};

function getErrorMessage(e: unknown) {
  if (e instanceof Error) return e.message;
  if (typeof e === 'string') return e;
  if (e && typeof e === 'object' && 'message' in e && typeof (e as { message?: unknown }).message === 'string') {
    return (e as { message: string }).message;
  }
  return null;
}

function getAuthHeaders(extra?: HeadersInit): Record<string, string> {
  const token = getAuthToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extra as Record<string, string>),
  };
}

export interface InvitePlayerInput {
  email?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  handicap?: number;
  homeClub?: string;
  gender?: 'MALE' | 'FEMALE';
  classification?: 'AMATEUR' | 'PROFESSIONAL' | 'BEGINNER';
  playerType?: string;
}

export async function invitePlayerToTournament(data: InvitePlayerInput & {
  tournamentId: string;
  playerType?: string;
  paymentStatus?: 'PAID' | 'UNPAID';
  paymentReference?: string;
}) {
  
  const res = await fetch(`${API_BASE}/registrations/invite`, { credentials: 'include',
    method: 'POST',
    headers: getAuthHeaders({
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    if (res.status === 401) await handleAuthFailure(res);
    let msg = 'Failed to invite player';
    try {
      const err = await res.json();
      msg = err.message || msg;
    } catch {}
    throw new Error(msg);
  }
  return res.json();
}

export async function registerForTournament(data: {
  tournamentId: string;
  playerType?: string;
  paymentReference?: string;
  userId?: string;
  status?: Registration['status'];
  paymentStatus?: Registration['paymentStatus'];
}) {
  
  const res = await fetch(`${API_BASE}/registrations`, { credentials: 'include',
    method: 'POST',
    headers: getAuthHeaders({
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    await handleAuthFailure(res);
    const error: unknown = await res.json().catch(() => null);
    throw new Error(getErrorMessage(error) || 'Registration failed');
  }
  return res.json();
}


export async function getRegistrations(params?: {
  clubId?: string;
  organizerId?: string;
  tournamentId?: string;
  userId?: string;
  q?: string;
  status?: string;
  disqualified?: boolean;
  paymentStatus?: string;
  excludeWaitlist?: boolean;
  waitlistOnly?: boolean;
  skip?: number;
  take?: number;
  orderBy?: 'registeredAt' | 'updatedAt';
}): Promise<{ items: RegistrationListItem[]; total: number }> {
  
  const searchParams = new URLSearchParams();
  if (params?.clubId) searchParams.append('clubId', params.clubId);
  if (params?.organizerId) searchParams.append('organizerId', params.organizerId);
  if (params?.tournamentId) searchParams.append('tournamentId', params.tournamentId);
  if (params?.userId) searchParams.append('userId', params.userId);
  if (params?.q) searchParams.append('q', params.q);
  if (params?.status) searchParams.append('status', params.status);
  if (typeof params?.disqualified === 'boolean') searchParams.append('disqualified', String(params.disqualified));
  if (params?.paymentStatus) searchParams.append('paymentStatus', params.paymentStatus);
  if (params?.excludeWaitlist) searchParams.append('excludeWaitlist', 'true');
  if (params?.waitlistOnly) searchParams.append('waitlistOnly', 'true');
  if (params?.skip != null) searchParams.append('skip', String(params.skip));
  if (params?.take != null) searchParams.append('take', String(params.take));
  if (params?.orderBy) searchParams.append('orderBy', params.orderBy);

  const qs = searchParams.toString();
  const res = await fetch(`${API_BASE}/registrations${qs ? `?${qs}` : ''}`, { credentials: 'include',
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    await handleAuthFailure(res);
    const error: unknown = await res.json().catch(() => null);
    throw new Error(getErrorMessage(error) || 'Failed to fetch registrations');
  }
  return res.json();
}

export async function getRegistrationStats(params?: { clubId?: string }) {
  
  const searchParams = new URLSearchParams();
  if (params?.clubId) searchParams.append('clubId', params.clubId);

  const qs = searchParams.toString();
  const res = await fetch(`${API_BASE}/registrations/stats${qs ? `?${qs}` : ''}`, { credentials: 'include',
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    await handleAuthFailure(res);
    const error: unknown = await res.json().catch(() => null);
    throw new Error(getErrorMessage(error) || 'Failed to fetch stats');
  }
  return res.json();
}

export async function updateRegistrationStatus(
  registrationId: string,
  status: Registration['status'],
): Promise<Registration> {
  
  const res = await fetch(`${API_BASE}/registrations/${registrationId}/status`, { credentials: 'include',
    method: 'PATCH',
    headers: getAuthHeaders({
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify({ status }),
  });

  if (!res.ok) {
    await handleAuthFailure(res);
    const error: unknown = await res.json().catch(() => null);
    throw new Error(getErrorMessage(error) || 'Failed to update registration');
  }
  return res.json();
}

export async function addRegistrationStrokes(registrationId: string, delta: number): Promise<Registration> {
  
  const res = await fetch(`${API_BASE}/registrations/${registrationId}/strokes`, { credentials: 'include',
    method: 'PATCH',
    headers: getAuthHeaders({
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify({ delta }),
  });

  if (!res.ok) {
    await handleAuthFailure(res);
    const error: unknown = await res.json().catch(() => null);
    throw new Error(getErrorMessage(error) || 'Failed to add strokes');
  }
  return res.json();
}

export async function clearRegistrationStrokes(registrationId: string): Promise<Registration> {
  
  const res = await fetch(`${API_BASE}/registrations/${registrationId}/strokes/clear`, { credentials: 'include',
    method: 'PATCH',
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    await handleAuthFailure(res);
    const error: unknown = await res.json().catch(() => null);
    throw new Error(getErrorMessage(error) || 'Failed to clear strokes');
  }
  return res.json();
}

export async function deleteRegistration(registrationId: string) {
  
  const res = await fetch(`${API_BASE}/registrations/${registrationId}`, { credentials: 'include',
    method: 'DELETE',
    headers: getAuthHeaders(),
  });

  if (!res.ok) {
    await handleAuthFailure(res);
    const error: unknown = await res.json().catch(() => null);
    throw new Error(getErrorMessage(error) || 'Failed to delete registration');
  }
  return true;
}

export async function confirmRegistrationPayment(registrationId: string, paymentReference: string): Promise<Registration> {
  
  const res = await fetch(`${API_BASE}/registrations/${registrationId}/payment`, { credentials: 'include',
    method: 'PATCH',
    headers: getAuthHeaders({
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify({ paymentReference }),
  });

  if (!res.ok) {
    await handleAuthFailure(res);
    const error: unknown = await res.json().catch(() => null);
    throw new Error(getErrorMessage(error) || 'Failed to confirm payment');
  }
  return res.json();
}

export async function overrideRegistrationPaymentStatus(
  registrationId: string,
  paymentStatus: 'PAID' | 'UNPAID' | 'REFUNDED',
): Promise<Registration> {
  const res = await fetch(`${API_BASE}/registrations/${registrationId}/payment-override`, {
    credentials: 'include',
    method: 'PATCH',
    headers: getAuthHeaders({
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify({ paymentStatus }),
  });

  if (!res.ok) {
    await handleAuthFailure(res);
    const error: unknown = await res.json().catch(() => null);
    throw new Error(getErrorMessage(error) || 'Failed to override payment status');
  }
  return res.json();
}

