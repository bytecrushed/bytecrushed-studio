import path from 'node:path';
import { openSiteDb, readFullSiteState } from '../db/index.js';

export function getSiteDbPath() {
  return process.env.SITE_DB_PATH
    ? path.resolve(process.env.SITE_DB_PATH)
    : path.join(process.cwd(), 'data', 'site.db');
}

export function withSiteDb(fn) {
  const handle = openSiteDb(getSiteDbPath());
  try {
    return fn(handle);
  } finally {
    handle.close();
  }
}

export function loadSiteState() {
  return withSiteDb((handle) => readFullSiteState(handle));
}
