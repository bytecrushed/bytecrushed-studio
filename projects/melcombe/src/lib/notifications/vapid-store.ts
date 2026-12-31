import fs from 'node:fs';
import path from 'node:path';
import { resolveDataDir } from '../data-dir.ts';
import { generateVapidKeys, type VapidKeys } from './webpush.ts';

/** VAPID keys live in data/secrets so they travel with the installation (changing them invalidates subscriptions). */
export function loadOrCreateVapid(dir: string = resolveDataDir()): VapidKeys {
  const file = path.join(dir, 'secrets', 'vapid.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const keys = generateVapidKeys();
  fs.writeFileSync(file, JSON.stringify(keys), { flag: 'wx', mode: 0o600 });
  return keys;
}
