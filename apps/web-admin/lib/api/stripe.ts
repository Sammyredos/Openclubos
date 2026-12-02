import { handleAuthFailure } from './auth';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

export interface StripeStatus {
  configured: boolean;
  webhookConfigured: boolean;
  supportedCurrencies: string[];
}

export async function getStripeStatus(): Promise<StripeStatus> {
  const res = await fetch(`${API_BASE}/stripe/status`, {
    method: 'GET',
    credentials: 'include',
  });
  if (!res.ok) {
    return { configured: false, webhookConfigured: false, supportedCurrencies: [] };
  }
  return res.json();
}

export async function createRegistrationStripeCheckout(payload: {
  registrationId: string;
  successUrl?: string;
  cancelUrl?: string;
}): Promise<{ sessionId: string; url: string; currency: string; amount: number }> {
  const res = await fetch(`${API_BASE}/stripe/checkout/registration`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    if (res.status === 401) await handleAuthFailure(res);
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to start Stripe checkout');
  }
  return res.json();
}
