import { Injectable, Logger } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';
import { PrismaService } from '../../common/prisma.service';
import {
  EmailCircuitBreakerService,
  EmailDispatchResult,
} from './email-circuit-breaker.service';

export interface EmailResult {
  messageId: string;
  previewUrl: string | null;
  provider?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly mailer: MailerService,
    private readonly prisma: PrismaService,
    private readonly circuitBreaker: EmailCircuitBreakerService,
  ) {}

  private async getRecipientName(
    email: string,
    defaultName: string,
  ): Promise<string> {
    try {
      const user = await this.prisma.user.findUnique({ where: { email } });
      if (user && user.firstName && user.lastName) {
        return `${user.firstName} ${user.lastName}`;
      }
      if (user && user.firstName) {
        return user.firstName;
      }
    } catch (e) {
      // ignore
    }
    return defaultName;
  }

  // ────────────────────────────────────────────────────────────────
  // Shared layout helpers (Openclub Golf Light Emerald Email Template · TikTok Sans)
  // ────────────────────────────────────────────────────────────────

  private wrap(
    title: string,
    body: string,
    _gradient = '#009A60, #008754',
    categoryTag = 'OPENCLUB GOLF UPDATE',
  ): string {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const fontStack =
      "'TikTok Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${title}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=TikTok+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
        <style>
          body, table, td, p, a, h1, h2, h3, li {
            font-family: ${fontStack};
            -webkit-font-smoothing: antialiased;
          }
        </style>
      </head>
      <body style="margin: 0; padding: 0; background-color: #F4F7F5; color: #111827; font-family: ${fontStack};">
        <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #F4F7F5; padding: 40px 16px;">
          <tr>
            <td align="center">
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width: 600px; background-color: #FFFFFF; border-radius: 20px; border: 1px solid #E1EFE5; overflow: hidden; box-shadow: 0 20px 50px -24px rgba(15, 23, 42, 0.18);">
                <!-- Header -->
                <tr>
                  <td style="padding: 20px 32px; border-bottom: 1px solid #E1EFE5; background-color: #FFFFFF;">
                    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
                      <tr>
                        <td align="left" valign="middle">
                          <table cellpadding="0" cellspacing="0" role="presentation">
                            <tr>
                              <td width="36" height="36" align="center" valign="middle" style="width: 36px; height: 36px; border-radius: 10px; background-color: #0F172A; text-align: center; vertical-align: middle;">
                                <span style="color: #009A60; font-size: 16px; line-height: 36px; font-weight: 800;">&#9873;</span>
                              </td>
                              <td style="padding-left: 10px; font-size: 17px; font-weight: 800; letter-spacing: -0.3px; color: #111827;">
                                Openclub 
                              </td>
                            </tr>
                          </table>
                        </td>
                        <td align="right" valign="middle">
                          <a href="${frontendUrl}" style="font-size: 12.5px; font-weight: 600; color: #64748B; text-decoration: none;">View in browser</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Hero -->
                <tr>
                  <td style="padding: 36px 32px 8px 32px; background-color: #FFFFFF;">
                    <span style="display: inline-block; background-color: #E8F5ED; color: #008754; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; padding: 6px 12px; border-radius: 9999px;">
                      ${categoryTag}
                    </span>
                    <h1 style="margin: 18px 0 0 0; font-size: 26px; line-height: 1.22; font-weight: 800; letter-spacing: -0.4px; color: #111827;">
                      ${title}
                    </h1>
                  </td>
                </tr>
                <!-- Body -->
                <tr>
                  <td style="padding: 18px 32px 0 32px; color: #64748B; font-size: 15px; line-height: 1.65;">
                    ${body}
                  </td>
                </tr>
                <!-- Sign-off -->
                <tr>
                  <td style="padding: 28px 32px 32px 32px;">
                    <div style="border-top: 1px solid #E1EFE5; padding-top: 24px; font-size: 15px; line-height: 1.6; color: #64748B;">
                      <p style="margin: 0;">See you on the course,</p>
                      <p style="margin: 4px 0 0 0; font-weight: 700; color: #111827;">The Openclub Golf team</p>
                    </div>
                  </td>
                </tr>
                <!-- Footer -->
                <tr>
                  <td style="background-color: #FAFCFB; border-top: 1px solid #E1EFE5; padding: 26px 32px; text-align: center;">
                    <p style="margin: 0 0 14px 0; font-size: 13px; font-weight: 600; color: #64748B;">
                      <a href="${frontendUrl}" style="color: #64748B; text-decoration: none;">Help centre</a>
                      <span style="color: #94A3B8; padding: 0 8px;">&bull;</span>
                      <a href="${frontendUrl}/mobile-preview" style="color: #64748B; text-decoration: none;">Notification settings</a>
                      <span style="color: #94A3B8; padding: 0 8px;">&bull;</span>
                      <a href="${frontendUrl}" style="color: #64748B; text-decoration: none;">Unsubscribe</a>
                    </p>
                    <p style="margin: 0 0 4px 0; font-size: 12px; color: #94A3B8; font-weight: 500;">Openclub Golf &middot; Lagos, Nigeria</p>
                    <p style="margin: 0; font-size: 11.5px; line-height: 1.5; color: #94A3B8;">This email was sent automatically from Openclub Golf. Please do not reply directly to this address.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;
  }

  private p(text: string): string {
    return `<p style="font-size: 15px; line-height: 1.65; margin: 0 0 18px 0; color: #64748B;">${text}</p>`;
  }

  private h2(text: string): string {
    return `<h2 style="font-size: 18px; font-weight: 700; color: #111827; margin: 26px 0 12px 0; letter-spacing: -0.2px;">${text}</h2>`;
  }

  private list(items: string[]): string {
    const listItems = items
      .map(
        (item) =>
          `<tr><td width="22" valign="top" style="padding: 3px 0 10px 0; color: #009A60; font-size: 14px; font-weight: 700;">&#10003;</td><td style="padding: 0 0 10px 0; font-size: 15px; line-height: 1.6; color: #64748B;">${item}</td></tr>`,
      )
      .join('');
    return `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin: 12px 0 22px 0;">${listItems}</table>`;
  }

  private infoBox(
    content: string,
    bg = '#F5FAF6',
    border = '#E1EFE5',
    color = '#111827',
  ): string {
    return `
      <div style="background-color: ${bg}; border: 1px solid ${border}; border-radius: 16px; padding: 20px 22px; margin: 22px 0;">
        <p style="color: ${color}; font-size: 14.5px; line-height: 1.6; margin: 0;">${content}</p>
      </div>
    `;
  }

  private button(text: string, url: string, color = '#009A60'): string {
    return `
      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin: 26px 0 18px 0;">
        <tr>
          <td align="center">
            <a href="${url}" style="display: block; width: 100%; box-sizing: border-box; background-color: ${color}; color: #FFFFFF; text-decoration: none; padding: 15px 24px; border-radius: 12px; font-size: 15px; font-weight: 700; text-align: center;">
              ${text} &rarr;
            </a>
          </td>
        </tr>
      </table>
    `;
  }

  private statusBadge(label: string, color: string): string {
    return `
      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
        <tr>
          <td align="center">
            <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 12px; padding: 24px; text-align: center; width: 100%; max-width: 300px;">
              <p style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; margin: 0 0 8px 0; font-weight: 600;">Current Status</p>
              <p style="color: ${color}; font-size: 24px; font-weight: 700; margin: 0;">${label}</p>
            </div>
          </td>
        </tr>
      </table>
    `;
  }

  private dataTable(rows: { label: string; value: string }[]): string {
    const tableRows = rows
      .map(
        (row) => `
      <tr>
        <td style="padding: 12px 16px; border-bottom: 1px solid #f3f4f6; color: #6b7280; font-size: 15px; width: 40%;">${row.label}</td>
        <td style="padding: 12px 16px; border-bottom: 1px solid #f3f4f6; color: #111827; font-size: 15px; font-weight: 600; text-align: right;">${row.value}</td>
      </tr>
    `,
      )
      .join('');

    return `
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border: 1px solid #e5e7eb; border-radius: 8px; margin: 24px 0; border-collapse: collapse;">
        ${tableRows}
      </table>
    `;
  }

  private formatDate(date: string): string {
    return new Date(date).toLocaleDateString('en-GB', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  private formatCurrency(amount: number, currency = 'NGN'): string {
    const map: Record<string, string> = {
      NGN: 'en-NG',
      USD: 'en-US',
      GBP: 'en-GB',
      EUR: 'de-DE',
    };

    if (amount > 11_000_000 && currency === 'NGN') {
      return '₦11m and above';
    }

    const hasFraction = amount % 1 !== 0;
    return new Intl.NumberFormat(map[currency] || 'en-NG', {
      style: 'currency',
      currency,
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: hasFraction ? 2 : 0,
    })
      .format(amount)
      .replace(/\.00(?=[a-zA-Z\s]|$)/, '');
  }

  private async send(
    to: string,
    subject: string,
    html: string,
    logMsg: string,
  ): Promise<EmailResult> {
    const result = await this.circuitBreaker.sendWithFallback(
      to,
      subject,
      html,
      logMsg,
    );
    return {
      messageId: result.messageId,
      previewUrl: result.previewUrl,
      provider: result.provider,
    };
  }

  private getPreviewUrl(result: {
    messageId: string;
    [key: string]: any;
  }): string | null {
    if (typeof result === 'object' && 'getTestMessageUrl' in result) {
      return (result as any).getTestMessageUrl?.() ?? null;
    }
    return `http://localhost:${process.env.MAILPIT_WEB_PORT || '8025'}`;
  }

  // ────────────────────────────────────────────────────────────────
  // 1. Welcome
  // ────────────────────────────────────────────────────────────────

  async sendWelcome(
    to: string,
    firstName: string,
    verifyUrl?: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, firstName);
    const html = this.wrap(
      'Welcome to Openclub Golf',
      `
      ${this.p(`Dear <strong>${recipientName}</strong>,`)}
      ${this.p('Welcome to Openclub Golf! We are thrilled to have you join our premier platform for golf tournament management and player engagement.')}
      ${this.p('Your account has been successfully created and is now active. Openclub Golf is designed to elevate your golfing experience by providing a central hub for all your tournament needs.')}
      ${this.h2('What you can do next:')}
      ${this.list([
        '<strong>Browse Tournaments:</strong> Discover and register for upcoming exclusive events.',
        '<strong>Track Your Progress:</strong> Maintain an official record of your handicap index and historical scorecards.',
        '<strong>Live Leaderboards:</strong> Follow the action in real-time during competitive play.',
      ])}
      ${verifyUrl ? this.p('To ensure the security of your account and to receive important updates, please verify your email address by clicking the button below.') : ''}
      ${verifyUrl ? this.button('Verify Email Address', verifyUrl) : ''}
      ${this.p('If you have any questions or require assistance navigating the platform, our support team is always ready to help.')}
      ${this.p('Best regards,<br/><strong>The Openclub Golf Team</strong>')}
    `,
    );
    return this.send(
      to,
      'Welcome to Openclub Golf',
      html,
      `Welcome email sent to ${to}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 2. Email Verification
  // ────────────────────────────────────────────────────────────────

  async sendEmailVerification(
    to: string,
    firstName: string,
    verifyUrl: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, firstName);
    const html = this.wrap(
      'Verify Your Email',
      `
      ${this.p(`Dear <strong>${recipientName}</strong>,`)}
      ${this.p('Thank you for registering with Openclub Golf. To complete your account setup and ensure the security of your profile, we require you to verify your email address.')}
      ${this.button('Verify Email Address', verifyUrl)}
      ${this.p('If the button above does not work, please copy and paste the following URL securely into your web browser:')}
      ${this.p(`<a href="${verifyUrl}" style="color: #059669; text-decoration: underline; word-break: break-all; font-size: 14px;">${verifyUrl}</a>`)}
      ${this.infoBox('<strong>Note:</strong> This verification link is valid for 24 hours. If you did not initiate the creation of this account, please disregard this email.', '#f3f4f6', '#e5e7eb', '#4b5563')}
    `,
    );

    return this.send(
      to,
      'Action Required: Verify your Openclub Golf email',
      html,
      `Email verification sent to ${to}`,
    );
  }

  async sendEmailVerificationOtp(
    to: string,
    firstName: string,
    otpCode: string,
    verifyUrl?: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, firstName);
    const html = this.wrap(
      'Verify Your Email',
      `
      ${this.p(`Dear <strong>${recipientName}</strong>,`)}
      ${this.p('Thank you for registering with Openclub Golf. To complete your account setup and activate your competitor profile, please enter the following 6-digit security code in your mobile app:')}
      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
        <tr>
          <td align="center">
            <div style="background-color: #edf4fe; border: 2px dashed #93c5fd; border-radius: 14px; padding: 20px 24px; display: inline-block; text-align: center;">
              <p style="margin: 0 0 6px 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #1e40af; font-weight: 700;">One-Time Security Code</p>
              <span style="font-family: 'Courier New', Courier, monospace; font-size: 38px; font-weight: 800; letter-spacing: 12px; color: #009a60; display: block; margin-left: 12px;">${otpCode}</span>
            </div>
          </td>
        </tr>
      </table>
      ${verifyUrl ? this.p(`Or click here to verify on the web: <a href="${verifyUrl}" style="color: #059669; text-decoration: underline;">${verifyUrl}</a>`) : ''}
      ${this.infoBox('<strong>⏱ Expires in 10 minutes:</strong> This verification code will expire after 10 minutes. If you did not initiate this registration, you can safely ignore this email.', '#f0fdf4', '#bbf7d0', '#166534')}
      ${this.p('Best regards,<br/><strong>The Openclub Golf Tournament Committee</strong>')}
    `,
    );

    return this.send(
      to,
      `${otpCode} is your Openclub Golf verification code`,
      html,
      `Email verification OTP sent to ${to}`,
    );
  }

  async sendAdminLoginOtp(
    to: string,
    firstName: string,
    otpCode: string,
    roleLabel = 'Administrator',
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, firstName);
    const html = this.wrap(
      'Admin Sign-In Security Code',
      `
      ${this.p(`Hello <strong>${recipientName}</strong>,`)}
      ${this.p(`A sign-in attempt was made to your Openclub Golf <strong>${roleLabel}</strong> account. Enter the 6-digit verification code below to complete your sign-in:`)}
      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
        <tr>
          <td align="center">
            <div style="background-color: #f0fdf4; border: 2px dashed #009a60; border-radius: 14px; padding: 20px 24px; display: inline-block; text-align: center;">
              <p style="margin: 0 0 6px 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #065f46; font-weight: 700;">Two-Factor Security Code</p>
              <span style="font-family: 'Courier New', Courier, monospace; font-size: 38px; font-weight: 800; letter-spacing: 12px; color: #009a60; display: block; margin-left: 12px;">${otpCode}</span>
            </div>
          </td>
        </tr>
      </table>
      ${this.infoBox('<strong>⏱ Expires in 10 minutes:</strong> Never share this code with anyone. If you did not try to sign in, please reset your password immediately.', '#fef2f2', '#fecaca', '#991b1b')}
      ${this.p('Best regards,<br/><strong>Openclub Golf Security</strong>')}
    `,
    );

    return this.send(
      to,
      `${otpCode} is your Openclub Golf Admin sign-in code`,
      html,
      `Admin 2FA login OTP sent to ${to}`,
    );
  }

  async sendIdentityChangeConfirmation(
    to: string,
    firstName: string,
    changes: Array<{ label: string; from: string; to: string }>,
    confirmUrl: string,
    rejectUrl: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, firstName);
    const rowsHtml = changes
      .map(
        (c) =>
          `<tr>
            <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #64748b; font-weight: 600;">${c.label}</td>
            <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #94a3b8; text-decoration: line-through;">${c.from}</td>
            <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #009a60; font-weight: 700;">${c.to}</td>
          </tr>`,
      )
      .join('');

    const html = this.wrap(
      'Confirm Profile Change',
      `
      ${this.p(`Hello <strong>${recipientName}</strong>,`)}
      ${this.p('You requested an update to your protected profile identity details on Openclub Golf. For your account security, these changes will <strong>not</strong> take effect until you confirm them below:')}
      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin: 20px 0; border: 1px solid #e1efe5; border-radius: 12px; overflow: hidden;">
        <thead>
          <tr style="background-color: #fafcfb;">
            <th align="left" style="padding: 10px 14px; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8;">Field</th>
            <th align="left" style="padding: 10px 14px; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8;">Current</th>
            <th align="left" style="padding: 10px 14px; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8;">Requested</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
        <tr>
          <td align="center">
            <a href="${confirmUrl}" style="display: inline-block; background-color: #009a60; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 13px 28px; border-radius: 12px; margin: 0 6px 8px 6px;">Confirm &amp; Apply Change</a>
            <a href="${rejectUrl}" style="display: inline-block; background-color: #ffffff; color: #dc2626; border: 1px solid #fecaca; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 12px; margin: 0 6px 8px 6px;">Reject Request</a>
          </td>
        </tr>
      </table>
      ${this.infoBox('<strong>⏱ Expires in 24 hours:</strong> If you did not request this change, click <strong>Reject Request</strong> or ignore this email — your existing profile details will remain unchanged.', '#f0fdf4', '#bbf7d0', '#166534')}
      ${this.p('Best regards,<br/><strong>Openclub Golf Security</strong>')}
    `,
    );

    return this.send(
      to,
      `Confirm your Openclub Golf ${changes.map((c) => c.label).join(' / ')} update`,
      html,
      `Identity change confirmation email sent to ${to}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 2b. Club Admin Welcome
  // ────────────────────────────────────────────────────────────────

  async sendClubAdminWelcome(
    to: string,
    firstName: string,
    clubName: string,
    verifyUrl?: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, firstName);
    const html = this.wrap(
      'Welcome to Openclub Golf',
      `
      ${this.p(`Dear <strong>${recipientName}</strong>,`)}
      ${this.p(`Welcome to Openclub Golf! We are thrilled to have your organization, <strong>${clubName}</strong>, join our premier platform for golf tournament management.`)}
      ${this.p('Your administrative account has been successfully created and is now active.')}
      ${this.h2('What you can do next:')}
      ${this.list([
        '<strong>Create Tournaments:</strong> Easily configure and launch new golf events.',
        '<strong>Manage Players:</strong> Invite members and oversee tournament registrations.',
        '<strong>Live Scoring:</strong> Monitor and manage live leaderboards during your events.',
      ])}
      ${verifyUrl ? this.p('To ensure the security of your account and to receive important updates, please verify your email address by clicking the button below.') : ''}
      ${verifyUrl ? this.button('Verify Email Address', verifyUrl) : ''}
      ${this.p('If you have any questions or require assistance navigating the platform, our support team is always ready to help.')}
      ${this.p('Best regards,<br/><strong>The Openclub Golf Team</strong>')}
    `,
    );
    return this.send(
      to,
      'Welcome to Openclub Golf (Club Admin)',
      html,
      `Club Admin welcome email sent to ${to}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 3. Password Reset
  // ────────────────────────────────────────────────────────────────

  async sendPasswordReset(
    to: string,
    resetToken: string,
    resetUrl: string,
    options?: {
      platform?: string;
      isMobile?: boolean;
      deepLink?: string;
      bridgeUrl?: string;
    },
  ): Promise<EmailResult> {
    const isMobile =
      options?.isMobile ??
      (options?.platform === 'mobile' || options?.platform === 'flutter');

    if (isMobile) {
      // Mobile App Password Reset (Emerald Theme, App Redirection)
      const actionUrl = options?.bridgeUrl || options?.deepLink || resetUrl;
      const html = this.wrap(
        'Reset Your Password',
        `
        ${this.p('Hello,')}
        ${this.p('We received a request to reset the password associated with your <strong>Openclub Golf Mobile</strong> competitor account. Tap the button below on your mobile device to open the Openclub Golf app and establish your new password.')}
        ${this.button('Open in Openclub Golf App', actionUrl, '#009A60')}
        ${this.p('For security purposes, this link will expire in 5 minutes and can only be used once.')}
        ${this.p(`<span style="color: #64748B; font-size: 13px;">Opening on a computer or browser? You can also <a href="${resetUrl}" style="color: #009A60; text-decoration: underline; font-weight: 600;">reset your password in your browser</a>.</span>`)}
        ${this.infoBox('<strong>Security Notice:</strong> If you did not request a password reset, you can safely ignore this email. Your golfer account remains secure.', '#fef2f2', '#fecaca', '#991b1b')}
      `,
        '#007A4D, #009A60',
      );
      return this.send(
        to,
        'Reset Your Password — Openclub Golf Mobile App',
        html,
        `Password reset email sent to ${to} (Mobile App)`,
      );
    }

    // Web Admin Portal Password Reset (Blue Admin Theme, Browser Reset Link)
    const html = this.wrap(
      'Password Reset Request',
      `
      ${this.p('Hello,')}
      ${this.p('We received a request to reset the password associated with your <strong>Openclub Golf Administrative</strong> account. Please proceed by clicking the button below to set a new password on the web portal.')}
      ${this.button('Reset My Password', resetUrl, '#2563eb')}
      ${this.p('For security purposes, this link will expire in 5 minutes and can only be used once.')}
      ${this.infoBox('<strong>Security Notice:</strong> If you did not request a password reset, you can safely ignore this email. Your administrative account will remain unchanged and secure.', '#fef2f2', '#fecaca', '#991b1b')}
    `,
      '#1e40af, #2563eb',
    );
    return this.send(
      to,
      'Password Reset Request — Openclub Golf Admin Portal',
      html,
      `Password reset email sent to ${to} (Web Admin)`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 4. Registration Confirmation (generic)
  // ────────────────────────────────────────────────────────────────

  async sendRegistrationConfirmation(
    to: string,
    tournamentName: string,
    status: string,
    startDate?: string,
    organizerName?: string,
  ): Promise<EmailResult> {
    const statusLabel =
      status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
    const colorMap: Record<string, string> = {
      approved: '#059669',
      pending: '#d97706',
      rejected: '#dc2626',
      waitlisted: '#7c3aed',
    };
    const statusColor = colorMap[status.toLowerCase()] || '#4b5563';

    const recipientName = await this.getRecipientName(to, 'Player');
    const html = this.wrap(
      'Registration Update',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`This email is to formally notify you that there has been an update to your registration status for <strong>${tournamentName}</strong>.`)}
      
      ${this.statusBadge(statusLabel, statusColor)}
      
      ${
        startDate
          ? this.dataTable([
              { label: 'Tournament', value: tournamentName },
              { label: 'Start Date', value: this.formatDate(startDate) },
              { label: 'Status', value: statusLabel },
            ])
          : this.dataTable([
              { label: 'Tournament', value: tournamentName },
              { label: 'Status', value: statusLabel },
            ])
      }
      
      ${this.p('You will continue to receive updates regarding your participation status. If you have any inquiries regarding this change, please reach out to the tournament organizers directly.')}
      ${this.p(`Best regards,<br/><strong>${organizerName || 'The Tournament Team'}</strong>`)}
    `,
    );
    return this.send(
      to,
      `Registration Update: ${tournamentName}`,
      html,
      `Registration confirmation sent to ${to} for "${tournamentName}" (${status})`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 5. Registration Approved
  // ────────────────────────────────────────────────────────────────

  async sendRegistrationApproved(
    to: string,
    tournamentName: string,
    organizerName?: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, 'Player');
    const html = this.wrap(
      'Registration Approved',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`We are pleased to inform you that your registration for <strong>${tournamentName}</strong> has been officially <strong style="color: #059669;">approved</strong>.`)}
      
      ${this.infoBox('✅ <strong>Payment & Registration Confirmed!</strong> Your payment has been seen and fully confirmed. Your spot is secured! We look forward to seeing you on the course. Please ensure you arrive with ample time for registration and warm-up procedures.', '#ecfdf5', '#a7f3d0', '#065f46')}
      
      ${this.h2('Important Next Steps')}
      ${this.list([
        'Log in to your Openclub Golf dashboard to view the official schedule and venue details.',
        'Review your handicap index to ensure it is accurate and up-to-date prior to the event.',
        'Keep an eye on your email for final tee time allocations and groupings, which will be published closer to the tournament date.',
      ])}
      
      ${this.p('Should you need to withdraw or have any questions regarding the itinerary, please contact the organizers as soon as possible.')}
      ${this.p(`Best of luck,<br/><strong>${organizerName || 'The Tournament Team'}</strong>`)}
    `,
    );
    return this.send(
      to,
      `Approved: You're in for ${tournamentName}`,
      html,
      `Registration approved email sent to ${to}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 6. Registration Rejected
  // ────────────────────────────────────────────────────────────────

  async sendRegistrationRejected(
    to: string,
    tournamentName: string,
    organizerName?: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, 'Player');
    const html = this.wrap(
      'Registration Update',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`Thank you for your interest in participating in <strong>${tournamentName}</strong>. After careful review, we regret to inform you that we are unable to approve your registration at this time.`)}
      
      ${this.p('This decision may be due to tournament capacity constraints, eligibility requirements, or missing documentation.')}
      
      ${this.infoBox('If you believe this decision was made in error or if you require further clarification, please reach out to the tournament organizers directly. We apologize for any disappointment this may cause.', '#fef2f2', '#fecaca', '#991b1b')}
      
      ${this.p('We hope to welcome you to future events on the Openclub Golf platform.')}
      ${this.p(`Sincerely,<br/><strong>${organizerName || 'The Tournament Team'}</strong>`)}
    `,
      '#991b1b, #7f1d1d',
    );
    return this.send(
      to,
      `Registration Update: ${tournamentName}`,
      html,
      `Registration rejected email sent to ${to}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 7. Waitlist Notification
  // ────────────────────────────────────────────────────────────────

  async sendWaitlistNotification(
    to: string,
    tournamentName: string,
    organizerName?: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, 'Player');
    const html = this.wrap(
      'Waitlist Notification',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`Thank you for registering for <strong>${tournamentName}</strong>. At this time, the tournament has reached its maximum capacity.`)}
      ${this.p('Consequently, you have been placed on the <strong>Official Waitlist</strong>.')}
      
      ${this.infoBox('⏳ <strong>What happens next?</strong><br/>If a registered player withdraws or additional spots become available, we will promote players from the waitlist in the order they registered.', '#f8fafc', '#e2e8f0', '#334155')}
      
      ${this.h2('Waitlist Policies')}
      ${this.list([
        'You will receive an immediate email notification if your status changes from Waitlisted to Approved.',
        'If you are promoted to the active roster, any pending tournament entry fees will become due.',
        'If you no longer wish to remain on the waitlist, please log in to your dashboard and withdraw your registration so others may have the opportunity.',
      ])}
      
      ${this.p('We appreciate your patience and enthusiasm for the event.')}
      ${this.p(`Best regards,<br/><strong>${organizerName || 'The Tournament Team'}</strong>`)}
    `,
      '#5b21b6, #4c1d95',
    );
    return this.send(
      to,
      `Waitlisted: ${tournamentName}`,
      html,
      `Waitlist notification sent to ${to}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 8. Payment Receipt
  // ────────────────────────────────────────────────────────────────

  async sendPaymentReceipt(
    to: string,
    tournamentName: string,
    amount: number,
    currency: string,
    reference: string,
  ): Promise<EmailResult> {
    const formatted = this.formatCurrency(amount, currency);
    const recipientName = await this.getRecipientName(to, 'Player');
    const html = this.wrap(
      'Official Payment Receipt',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p('This email serves as your official receipt. Your payment for tournament entry has been successfully processed and confirmed.')}
      
      ${this.infoBox('✅ <strong>Transaction Successful</strong><br/>Your financial obligation for this event is complete.', '#ecfdf5', '#a7f3d0', '#065f46')}
      
      ${this.h2('Transaction Details')}
      ${this.dataTable([
        { label: 'Event Name', value: tournamentName },
        { label: 'Amount Paid', value: formatted },
        { label: 'Payment Method', value: 'Online Gateway' },
        { label: 'Transaction Reference', value: reference },
        {
          label: 'Date Processed',
          value: new Date().toLocaleDateString('en-GB'),
        },
      ])}
      
      ${this.p('Please retain this receipt for your records. If you require a formal invoice for accounting purposes, you can download it directly from your player dashboard.')}
      ${this.p('Thank you,<br/><strong>Openclub Golf Billing</strong>')}
    `,
      '#0f766e, #0f766e',
    );
    return this.send(
      to,
      `Payment Receipt: ${tournamentName}`,
      html,
      `Payment receipt sent to ${to} | amount=${amount} ref=${reference}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 9. Tournament Reminder
  // ────────────────────────────────────────────────────────────────

  async sendTournamentReminder(
    to: string,
    tournamentName: string,
    startDate: string,
    venue?: string,
    organizerName?: string,
  ): Promise<EmailResult> {
    const formattedDate = this.formatDate(startDate);

    const tableData = [
      { label: 'Tournament', value: tournamentName },
      { label: 'Scheduled Date', value: formattedDate },
    ];
    if (venue) tableData.push({ label: 'Venue/Location', value: venue });

    const recipientName = await this.getRecipientName(to, 'Player');
    const html = this.wrap(
      'Tournament Reminder',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`This is a formal reminder that your upcoming event, <strong>${tournamentName}</strong>, is fast approaching.`)}
      
      ${this.dataTable(tableData)}
      
      ${this.h2('Pre-Tournament Checklist')}
      ${this.list([
        '<strong>Arrival Time:</strong> Please aim to arrive at least 45 minutes prior to your designated tee time for check-in and warm-ups.',
        '<strong>Dress Code:</strong> Standard golf attire is required. Collared shirts and tailored trousers/shorts are strictly enforced by the club.',
        '<strong>Equipment:</strong> Ensure your clubs and equipment are tournament-ready.',
        '<strong>Check-in:</strong> Proceed directly to the registration desk upon arrival to collect your scorecard and local rules sheet.',
      ])}
      
      ${this.p('Punctuality is critical for maintaining the tournament pace of play. We wish you the best of luck on the course!')}
      ${this.p(`Best regards,<br/><strong>${organizerName || 'The Tournament Team'}</strong>`)}
    `,
    );
    return this.send(
      to,
      `Action Required: Upcoming Tournament - ${tournamentName}`,
      html,
      `Tournament reminder sent to ${to} for "${tournamentName}"`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 10. Tournament Started
  // ────────────────────────────────────────────────────────────────

  async sendTournamentStarted(
    to: string,
    tournamentName: string,
    organizerName?: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, 'Player');
    const html = this.wrap(
      'Tournament Underway',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`Please be advised that <strong>${tournamentName}</strong> has officially commenced.`)}
      
      ${this.infoBox('⛳ <strong>Play is now active.</strong> Please ensure you are aware of your tee time and grouping. Late arrivals may be subject to penalty or disqualification according to the rules of golf.', '#eff6ff', '#bfdbfe', '#1e40af')}
      
      ${this.p('Live scoring is now enabled on the platform. We encourage you to input your scores progressively via the Openclub Golf mobile interface to keep the live leaderboard updated for all participants and spectators.')}
      
      ${this.p('Play well and enjoy the competition.')}
      ${this.p(`Best regards,<br/><strong>${organizerName || 'The Tournament Team'}</strong>`)}
    `,
      '#1e40af, #1d4ed8',
    );
    return this.send(
      to,
      `Now Active: ${tournamentName}`,
      html,
      `Tournament started email sent to ${to}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 11. Tournament Completed
  // ────────────────────────────────────────────────────────────────

  async sendTournamentCompleted(
    to: string,
    tournamentName: string,
    organizerName?: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, 'Player');
    const html = this.wrap(
      'Tournament Concluded',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`<strong>${tournamentName}</strong> has officially concluded. We would like to extend our gratitude to all participants for making this a successful and competitive event.`)}
      
      ${this.infoBox('🏆 <strong>Final Results Available</strong><br/>The scores have been verified and the official leaderboard is now finalized.', '#f5f3ff', '#ddd6fe', '#5b21b6')}
      
      ${this.h2('Post-Tournament Actions')}
      ${this.list([
        '<strong>View Leaderboard:</strong> Log in to the platform to review final standings across all flights and divisions.',
        '<strong>Scorecards:</strong> Your digital scorecard is securely archived in your player profile for future reference.',
        '<strong>Handicap Update:</strong> If applicable, your verified scores will be transmitted to update your official handicap index.',
      ])}
      
      ${this.p('Thank you once again for your participation. We look forward to hosting you at our future events.')}
      ${this.p(`Best regards,<br/><strong>${organizerName || 'The Tournament Team'}</strong>`)}
    `,
      '#3730a3, #312e81',
    );
    return this.send(
      to,
      `Official Results: ${tournamentName} Concluded`,
      html,
      `Tournament completed email sent to ${to}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 11b. Player Disqualified
  // ────────────────────────────────────────────────────────────────

  async sendPlayerDisqualified(
    to: string,
    tournamentName: string,
    organizerName?: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, 'Player');
    const html = this.wrap(
      'Tournament Disqualification',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`This is a formal notification regarding your participation in <strong>${tournamentName}</strong>.`)}
      
      ${this.infoBox('🚫 <strong>Disqualification Notice</strong><br/>You have been officially disqualified from this tournament by the organizing committee.', '#fef2f2', '#fecaca', '#991b1b')}
      
      ${this.p('A disqualification may result from a breach of tournament rules, incorrect scorecard signing, or other serious infractions as determined by the Rules Committee.')}
      
      ${this.p('If you believe this decision was made in error or require further clarification, please contact the tournament organizers directly.')}
      ${this.p(`Sincerely,<br/><strong>${organizerName || 'The Tournament Team'}</strong>`)}
    `,
      '#991b1b, #7f1d1d',
    );
    return this.send(
      to,
      `Official Notice: Disqualification from ${tournamentName}`,
      html,
      `Disqualification email sent to ${to}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 11c. Player Stroke Penalty
  // ────────────────────────────────────────────────────────────────

  async sendPlayerStrokePenalty(
    to: string,
    tournamentName: string,
    strokes: number,
    organizerName?: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, 'Player');
    const html = this.wrap(
      'Official Stroke Penalty',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`This is a formal notification regarding your score in <strong>${tournamentName}</strong>.`)}
      
      ${this.infoBox(`⚠️ <strong>Stroke Penalty Applied</strong><br/>A penalty of <strong>${strokes} stroke${strokes > 1 ? 's' : ''}</strong> has been added to your official score.`, '#fffbeb', '#fde68a', '#92400e')}
      
      ${this.p('This penalty was applied by the tournament officials in accordance with the rules of play.')}
      
      ${this.p('Your total score on the live leaderboard has been updated to reflect this penalty. If you have any questions regarding this ruling, please consult with the Rules Committee at the scoring tent or via the contact details provided by the organizer.')}
      ${this.p(`Sincerely,<br/><strong>${organizerName || 'The Tournament Team'}</strong>`)}
    `,
      '#b45309, #92400e',
    );
    return this.send(
      to,
      `Official Notice: Stroke Penalty in ${tournamentName}`,
      html,
      `Stroke penalty email sent to ${to} (${strokes} strokes)`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 12. Admin Credentials
  // ────────────────────────────────────────────────────────────────

  async sendAdminCredentials(
    to: string,
    clubName: string,
    email: string,
    password: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, 'Administrator');
    const html = this.wrap(
      'Administrative Access Granted',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`An administrative profile has been provisioned for you to manage the organization: <strong>${clubName}</strong> on the Openclub Golf platform.`)}
      
      ${this.p('You now have authorized access to manage tournaments, oversee player registrations, and configure organizational settings.')}
      
      ${this.h2('Your Credentials')}
      ${this.dataTable([
        { label: 'Authorized Email', value: email },
        { label: 'Temporary Password', value: password },
      ])}
      
      ${this.infoBox('🔒 <strong>Mandatory Security Action:</strong><br/>You are required to change this temporary password immediately upon your first login to secure the administrative environment.', '#fffbeb', '#fde68a', '#92400e')}
      
      ${this.p('Please handle these credentials with strict confidentiality.')}
    `,
      '#1f2937, #111827',
    );
    return this.send(
      to,
      `Admin Access: ${clubName}`,
      html,
      `Admin credentials sent to ${to} for ${clubName}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 13. Account Suspended
  // ────────────────────────────────────────────────────────────────

  async sendAccountSuspended(
    to: string,
    clubName: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, 'Member');
    const html = this.wrap(
      'Account Access Suspended',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`This is a formal notification that your access to <strong>${clubName}</strong> via the Openclub Golf platform has been suspended.`)}
      
      ${this.infoBox('🚫 <strong>Account Suspended</strong><br/>You will no longer be able to log in, register for events, or view club-specific data.', '#fef2f2', '#fecaca', '#991b1b')}
      
      ${this.p('This action may be the result of an administrative decision, a violation of terms, or a billing discrepancy.')}
      ${this.p('If you believe this suspension has been applied in error, or if you wish to appeal the decision, please contact your club administrator directly for resolution.')}
    `,
      '#991b1b, #7f1d1d',
    );
    return this.send(
      to,
      `Notice: Account Suspended at ${clubName}`,
      html,
      `Account suspended email sent to ${to}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 14. Account Reactivated
  // ────────────────────────────────────────────────────────────────

  async sendAccountReactivated(
    to: string,
    clubName: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, 'Member');
    const html = this.wrap(
      'Account Reactivated',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`We are pleased to inform you that your account access to <strong>${clubName}</strong> has been fully restored.`)}
      
      ${this.infoBox('✅ <strong>Access Granted</strong><br/>Your suspension has been lifted. You may now log in to the platform and resume normal activities.', '#ecfdf5', '#a7f3d0', '#065f46')}
      
      ${this.p('Welcome back! You can immediately begin registering for upcoming tournaments and interacting with the club dashboard.')}
    `,
      '#065f46, #047857',
    );
    return this.send(
      to,
      `Restored: Account Reactivated at ${clubName}`,
      html,
      `Account reactivated email sent to ${to}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 15. Member Created
  // ────────────────────────────────────────────────────────────────

  async sendMemberCreated(
    to: string,
    firstName: string,
    tempPassword: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, firstName);
    const html = this.wrap(
      'Your Openclub Golf Account',
      `
      ${this.p(`Dear <strong>${recipientName}</strong>,`)}
      ${this.p('An official player account has been provisioned for you on the Openclub Golf platform by a tournament administrator.')}
      
      ${this.p('This account will serve as your central hub for managing event registrations, tracking your scores, and maintaining your official handicap.')}
      
      ${this.h2('Account Login Details')}
      ${this.dataTable([
        { label: 'Login Email', value: to },
        { label: 'Temporary Password', value: tempPassword },
      ])}
      
      ${this.infoBox('🔒 <strong>Security Requirement:</strong><br/>For your protection, you must update your password immediately after logging in for the first time.', '#fffbeb', '#fde68a', '#92400e')}
      
      ${this.p('We look forward to seeing you on the leaderboard.')}
      ${this.p('Best regards,<br/><strong>The Openclub Golf Team</strong>')}
    `,
    );
    return this.send(
      to,
      'Your Openclub Golf Player Account',
      html,
      `Member created email sent to ${to}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 15b. Marker Welcome
  // ────────────────────────────────────────────────────────────────

  async sendMarkerWelcome(
    to: string,
    firstName: string,
    clubName: string,
    verifyUrl?: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, firstName);
    const html = this.wrap(
      'Welcome to Openclub Golf as a Marker',
      `
      ${this.p(`Dear <strong>${recipientName}</strong>,`)}
      ${this.p('You have been added as a Marker for a tournament on Openclub Golf.')}
      ${verifyUrl ? this.button('Set up your account', verifyUrl) : ''}
    `,
    );
    return this.send(
      to,
      'Welcome as a Marker',
      html,
      `Marker welcome email sent to ${to}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 16. Security Alert
  // ────────────────────────────────────────────────────────────────

  async sendSecurityAlert(to: string, action: string): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, 'User');
    const html = this.wrap(
      'Important Security Alert',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p('Our automated security systems have detected a critical event regarding your Openclub Golf account.')}
      
      ${this.h2('Detected Activity')}
      ${this.infoBox(`⚠️ <strong>${action}</strong>`, '#fef2f2', '#fecaca', '#991b1b')}
      
      ${this.p('We take the security of your data very seriously. If you authorized this action, no further steps are required and you may ignore this notice.')}
      
      ${this.p('<strong>However, if you did not authorize this activity, your account may be compromised.</strong> Please log in immediately, reset your password, and review your account details. If you are unable to access your account, contact support without delay.')}
    `,
      '#991b1b, #7f1d1d',
    );
    return this.send(
      to,
      'Security Alert: Recent Account Activity',
      html,
      `Security alert sent to ${to} | action=${action}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // 17. Tournament Updated
  // ────────────────────────────────────────────────────────────────

  async sendTournamentUpdate(
    to: string,
    tournamentName: string,
    updateDetails?: string,
    organizerName?: string,
  ): Promise<EmailResult> {
    const recipientName = await this.getRecipientName(to, 'Player');
    const html = this.wrap(
      'Tournament Update',
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`This is a formal notification that there has been an update to the details or schedule of <strong>${tournamentName}</strong>.`)}
      
      ${updateDetails ? this.infoBox('<strong>Update Details:</strong><br/>' + updateDetails, '#f3f4f6', '#e5e7eb', '#1f2937') : ''}
      
      ${this.p('Please log in to your Openclub Golf account to view the full updated tournament details, tee times, and guidelines.')}
      ${this.p('If you have any questions, please reach out to the tournament organizers directly.')}
      ${this.p(`Best regards,<br/><strong>${organizerName || 'The Tournament Team'}</strong>`)}
    `,
      '#059669, #10b981',
    );
    return this.send(
      to,
      `Important Update: ${tournamentName}`,
      html,
      `Tournament update email sent to ${to} for ${tournamentName}`,
    );
  }
  // ────────────────────────────────────────────────────────────────
  // 18. Tee Time Published
  // ────────────────────────────────────────────────────────────────

  async sendTeeTimePublished(
    to: string,
    tournamentName: string,
    roundName: string,
    teeTime: string,
    groupName: string,
    groupMembers?: string[],
    organizerName?: string,
    startType?: string,
  ): Promise<EmailResult> {
    const isShotgun = startType === 'SHOTGUN';
    const recipientName = await this.getRecipientName(to, 'Player');
    const title = isShotgun
      ? 'Hole Assignment Published'
      : 'Tee Time Published';

    let formattedTeeTime = teeTime;
    let formattedDate = '';
    try {
      const d = new Date(teeTime);
      if (!isNaN(d.getTime())) {
        formattedTeeTime = d.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
          timeZone: 'UTC',
        });
        formattedDate = d.toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          timeZone: 'UTC',
        });
      }
    } catch (e) {
      // ignore
    }

    const html = this.wrap(
      title,
      `
      ${this.p(`Dear ${recipientName},`)}
      ${this.p(`Your official ${isShotgun ? 'starting hole assignment' : 'tee time'} and grouping for <strong>${roundName}</strong> of the <strong>${tournamentName}</strong> have been published.`)}
      
      ${this.h2('Grouping Details')}
      ${this.dataTable([
        { label: 'Tournament', value: tournamentName },
        { label: 'Round', value: roundName },
        ...(formattedDate ? [{ label: 'Date', value: formattedDate }] : []),
        {
          label: isShotgun ? 'Start Time' : 'Tee Time',
          value: formattedTeeTime,
        },
        { label: isShotgun ? 'Starting Hole' : 'Flight', value: groupName },
      ])}

      ${
        groupMembers && groupMembers.length > 0
          ? `
        ${this.h2('Your Playing Partners')}
        ${this.list(groupMembers)}
      `
          : ''
      }
      
      ${this.infoBox(`<strong>Arrival Note:</strong> Please ensure you arrive at your designated ${isShotgun ? 'starting hole' : 'tee box'} at least 15 minutes prior to the scheduled start time.`, '#eff6ff', '#bfdbfe', '#1e3a8a')}
      
      ${this.p('We wish you the best of luck on the course!')}
      ${this.p(`Best regards,<br/><strong>${organizerName || 'The Tournament Team'}</strong>`)}
    `,
      '#2563eb, #3b82f6',
    );
    return this.send(
      to,
      `${title}: ${tournamentName}`,
      html,
      `Tee time email sent to ${to} for ${tournamentName}`,
    );
  }

  async sendTournamentCutPassed(
    to: string,
    tournamentName: string,
    playerName: string,
    organizerName?: string,
  ): Promise<EmailResult> {
    const html = this.wrap(
      'Congratulations, You Made the Cut!',
      `
      ${this.p(`Dear <strong>${playerName}</strong>,`)}
      ${this.p(`Great playing! We are thrilled to inform you that you have made the cut in <strong>${tournamentName}</strong>.`)}
      
      ${this.infoBox('✅ <strong>You Made the Cut!</strong> Your scores have qualified you to advance to the final rounds of the tournament.', '#ecfdf5', '#a7f3d0', '#065f46')}
      
      ${this.p('Please keep an eye out for your upcoming tee times and groupings.')}
      ${this.p('Keep up the great work and best of luck in the rest of the tournament!')}
      ${this.p(`Best regards,<br/><strong>${organizerName || 'The Tournament Team'}</strong>`)}
    `,
      '#10b981, #34d399',
    );
    return this.send(
      to,
      `You Made the Cut! - ${tournamentName}`,
      html,
      `You Made the Cut email sent to ${to} for ${tournamentName}`,
    );
  }

  async sendTournamentCutMissed(
    to: string,
    tournamentName: string,
    playerName: string,
    organizerName?: string,
  ): Promise<EmailResult> {
    const html = this.wrap(
      'Tournament Update',
      `
      ${this.p(`Dear <strong>${playerName}</strong>,`)}
      ${this.p(`Thank you for participating in <strong>${tournamentName}</strong>.`)}
      
      ${this.infoBox('You did not make the cut, and unfortunately, your scores did not meet the threshold to advance to the final rounds.', '#f3f4f6', '#e5e7eb', '#374151')}
      
      ${this.p('We appreciate you coming out to play and hope you enjoyed the experience.')}
      ${this.p('We look forward to seeing you at our future events!')}
      ${this.p(`Best regards,<br/><strong>${organizerName || 'The Tournament Team'}</strong>`)}
    `,
      '#ef4444, #f87171',
    );
    return this.send(
      to,
      `Tournament Update - ${tournamentName}`,
      html,
      `Cut missed email sent to ${to} for ${tournamentName}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // Manager Invitation
  // ────────────────────────────────────────────────────────────────

  async sendManagerInvite(
    to: string,
    firstName: string,
    inviteUrl: string,
    clubName: string,
    expiresIn = '10 minutes',
  ): Promise<EmailResult> {
    const html = this.wrap(
      `You're Invited!`,
      `
      ${this.p(`Hi <strong>${firstName}</strong>,`)}
      ${this.p(`You have been invited to join <strong>${clubName}</strong> as a Manager on Openclub Golf.`)}
      
      ${this.infoBox("As a manager, you will have access to the club's admin dashboard to help manage operations. Click the button below to set up your password and activate your account.")}
      
      ${this.button('Accept Invitation & Set Password', inviteUrl)}
      
      ${this.infoBox(`⏰ <strong>Important Notice:</strong> This invitation link will expire in <strong>${expiresIn}</strong>. Please set up your password and activate your account before the link expires. If expired, you can request a new invitation from your club administrator.`, '#ecfdf5', '#a7f3d0', '#065f46')}

      ${this.p(`If the button doesn't work, you can copy and paste this link into your browser:<br/><a href="${inviteUrl}" style="color: #10b981; word-break: break-all;">${inviteUrl}</a>`)}
      ${this.p(`Best regards,<br/><strong>${clubName} Team</strong>`)}
    `,
      '#065f46, #047857',
    );
    return this.send(
      to,
      `You're invited to manage ${clubName} on Openclub Golf (Link expires in ${expiresIn})`,
      html,
      `Manager invite email sent to ${to} for ${clubName}`,
    );
  }
  // ────────────────────────────────────────────────────────────────
  // Tournament Player Invitation
  // ────────────────────────────────────────────────────────────────

  async sendTournamentPlayerInvite(
    to: string,
    tournamentName: string,
    clubName: string,
    inviteUrl: string,
    isNewUser: boolean,
    expiresIn = '10 minutes',
  ): Promise<EmailResult> {
    const html = this.wrap(
      `You're Invited!`,
      `
      ${this.p(`You have been invited to participate in <strong>${tournamentName}</strong> by <strong>${clubName}</strong>.`)}
      ${isNewUser ? this.p(`We've created a pending registration for you. Click the button below to set up your profile, verified WhatsApp contact for tee times, and password.`) : this.p(`Click the button below to view the tournament details and confirm your entry.`)}
      
      ${this.button(isNewUser ? 'Complete Registration' : 'View Tournament', inviteUrl)}
      
      ${this.infoBox(`⏰ <strong>Important Notice:</strong> This invitation link will expire in <strong>${expiresIn}</strong>. Please complete your registration before the link expires. If expired, you can request a new invitation from your tournament organizer.`, '#ecfdf5', '#a7f3d0', '#065f46')}

      ${this.p(`If the button doesn't work, you can copy and paste this link into your browser:<br/><a href="${inviteUrl}" style="color: #10b981; word-break: break-all;">${inviteUrl}</a>`)}
      ${this.p('See you on the green!')}
      ${this.p(`Best regards,<br/><strong>${clubName} & Openclub Golf</strong>`)}
    `,
      '#10b981, #059669',
    );
    return this.send(
      to,
      `You're invited to play in ${tournamentName} (Link expires in ${expiresIn})`,
      html,
      `Tournament invite email sent to ${to} for ${tournamentName}`,
    );
  }

  // ────────────────────────────────────────────────────────────────
  // Withdrawal & Payout Notifications
  // ────────────────────────────────────────────────────────────────

  // ────────────────────────────────────────────────────────────────
  // Withdrawal & Payout Notifications
  // ────────────────────────────────────────────────────────────────

  async sendWithdrawalRequested(
    to: string,
    clubName: string,
    amount: number,
    bankName: string,
    accountNumber: string,
    accountName: string,
    currency = 'NGN',
  ): Promise<EmailResult> {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const formattedAmount = `${currency === 'NGN' ? '₦' : currency}${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const maskedAccount =
      accountNumber.length >= 4
        ? `•••• ${accountNumber.slice(-4)}`
        : accountNumber;

    const html = this.wrap(
      'Payout Request Received',
      `
      <div style="text-align: center; padding: 16px 0 8px 0;">
        <div style="display: inline-block; background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 9999px; padding: 6px 16px; margin-bottom: 14px;">
          <span style="color: #15803d; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px;">● Under Financial Review</span>
        </div>
        <h2 style="font-size: 34px; font-weight: 800; color: #0f172a; margin: 0 0 6px 0; letter-spacing: -0.5px;">${formattedAmount}</h2>
        <p style="font-size: 14px; color: #64748b; margin: 0; font-weight: 500;">Withdrawal request for <strong>${clubName}</strong></p>
      </div>

      <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; margin: 24px 0; border-collapse: separate; overflow: hidden;">
        <tr>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500; width: 38%;">Club / Organizer</td>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; text-align: right;">${clubName}</td>
        </tr>
        <tr>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500;">Destination Bank</td>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; text-align: right;">${bankName}</td>
        </tr>
        <tr>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500;">Account Number</td>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; font-family: monospace, Courier, sans-serif; text-align: right;">${accountNumber}</td>
        </tr>
        <tr>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500;">Beneficiary Name</td>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; text-align: right;">${accountName}</td>
        </tr>
        <tr>
          <td style="padding: 14px 20px; color: #64748b; font-size: 13px; font-weight: 500;">Current Status</td>
          <td style="padding: 14px 20px; text-align: right;">
            <span style="background-color: #fef9c3; color: #854d0e; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 9999px;">⏳ Pending Review</span>
          </td>
        </tr>
      </table>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #15803d; border-radius: 8px; padding: 14px 18px; margin: 20px 0;">
        <p style="margin: 0; font-size: 13px; color: #475569; line-height: 1.5;">
          <strong>Next Steps:</strong> Your payout request has been queued for verification. Requested funds are held securely and will be disbursed to your bank account once verified and approved.
        </p>
      </div>

      ${this.button('View Financial Ledger', `${frontendUrl}/organizer-admin/payments/withdrawals`, '#15803d')}
      ${this.p(`Best regards,<br/><strong>Openclub Golf Financial Operations</strong>`)}
      `,
      '#15803d, #166534',
    );
    return this.send(
      to,
      `Payout Request Queued: ${formattedAmount} - ${clubName}`,
      html,
      `Withdrawal requested email sent to ${to} for ${clubName}`,
    );
  }

  async sendWithdrawalApproved(
    to: string,
    clubName: string,
    amount: number,
    bankName: string,
    accountNumber: string,
    accountName: string,
    reference: string,
    currency = 'NGN',
    notes?: string,
  ): Promise<EmailResult> {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const formattedAmount = `${currency === 'NGN' ? '₦' : currency}${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const maskedAccount =
      accountNumber.length >= 4
        ? `•••• ${accountNumber.slice(-4)}`
        : accountNumber;

    const html = this.wrap(
      'Payout Disbursed Successfully',
      `
      <div style="text-align: center; padding: 16px 0 8px 0;">
        <div style="display: inline-block; background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 9999px; padding: 6px 16px; margin-bottom: 14px;">
          <span style="color: #047857; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px;">✓ Payout Disbursed</span>
        </div>
        <h2 style="font-size: 34px; font-weight: 800; color: #0f172a; margin: 0 0 6px 0; letter-spacing: -0.5px;">${formattedAmount}</h2>
        <p style="font-size: 14px; color: #64748b; margin: 0; font-weight: 500;">Transferred to ${bankName} (${maskedAccount})</p>
      </div>

      <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; margin: 24px 0; border-collapse: separate; overflow: hidden;">
        <tr>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500; width: 38%;">Club / Organizer</td>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; text-align: right;">${clubName}</td>
        </tr>
        <tr>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500;">Account Name</td>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; text-align: right;">${accountName}</td>
        </tr>
        <tr>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500;">Destination Bank</td>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; text-align: right;">${bankName}</td>
        </tr>
        <tr>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500;">Account Number</td>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; font-family: monospace, Courier, sans-serif; text-align: right;">${accountNumber}</td>
        </tr>
        <tr>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500;">Transfer Reference</td>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; text-align: right;">
            <span style="font-family: monospace, Courier, sans-serif; font-size: 12px; font-weight: 600; color: #0f172a; background-color: #e2e8f0; padding: 4px 8px; border-radius: 6px;">${reference}</span>
          </td>
        </tr>
        ${
          notes
            ? `
        <tr>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500;">Disbursement Notes</td>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #334155; font-size: 13px; text-align: right;">${notes}</td>
        </tr>
        `
            : ''
        }
        <tr>
          <td style="padding: 14px 20px; color: #64748b; font-size: 13px; font-weight: 500;">Settlement Status</td>
          <td style="padding: 14px 20px; text-align: right;">
            <span style="background-color: #dcfce7; color: #15803d; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 9999px;">● Paid & Completed</span>
          </td>
        </tr>
      </table>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #15803d; border-radius: 8px; padding: 14px 18px; margin: 20px 0;">
        <p style="margin: 0; font-size: 13px; color: #475569; line-height: 1.5;">
          <strong>Settlement Confirmation:</strong> The funds have been transferred to your destination bank account via Central Bank / NIBSS interbank routing. Depending on your bank network, settlement usually reflects immediately.
        </p>
      </div>

      ${this.button('View Wallet & Payout History', `${frontendUrl}/organizer-admin/payments/withdrawals`, '#15803d')}
      ${this.p(`Best regards,<br/><strong>Openclub Golf Financial Operations</strong>`)}
      `,
      '#15803d, #047857',
    );
    return this.send(
      to,
      `Payout Disbursed: ${formattedAmount} sent to ${bankName}`,
      html,
      `Withdrawal approved email sent to ${to} for ${clubName}`,
    );
  }

  async sendWithdrawalRejected(
    to: string,
    clubName: string,
    amount: number,
    bankName: string,
    accountNumber: string,
    accountName: string,
    reason: string,
    currency = 'NGN',
  ): Promise<EmailResult> {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const formattedAmount = `${currency === 'NGN' ? '₦' : currency}${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const html = this.wrap(
      'Withdrawal Request Declined',
      `
      <div style="text-align: center; padding: 16px 0 8px 0;">
        <div style="display: inline-block; background-color: #fef2f2; border: 1px solid #fecaca; border-radius: 9999px; padding: 6px 16px; margin-bottom: 14px;">
          <span style="color: #dc2626; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px;">✕ Request Returned</span>
        </div>
        <h2 style="font-size: 34px; font-weight: 800; color: #0f172a; margin: 0 0 6px 0; letter-spacing: -0.5px;">${formattedAmount}</h2>
        <p style="font-size: 14px; color: #64748b; margin: 0; font-weight: 500;">Funds 100% restored to your club wallet balance</p>
      </div>

      <div style="background-color: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid #dc2626; border-radius: 8px; padding: 16px 20px; margin: 20px 0;">
        <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 700; color: #991b1b; text-transform: uppercase; letter-spacing: 0.5px;">Reason for Decline</p>
        <p style="margin: 0; font-size: 14px; color: #7f1d1d; line-height: 1.5; font-weight: 500;">${reason}</p>
      </div>

      <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; margin: 24px 0; border-collapse: separate; overflow: hidden;">
        <tr>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500; width: 38%;">Club / Organizer</td>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; text-align: right;">${clubName}</td>
        </tr>
        <tr>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500;">Bank / Account</td>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; text-align: right;">${bankName} (${accountNumber})</td>
        </tr>
        <tr>
          <td style="padding: 14px 20px; color: #64748b; font-size: 13px; font-weight: 500;">Wallet Status</td>
          <td style="padding: 14px 20px; text-align: right;">
            <span style="background-color: #dcfce7; color: #15803d; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 9999px;">● 100% Restored</span>
          </td>
        </tr>
      </table>

      ${this.button('Update Details & Re-Submit', `${frontendUrl}/organizer-admin/payments/withdrawals`, '#15803d')}
      ${this.p(`Best regards,<br/><strong>Openclub Golf Financial Operations</strong>`)}
      `,
      '#dc2626, #b91c1c',
    );
    return this.send(
      to,
      `Action Required: Withdrawal Request Declined (${formattedAmount})`,
      html,
      `Withdrawal rejected email sent to ${to} for ${clubName}`,
    );
  }

  async sendProVerificationStatusEmail(
    to: string,
    firstName: string,
    isVerified: boolean,
    clubName = 'your Golf Club',
  ): Promise<EmailResult> {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const recipient = firstName?.trim() || 'Pro';

    const title = isVerified
      ? 'You Are Now a Verified Club Pro'
      : 'Club Pro Verification Status Updated';

    const badgeHtml = isVerified
      ? `<div style="display: inline-block; background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 9999px; padding: 6px 16px; margin-bottom: 16px;">
           <span style="color: #059669; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px;">✓ Verified Club Professional</span>
         </div>`
      : `<div style="display: inline-block; background-color: #fef3c7; border: 1px solid #fde68a; border-radius: 9999px; padding: 6px 16px; margin-bottom: 16px;">
           <span style="color: #b45309; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px;">Verification Paused</span>
         </div>`;

    const bodyText = isVerified
      ? `Congratulations, <strong>Pro ${recipient}</strong>! Your professional coaching profile at <strong>${clubName}</strong> has been verified on Openclub Golf.`
      : `Hello <strong>${recipient}</strong>, your Verified Club Pro coaching status at <strong>${clubName}</strong> has been revoked/paused by an administrator.`;

    const detailsText = isVerified
      ? `You now have full access to <strong>My Coaching Studio</strong> in the Openclub Golf mobile app. You can publish coaching services, set your weekly availability, accept paid bookings from players across all divisions, and request payouts.`
      : `Your coaching services are currently hidden from new player bookings. Any existing confirmed lessons remain intact. Please contact your club administrator if you have questions.`;

    const html = this.wrap(
      title,
      `
      <div style="text-align: center; padding: 8px 0 12px 0;">
        ${badgeHtml}
      </div>
      ${this.p(bodyText)}
      ${this.p(detailsText)}
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; margin: 24px 0; border-collapse: separate; overflow: hidden;">
        <tr>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500; width: 40%;">Home Golf Club</td>
          <td style="padding: 14px 20px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; text-align: right;">${clubName}</td>
        </tr>
        <tr>
          <td style="padding: 14px 20px; color: #64748b; font-size: 13px; font-weight: 500;">Coaching Status</td>
          <td style="padding: 14px 20px; text-align: right;">
            <span style="background-color: ${isVerified ? '#dcfce7' : '#fef3c7'}; color: ${isVerified ? '#15803d' : '#b45309'}; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 9999px;">
              ${isVerified ? '● Verified & Active' : '● Verification Revoked'}
            </span>
          </td>
        </tr>
      </table>
      ${isVerified ? this.button('Open My Coaching Studio', `${frontendUrl}/mobile-preview`, '#009A60') : ''}
      ${this.p(`Best regards,<br/><strong>The Openclub Golf Team</strong>`)}
      `,
      isVerified ? '#065f46, #047857' : '#b45309, #92400e',
    );

    return this.send(
      to,
      isVerified
        ? `Verified Club Pro Approved — ${clubName}`
        : `Pro Coaching Verification Updated — ${clubName}`,
      html,
      `Pro verification (${isVerified ? 'verified' : 'revoked'}) email sent to ${to}`,
    );
  }

  async sendCoachBookedOnBehalfEmail(params: {
    to: string;
    playerName: string;
    proName: string;
    serviceTitle: string;
    clubName: string;
    whenLabel: string;
    bookingCode: string;
    amountFormatted: string;
    paymentStatusLabel: string;
    paystackUrl?: string | null;
    claimAccountUrl?: string | null;
    notes?: string | null;
  }) {
    const frontendUrl = (
      process.env.FRONTEND_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      'https://openclubos.com'
    ).replace(/\/+$/, '');

    const ctaHtml = params.paystackUrl
      ? this.button('Complete Payment Now', params.paystackUrl, '#009A60')
      : !params.claimAccountUrl
        ? this.button('View in My Lessons', `${frontendUrl}/mobile-preview`, '#009A60')
        : '';

    const claimAccountHtml = params.claimAccountUrl
      ? `
      <div style="margin: 22px 0; padding: 18px 20px; background-color: #f5faf6; border: 1px solid #d1fae5; border-radius: 12px;">
        <p style="margin: 0 0 6px; color: #065f46; font-size: 14px; font-weight: 700;">Claim Your Openclub Golf Account</p>
        <p style="margin: 0 0 14px; color: #475569; font-size: 13px; line-height: 1.5;">Your coach set up your golfer profile so you can manage your lessons, reschedule anytime, and track your handicap. Set your password below (link valid for 7 days).</p>
        ${this.button('Set Password & Claim Account', params.claimAccountUrl, '#0f3d2e')}
      </div>
      `
      : '';

    const html = this.wrap(
      'Golf Lesson Booked for You',
      `${params.proName} · ${params.clubName}`,
      `
      ${this.p(`Hi <strong>${params.playerName}</strong>,`)}
      ${this.p(`Your coach <strong>${params.proName}</strong> has booked a golf coaching session on your behalf at <strong>${params.clubName}</strong>.`)}
      <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 20px 0; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <tr>
          <td style="padding: 12px 18px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; width: 40%;">Booking Code</td>
          <td style="padding: 12px 18px; border-bottom: 1px solid #f1f5f9; color: #009A60; font-size: 14px; font-weight: 700; text-align: right; font-family: monospace;">${params.bookingCode}</td>
        </tr>
        <tr>
          <td style="padding: 12px 18px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px;">Lesson</td>
          <td style="padding: 12px 18px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; text-align: right;">${params.serviceTitle}</td>
        </tr>
        <tr>
          <td style="padding: 12px 18px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px;">Date &amp; Time</td>
          <td style="padding: 12px 18px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; text-align: right;">${params.whenLabel}</td>
        </tr>
        <tr>
          <td style="padding: 12px 18px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px;">Club</td>
          <td style="padding: 12px 18px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; text-align: right;">${params.clubName}</td>
        </tr>
        <tr>
          <td style="padding: 12px 18px; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px;">Lesson Fee</td>
          <td style="padding: 12px 18px; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right;">${params.amountFormatted}</td>
        </tr>
        <tr>
          <td style="padding: 12px 18px; color: #64748b; font-size: 13px;">Payment</td>
          <td style="padding: 12px 18px; color: #0f172a; font-size: 13px; font-weight: 600; text-align: right;">${params.paymentStatusLabel}</td>
        </tr>
      </table>
      ${params.notes ? this.p(`<strong>Coach Note:</strong> ${params.notes}`) : ''}
      ${ctaHtml}
      ${claimAccountHtml}
      ${this.p(`Need to reschedule? Sign in to Openclub Golf with your email address anytime.`)}
      `,
      '#065f46, #047857',
    );

    return this.send(
      params.to,
      `Lesson Booked with ${params.proName} (${params.bookingCode})`,
      html,
      `Coach on-behalf booking email (${params.bookingCode}) sent to ${params.to}`,
    );
  }
}
