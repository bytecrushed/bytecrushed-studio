import crypto from 'node:crypto';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { twoFactor } from 'better-auth/plugins';
import { getDb } from '@/db';
import * as schema from '@/db/schema';
import { sendPlatformEmail } from './email';

function resolveAuthSecret(): string {
  const configured = process.env.BETTER_AUTH_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.NEXT_PHASE !== 'phase-production-build'
  ) {
    throw new Error(
      'BETTER_AUTH_SECRET (min 32 chars) is required in production. Run `npm run env:init` or set it in .env.'
    );
  }
  return crypto
    .createHash('sha256')
    .update(`bytecrushed-dev-auth-secret:${process.cwd()}`)
    .digest('hex');
}

function resolveBaseUrl(): string {
  return (
    process.env.BETTER_AUTH_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    'http://localhost:3000'
  );
}

export const auth = betterAuth({
  appName: 'bytecrushed studios',
  baseURL: resolveBaseUrl(),
  secret: resolveAuthSecret(),
  database: drizzleAdapter(getDb(), {
    provider: 'sqlite',
    schema
  }),
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'client',
        input: false
      }
    }
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION === 'true',
    minPasswordLength: 8,
    async sendResetPassword({ user, url }) {
      await sendPlatformEmail({
        to: user.email,
        subject: 'Reset your bytecrushed password',
        text: `Hi ${user.name},\n\nReset your bytecrushed password using the link below:\n${url}\n\nIf you did not request this, you can safely ignore this email.`,
        html: `
          <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:32px;background:#0b0c0e;color:#f4f2ee;border-radius:12px;">
            <p style="font-size:12px;letter-spacing:0.12em;color:#3404d1;margin:0 0 12px;">bytecrushed Account Security</p>
            <h1 style="font-size:22px;margin:0 0 12px;">Reset your password</h1>
            <p style="color:#4f4f66;line-height:1.6;margin:0 0 24px;">Hi ${user.name}, click below to set a new password for your bytecrushed account.</p>
            <a href="${url}" style="display:inline-block;padding:12px 22px;background:#f4f2ee;color:#0b0c0e;text-decoration:none;border-radius:8px;font-weight:600;">Reset Password</a>
            <p style="color:#71717a;font-size:12px;margin:24px 0 0;">If you didn't request a password reset, ignore this email.</p>
          </div>
        `
      });
    }
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }) {
      await sendPlatformEmail({
        to: user.email,
        subject: 'Verify your bytecrushed email address',
        text: `Hi ${user.name},\n\nConfirm your email address for bytecrushed:\n${url}`,
        html: `
          <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:32px;background:#0b0c0e;color:#f4f2ee;border-radius:12px;">
            <p style="font-size:12px;letter-spacing:0.12em;color:#3404d1;margin:0 0 12px;">bytecrushed</p>
            <h1 style="font-size:22px;margin:0 0 12px;">Verify your email</h1>
            <p style="color:#4f4f66;line-height:1.6;margin:0 0 24px;">Hi ${user.name}, confirm your email address to activate your bytecrushed account and portal access.</p>
            <a href="${url}" style="display:inline-block;padding:12px 22px;background:#f4f2ee;color:#0b0c0e;text-decoration:none;border-radius:8px;font-weight:600;">Verify Email</a>
          </div>
        `
      });
    }
  },
  plugins: [
    twoFactor({
      issuer: 'bytecrushed studios',
      otpOptions: {
        async sendOTP({ user, otp }) {
          await sendPlatformEmail({
            to: user.email,
            subject: `Your bytecrushed verification code: ${otp}`,
            text: `Your bytecrushed 2FA code is ${otp}. It expires shortly.`,
            html: `
              <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:32px;background:#0b0c0e;color:#f4f2ee;border-radius:12px;">
                <p style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#3404d1;margin:0 0 12px;">Two-Factor Authentication</p>
                <h1 style="font-size:22px;margin:0 0 12px;">Your verification code</h1>
                <p style="font-size:32px;font-weight:700;letter-spacing:0.2em;margin:16px 0 24px;">${otp}</p>
                <p style="color:#71717a;font-size:12px;margin:0;">If you didn't try to sign in, change your password immediately.</p>
              </div>
            `
          });
        }
      }
    }),
    nextCookies()
  ]
});

export type PlatformSession = typeof auth.$Infer.Session;
