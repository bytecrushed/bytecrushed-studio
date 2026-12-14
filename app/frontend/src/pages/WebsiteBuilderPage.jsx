import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  EyeOff,
  FileText,
  GripVertical,
  Home,
  LayoutTemplate,
  Loader2,
  Maximize2,
  Minimize2,
  Monitor,
  Navigation,
  PanelBottom,
  PanelTop,
  Plus,
  RefreshCw,
  RotateCcw,
  Server,
  Settings2,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  UserCircle2
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { PREVIEW_VIEWPORTS, ScaledPreviewFrame } from '@/components/ScaledPreviewFrame';
import { ColorSeedSwatches } from '@/components/ThemeColorEditor';
import { AddModuleDialog } from '@/components/builder/AddModuleDialog';
import { HostingDialog } from '@/components/builder/HostingDialog';
import { ModuleSettingsDialog } from '@/components/builder/ModuleSettingsDialog';
import { NavigationStylesDialog } from '@/components/builder/NavigationStylesDialog';
import { SiteAccessDialog } from '@/components/builder/SiteAccessDialog';
import { ThemeDesignDialog } from '@/components/builder/ThemeDesignDialog';
import { api } from '@/lib/api';
import { getModuleIcon } from '@/lib/moduleIcons';
import {
  getHomeNavDisplay,
  getHomeNavLabel,
  getModuleNavDisplay,
  isHomeNavVisible,
  isModuleNavVisible
} from '@/lib/moduleNavigation';
import {
  MODULE_PAGE_ROUTES,
  getModuleDisplayName,
  isPageCapableModule
} from '@/lib/pageRoutes';
import { DEFAULT_THEME_SEEDS } from '@/lib/themeDefaults';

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
  const candidate = direct || legacy || '';
  if (candidate && groupLayouts.some((layout) => layout.id === candidate)) return candidate;
  return fallback;
}

function computeOrderedIds(project) {
  const installedKeys = Object.keys(project?.modules || {}).filter((id) => id !== 'base');
  const explicit = Array.isArray(project?.moduleOrder) ? project.moduleOrder : [];
  const list = [];
  for (const id of explicit) {
    if (id !== 'base' && installedKeys.includes(id) && !list.includes(id)) list.push(id);
  }
  for (const id of installedKeys) {
    if (!list.includes(id)) list.push(id);
  }
  return list;
}

