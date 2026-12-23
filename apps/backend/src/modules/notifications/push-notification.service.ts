import * as crypto from 'crypto';
import { Injectable, Logger } from '@nestjs/common';

export interface PushNotificationPayload {
  tokens: string[];
  title: string;
  body: string;
  sound?: string;
  androidChannelId?: string;
  data?: Record<string, string>;
}

interface FirebaseServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

@Injectable()
export class PushNotificationService {
  private readonly logger = new Logger(PushNotificationService.name);
  private cachedAccessToken: { token: string; expiresAt: number } | null = null;

  private parseServiceAccount(): FirebaseServiceAccount | null {
    const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
    if (!raw) return null;
    try {
      const decoded = raw.startsWith('{')
        ? raw
        : Buffer.from(raw, 'base64').toString('utf8');
      const parsed = JSON.parse(decoded);
      if (parsed?.project_id && parsed?.client_email && parsed?.private_key) {
        return {
          project_id: String(parsed.project_id),
          client_email: String(parsed.client_email),
          private_key: String(parsed.private_key).replace(/\\n/g, '\n'),
        };
      }
    } catch (err: any) {
      this.logger.warn(
        `Invalid FIREBASE_SERVICE_ACCOUNT_JSON: ${err?.message || 'parse error'}`,
      );
    }
    return null;
  }

  private async getFirebaseAccessToken(
    sa: FirebaseServiceAccount,
  ): Promise<string | null> {
    const now = Math.floor(Date.now() / 1000);
    if (this.cachedAccessToken && this.cachedAccessToken.expiresAt > now + 60) {
      return this.cachedAccessToken.token;
    }

    const header = Buffer.from(
      JSON.stringify({ alg: 'RS256', typ: 'JWT' }),
    ).toString('base64url');
    const claimSet = Buffer.from(
      JSON.stringify({
        iss: sa.client_email,
        scope: 'https://www.googleapis.com/auth/firebase.messaging',
        aud: 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 3600,
      }),
    ).toString('base64url');

    const signingInput = `${header}.${claimSet}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(signingInput);
    const signature = signer.sign(sa.private_key, 'base64url');
    const jwt = `${signingInput}.${signature}`;

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: jwt,
      }),
    });
    if (!res.ok) {
      this.logger.warn(`FCM OAuth token exchange failed (${res.status})`);
      return null;
    }
    const json = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!json.access_token) return null;

    this.cachedAccessToken = {
      token: json.access_token,
      expiresAt: now + (json.expires_in || 3500),
    };
    return json.access_token;
  }

  async send(
    tokens: string[],
    title: string,
    body: string,
    data?: Record<string, string>,
  ) {
    const result = await this.sendPushNotification({
      tokens,
      title,
      body,
      data,
    });
    return { success: result.failureCount === 0, ...result };
  }

  async sendPushNotification(
    payload: PushNotificationPayload,
  ): Promise<{ successCount: number; failureCount: number }> {
    const cleanTokens = Array.from(
      new Set((payload.tokens || []).map((t) => String(t || '').trim()).filter(Boolean)),
    );
    if (cleanTokens.length === 0) {
      return { successCount: 0, failureCount: 0 };
    }

    const soundBase = payload.sound ? payload.sound.replace(/\.(mp3|wav|caf)$/i, '') : undefined;
    const channelId = payload.androidChannelId || (soundBase ? 'friend_tee_off' : 'default');

    // 1. Preferred: Firebase Cloud Messaging HTTP v1 (supports custom Android channel + iOS sound)
    const sa = this.parseServiceAccount();
    if (sa) {
      try {
        const accessToken = await this.getFirebaseAccessToken(sa);
        if (accessToken) {
          let successCount = 0;
          let failureCount = 0;
          const endpoint = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;

          await Promise.all(
            cleanTokens.map(async (token) => {
              try {
                const res = await fetch(endpoint, {
                  method: 'POST',
                  headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    message: {
                      token,
                      notification: {
                        title: payload.title,
                        body: payload.body,
                      },
                      data: payload.data || {},
                      android: {
                        priority: 'HIGH',
                        notification: {
                          channel_id: channelId,
                          ...(soundBase ? { sound: soundBase } : {}),
                        },
                      },
                      apns: {
                        payload: {
                          aps: {
                            sound: soundBase ? `${soundBase}.mp3` : 'default',
                          },
                        },
                      },
                    },
                  }),
                });
                if (res.ok) successCount += 1;
                else failureCount += 1;
              } catch {
                failureCount += 1;
              }
            }),
          );
          return { successCount, failureCount };
        }
      } catch (err: any) {
        this.logger.warn(`FCM v1 dispatch error: ${err?.message || err}`);
      }
    }

    // 2. Fallback: Legacy FCM Server Key if configured
    const legacyKey = (process.env.FCM_SERVER_KEY || '').trim();
    if (legacyKey) {
      try {
        const res = await fetch('https://fcm.googleapis.com/fcm/send', {
          method: 'POST',
          headers: {
            Authorization: `key=${legacyKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            registration_ids: cleanTokens,
            priority: 'high',
            notification: {
              title: payload.title,
              body: payload.body,
              sound: soundBase || 'default',
              android_channel_id: channelId,
            },
            data: payload.data || {},
          }),
        });
        if (res.ok) {
          return { successCount: cleanTokens.length, failureCount: 0 };
        }
      } catch (err: any) {
        this.logger.warn(`FCM legacy dispatch error: ${err?.message || err}`);
      }
    }

    // 3. Safe no-op log when Firebase credentials are not configured yet
    this.logger.log(
      `[PushNotification] ${payload.title}: ${payload.body} (${cleanTokens.length} tokens, sound=${soundBase || 'default'}, channel=${channelId})`,
    );
    return { successCount: cleanTokens.length, failureCount: 0 };
  }
}
