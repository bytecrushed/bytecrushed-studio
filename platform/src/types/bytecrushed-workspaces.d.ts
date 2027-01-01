declare module '@bytecrushed/design-system' {
  export const FONT_PAIRINGS: Record<string, any>;
  export const STYLE_PRESETS: Record<string, any>;
  export const STYLE_PRESET_LIST: Array<any>;
  export const DEFAULT_THEME_CONFIG: any;
  export function resolveTheme(rawConfig?: any): any;
  export function buildThemeCssText(rawConfig?: any): string;
}

declare module '@bytecrushed/blocks' {
  export const MODULE_CATALOG: Array<any>;
  export const MODULE_MAP: Record<string, any>;
  export const BLOCK_RENDERERS: Record<string, any>;
  export function getModuleMeta(moduleId: string): any;
  export function getDefaultSectionData(moduleId: string): Record<string, any>;
  export function getDefaultLayoutId(moduleId: string): string;
  export function renderBlock(section: any, context?: any): any;
  export function SiteHeaderBlock(props: any): any;
  export function SiteFooterBlock(props: any): any;
  export function SitePageRenderer(props: any): any;
}

declare module '@bytecrushed/recipes' {
  export const INDUSTRY_RECIPES: Record<string, any>;
  export const INDUSTRY_RECIPE_LIST: Array<any>;
  export function getIndustryRecipe(industry: string): any;
  export function buildSiteSeedFromRecipe(opts?: any): any;
  export function buildLegalDocs(opts?: any): Array<any>;
  export function buildAddonModulePatch(opts?: any): { pages: any[]; seedRecords: Record<string, any[]> };
}

declare module '@bytecrushed/site-db' {
  export const SANITIZED_CLIENT_TABLES: string[];
  export function openSiteDb(dbPath: string): { sqlite: any; db: any; close: () => void };
  export function seedSiteFromSeedData(handle: any, seedData: any): { seeded: boolean };
  export function readFullSiteState(handle: any): any;
  export function addModulePagesToSiteDb(handle: any, patch: any): { pagesAdded: number };
  export function saveBuilderState(handle: any, payload: any): any;
  export function cloneAndSanitizeSiteDb(sourceDbPath: string, targetDbPath: string, opts?: any): any;
}

declare module '@bytecrushed/generator' {
  export const STUDIO_ROOT: string;
  export function resolveProjectsRoot(): string;
  export function resolveSiteDir(slug: string): string;
  export function generateClientSite(opts: any): any;
  export function cloneClientSite(opts: any): any;
  export function ensureHostedNodeModules(projectDir: string, rootNodeModulesDir?: string | null): string;
  export function buildClientSite(projectDir: string, opts?: any): Promise<any>;
  export function exportBuyoutZip(opts: any): Promise<{
    zipPath: string;
    sizeBytes: number;
    filesCount: number;
    rewrittenMediaCount: number;
  }>;
}

declare module '@bytecrushed/hosting' {
  export const DEFAULT_IDLE_TIMEOUT_MS: number;
  export function getHostingDefaults(): any;
  export function setHostingDefaults(patch?: any): any;
  export function isAlwaysOnStatus(status: string): boolean;
  export function allocatePort(preferredPort?: number | null): Promise<number>;
  export function startHostedSite(slug: string, opts?: any): Promise<any>;
  export function touchHostedSite(slug: string): any;
  export function ensureHostedSiteRunning(slug: string, opts?: any): Promise<any>;
  export function stopHostedSite(slug: string): Promise<any>;
  export function getHostedSiteStatus(slug: string): any;
  export function listHostedSites(): Array<any>;
  export function stopAllHostedSites(): Promise<void>;
  export function isInside(root: string, child: string): boolean;
  export function prepareCustomApp(input: any, opts?: any): any;
  export function startOptionsForApp(row: any, opts?: any): any;
  export function createAppJwt(opts: any): string;
  export function getInstallationToken(opts: any): Promise<{ token: string; expiresAt: string }>;
  export function isValidRepo(fullName: string): boolean;
  export function parsePushEvent(payload: any): { repo: string; branch: string; sha: string } | null;
  export function verifyGithubSignature(secret: string, rawBody: Buffer | string, header: string | null): boolean;
  export function planBackup(opts: any): any;
  export function snapshotSqlite(dbPath: string, destPath: string): string;
}

