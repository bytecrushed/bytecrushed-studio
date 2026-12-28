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
    const result = fn(handle);
    if (result && typeof result.then === 'function') {
      return result.finally(() => handle.close());
    }
    handle.close();
    return result;
  } catch (err) {
    handle.close();
    throw err;
  }
}

export function loadSiteState() {
  return withSiteDb((handle) => readFullSiteState(handle));
}
