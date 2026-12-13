import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  CreditCard,
  Eye,
  Hammer,
  HelpCircle,
  Image,
  LayoutTemplate,
  MessageSquare,
  Monitor,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Users
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScaledPreviewFrame } from '@/components/ScaledPreviewFrame';
import { ColorSeedSwatches, ThemeColorsDialog } from '@/components/ThemeColorEditor';
import { DEFAULT_THEME_SEEDS } from '@/lib/themeDefaults';
import { groupModulesByCategory } from '@/lib/moduleCategories';
import { MODULE_PAGE_ROUTES, getEffectiveModuleMode, getModuleDisplayName, isPageCapableModule } from '@/lib/pageRoutes';
import { NAV_DISPLAY_OPTIONS, getHeaderNavDisplayFallback, getModuleNavDisplay, isModuleNavVisible } from '@/lib/moduleNavigation';
import { getModuleIcon } from '@/lib/moduleIcons';

const LEGACY_BASE_HEADER_LAYOUTS = {
  'foundation-default': 'header-classic',
  'classic-bar': 'header-classic',
  'centered-editorial': 'header-centered',
  'split-statement': 'header-split',
  'overlay-masthead': 'header-overlay',
  'utility-rail': 'header-utility',
  'fullscreen-masthead': 'header-masthead'
};

const LEGACY_BASE_FOOTER_LAYOUTS = {
  'foundation-default': 'footer-minimal',
  'classic-bar': 'footer-compact',
  'centered-editorial': 'footer-centered',
  'split-statement': 'footer-statement',
  'overlay-masthead': 'footer-wide',
  'utility-rail': 'footer-columns',
  'fullscreen-masthead': 'footer-statement'
};

const LEGACY_BASE_MOBILE_LAYOUTS = {
  'foundation-default': 'mobile-sheet',
  'classic-bar': 'mobile-sheet',
  'centered-editorial': 'mobile-sheet',
  'split-statement': 'mobile-sheet',
  'overlay-masthead': 'mobile-sheet',
  'utility-rail': 'mobile-sheet',
  'fullscreen-masthead': 'mobile-sheet'
};

function normalizeBaseLayoutId(layoutId, group) {
  if (group === 'header' && layoutId === 'header-foundation') return 'header-classic';
  if (group === 'footer' && layoutId === 'footer-foundation') return 'footer-minimal';
  if (group === 'mobile') return 'mobile-sheet';
  return layoutId;
}

function resolveBaseLayoutId(config, group, layouts) {
  const cfg = config || {};
  const direct = normalizeBaseLayoutId(
    group === 'header' ? cfg.headerLayout : group === 'footer' ? cfg.footerLayout : cfg.mobileLayout,
    group
  );
  const legacy = normalizeBaseLayoutId(
    group === 'header'
      ? LEGACY_BASE_HEADER_LAYOUTS[cfg.layout]
      : group === 'footer'
        ? LEGACY_BASE_FOOTER_LAYOUTS[cfg.layout]
        : LEGACY_BASE_MOBILE_LAYOUTS[cfg.layout],
    group
  );
  const groupLayouts = (layouts || []).filter((layout) => (layout.group || 'header') === group);
  const fallback =
    groupLayouts.find((layout) => layout.default)?.id || groupLayouts[0]?.id || '';
  return direct || legacy || fallback;
}


function ModuleNavNameInput({ value, placeholder, disabled, onCommit }) {
  const [draft, setDraft] = useState(value || '');
  useEffect(() => {
    setDraft(value || '');
  }, [value]);
  const commit = () => {
    const next = draft.trim();
    if (next !== (value || '')) onCommit(next);
  };
  return (
    <Input
      value={draft}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
      className="h-6 w-28 px-1.5 text-[10px]"
    />
  );
}

