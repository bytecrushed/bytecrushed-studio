/**
 * Per-project Workspace capabilities.
 *
 * Capability ids match the portal permission ids so one vocabulary drives both "what this project has"
 * (capabilities, set automatically and overridable by Bytecrushed admins) and "what this person may do"
 * (membership permissions). A person can only use a capability that is enabled for the project.
 */
export const CAPABILITY_IDS = [
  'content', 'media', 'store', 'blog', 'bookings', 'events', 'jobs', 'contact', 'newsletter',
  'email', 'analytics', 'exports', 'team', 'chat', 'domains', 'billing', 'hosting', 'preview', 'app_link'
] as const;

export type CapabilityId = (typeof CAPABILITY_IDS)[number];
export type ProjectKind = 'builder' | 'custom';

// Order add-on module id -> capability it unlocks.
const MODULE_CAPABILITY: Record<string, CapabilityId> = {
  store: 'store',
  booking: 'bookings',
  events: 'events',
  blog: 'blog',
  jobs: 'jobs'
};

const MODULE_CAPABILITIES = new Set<CapabilityId>(['store', 'blog', 'bookings', 'events', 'jobs']);

const BUILDER_BASE: CapabilityId[] = [
  'content', 'media', 'contact', 'newsletter', 'analytics', 'exports', 'team', 'chat', 'domains', 'billing', 'hosting', 'preview'
];

// A custom app has its own management portal: Workspace shows only Bytecrushed services plus a link to it.
const CUSTOM_BASE: CapabilityId[] = ['chat', 'domains', 'billing', 'hosting', 'app_link'];

export interface CapabilityInput {
  projectKind?: string | null;
  /** Add-on module ids the project was ordered with; null when unknown (legacy or hand-made projects). */
  modules?: string[] | null;
  planTier?: string | null;
  emailEnabled?: boolean;
  overrides?: Record<string, unknown> | null;
}

export type CapabilitySource = 'auto' | 'override';

export interface ResolvedCapabilities {
  projectKind: ProjectKind;
  enabled: CapabilityId[];
  sources: Partial<Record<CapabilityId, CapabilitySource>>;
  /** Capabilities that are off automatically, so admins can see what they could switch on. */
  autoOff: CapabilityId[];
}

export function isCapabilityId(value: string): value is CapabilityId {
  return (CAPABILITY_IDS as readonly string[]).includes(value);
}

export function parseOverrides(json: string | null | undefined): Record<string, boolean> {
  try {
    return sanitizeOverrides(JSON.parse(json || '{}'));
  } catch {
    return {};
  }
}

export function sanitizeOverrides(value: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (value && typeof value === 'object') {
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      if ((CAPABILITY_IDS as readonly string[]).includes(key) && typeof v === 'boolean') out[key] = v;
    }
  }
  return out;
}

export function resolveCapabilities(input: CapabilityInput): ResolvedCapabilities {
  const projectKind: ProjectKind = input.projectKind === 'custom' ? 'custom' : 'builder';
  const auto = new Set<CapabilityId>(projectKind === 'custom' ? CUSTOM_BASE : BUILDER_BASE);

  if (projectKind === 'builder') {
    if (input.modules == null) {
      // Unknown order: never hide something that may hold data.
      for (const cap of MODULE_CAPABILITIES) auto.add(cap);
      auto.add('email');
    } else {
      for (const id of input.modules) {
        const cap = MODULE_CAPABILITY[id];
        if (cap) auto.add(cap);
      }
      if (input.planTier === 'commerce') auto.add('store');
      if (input.emailEnabled) auto.add('email');
    }
  }

  const overrides = sanitizeOverrides(input.overrides);
  const sources: ResolvedCapabilities['sources'] = {};
  const enabled: CapabilityId[] = [];
  for (const id of CAPABILITY_IDS) {
    const override = overrides[id];
    const on = override === undefined ? auto.has(id) : override;
    if (on) enabled.push(id);
    sources[id] = override === undefined ? 'auto' : 'override';
  }
  const autoOff = CAPABILITY_IDS.filter((id) => !auto.has(id));
  return { projectKind, enabled, sources, autoOff };
}