declare module '@bytecrushed/cloudflare' {
  export function isCloudflareLiveConfigured(env?: any): boolean;
  export function verifyCloudflareToken(opts?: any): Promise<any>;
  export function listCloudflareAccounts(opts?: any): Promise<any>;
  export function listCloudflareTunnels(opts?: any): Promise<any>;
  export function createCloudflareTunnel(params?: any, opts?: any): Promise<any>;
  export function getCloudflareTunnelToken(tunnelId: string, opts?: any): Promise<any>;
  export function ensureCloudflareTunnel(params?: any, opts?: any): Promise<any>;
  export function ensureR2Buckets(params?: any, opts?: any): Promise<any>;
  export function listCloudflareZones(opts?: any): Promise<any>;
  export function listDnsRecords(zoneId: string, opts?: any): Promise<any>;
  export function createDnsRecord(zoneId: string, record: any, opts?: any): Promise<any>;
  export function updateDnsRecord(zoneId: string, recordId: string, record: any, opts?: any): Promise<any>;
  export function deleteDnsRecord(zoneId: string, recordId: string, opts?: any): Promise<any>;
  export function getTunnelConfiguration(opts?: any): Promise<any>;
  export function putTunnelConfiguration(ingress: any[], opts?: any): Promise<any>;
  export function createCloudflareZone(domain: string, opts?: any): Promise<any>;
  export function checkNameserverDelegation(zoneId: string, opts?: any): Promise<any>;
  export function listZoneDnsRecords(zoneId: string, opts?: any): Promise<Array<any>>;
  export function deleteDnsRecord(zoneId: string, recordId: string, opts?: any): Promise<any>;
  export function upsertDnsRecord(zoneId: string, record: any, opts?: any): Promise<any>;
  export function discoverExternalDnsRecords(domain: string, opts?: any): Promise<any>;
  export function snapshotAndImportExternalDns(params: any, opts?: any): Promise<{ snapshot: any; importedCount: number }>;
  export function provisionEmailDomainDns(params: any, opts?: any): Promise<any>;
  export function cutoverDomainMxToOpenSrs(params: any, opts?: any): Promise<any>;
  export function revertDomainMxFromSnapshot(params: any, opts?: any): Promise<any>;
  export function provisionSiteEdgeSecurity(params: any, opts?: any): Promise<any>;
  export function provisionTurnstileWidget(params: any, opts?: any): Promise<any>;
  export function provisionWebAnalyticsBeacon(params: any, opts?: any): Promise<any>;
  export function provisionResendDomainOnCloudflare(params: any, opts?: any): Promise<any>;
  export function isR2LiveConfigured(env?: any): boolean;
  export function testR2Connection(opts?: any): Promise<any>;
  export function createPresignedR2DownloadUrl(params: any): any;
  export function verifySimulatedR2SignedUrl(params: any): boolean;
  export function uploadObjectToR2(params: any): Promise<any>;
  export function downloadObjectFromR2(params: any): Promise<Buffer>;
  export function uploadOffsiteSiteBackup(params: any): Promise<any>;
}

declare module '@bytecrushed/email-hosting' {
  export const EMAIL_STORAGE_TIERS: Record<'standard' | 'pro', { id: 'standard' | 'pro'; name: string; quotaMb: number; monthlyGbp: number }>;
  export function normalizeDomain(domain: string): string;
  export function normalizeCluster(cluster?: string): 'a' | 'b';
  export function getOpenSrsClusterConfig(cluster?: string, domain?: string): {
    cluster: 'a' | 'b';
    mxHost: string;
    mxPriority: number;
    mailCname: string;
    imapHost: string;
    imapPort: number;
    smtpHost: string;
    smtpPort: number;
    spfInclude: string;
    apiBase: string;
    webmailHost: string;
  };
  export function detectEmailProviderFromMx(mxRecords: Array<any>): string;
  export function generateDkimKeyPair(selector?: string): {
    selector: string;
    privateKeyPem: string;
    publicKeyBase64: string;
    dnsName: string;
    txtValue: string;
  };
  export function generateAppleMobileconfig(params: any): string;
  export function generateAutoconfigXml(params: any): string;
  export function isEmailProviderLiveConfigured(env?: any): boolean;
  export function createOpenSrsProvider(config?: any): any;
  export function createSimulatedEmailProvider(opts?: any): any;
  export function resetSimulatedEmailState(): void;
  export function getEmailProvider(env?: any, opts?: any): any;
}
