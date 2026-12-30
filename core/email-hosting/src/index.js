import { createOpenSrsProvider } from './opensrs.js';
import { createSimulatedEmailProvider, resetSimulatedEmailState } from './simulated.js';

export {
  EMAIL_STORAGE_TIERS,
  detectEmailProviderFromMx,
  generateAppleMobileconfig,
  generateAutoconfigXml,
  generateDkimKeyPair,
  getOpenSrsClusterConfig,
  normalizeCluster,
  normalizeDomain
} from './helpers.js';

export { createOpenSrsProvider, createSimulatedEmailProvider, resetSimulatedEmailState };

export function isEmailProviderLiveConfigured(env = process.env) {
  return Boolean(env.OPENSRS_EMAIL_USER?.trim() && env.OPENSRS_EMAIL_PASSWORD?.trim());
}

export function getEmailProvider(env = process.env, opts = {}) {
  if (isEmailProviderLiveConfigured(env)) {
    return createOpenSrsProvider({ env, ...opts });
  }
  return createSimulatedEmailProvider({ cluster: env.OPENSRS_EMAIL_CLUSTER || 'a', ...opts });
}
