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
  export function SitePageRenderer(props: any): any;
}

declare module '@bytecrushed/recipes' {
  export const INDUSTRY_RECIPES: Record<string, any>;
  export const INDUSTRY_RECIPE_LIST: Array<any>;
  export function getIndustryRecipe(industry: string): any;
  export function buildSiteSeedFromRecipe(opts?: any): any;
  export function buildLegalDocs(opts?: any): Array<any>;
}

declare module '@bytecrushed/site-db' {
  export const SANITIZED_CLIENT_TABLES: string[];
  export function openSiteDb(dbPath: string): { sqlite: any; db: any; close: () => void };
  export function seedSiteFromSeedData(handle: any, seedData: any): { seeded: boolean };
  export function readFullSiteState(handle: any): any;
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
}

declare module '@bytecrushed/hosting' {
  export const DEFAULT_IDLE_TIMEOUT_MS: number;
  export function isAlwaysOnStatus(status: string): boolean;
  export function allocatePort(preferredPort?: number | null): Promise<number>;
  export function startHostedSite(slug: string, opts?: any): Promise<any>;
  export function touchHostedSite(slug: string): any;
  export function ensureHostedSiteRunning(slug: string, opts?: any): Promise<any>;
  export function stopHostedSite(slug: string): Promise<any>;
  export function getHostedSiteStatus(slug: string): any;
  export function listHostedSites(): Array<any>;
  export function stopAllHostedSites(): Promise<void>;
}
