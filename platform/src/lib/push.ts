import fs from 'node:fs';
import path from 'node:path';
import * as webpushNamespace from 'web-push';
import { eq, inArray } from 'drizzle-orm';
import { getDb, pushSubscriptions, resolvePlatformDbPath, siteMemberships, user as userTable } from '@/db';
import { sendPlatformEmail } from '@/lib/email';
import { hasModulePermission } from '@/lib/guards';
import { getSetting, setPlatformSettings } from '@/lib/platform-settings';

const webpush = (webpushNamespace as any).default || webpushNamespace;

interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

let cachedVapid: VapidKeys | null = null;

export function getVapidKeys(): VapidKeys {
  const settingPub = getSetting('push.vapidPublicKey');
  const settingPriv = getSetting('push.vapidPrivateKey');
  if (settingPub && settingPriv) {
    cachedVapid = { publicKey: settingPub, privateKey: settingPriv };
    return cachedVapid;
  }

  if (cachedVapid) return cachedVapid;

  const keyFile = path.join(path.dirname(resolvePlatformDbPath()), 'vapid-keys.json');
  if (fs.existsSync(keyFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
      if (parsed?.publicKey && parsed?.privateKey) {
        cachedVapid = parsed;
        return cachedVapid!;
      }
    } catch {
      // regenerate below
    }
  }

  const generated: VapidKeys = webpush.generateVAPIDKeys();
  fs.mkdirSync(path.dirname(keyFile), { recursive: true });
  fs.writeFileSync(keyFile, JSON.stringify(generated, null, 2), { mode: 0o600 });
  cachedVapid = generated;
  return generated;
}

export function generateAndSaveVapidKeys(actorUserId: string | null = null): { publicKey: string } {
  const generated: VapidKeys = webpush.generateVAPIDKeys();
  setPlatformSettings(
    {
      'push.vapidPublicKey': generated.publicKey,
      'push.vapidPrivateKey': generated.privateKey
    },
    [],
    actorUserId
  );
  cachedVapid = generated;
  return { publicKey: generated.publicKey };
}

export function getVapidPublicKey(): string {
  return getVapidKeys().publicKey;
}

export async function notifySiteTeam({
  siteId,
  siteSlug,
  siteName,
  moduleId,
  title,
  body,
  url
}: {
  siteId: string;
  siteSlug: string;
  siteName: string;
  moduleId: string;
  title: string;
  body: string;
  url?: string;
}) {
  const db = getDb();
  const members = db
    .select({
      userId: siteMemberships.userId,
      role: siteMemberships.role,
      permissionsJson: siteMemberships.permissionsJson,
      email: userTable.email
    })
    .from(siteMemberships)
    .innerJoin(userTable, eq(siteMemberships.userId, userTable.id))
    .where(eq(siteMemberships.siteId, siteId))
    .all()
    .filter((m) => hasModulePermission(m, moduleId));

  const userIds = members.map((m) => m.userId);
  const emails = members.map((m) => m.email).filter(Boolean);

  let pushSent = 0;
  let pushFailed = 0;

  if (userIds.length > 0) {
    const subs = db
      .select()
      .from(pushSubscriptions)
      .where(inArray(pushSubscriptions.userId, userIds))
      .all();

    if (subs.length > 0) {
      const keys = getVapidKeys();
      const configuredSubject = getSetting('push.vapidSubject');
      const contactEmail = getSetting('site.contactEmail');
      const subject =
        configuredSubject && configuredSubject !== 'mailto:support@bytecrushed.com'
          ? configuredSubject
          : contactEmail
            ? `mailto:${contactEmail}`
            : 'mailto:support@bytecrushed.com';
      webpush.setVapidDetails(subject, keys.publicKey, keys.privateKey);

      const payload = JSON.stringify({
        title,
        body,
        url: url || `/workspace/${siteSlug}`
      });

      for (const sub of subs) {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth }
            },
            payload
          );
          pushSent += 1;
        } catch (err: any) {
          pushFailed += 1;
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, sub.id)).run();
          }
        }
      }
    }
  }

  const appUrl = getSetting('site.appUrl').replace(/\/+$/, '');
  let emailResult: { sent: boolean; provider: string } = { sent: false, provider: 'none' };
  if (emails.length > 0) {
    emailResult = await sendPlatformEmail({
      to: emails,
      subject: `[${siteName}] ${title}`,
      text: `${title}\n\n${body}\n\nOpen Workspace: ${appUrl}${url || `/workspace/${siteSlug}`}`,
      html: `<div style="font-family:system-ui,sans-serif;padding:16px"><h2>${title}</h2><p>${body}</p><p><a href="${appUrl}${url || `/workspace/${siteSlug}`}">Open in bytecrushed workspace</a></p></div>`
    });
  }

  return {
    recipients: members.length,
    pushSent,
    pushFailed,
    emailProvider: emailResult.provider
  };
}