export function WebsiteBuilderPage({
  project,
  modules,
  foundationStyles,
  typeStyles,
  effectStyles,
  onUpdateProject,
  onInstallModule,
  onRemoveModule,
  onUpdateModuleConfig,
  onGenerate,
  onOpenGlobalSettings
}) {
  const activeProject = project;

  // Optimistic structure state for instant drag-and-drop & placement updates
  const [orderedIds, setOrderedIds] = useState(() => computeOrderedIds(activeProject));
  const [separatePages, setSeparatePages] = useState(
    () => activeProject?.homepageConfig?.separatePages || []
  );

  // Sync status & generation report
  const [busy, setBusy] = useState(false);
  const [syncLabel, setSyncLabel] = useState('');
  const [genReport, setGenReport] = useState(null);

  // Embedded Live Preview state
  const [previewReady, setPreviewReady] = useState(false);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [previewRestarting, setPreviewRestarting] = useState(false);
  const [clientLinkCopied, setClientLinkCopied] = useState(false);
  const [previewSide, setPreviewSide] = useState('public'); // 'public' | 'owner'
  const [previewRoute, setPreviewRoute] = useState('/');
  const [previewHash, setPreviewHash] = useState('');
  const [previewViewport, setPreviewViewport] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  const [previewNonce, setPreviewNonce] = useState(0);

  // Popups / Modals state
  const [designModalOpen, setDesignModalOpen] = useState(false);
  const [accessModalOpen, setAccessModalOpen] = useState(false);
  const [hostingModalOpen, setHostingModalOpen] = useState(false);
  const [navStylesModalOpen, setNavStylesModalOpen] = useState(false);
  const [addModuleModal, setAddModuleModal] = useState({ open: false, placement: 'home' });
  const [settingsModId, setSettingsModId] = useState(null);

  // Visual Layout Picker modal state
  const [layoutModalMod, setLayoutModalMod] = useState(null);
  const [layoutPickerGroup, setLayoutPickerGroup] = useState('');
  const [previewLayoutId, setPreviewLayoutId] = useState('');
  const [layoutPreviewViewport, setLayoutPreviewViewport] = useState('desktop');

  // Drag & Drop state
  const [dragState, setDragState] = useState(null); // { modId, sourceZone }
  const [dropTarget, setDropTarget] = useState(null); // { zone, targetId, position: 'before'|'after'|'zone' }

  useEffect(() => {
    if (!activeProject) return;
    setOrderedIds(computeOrderedIds(activeProject));
    setSeparatePages(activeProject.homepageConfig?.separatePages || []);
  }, [activeProject]);

  useEffect(() => {
    if (!activeProject?.slug) return;
    setPreviewReady(false);
    api
      .startPreview(activeProject.slug)
      .then(() => setPreviewReady(true))
      .catch(() => setPreviewReady(true));
  }, [activeProject?.slug]);

  const modulesById = useMemo(
    () => new Map((modules || []).map((m) => [m.id, m])),
    [modules]
  );

  if (!activeProject) return null;

  const basePath = `/${encodeURIComponent(activeProject.slug)}`;
  const ownerPortalUrl = `${basePath}/manage`;
  const shareableClientUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${basePath}/` : `${basePath}/`;
  const configuredDomain =
    activeProject.hosting?.domain && !activeProject.hosting.domain.endsWith('.local')
      ? activeProject.hosting.domain
      : '';

  const handleCopyClientLink = () => {
    navigator.clipboard?.writeText(shareableClientUrl).catch(() => {});
    setClientLinkCopied(true);
    setTimeout(() => setClientLinkCopied(false), 1800);
  };

  const handleRestartPreview = async () => {
    setPreviewRestarting(true);
    try {
      await api.restartPreview(activeProject.slug);
      setPreviewNonce((n) => n + 1);
    } finally {
      setPreviewRestarting(false);
    }
  };

  const baseShellMod = activeProject.modules?.base ? modulesById.get('base') || null : null;
  const baseConfig = activeProject.modules?.base?.config || {};
  const activeHeaderLayoutId = resolveBaseLayoutId(baseConfig, 'header', baseShellMod?.layouts);
  const activeFooterLayoutId = resolveBaseLayoutId(baseConfig, 'footer', baseShellMod?.layouts);
  const activeMobileLayoutId = resolveBaseLayoutId(baseConfig, 'mobile', baseShellMod?.layouts);

  const headerLayoutObj = (baseShellMod?.layouts || []).find((l) => l.id === activeHeaderLayoutId);
  const footerLayoutObj = (baseShellMod?.layouts || []).find((l) => l.id === activeFooterLayoutId);
  const mobileLayoutObj = (baseShellMod?.layouts || []).find((l) => l.id === activeMobileLayoutId);

  const orderedSiteModules = orderedIds.map((id) => modulesById.get(id)).filter(Boolean);
  const availableModules = (modules || []).filter((m) => !activeProject.modules?.[m.id]);

  // Split installed modules into clear visual role groups
  const loginMod = activeProject.modules?.login ? modulesById.get('login') || null : null;
  const homeModules = orderedSiteModules.filter(
    (m) => m.id !== 'login' && !(isPageCapableModule(m.id) && separatePages.includes(m.id))
  );
  const pageModules = orderedSiteModules.filter(
    (m) => m.id !== 'login' && isPageCapableModule(m.id) && separatePages.includes(m.id)
  );

  // Dependency map
  const requiredByMap = (() => {
    const map = {};
    for (const id of Object.keys(activeProject.modules || {})) {
      const m = modulesById.get(id);
      for (const dep of m?.dependencies || []) {
        if (dep !== 'base') {
          if (!map[dep]) map[dep] = [];
          const reason = m?.name || id;
          if (!map[dep].includes(reason)) map[dep].push(reason);
        }
      }
    }
    return map;
  })();

  // Auto-generated Header & Footer navigation preview
  const buildNavigationPreview = (target) => {
    const hasHomeContent = homeModules.length > 0;
    const items = [];
    if (hasHomeContent && isHomeNavVisible(baseConfig)) {
      items.push({
        id: 'home',
        moduleId: 'home',
        label: getHomeNavLabel(baseConfig),
        href: '/',
        display: getHomeNavDisplay(baseConfig, target, activeHeaderLayoutId)
      });
    }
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
      const isSep = separatePages.includes(mod.id);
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

  // Keep previewRoute valid if a separate page was moved back onto Home or removed
  const validSeparatePaths = new Set(
    pageModules.map((m) => MODULE_PAGE_ROUTES[m.id]?.path).filter(Boolean)
  );
  const effectivePreviewRoute =
    previewRoute === '/' || validSeparatePaths.has(previewRoute) ? previewRoute : '/';

  const currentPreviewSrc =
    previewSide === 'owner'
      ? ownerPortalUrl
      : `${basePath}${effectivePreviewRoute === '/' ? '/' : effectivePreviewRoute}${
          effectivePreviewRoute === '/' && previewHash ? previewHash : ''
        }`;

  // Unified auto-save runner that keeps live preview in sync
  const runSyncAction = async (label, fn) => {
    setBusy(true);
    setSyncLabel(label);
    try {
      const res = await fn();
      if (res?.generation) setGenReport(res.generation);
      else if (res?.report) setGenReport(res.report);
      setPreviewNonce((n) => n + 1);
      return res;
    } finally {
      setBusy(false);
      setSyncLabel('');
    }
  };

  const handleSaveThemePatch = async (patch) => {
    await runSyncAction('Updating design…', () => onUpdateProject(activeProject.slug, patch));
  };

  const handleMoveModule = async (modId, delta) => {
    const idx = orderedIds.indexOf(modId);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= orderedIds.length) return;
    const nextOrder = [...orderedIds];
    [nextOrder[idx], nextOrder[target]] = [nextOrder[target], nextOrder[idx]];
    setOrderedIds(nextOrder);
    await runSyncAction('Reordering…', () =>
      onUpdateProject(activeProject.slug, { moduleOrder: nextOrder })
    );
  };

  const handleSetModulePlacement = async (modId, makeSeparate) => {
    if (!isPageCapableModule(modId) || modId === 'login') return;
    const nextSeparate = makeSeparate
      ? Array.from(new Set([...separatePages, modId]))
      : separatePages.filter((id) => id !== modId);
    setSeparatePages(nextSeparate);
    if (makeSeparate) {
      setPreviewSide('public');
      setPreviewRoute(MODULE_PAGE_ROUTES[modId]?.path || '/');
      setPreviewHash('');
    } else {
      setPreviewSide('public');
      setPreviewRoute('/');
      setPreviewHash(`#section-${modId}`);
    }
    await runSyncAction('Updating page structure…', () =>
      onUpdateProject(activeProject.slug, { homepageConfig: { separatePages: nextSeparate } })
    );
  };

  const handleSetModuleNav = async (modId, updates) => {
    await runSyncAction('Updating navigation…', () =>
      onUpdateModuleConfig(activeProject.slug, modId, updates)
    );
  };

  const handleUpdateBaseNav = async (updates) => {
    await runSyncAction('Updating Home navigation…', () =>
      onUpdateModuleConfig(activeProject.slug, 'base', updates)
    );
  };

  const handleApplyNavDisplayToAll = async ({ headerDisplay, footerDisplay }) => {
    const moduleConfigs = {};
    const basePatch = {};
    if (headerDisplay) basePatch.homeHeaderDisplay = headerDisplay;
    if (footerDisplay) basePatch.homeFooterDisplay = footerDisplay;
    if (activeProject.modules?.base && Object.keys(basePatch).length > 0) {
      moduleConfigs.base = basePatch;
    }

    for (const mod of orderedSiteModules) {
      if (mod.id === 'login' || !isPageCapableModule(mod.id)) continue;
      const modPatch = {};
      if (headerDisplay) modPatch.headerDisplay = headerDisplay;
      if (footerDisplay) modPatch.footerDisplay = footerDisplay;
      if (Object.keys(modPatch).length > 0) {
        moduleConfigs[mod.id] = modPatch;
      }
    }

    if (Object.keys(moduleConfigs).length === 0) return;
    await runSyncAction('Applying link style to all…', () =>
      onUpdateProject(activeProject.slug, { moduleConfigs })
    );
  };

  const handleAddModule = async (moduleId, desiredPlacement) => {
    await runSyncAction('Adding module…', async () => {
      const installRes = await onInstallModule(activeProject.slug, moduleId);
      const shouldBeSeparate =
        desiredPlacement === 'separate' && isPageCapableModule(moduleId) && moduleId !== 'login';
      if (shouldBeSeparate && !separatePages.includes(moduleId)) {
        const nextSeparate = Array.from(new Set([...separatePages, moduleId]));
        setSeparatePages(nextSeparate);
        const patchRes = await onUpdateProject(activeProject.slug, {
          homepageConfig: { separatePages: nextSeparate }
        });
        setPreviewSide('public');
        setPreviewRoute(MODULE_PAGE_ROUTES[moduleId]?.path || '/');
        setPreviewHash('');
        return patchRes;
      }
      if (moduleId !== 'login') {
        setPreviewSide('public');
        setPreviewRoute('/');
        setPreviewHash(`#section-${moduleId}`);
      }
      return installRes;
    });
  };

  const handleRemoveModuleClick = async (moduleId) => {
    await runSyncAction('Removing module…', () => onRemoveModule(activeProject.slug, moduleId));
  };

  // Drag-and-drop handlers (supports reordering within a group, across Home <-> Pages, and Nav bar pills)
  const handleDragStart = (e, modId, sourceZone) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', modId);
    setDragState({ modId, sourceZone });
  };

  const handleDragEnd = () => {
    setDragState(null);
    setDropTarget(null);
  };

  const handleItemDragOver = (e, zone, targetId, axis = 'y') => {
    if (!dragState) return;
    if (zone === 'separate' && !isPageCapableModule(dragState.modId)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const position =
      axis === 'x'
        ? e.clientX - rect.left > rect.width / 2
          ? 'after'
          : 'before'
        : e.clientY - rect.top > rect.height / 2
          ? 'after'
          : 'before';
    if (
      dropTarget?.zone !== zone ||
      dropTarget?.targetId !== targetId ||
      dropTarget?.position !== position
    ) {
      setDropTarget({ zone, targetId, position });
    }
  };

  const handleZoneDragOver = (e, zone) => {
    if (!dragState) return;
    if (zone === 'separate' && !isPageCapableModule(dragState.modId)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dropTarget?.zone !== zone || dropTarget?.targetId !== null) {
      setDropTarget({ zone, targetId: null, position: 'zone' });
    }
  };

  const commitDrop = async (zone, targetId = null, position = 'zone') => {
    if (!dragState) return;
    const { modId } = dragState;
    setDragState(null);
    setDropTarget(null);

    if (!modId || modId === 'base' || modId === 'login') return;
    if (zone === 'separate' && !isPageCapableModule(modId)) return;

    const withoutDragged = orderedIds.filter((id) => id !== modId);
    let nextOrder = [...withoutDragged];

    if (targetId && targetId !== modId) {
      const targetIdx = withoutDragged.indexOf(targetId);
      if (targetIdx >= 0) {
        const insertAt = position === 'after' ? targetIdx + 1 : targetIdx;
        nextOrder.splice(insertAt, 0, modId);
      } else {
        nextOrder.push(modId);
      }
    } else if (!targetId) {
      // Dropped onto zone container: place at end of that zone's items
      const zoneMembers =
        zone === 'separate'
          ? withoutDragged.filter((id) => separatePages.includes(id))
          : withoutDragged.filter((id) => !separatePages.includes(id) && id !== 'login');
      const lastInZone = zoneMembers[zoneMembers.length - 1];
      if (lastInZone) {
        const idx = withoutDragged.indexOf(lastInZone);
        nextOrder.splice(idx + 1, 0, modId);
      } else {
        nextOrder.unshift(modId);
      }
    } else {
      nextOrder = [...orderedIds];
    }

    let nextSeparate = [...separatePages];
    if (zone === 'home') {
      nextSeparate = separatePages.filter((id) => id !== modId);
    } else if (zone === 'separate' && isPageCapableModule(modId)) {
      nextSeparate = Array.from(new Set([...separatePages, modId]));
    }

    const orderChanged = nextOrder.join(',') !== orderedIds.join(',');
    const sepChanged =
      nextSeparate.length !== separatePages.length ||
      nextSeparate.some((id, i) => id !== separatePages[i]);

    if (!orderChanged && !sepChanged) return;

    setOrderedIds(nextOrder);
    setSeparatePages(nextSeparate);

    if (sepChanged) {
      if (zone === 'separate') {
        setPreviewSide('public');
        setPreviewRoute(MODULE_PAGE_ROUTES[modId]?.path || '/');
        setPreviewHash('');
      } else if (zone === 'home') {
        setPreviewSide('public');
        setPreviewRoute('/');
        setPreviewHash(`#section-${modId}`);
      }
    }

    const patch = {};
    if (orderChanged) patch.moduleOrder = nextOrder;
    if (sepChanged) patch.homepageConfig = { separatePages: nextSeparate };

    await runSyncAction('Saving layout order…', () => onUpdateProject(activeProject.slug, patch));
  };

  // Layout picker modal helpers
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
    const mod = layoutModalMod;
    const group = layoutPickerGroup;
    const chosenId = previewLayoutId;
    setLayoutModalMod(null);
    setLayoutPickerGroup('');

    await runSyncAction('Applying layout…', () => {
      if (mod.id === 'base' && group) {
        const field =
          group === 'header'
            ? 'headerLayout'
            : group === 'footer'
              ? 'footerLayout'
              : 'mobileLayout';
        return onUpdateModuleConfig(activeProject.slug, 'base', { [field]: chosenId });
      }
      return onUpdateModuleConfig(activeProject.slug, mod.id, { layout: chosenId });
    });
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
      : modalLayouts.some((layout) => layout.id === modalLayoutConfig.layout)
        ? modalLayoutConfig.layout
        : modalLayouts.find((layout) => layout.default)?.id || modalLayouts[0]?.id || ''
    : '';
  const layoutPickerLabel =
    layoutPickerGroup === 'header'
      ? 'Header'
      : layoutPickerGroup === 'footer'
        ? 'Footer'
        : layoutPickerGroup === 'mobile'
          ? 'Mobile'
          : '';

  // Active settings module object
  const settingsMod = settingsModId ? modulesById.get(settingsModId) || null : null;
  const settingsModIdx = settingsModId ? orderedIds.indexOf(settingsModId) : -1;

  // Theme summary for toolbar button
  const themeAccents = activeProject.themeAccents?.length
    ? activeProject.themeAccents
    : DEFAULT_THEME_SEEDS.accents;
  const themeBackgrounds = activeProject.themeBackgrounds?.length
    ? activeProject.themeBackgrounds
    : DEFAULT_THEME_SEEDS.backgrounds;
  const activeFoundationName =
    foundationStyles?.[activeProject.foundationStyleId || 'minimal']?.name || 'Minimal';
  const activeTypeName =
    typeStyles?.[activeProject.typeStyleId || 'editorial-contrast']?.name || 'Typography';

  const renderBlueprintModuleCard = (mod, zone, indexInZone) => {
    const moduleConfig = activeProject.modules?.[mod.id]?.config || {};
    const displayName = getModuleDisplayName(mod.id, mod.name, moduleConfig);
    const moduleLayouts = mod.layouts || [];
    const configuredLayout = moduleConfig.layout;
    const activeLayoutId =
      configuredLayout && moduleLayouts.some((l) => l.id === configuredLayout)
        ? configuredLayout
        : moduleLayouts.find((l) => l.default)?.id || moduleLayouts[0]?.id || '';
    const activeLayoutObj = moduleLayouts.find((l) => l.id === activeLayoutId);
    const showInNav = isModuleNavVisible(moduleConfig);
    const reqReasons = requiredByMap[mod.id] || [];
    const Icon = getModuleIcon(mod.id);
    const routePath = MODULE_PAGE_ROUTES[mod.id]?.path || '/';

    const isDragging = dragState?.modId === mod.id;
    const isDropBefore =
      dropTarget?.zone === zone &&
      dropTarget?.targetId === mod.id &&
      dropTarget?.position === 'before';
    const isDropAfter =
      dropTarget?.zone === zone &&
      dropTarget?.targetId === mod.id &&
      dropTarget?.position === 'after';

    const isPreviewFocused =
      previewSide === 'public' &&
      (zone === 'separate'
        ? effectivePreviewRoute === routePath
        : effectivePreviewRoute === '/' && previewHash === `#section-${mod.id}`);

    return (
      <div
        key={mod.id}
        draggable={!busy}
        onDragStart={(e) => handleDragStart(e, mod.id, zone)}
        onDragEnd={handleDragEnd}
        onDragOver={(e) => handleItemDragOver(e, zone, mod.id, 'y')}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          commitDrop(zone, mod.id, dropTarget?.position || 'after');
        }}
        onClick={() => {
          setPreviewSide('public');
          if (zone === 'separate') {
            setPreviewRoute(routePath);
            setPreviewHash('');
          } else {
            setPreviewRoute('/');
            setPreviewHash(`#section-${mod.id}`);
          }
        }}
        className={`group relative flex cursor-pointer items-center gap-2.5 rounded-xl border bg-card px-3 py-2.5 transition-all ${
          isDragging ? 'opacity-40' : 'hover:border-primary/40 hover:shadow-sm'
        } ${isPreviewFocused ? 'border-primary/60 bg-primary/[0.03]' : ''} ${
          isDropBefore ? 'ring-2 ring-primary ring-offset-1' : ''
        } ${isDropAfter ? 'border-b-2 border-b-primary' : ''}`}
      >
        <span
          className="inline-flex cursor-grab items-center text-muted-foreground/50 transition-colors group-hover:text-muted-foreground active:cursor-grabbing"
          title="Drag to reorder or move between Home and Pages"
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical className="h-4 w-4" />
        </span>

        {zone === 'home' && (
          <span className="w-4 shrink-0 text-center font-mono text-[11px] font-semibold text-muted-foreground">
            {indexInZone + 1}
          </span>
        )}

        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{displayName}</span>
            {zone === 'separate' && (
              <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                {routePath}
              </span>
            )}
            {!showInNav && isPageCapableModule(mod.id) && (
              <span
                className="inline-flex items-center text-muted-foreground"
                title="Hidden from navigation menus"
              >
                <EyeOff className="h-3 w-3" />
              </span>
            )}
            {reqReasons.length > 0 && (
              <Badge
                variant="secondary"
                className="h-4 px-1 text-[9px] font-normal"
                title={`Required by ${reqReasons.join(', ')}`}
              >
                Req
              </Badge>
            )}
          </div>
          <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {mod.moduleType === 'functional' ? 'Functional App' : 'Content Section'}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {(mod.layouts || []).length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 max-w-[140px] gap-1 px-2 text-xs font-medium"
              onClick={() => openLayoutPicker(mod)}
              title={`Layout: ${activeLayoutObj?.name || 'Default'} — click to preview & switch`}
            >
              <LayoutTemplate className="h-3 w-3 shrink-0 text-primary" />
              <span className="truncate">{activeLayoutObj?.name || 'Layout'}</span>
            </Button>
          )}
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            onClick={() => setSettingsModId(mod.id)}
            title={`Configure ${displayName}`}
            aria-label={`Configure ${displayName}`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Visual Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 shadow-sm">
        <div className="flex min-w-0 items-center gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight sm:text-xl">{activeProject.name}</h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                {busy ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin text-primary" />
                    <span>{syncLabel || 'Saving…'}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    <span>Auto-saved</span>
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={handleCopyClientLink}
                className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                title="Copy shareable client preview URL"
              >
                {clientLinkCopied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-500" />
                    <span className="font-sans font-medium text-foreground">Copied client link</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>/{activeProject.slug}/</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Theme & Design Popup Button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 gap-2 px-3"
            onClick={() => setDesignModalOpen(true)}
          >
            <ColorSeedSwatches
              accents={themeAccents}
              backgrounds={themeBackgrounds}
              size="h-4 w-4"
            />
            <span className="text-xs font-medium">Design &amp; Theme</span>
            <span className="hidden rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline">
              {activeFoundationName} &middot; {activeTypeName}
            </span>
          </Button>

          {/* Add Module Popup Button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 px-3 text-xs"
            onClick={() => setAddModuleModal({ open: true, placement: 'home' })}
          >
            <Plus className="h-3.5 w-3.5 text-primary" />
            Add Module
            {availableModules.length > 0 && (
              <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
                {availableModules.length}
              </Badge>
            )}
          </Button>

          {/* Content, Access & Tools Popup Button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 px-3 text-xs"
            onClick={() => setAccessModalOpen(true)}
          >
            <Settings2 className="h-3.5 w-3.5" />
            Content &amp; Access
          </Button>

          {/* Hosting & Domains Popup Button */}
          <Button
            type="button"
            size="sm"
            className="h-9 gap-1.5 px-3 text-xs"
            onClick={() => setHostingModalOpen(true)}
          >
            <Server className="h-3.5 w-3.5" />
            {configuredDomain ? configuredDomain : 'Hosting & Domains'}
          </Button>
        </div>
      </div>

      {/* Main Split-Screen (or Full-Preview) Visual Builder Workspace */}
      <div
        className={`grid items-start gap-5 ${
          previewExpanded ? 'grid-cols-1' : 'xl:grid-cols-[440px_1fr]'
        }`}
      >
        {/* LEFT PANE: Visual Website Blueprint grouped by Role */}
        {!previewExpanded && (
          <div className="space-y-3.5">
          {/* 1. SITE HEADER & NAVIGATION SHELL */}
          {baseShellMod && (
            <div className="rounded-2xl border bg-card p-3.5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-muted text-foreground">
                    <PanelTop className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Site Header
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 px-2 text-xs"
                    onClick={() => setNavStylesModalOpen(true)}
                    title="Configure Icon / Text link styles for Home, Header, and Footer"
                  >
                    <Navigation className="h-3 w-3 text-primary" />
                    Link Styles
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 px-2 text-xs"
                    onClick={() => openLayoutPicker(baseShellMod, 'header')}
                    title="Choose desktop header layout"
                  >
                    <LayoutTemplate className="h-3 w-3 text-primary" />
                    {headerLayoutObj?.name || 'Header'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 px-2 text-xs"
                    onClick={() => openLayoutPicker(baseShellMod, 'mobile')}
                    title="Choose mobile menu layout"
                  >
                    <Smartphone className="h-3 w-3 text-primary" />
                    {mobileLayoutObj?.name || 'Mobile'}
                  </Button>
                </div>
              </div>

              {/* Interactive Draggable Navigation Strip */}
              <div className="mt-3 rounded-xl border bg-muted/25 p-2.5">
                <div className="mb-1.5 flex items-center justify-between text-[10px] font-medium text-muted-foreground">
                  <span>Menu Bar (drag links to reorder, click to edit)</span>
                  <button
                    type="button"
                    onClick={() => setNavStylesModalOpen(true)}
                    className="font-semibold text-primary hover:underline"
                  >
                    Edit All &amp; Home
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {headerNavPreview.map((item, idx) => {
                    const NavIcon = getModuleIcon(item.moduleId || 'home');
                    const display = item.display || 'text';
                    const isSyntheticHome = item.id === 'home';
                    const isDropHere =
                      dropTarget?.zone === 'nav' && dropTarget?.targetId === item.moduleId;
                    return (
                      <button
                        key={`nav-${item.id}-${idx}`}
                        type="button"
                        draggable={!isSyntheticHome && !busy}
                        onDragStart={(e) =>
                          !isSyntheticHome && handleDragStart(e, item.moduleId, 'nav')
                        }
                        onDragEnd={handleDragEnd}
                        onDragOver={(e) =>
                          !isSyntheticHome && handleItemDragOver(e, 'nav', item.moduleId, 'x')
                        }
                        onDrop={(e) => {
                          if (isSyntheticHome) return;
                          e.preventDefault();
                          e.stopPropagation();
                          commitDrop('nav', item.moduleId, dropTarget?.position || 'after');
                        }}
                        onClick={() => {
                          if (isSyntheticHome) {
                            setNavStylesModalOpen(true);
                          } else {
                            setSettingsModId(item.moduleId);
                          }
                        }}
                        title={
                          isSyntheticHome
                            ? `${item.label} — click to configure Home icon/text style`
                            : `${item.label} — click to edit menu style, drag to reorder`
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-all ${
                          isSyntheticHome
                            ? 'border-primary/25 bg-primary/10 text-primary hover:border-primary/50'
                            : 'cursor-grab bg-background text-foreground hover:border-primary/50 active:cursor-grabbing'
                        } ${isDropHere ? 'ring-2 ring-primary' : ''}`}
                      >
                        {display !== 'text' && <NavIcon className="h-3 w-3 shrink-0" />}
                        {display !== 'icon' ? (
                          <span>{item.label}</span>
                        ) : (
                          <span className="sr-only">{item.label}</span>
                        )}
                      </button>
                    );
                  })}

                  {/* Header Utility Chips (Basket / Account Login) */}
                  {activeProject.modules?.store && (
                    <button
                      type="button"
                      onClick={() => setSettingsModId('store')}
                      className="ml-auto inline-flex items-center gap-1 rounded-md border border-dashed bg-background/80 px-2 py-1 text-[10px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                      title="Shop Basket header integration"
                    >
                      <ShoppingBag className="h-3 w-3 text-primary" />
                      Basket
                    </button>
                  )}
                  {loginMod && (
                    <button
                      type="button"
                      onClick={() => setSettingsModId('login')}
                      className="inline-flex items-center gap-1 rounded-md border border-dashed bg-background/80 px-2 py-1 text-[10px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                      title="Configure Customer Account & Sign-In header utility"
                    >
                      <UserCircle2 className="h-3 w-3 text-primary" />
                      Account
                      <SlidersHorizontal className="ml-0.5 h-2.5 w-2.5 opacity-70" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. HOMEPAGE SECTIONS BLUEPRINT ZONE */}
          <div
            onDragOver={(e) => handleZoneDragOver(e, 'home')}
            onDrop={(e) => {
              e.preventDefault();
              commitDrop('home', null, 'zone');
            }}
            className={`rounded-2xl border bg-card p-3.5 shadow-sm transition-colors ${
              dropTarget?.zone === 'home' && dropTarget?.targetId === null
                ? 'border-primary bg-primary/[0.03] ring-2 ring-primary/30'
                : ''
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewSide('public');
                  setPreviewRoute('/');
                  setPreviewHash('');
                }}
                className="flex items-center gap-2 text-left transition-opacity hover:opacity-80"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Home className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                      Homepage Sections
                    </span>
                    <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                      {homeModules.length}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Stacked top-to-bottom on <code>/</code>
                  </div>
                </div>
              </button>

              {availableModules.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-xs text-primary hover:text-primary"
                  onClick={() => setAddModuleModal({ open: true, placement: 'home' })}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Section
                </Button>
              )}
            </div>

            {homeModules.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-muted/20 px-4 py-6 text-center text-xs text-muted-foreground">
                <p>No sections on the homepage yet.</p>
                <p className="mt-1 text-[11px]">
                  Drag a standalone page here or{' '}
                  <button
                    type="button"
                    onClick={() => setAddModuleModal({ open: true, placement: 'home' })}
                    className="font-semibold text-primary hover:underline"
                  >
                    add a section
                  </button>
                  .
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {homeModules.map((mod, idx) => renderBlueprintModuleCard(mod, 'home', idx))}
              </div>
            )}
          </div>

          {/* 3. STANDALONE PAGES BLUEPRINT ZONE */}
          <div
            onDragOver={(e) => handleZoneDragOver(e, 'separate')}
            onDrop={(e) => {
              e.preventDefault();
              commitDrop('separate', null, 'zone');
            }}
            className={`rounded-2xl border bg-card p-3.5 shadow-sm transition-colors ${
              dropTarget?.zone === 'separate' && dropTarget?.targetId === null
                ? 'border-primary bg-primary/[0.03] ring-2 ring-primary/30'
                : ''
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FileText className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                      Standalone Pages
                    </span>
                    <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                      {pageModules.length}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Dedicated URLs with their own page view
                  </div>
                </div>
              </div>

              {availableModules.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-xs text-primary hover:text-primary"
                  onClick={() => setAddModuleModal({ open: true, placement: 'separate' })}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Page
                </Button>
              )}
            </div>

            {pageModules.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-muted/20 px-4 py-5 text-center text-xs text-muted-foreground">
                Single-page layout active. Drag any homepage section here to give it a dedicated
                page URL, or{' '}
                <button
                  type="button"
                  onClick={() => setAddModuleModal({ open: true, placement: 'separate' })}
                  className="font-semibold text-primary hover:underline"
                >
                  add a page
                </button>
                .
              </div>
            ) : (
              <div className="space-y-2">
                {pageModules.map((mod, idx) => renderBlueprintModuleCard(mod, 'separate', idx))}
              </div>
            )}
          </div>

          {/* 4. SITE FOOTER SHELL */}
          {baseShellMod && (
            <div className="rounded-2xl border bg-card p-3.5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-muted text-foreground">
                    <PanelBottom className="h-4 w-4" />
                  </span>
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Site Footer
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 px-2 text-xs"
                    onClick={() => setNavStylesModalOpen(true)}
                    title="Configure Icon / Text link styles for Home, Header, and Footer"
                  >
                    <Navigation className="h-3 w-3 text-primary" />
                    Link Styles
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 px-2 text-xs"
                    onClick={() => openLayoutPicker(baseShellMod, 'footer')}
                    title="Choose footer layout"
                  >
                    <LayoutTemplate className="h-3 w-3 text-primary" />
                    {footerLayoutObj?.name || 'Footer'}
                  </Button>
                </div>
              </div>

              {footerNavPreview.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1 rounded-xl border bg-muted/20 px-2.5 py-2">
                  <span className="mr-1 text-[10px] font-medium text-muted-foreground">
                    Footer links:
                  </span>
                  {footerNavPreview.map((item, idx) => {
                    const NavIcon = getModuleIcon(item.moduleId || 'home');
                    const display = item.display || 'text';
                    const isSyntheticHome = item.id === 'home';
                    return (
                      <button
                        key={`f-${item.id}-${idx}`}
                        type="button"
                        onClick={() =>
                          isSyntheticHome
                            ? setNavStylesModalOpen(true)
                            : setSettingsModId(item.moduleId)
                        }
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                        title={
                          isSyntheticHome
                            ? `Click to configure ${item.label} icon/text style`
                            : `Click to configure ${item.label} footer display`
                        }
                      >
                        {display !== 'text' && <NavIcon className="h-3 w-3" />}
                        {display !== 'icon' ? (
                          <span>{item.label}</span>
                        ) : (
                          <span className="sr-only">{item.label}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          </div>
        )}

        {/* RIGHT PANE: Sticky Interactive Live Website Canvas */}
        <div
          className={`flex flex-col gap-2.5 rounded-2xl border bg-card p-3 shadow-sm ${
            previewExpanded
              ? 'h-[calc(100vh-10rem)]'
              : 'h-[680px] xl:sticky xl:top-6 xl:h-[calc(100vh-9.5rem)]'
          }`}
        >
          {/* Preview Canvas Bar: Page Pills + Public/Owner Switch + Device Viewports */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setPreviewSide('public');
                  setPreviewRoute('/');
                  setPreviewHash('');
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  previewSide === 'public' && effectivePreviewRoute === '/'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted/50 text-muted-foreground hover:bg-accent hover:text-foreground'
                }`}
              >
                <Home className="h-3 w-3" />
                Home
              </button>

              {pageModules.map((mod) => {
                const modCfg = activeProject.modules?.[mod.id]?.config || {};
                const label = getModuleDisplayName(mod.id, mod.name, modCfg);
                const path = MODULE_PAGE_ROUTES[mod.id]?.path || '/';
                const active = previewSide === 'public' && effectivePreviewRoute === path;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => {
                      setPreviewSide('public');
                      setPreviewRoute(path);
                      setPreviewHash('');
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted/50 text-muted-foreground hover:bg-accent hover:text-foreground'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setPreviewSide(previewSide === 'owner' ? 'public' : 'owner')}
                className={`ml-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  previewSide === 'owner'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                }`}
                title="Switch to Owner Portal to edit copy, images, products, and posts"
              >
                Owner Portal
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <div className="flex items-center rounded-lg border bg-muted/30 p-0.5">
                {[
                  { id: 'desktop', icon: Monitor, label: '1080p' },
                  { id: 'tablet', icon: Tablet, label: 'Tablet' },
                  { id: 'mobile', icon: Smartphone, label: 'Mobile' }
                ].map((vp) => {
                  const VpIcon = vp.icon;
                  return (
                    <button
                      key={vp.id}
                      type="button"
                      onClick={() => setPreviewViewport(vp.id)}
                      title={PREVIEW_VIEWPORTS[vp.id]?.tag || vp.label}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                        previewViewport === vp.id
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <VpIcon className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{vp.label}</span>
                    </button>
                  );
                })}
              </div>

              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                onClick={() => setPreviewNonce((n) => n + 1)}
                title="Reload preview"
                aria-label="Reload preview"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>

              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                disabled={previewRestarting}
                onClick={handleRestartPreview}
                title="Restart preview server"
                aria-label="Restart preview server"
              >
                <RotateCcw className={`h-3.5 w-3.5 ${previewRestarting ? 'animate-spin' : ''}`} />
              </Button>

              <Button
                type="button"
                size="sm"
                variant={previewExpanded ? 'secondary' : 'ghost'}
                className="h-7 gap-1 px-2 text-xs"
                onClick={() => setPreviewExpanded((prev) => !prev)}
                title={previewExpanded ? 'Collapse preview' : 'Expand preview'}
              >
                {previewExpanded ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Collapse</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Expand</span>
                  </>
                )}
              </Button>

              <a
                href={currentPreviewSrc}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                title="Open current view in new browser tab"
                aria-label="Open current view in new browser tab"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Scaled Live Site Frame */}
          <div className="min-h-0 flex-1">
            {previewReady ? (
              <ScaledPreviewFrame
                viewport={previewViewport}
                src={currentPreviewSrc}
                iframeKey={`${activeProject.slug}-${previewSide}-${effectivePreviewRoute}-${previewHash}-${previewNonce}`}
                title={`${activeProject.name} Live Builder Preview`}
              />
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl border bg-muted/30 text-xs text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
                Starting live preview…
              </div>
            )}
          </div>
        </div>
      </div>

      {/* POPUP 1: Design & Theme Studio */}
      <ThemeDesignDialog
        open={designModalOpen}
        onClose={() => setDesignModalOpen(false)}
        project={activeProject}
        foundationStyles={foundationStyles}
        typeStyles={typeStyles}
        effectStyles={effectStyles}
        busy={busy}
        onSaveThemePatch={handleSaveThemePatch}
      />

      {/* POPUP 2: Add Modules Catalog */}
      <AddModuleDialog
        open={addModuleModal.open}
        onClose={() => setAddModuleModal((prev) => ({ ...prev, open: false }))}
        availableModules={availableModules}
        modulesById={modulesById}
        initialPlacement={addModuleModal.placement}
        busy={busy}
        onAddModule={handleAddModule}
      />

      {/* POPUP 3: Single Module Settings & Navigation */}
      <ModuleSettingsDialog
        open={Boolean(settingsMod)}
        onClose={() => setSettingsModId(null)}
        mod={settingsMod}
        moduleConfig={settingsMod ? activeProject.modules?.[settingsMod.id]?.config || {} : {}}
        isSeparate={settingsMod ? separatePages.includes(settingsMod.id) : false}
        activeHeaderLayoutId={activeHeaderLayoutId}
        requiredBy={settingsMod ? requiredByMap[settingsMod.id] || [] : []}
        canMoveUp={settingsModIdx > 0}
        canMoveDown={settingsModIdx >= 0 && settingsModIdx < orderedIds.length - 1}
        busy={busy}
        ownerPortalUrl={ownerPortalUrl}
        onChangePlacement={handleSetModulePlacement}
        onUpdateNav={handleSetModuleNav}
        onApplyNavToAll={handleApplyNavDisplayToAll}
        onOpenLayoutPicker={(mod) => openLayoutPicker(mod)}
        onMoveModule={handleMoveModule}
        onRemoveModule={handleRemoveModuleClick}
        onOpenOwnerPreview={() => setPreviewSide('owner')}
      />

      {/* POPUP 3B: Unified Navigation & Menu Styles (Home + Header + Footer + Apply to All) */}
      <NavigationStylesDialog
        open={navStylesModalOpen}
        onClose={() => setNavStylesModalOpen(false)}
        project={activeProject}
        orderedSiteModules={orderedSiteModules}
        separatePages={separatePages}
        hasHomeContent={homeModules.length > 0}
        activeHeaderLayoutId={activeHeaderLayoutId}
        busy={busy}
        onUpdateBaseConfig={handleUpdateBaseNav}
        onUpdateModuleNav={handleSetModuleNav}
        onApplyToAll={handleApplyNavDisplayToAll}
      />

      {/* POPUP 4: Content, Owner Access & Rebuild Tools */}
      <SiteAccessDialog
        open={accessModalOpen}
        onClose={() => setAccessModalOpen(false)}
        project={activeProject}
        busy={busy}
        genReport={genReport}
        ownerPortalUrl={ownerPortalUrl}
        onUpdatePassword={(newPassword) =>
          runSyncAction('Updating password…', () =>
            onUpdateProject(activeProject.slug, { ownerPassword: newPassword })
          )
        }
        onForceRebuild={() =>
          runSyncAction('Syncing module templates…', () =>
            onGenerate(activeProject.slug, { syncModules: true })
          )
        }
        onSwitchToOwnerPreview={() => setPreviewSide('owner')}
      />

      {/* POPUP 5: Hosting & Domains */}
      <HostingDialog
        open={hostingModalOpen}
        onClose={() => setHostingModalOpen(false)}
        project={activeProject}
        onOpenGlobalSettings={onOpenGlobalSettings}
      />

      {/* POPUP 6: Visual True-Scale Layout Picker */}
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
                  Choose {layoutPickerLabel ? `${layoutPickerLabel} ` : ''}Layout —{' '}
                  {modalLayoutDisplayName}
                </DialogTitle>
                <DialogDescription>
                  True-scale preview (1920×1080 desktop, 768×1024 tablet, or 390×844 mobile shrunk
                  to fit).{' '}
                  {layoutModalMod?.id === 'base'
                    ? 'Header, footer, and mobile menu layouts are selected independently.'
                    : 'Switching layouts preserves all text and image slots.'}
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
                  <Monitor className="h-3.5 w-3.5" /> Desktop 1080p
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
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${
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
    </div>
  );
}