export function WebsiteBuilderPage({
  project,
  modules,
  foundationStyles,
  typeStyles,
  onUpdateProject,
  onInstallModule,
  onRemoveModule,
  onUpdateModuleConfig,
  onGenerate,
  onOpenProjectTab
}) {
  const activeProject = project;
  const [themeAccents, setThemeAccents] = useState(() => [...DEFAULT_THEME_SEEDS.accents]);
  const [themeBackgrounds, setThemeBackgrounds] = useState(() => [
    ...DEFAULT_THEME_SEEDS.backgrounds
  ]);
  const [colorsOpen, setColorsOpen] = useState(false);
  const [foundationStyleId, setFoundationStyleId] = useState('minimal');
  const [typeStyleId, setTypeStyleId] = useState('editorial-contrast');
  const [themeMode, setThemeMode] = useState('light');
  const [themeRadius, setThemeRadius] = useState('0.5rem');
  const [thinLines, setThinLines] = useState(true);
  const [separatePages, setSeparatePages] = useState([]);
  const [newOwnerPassword, setNewOwnerPassword] = useState('');
  const [genReport, setGenReport] = useState(null);
  const [busy, setBusy] = useState(false);

  // Layout Picker & Live Preview state
  const [layoutModalMod, setLayoutModalMod] = useState(null);
  const [layoutPickerGroup, setLayoutPickerGroup] = useState('');
  const [previewLayoutId, setPreviewLayoutId] = useState('');
  const [layoutPreviewViewport, setLayoutPreviewViewport] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  // Modules panel organization state
  const [modulesTab, setModulesTab] = useState('installed'); // 'installed' | 'available'
  const [moduleSearch, setModuleSearch] = useState('');
  const [moduleTier, setModuleTier] = useState('all'); // 'all' | 'basic' | 'functional'

  useEffect(() => {
    if (activeProject) {
      setThemeAccents(
        activeProject.themeAccents?.length
          ? [...activeProject.themeAccents]
          : [...DEFAULT_THEME_SEEDS.accents]
      );
      setThemeBackgrounds(
        activeProject.themeBackgrounds?.length
          ? [...activeProject.themeBackgrounds]
          : [...DEFAULT_THEME_SEEDS.backgrounds]
      );
      setFoundationStyleId(activeProject.foundationStyleId || 'minimal');
      setTypeStyleId(activeProject.typeStyleId || 'editorial-contrast');
      setThemeMode(
        activeProject.themeMode === 'dark' || activeProject.themeMode === 'light'
          ? activeProject.themeMode
          : 'auto'
      );
      setThemeRadius(activeProject.themeTokens?.radius || '0.5rem');
      setThinLines(activeProject.themeTokens?.thinLines !== false);
      setSeparatePages(activeProject.homepageConfig?.separatePages || []);
      setNewOwnerPassword('');
    }
  }, [activeProject]);

  if (!activeProject) return null;

  const sortedTypeStyles = [...Object.values(typeStyles || {})].sort(
    (a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name)
  );

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        themeAccents,
        themeBackgrounds,
        foundationStyleId,
        typeStyleId,
        themeMode,
        themeTokens: {
          ...(activeProject.themeTokens || {}),
          radius: themeRadius,
          thinLines
        },
        homepageConfig: {
          separatePages
        }
      };
      if (newOwnerPassword.trim()) {
        payload.ownerPassword = newOwnerPassword;
      }
      await onUpdateProject(activeProject.slug, payload);
      setNewOwnerPassword('');
      const res = await onGenerate(activeProject.slug, { syncModules: true });
      setGenReport(res.report);
    } finally {
      setBusy(false);
    }
  };

  const modulesById = new Map((modules || []).map((m) => [m.id, m]));
  const installedPageModules = Object.keys(activeProject.modules || {})
    .filter((id) => isPageCapableModule(id))
    .map((id) => ({
      id,
      name: activeProject.modules[id]?.name || MODULE_PAGE_ROUTES[id]?.label || id,
      route: MODULE_PAGE_ROUTES[id]?.path || '/'
    }));

  const toggleSeparatePage = (modId) => {
    setSeparatePages((prev) =>
      prev.includes(modId) ? prev.filter((id) => id !== modId) : [...prev, modId]
    );
  };

  const orderedNonBaseIds = (() => {
    const installedKeys = Object.keys(activeProject.modules || {}).filter((id) => id !== 'base');
    const explicit = Array.isArray(activeProject.moduleOrder) ? activeProject.moduleOrder : [];
    const list = [];
    for (const id of explicit) {
      if (id !== 'base' && installedKeys.includes(id) && !list.includes(id)) list.push(id);
    }
    for (const id of installedKeys) {
      if (!list.includes(id)) list.push(id);
    }
    return list;
  })();

  const baseShellMod = activeProject.modules?.base ? modulesById.get('base') || null : null;
  const activeHeaderLayoutId = resolveBaseLayoutId(
    activeProject.modules?.base?.config || {},
    'header',
    baseShellMod?.layouts
  );
  const orderedSiteModules = orderedNonBaseIds.map((id) => modulesById.get(id)).filter(Boolean);
  const installedCount = (baseShellMod ? 1 : 0) + orderedSiteModules.length;
  const availableModules = (modules || []).filter((m) => !activeProject.modules?.[m.id]);

  const currentHomepageCfg = { separatePages };

  const handleMoveModule = async (modId, delta) => {
    const idx = orderedNonBaseIds.indexOf(modId);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= orderedNonBaseIds.length) return;
    const nextOrder = [...orderedNonBaseIds];
    [nextOrder[idx], nextOrder[target]] = [nextOrder[target], nextOrder[idx]];
    setBusy(true);
    try {
      await onUpdateProject(activeProject.slug, { moduleOrder: nextOrder });
    } finally {
      setBusy(false);
    }
  };

  const setModulePlacement = async (modId, separate) => {
    const next = separate
      ? Array.from(new Set([...separatePages, modId]))
      : separatePages.filter((id) => id !== modId);
    setSeparatePages(next);
    setBusy(true);
    try {
      await onUpdateProject(activeProject.slug, { homepageConfig: { separatePages: next } });
    } finally {
      setBusy(false);
    }
  };

  const setModuleNav = async (modId, updates) => {
    setBusy(true);
    try {
      await onUpdateModuleConfig(activeProject.slug, modId, updates);
    } finally {
      setBusy(false);
    }
  };

  // Compute which installed modules are required by other installed modules or enabled Home sections
  const requiredByMap = (() => {
    const map = {};
    const addReq = (targetId, reason) => {
      if (!targetId) return;
      if (!map[targetId]) map[targetId] = [];
      if (!map[targetId].includes(reason)) map[targetId].push(reason);
    };
    for (const id of Object.keys(activeProject.modules || {})) {
      const m = modulesById.get(id);
      for (const dep of m?.dependencies || []) {
        if (dep !== 'base') addReq(dep, m?.name || id);
      }
    }
    return map;
  })();

  // Compute the exact auto-generated header/footer nav from the source of truth
  const buildNavigationPreview = (target) => {
    const hasHomeContent = orderedSiteModules.some((m) => m.id !== 'login' && getEffectiveModuleMode(m.id, currentHomepageCfg) !== 'separate');
    const items = hasHomeContent
      ? [{ id: 'home', moduleId: 'home', label: 'Home', href: '/', display: target === 'footer' ? 'text' : getHeaderNavDisplayFallback(activeHeaderLayoutId) }]
      : [];
    let landingAssigned = hasHomeContent;
    for (const mod of orderedSiteModules) {
      if (mod.id === 'login') continue;
      const modRoute = MODULE_PAGE_ROUTES[mod.id];
      if (!modRoute) continue;
      const config = activeProject.modules?.[mod.id]?.config || {};
      const visible = isModuleNavVisible(config);
      const display = getModuleNavDisplay(config, target, activeHeaderLayoutId);
      const label = String(config.navLabel || '').trim() || modRoute.label;
      if (!landingAssigned) {
        landingAssigned = true;
        if (visible) items.push({ id: mod.id, moduleId: mod.id, label, href: '/', display });
        continue;
      }
      const isSep = getEffectiveModuleMode(mod.id, currentHomepageCfg) === 'separate';
      if (visible) {
        items.push({
          id: mod.id,
          moduleId: mod.id,
          label,
          href: isSep ? modRoute.path : `/#section-${mod.id}`,
          display
        });
      }
    }
    return items;
  };
  const headerNavPreview = buildNavigationPreview('header');
  const footerNavPreview = buildNavigationPreview('footer');
  const headerUtilityBadges = [
    ...(activeProject.modules?.store ? ['Basket'] : []),
    ...(activeProject.modules?.login ? ['Sign In / Account'] : [])
  ];

  const filteredAvailable = availableModules.filter((m) => {
    const q = moduleSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      getModuleDisplayName(m.id, m.name).toLowerCase().includes(q) ||
      m.name.toLowerCase().includes(q) ||
      m.id.toLowerCase().includes(q) ||
      (m.description || '').toLowerCase().includes(q) ||
      (m.category || '').toLowerCase().includes(q);
    const matchesTier =
      moduleTier === 'all' || (m.moduleType || 'basic') === moduleTier;
    return matchesSearch && matchesTier;
  });
  const groupedAvailable = groupModulesByCategory(filteredAvailable);

  const renderInstalledModuleRow = (mod, { extraBadge = null, orderIdx = null, canMoveUp = false, canMoveDown = false } = {}) => {
    const reg = activeProject.modules?.[mod.id];
    const moduleConfig = reg?.config || {};
    const displayName = getModuleDisplayName(mod.id, mod.name, moduleConfig);
    const activeLayoutId = moduleConfig.layout || (mod.layouts || []).find((l) => l.default)?.id;
    const activeLayoutObj = (mod.layouts || []).find((l) => l.id === activeLayoutId);
    const reqReasons = requiredByMap[mod.id] || [];
    const cannotRemove = mod.required || reqReasons.length > 0;
    const Icon = getModuleIcon(mod.id);
    const metaBits = [];

    if (mod.id === 'base') {
      const baseConfig = reg?.config || {};
      const headerLayout = (mod.layouts || []).find(
        (layout) => layout.id === resolveBaseLayoutId(baseConfig, 'header', mod.layouts)
      );
      const footerLayout = (mod.layouts || []).find(
        (layout) => layout.id === resolveBaseLayoutId(baseConfig, 'footer', mod.layouts)
      );
      const mobileLayout = (mod.layouts || []).find(
        (layout) => layout.id === resolveBaseLayoutId(baseConfig, 'mobile', mod.layouts)
      );
      if (headerLayout) metaBits.push(`Header: ${headerLayout.name}`);
      if (footerLayout) metaBits.push(`Footer: ${footerLayout.name}`);
      if (mobileLayout) metaBits.push(`Mobile: ${mobileLayout.name}`);
    } else {
      if (activeLayoutObj) metaBits.push(activeLayoutObj.name);
      metaBits.push(mod.moduleType === 'functional' ? 'Functional' : 'Basic');
    }
    const isPageModule = isPageCapableModule(mod.id);
    const isLogin = mod.id === 'login';
    const isSeparate = separatePages.includes(mod.id);
    const showInNav = isModuleNavVisible(moduleConfig);
    const headerDisplay = getModuleNavDisplay(moduleConfig, 'header', activeHeaderLayoutId);
    const footerDisplay = getModuleNavDisplay(moduleConfig, 'footer', activeHeaderLayoutId);
    const navName = String(moduleConfig.navLabel || '').trim();
    const defaultNavName = MODULE_PAGE_ROUTES[mod.id]?.label || mod.name;

    return (
      <div
        key={mod.id}
        className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-2 transition-colors hover:bg-accent/30"
      >
        {orderIdx !== null && (
          <span className="w-5 shrink-0 text-center font-mono text-[10px] font-semibold text-muted-foreground">
            {orderIdx + 1}
          </span>
        )}
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted/55 text-foreground">
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-medium">{displayName}</span>
            {mod.required && <Badge variant="outline" className="h-5 px-1.5 text-[10px]">Shell</Badge>}
            {extraBadge}
            {reqReasons.length > 0 && (
              <Badge
                variant="secondary"
                className="h-5 px-1.5 text-[10px] font-normal"
                title={`Required by ${reqReasons.join(', ')}`}
              >
                Required
              </Badge>
            )}
          </div>
          <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
            {metaBits.map((bit, i) => (
              <span key={`${bit}-${i}`} className="truncate">
                {i > 0 ? <span className="mr-1.5 opacity-40">·</span> : null}
                {bit}
              </span>
            ))}
          </div>
          {isPageModule ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <div className="flex shrink-0 rounded border p-0.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => isSeparate && setModulePlacement(mod.id, false)}
                  className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${!isSeparate ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  On Home
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => !isSeparate && setModulePlacement(mod.id, true)}
                  className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${isSeparate ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  Separate Page
                </button>
              </div>
              {!isLogin ? (
                <>
                  <label className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                    Name
                    <ModuleNavNameInput
                      value={navName}
                      placeholder={defaultNavName}
                      disabled={busy}
                      onCommit={(next) => {
                        if (next !== navName) setModuleNav(mod.id, { navLabel: next });
                      }}
                    />
                  </label>
                  <label className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={showInNav}
                      disabled={busy}
                      onChange={(event) => setModuleNav(mod.id, { showInNav: event.target.checked })}
                    />
                    Navigation
                  </label>
                  {showInNav ? (
                    <>
                      <label className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                        Header
                        <select
                          className="rounded border border-input bg-background px-1 py-0.5 text-[10px]"
                          value={headerDisplay}
                          disabled={busy}
                          onChange={(event) => setModuleNav(mod.id, { headerDisplay: event.target.value })}
                        >
                          {NAV_DISPLAY_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>
                      </label>
                      <label className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                        Footer
                        <select
                          className="rounded border border-input bg-background px-1 py-0.5 text-[10px]"
                          value={footerDisplay}
                          disabled={busy}
                          onChange={(event) => setModuleNav(mod.id, { footerDisplay: event.target.value })}
                        >
                          {NAV_DISPLAY_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>
                      </label>
                    </>
                  ) : null}
                </>
              ) : (
                <span className="text-[10px] text-muted-foreground">Account header utility</span>
              )}
            </div>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {orderIdx !== null && (
            <>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                disabled={busy || !canMoveUp}
                onClick={() => handleMoveModule(mod.id, -1)}
                title="Move up"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                disabled={busy || !canMoveDown}
                onClick={() => handleMoveModule(mod.id, 1)}
                title="Move down"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
          {mod.id === 'base' ? (
            <>
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 px-2 text-xs"
                disabled={busy}
                onClick={() => openLayoutPicker(mod, 'header')}
                title="Choose header layout"
              >
                <LayoutTemplate className="h-3.5 w-3.5" /> Header
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 px-2 text-xs"
                disabled={busy}
                onClick={() => openLayoutPicker(mod, 'footer')}
                title="Choose footer layout"
              >
                <LayoutTemplate className="h-3.5 w-3.5" /> Footer
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 px-2 text-xs"
                disabled={busy}
                onClick={() => openLayoutPicker(mod, 'mobile')}
                title="Choose mobile navigation layout"
              >
                <Smartphone className="h-3.5 w-3.5" /> Mobile
              </Button>
            </>
          ) : (
            (mod.layouts || []).length > 0 && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 w-7 p-0"
                onClick={() => openLayoutPicker(mod)}
                title="Choose layout"
              >
                <LayoutTemplate className="h-3.5 w-3.5" />
              </Button>
            )
          )}
          {!mod.required && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 p-0 text-destructive"
              disabled={busy || cannotRemove}
              title={
                reqReasons.length > 0
                  ? `Required by ${reqReasons.join(', ')} — disable or remove dependent items first`
                  : `Remove ${displayName}`
              }
              onClick={() => onRemoveModule(activeProject.slug, mod.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    );
  };

  const handleBuild = async (syncModules = false) => {
    setBusy(true);
    try {
      const res = await onGenerate(activeProject.slug, { syncModules });
      setGenReport(res.report);
    } finally {
      setBusy(false);
    }
  };

  const openLayoutPicker = (mod, group = '') => {
    const installedCfg = activeProject.modules?.[mod.id]?.config || {};
    const isBaseGroup = mod.id === 'base' && group;
    const availableLayouts = (mod.layouts || []).filter(
      (layout) => !isBaseGroup || (layout.group || 'header') === group
    );
    const defaultLayout =
      availableLayouts.find((layout) => layout.default)?.id || availableLayouts[0]?.id || '';
    const activeLayout = isBaseGroup
      ? resolveBaseLayoutId(installedCfg, group, mod.layouts)
      : installedCfg.layout;
    setPreviewLayoutId(activeLayout || defaultLayout);
    setLayoutPickerGroup(isBaseGroup ? group : '');
    setLayoutPreviewViewport(group === 'mobile' ? 'mobile' : 'desktop');
    setLayoutModalMod(mod);
  };

  const handleApplyLayout = async () => {
    if (!layoutModalMod || !previewLayoutId) return;
    setBusy(true);
    try {
      if (layoutModalMod.id === 'base' && layoutPickerGroup) {
        const field =
          layoutPickerGroup === 'header'
            ? 'headerLayout'
            : layoutPickerGroup === 'footer'
              ? 'footerLayout'
              : 'mobileLayout';
        await onUpdateModuleConfig(activeProject.slug, 'base', {
          [field]: previewLayoutId
        });
      } else {
        await onUpdateModuleConfig(activeProject.slug, layoutModalMod.id, { layout: previewLayoutId });
      }
      setLayoutModalMod(null);
      setLayoutPickerGroup('');
    } finally {
      setBusy(false);
    }
  };

  const modalLayouts = layoutModalMod
    ? (layoutModalMod.layouts || []).filter(
        (layout) => !layoutPickerGroup || (layout.group || 'header') === layoutPickerGroup
      )
    : [];
  const modalLayoutConfig = layoutModalMod
    ? activeProject.modules?.[layoutModalMod.id]?.config || {}
    : {};
  const modalLayoutDisplayName = layoutModalMod
    ? getModuleDisplayName(layoutModalMod.id, layoutModalMod.name, modalLayoutConfig)
    : '';
  const modalActiveLayoutId = layoutModalMod
    ? layoutModalMod.id === 'base' && layoutPickerGroup
      ? resolveBaseLayoutId(modalLayoutConfig, layoutPickerGroup, layoutModalMod.layouts)
      : modalLayoutConfig.layout ||
        (layoutModalMod.layouts || []).find((layout) => layout.default)?.id ||
        ''
    : '';
  const layoutPickerLabel =
    layoutPickerGroup === 'header'
      ? 'Header'
      : layoutPickerGroup === 'footer'
        ? 'Footer'
        : layoutPickerGroup === 'mobile'
          ? 'Mobile'
          : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Website Builder — {activeProject.name}</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Configure modules, preview & switch layouts without losing content, and assemble both Public and Owner interfaces.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => handleBuild(true)}>
            <RefreshCw className="h-4 w-4" /> Rebuild Website
          </Button>
          <Button onClick={() => onOpenProjectTab('preview')}>
            <Eye className="h-4 w-4" /> Open Preview
          </Button>
        </div>
      </div>

      {genReport && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              Website Generated ({genReport.slug})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs">
            <div>Written: {genReport.written.length} files • Unchanged: {genReport.unchanged.length} files</div>
            {genReport.preserved.length > 0 && (
              <div className="flex items-center gap-1 font-medium text-primary">
                <ShieldCheck className="h-3.5 w-3.5" />
                Preserved {genReport.preserved.length} developer-modified file(s): {genReport.preserved.join(', ')}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Theme & Owner Access</CardTitle>
            <CardDescription>Appearance and owner access. Page placement and navigation are managed in Site Modules; site text, logo, contact details, and images are managed in the Owner Portal → Edit Website.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="rounded-md border bg-muted/20 p-3 text-xs text-muted-foreground">
                Site title, business name, contact information, logo, page copy, and images are edited in the Owner Portal under <strong>Edit Website → Site Text &amp; Images</strong>.
              </div>
              <div className="space-y-3 rounded-md border bg-muted/20 p-3">
                <div>
                  <Label className="text-sm font-semibold">Website theme</Label>
                  <p className="text-xs text-muted-foreground">
                    This website stores its own theme. Changes apply when you save and generate the site.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label>Colours</Label>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/20 p-3">
                    <div className="flex items-center gap-2">
                      <ColorSeedSwatches
                        accents={themeAccents}
                        backgrounds={themeBackgrounds}
                        size="h-5 w-5"
                      />
                      <span className="text-xs text-muted-foreground">
                        {themeAccents.length} accent{themeAccents.length === 1 ? '' : 's'} ·{' '}
                        {themeBackgrounds.length} background{themeBackgrounds.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <Button type="button" size="sm" variant="outline" onClick={() => setColorsOpen(true)}>
                      Edit colours
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Foundation</Label>
                    <select
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={foundationStyleId}
                      onChange={(e) => setFoundationStyleId(e.target.value)}
                    >
                      {Object.values(foundationStyles || {}).map((style) => (
                        <option key={style.id} value={style.id}>{style.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Typography</Label>
                    <select
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={typeStyleId}
                      onChange={(e) => setTypeStyleId(e.target.value)}
                    >
                      {sortedTypeStyles.map((style) => (
                        <option key={style.id} value={style.id}>{style.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Display mode</Label>
                    <div className="flex items-center gap-1 rounded-md border bg-background p-0.5">
                      {[
                        { id: 'auto', label: 'Auto' },
                        { id: 'light', label: 'Light' },
                        { id: 'dark', label: 'Dark' }
                      ].map((mode) => (
                        <Button
                          key={mode.id}
                          type="button"
                          size="sm"
                          variant={themeMode === mode.id ? 'default' : 'ghost'}
                          className="h-7 flex-1 px-2 text-xs"
                          onClick={() => setThemeMode(mode.id)}
                        >
                          {mode.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Corner radius</Label>
                    <Input
                      value={themeRadius}
                      onChange={(e) => setThemeRadius(e.target.value)}
                      placeholder="0.5rem"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Thin lines</Label>
                    <div className="flex items-center gap-1 rounded-md border bg-background p-0.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={thinLines ? 'default' : 'ghost'}
                        className="h-7 flex-1 px-2 text-xs"
                        onClick={() => setThinLines(true)}
                      >
                        On
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={!thinLines ? 'default' : 'ghost'}
                        className="h-7 flex-1 px-2 text-xs"
                        onClick={() => setThinLines(false)}
                      >
                        Off
                      </Button>
                    </div>
                    <p className="text-[11px] text-muted-foreground">Decorative borders and dividers.</p>
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Owner Portal Password</Label>
                <Input
                  type="password"
                  value={newOwnerPassword}
                  onChange={(e) => setNewOwnerPassword(e.target.value)}
                  placeholder="Leave blank to keep current password"
                />
              </div>
              <Button type="submit" disabled={busy}>
                <Hammer className="h-4 w-4" /> Save & Regenerate
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Site Modules</CardTitle>
                <CardDescription>
                  Sections, pages, and navigation order.
                </CardDescription>
              </div>
              <div className="flex rounded-md border bg-muted/40 p-0.5">
                <button
                  type="button"
                  onClick={() => setModulesTab('installed')}
                  className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                    modulesTab === 'installed'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Installed ({installedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setModulesTab('available')}
                  className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                    modulesTab === 'available'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Add Modules ({availableModules.length})
                </button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {modulesTab === 'installed' ? (
              <>
                <div className="space-y-2 rounded-lg border bg-muted/20 p-2.5">
                  <div className="text-[11px] text-muted-foreground">Navigation preview · Auto-generated</div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 rounded-md border bg-background px-2.5 py-1.5">
                      <span className="w-10 shrink-0 text-[10px] font-semibold uppercase text-muted-foreground">Header</span>
                      <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-hidden">
                        {headerNavPreview.map((item, idx) => {
                          const NavIcon = getModuleIcon(item.moduleId || 'home');
                          const display = item.display || 'text';
                          return (
                            <span
                              key={`h-${item.href}-${idx}`}
                              title={item.label}
                              className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] ${idx === 0 ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
                            >
                              {display !== 'text' ? <NavIcon className="h-3 w-3" /> : null}
                              {display !== 'icon' ? <span>{item.label}</span> : <span className="sr-only">{item.label}</span>}
                            </span>
                          );
                        })}
                      </div>
                      {headerUtilityBadges.map((label) => (
                        <span key={label} className="hidden shrink-0 rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline">{label}</span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 rounded-md border bg-background px-2.5 py-1.5">
                      <span className="w-10 shrink-0 text-[10px] font-semibold uppercase text-muted-foreground">Footer</span>
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5">
                        {footerNavPreview.map((item, idx) => {
                          const NavIcon = getModuleIcon(item.moduleId || 'home');
                          const display = item.display || 'text';
                          return (
                            <span
                              key={`f-${item.href}-${idx}`}
                              title={item.label}
                              className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground"
                            >
                              {display !== 'text' ? <NavIcon className="h-3 w-3" /> : null}
                              {display !== 'icon' ? <span>{item.label}</span> : <span className="sr-only">{item.label}</span>}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold">Module order</div>
                      <div className="text-[11px] text-muted-foreground">
                        Controls homepage sections and page navigation
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-[10px]">
                      {orderedSiteModules.length}
                    </Badge>
                  </div>
                  {orderedSiteModules.length === 0 ? (
                    <div className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground">
                      Only the Base shell is installed. Add content modules to build your site and navigation.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {orderedSiteModules.map((mod, idx) => {
                        const minMovableIdx = 0;
                        const routeBadge =
                          mod.id === 'login' ? (
                            <Badge variant="outline" className="h-5 px-1.5 text-[10px]">Header</Badge>
                          ) : null;
                        return renderInstalledModuleRow(mod, {
                          extraBadge: routeBadge,
                          orderIdx: idx,
                          canMoveUp: idx > minMovableIdx,
                          canMoveDown: idx < orderedSiteModules.length - 1
                        });
                      })}
                    </div>
                  )}
                </div>

                {baseShellMod && (
                  <div className="space-y-2 pt-1">
                    <div className="text-xs font-semibold text-muted-foreground">Site shell</div>
                    {renderInstalledModuleRow(baseShellMod)}
                  </div>
                )}

                {availableModules.length > 0 && (
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => setModulesTab('available')}
                    >
                      <Plus className="h-3.5 w-3.5" /> Browse {availableModules.length} Available Modules by Category
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[180px] flex-1">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      value={moduleSearch}
                      onChange={(e) => setModuleSearch(e.target.value)}
                      placeholder="Filter available modules..."
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                  <div className="flex gap-1">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'basic', label: 'Basic' },
                      { id: 'functional', label: 'Functional' }
                    ].map((t) => (
                      <Button
                        key={t.id}
                        type="button"
                        size="sm"
                        variant={moduleTier === t.id ? 'default' : 'outline'}
                        className="h-8 px-2.5 text-xs"
                        onClick={() => setModuleTier(t.id)}
                      >
                        {t.label}
                      </Button>
                    ))}
                  </div>
                </div>

                {groupedAvailable.length === 0 ? (
                  <div className="rounded-md border border-dashed py-8 text-center text-xs text-muted-foreground">
                    {availableModules.length === 0
                      ? 'All available modules are already installed in this project.'
                      : 'No available modules match your filter.'}
                  </div>
                ) : (
                  <div className="max-h-[540px] space-y-4 overflow-y-auto pr-1">
                    {groupedAvailable.map((group) => (
                      <div key={group.id} className="space-y-2">
                        <div className="flex items-center justify-between border-b pb-1">
                          <div>
                            <div className="text-xs font-semibold">{group.label}</div>
                            <div className="text-[11px] text-muted-foreground">{group.description}</div>
                          </div>
                          <Badge variant="secondary" className="text-[10px]">
                            {group.modules.length}
                          </Badge>
                        </div>
                        <div className="space-y-2">
                          {group.modules.map((mod) => (
                            <div
                              key={mod.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background p-2.5"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                                  <span>{getModuleDisplayName(mod.id, mod.name)}</span>
                                  <Badge
                                    variant={mod.moduleType === 'functional' ? 'default' : 'outline'}
                                    className="text-[10px]"
                                  >
                                    {mod.moduleType === 'functional' ? 'Functional' : 'Basic'}
                                  </Badge>
                                  {(mod.dependencies || []).filter((d) => d !== 'base').length > 0 && (
                                    <Badge variant="secondary" className="text-[10px]">
                                      Requires {(mod.dependencies || [])
                                        .filter((d) => d !== 'base')
                                        .map((d) => modulesById.get(d)?.name || d)
                                        .join(', ')}
                                    </Badge>
                                  )}
                                  {isPageCapableModule(mod.id) && (
                                    <Badge variant="secondary" className="font-mono text-[10px] font-normal">
                                      {MODULE_PAGE_ROUTES[mod.id].path}
                                    </Badge>
                                  )}
                                </div>
                                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{mod.description}</p>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2.5 text-xs"
                                onClick={() => onInstallModule(activeProject.slug, mod.id)}
                              >
                                <Plus className="h-3.5 w-3.5" /> Install
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={Boolean(layoutModalMod)}
        onOpenChange={() => {
          setLayoutModalMod(null);
          setLayoutPickerGroup('');
        }}
      >
        <DialogContent className="flex h-[88vh] w-[calc(100vw-24px)] max-w-[1600px] flex-col gap-3">
          <DialogHeader className="shrink-0 pr-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <DialogTitle>
                  Choose {layoutPickerLabel ? `${layoutPickerLabel} ` : ''}Layout — {modalLayoutDisplayName}
                </DialogTitle>
                <DialogDescription>
                  True-scale preview (1920×1080 desktop, 768×1024 tablet, or 390×844 mobile shrunk to fit).{' '}
                  {layoutModalMod?.id === 'base'
                    ? 'Header and footer layouts are selected independently.'
                    : 'Switching layouts preserves all content and image slots.'}
                </DialogDescription>
              </div>
              <div className="flex items-center gap-1 rounded-md border bg-muted/40 p-0.5">
                <Button
                  type="button"
                  size="sm"
                  variant={layoutPreviewViewport === 'desktop' ? 'default' : 'ghost'}
                  className="h-7 gap-1.5 px-2.5 text-xs"
                  onClick={() => setLayoutPreviewViewport('desktop')}
                >
                  <Monitor className="h-3.5 w-3.5" /> Desktop 1080p (16:9)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={layoutPreviewViewport === 'tablet' ? 'default' : 'ghost'}
                  className="h-7 gap-1.5 px-2.5 text-xs"
                  onClick={() => setLayoutPreviewViewport('tablet')}
                >
                  <Tablet className="h-3.5 w-3.5" /> Tablet
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={layoutPreviewViewport === 'mobile' ? 'default' : 'ghost'}
                  className="h-7 gap-1.5 px-2.5 text-xs"
                  onClick={() => setLayoutPreviewViewport('mobile')}
                >
                  <Smartphone className="h-3.5 w-3.5" /> Mobile
                </Button>
              </div>
            </div>
          </DialogHeader>

          {layoutModalMod && (
            <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[290px_1fr]">
              <div className="flex min-h-[360px] flex-col gap-2 overflow-y-auto pr-1">
                {modalLayouts.map((l) => {
                  const isSelected = previewLayoutId === l.id;
                  const isApplied = modalActiveLayoutId === l.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setPreviewLayoutId(l.id)}
                      className={`w-full rounded-md border p-3 text-left transition-colors ${
                        isSelected ? 'border-primary bg-primary/5' : 'hover:bg-accent'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-sm font-medium">
                        <span>{l.name}</span>
                        {isApplied && (
                          <Badge variant="secondary" className="text-[10px]">
                            <Check className="mr-1 h-3 w-3" /> Active
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{l.description}</p>
                    </button>
                  );
                })}
                <div className="mt-auto pt-2">
                  <Button className="w-full" disabled={busy} onClick={handleApplyLayout}>
                    Apply {layoutPickerLabel ? `${layoutPickerLabel} ` : 'Selected '}Layout
                  </Button>
                </div>
              </div>

              <div className="h-full min-h-[360px] min-w-0 overflow-hidden">
                <ScaledPreviewFrame
                  viewport={layoutPreviewViewport}
                  iframeKey={`${layoutModalMod.id}-${layoutPickerGroup || 'layout'}-${previewLayoutId}`}
                  src={`/api/projects/${encodeURIComponent(activeProject.slug)}/modules/${encodeURIComponent(layoutModalMod.id)}/layout-preview?layout=${encodeURIComponent(previewLayoutId)}${layoutPickerGroup ? `&scope=${encodeURIComponent(layoutPickerGroup)}` : ''}`}
                  title={`${modalLayoutDisplayName} Layout Preview`}
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ThemeColorsDialog
        open={colorsOpen}
        title="Website colours"
        description="Choose 1–3 accents and 1–2 backgrounds. The foundation generates every other colour."
        foundationName={foundationStyles?.[foundationStyleId]?.name || ''}
        accents={themeAccents}
        backgrounds={themeBackgrounds}
        onClose={() => setColorsOpen(false)}
        onSave={(colors) => {
          setThemeAccents(colors.accents);
          setThemeBackgrounds(colors.backgrounds);
        }}
      />

    </div>
  );
}
