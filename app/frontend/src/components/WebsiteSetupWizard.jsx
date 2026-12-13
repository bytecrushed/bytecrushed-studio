import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Globe,
  Layers,
  Monitor,
  Palette,
  Rocket,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Upload
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ScaledPreviewFrame } from '@/components/ScaledPreviewFrame';
import { ColorSeedSwatches, ThemeColorsDialog } from '@/components/ThemeColorEditor';
import { DEFAULT_THEME_SEEDS } from '@/lib/themeDefaults';
import { groupModulesByCategory } from '@/lib/moduleCategories';
import { DEFAULT_HOME_MODULE_IDS, MODULE_PAGE_ROUTES, getModuleDisplayName, isPageCapableModule } from '@/lib/pageRoutes';
import { NAV_DISPLAY_OPTIONS, getModuleNavDisplay } from '@/lib/moduleNavigation';

function readAndResizeLogo(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('Could not decode the image.'));
      image.onload = () => {
        const maxWidth = 720;
        const maxHeight = 360;
        const scale = Math.min(1, maxWidth / image.width, maxHeight / image.height);
        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0, width, height);
        const keepsTransparency = ['image/png', 'image/webp', 'image/gif', 'image/svg+xml'].includes(file.type);
        resolve(canvas.toDataURL(keepsTransparency ? 'image/png' : 'image/jpeg', 0.92));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function SelectedCheck({ active }) {
  return (
    <span
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-input bg-background text-transparent'
      }`}
    >
      <Check className="h-2.5 w-2.5" />
    </span>
  );
}

const WIZARD_STEPS = [
  { id: 'identity', num: 1, title: 'Site Identity', short: 'Identity', icon: Sparkles },
  { id: 'modules', num: 2, title: 'Site Modules', short: 'Modules', icon: Layers },
  { id: 'layouts', num: 3, title: 'Module Layouts', short: 'Layouts', icon: SlidersHorizontal },
  { id: 'launch', num: 4, title: 'Design & Launch', short: 'Launch', icon: Rocket }
];

export function WebsiteSetupWizard({
  open,
  onClose,
  modules = [],
  foundationStyles = {},
  typeStyles = {},
  onCreateProject
}) {
  const [stepIdx, setStepIdx] = useState(0);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [debouncedIdentity, setDebouncedIdentity] = useState({ name: '', description: '' });

  const [selectedModules, setSelectedModules] = useState(['base', 'hero', 'features', 'contact']);
  const [selectedLayouts, setSelectedLayouts] = useState({});
  const [focusedLayoutModId, setFocusedLayoutModId] = useState('base');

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
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [logoAlt, setLogoAlt] = useState('');
  const [logoIncludesBrandName, setLogoIncludesBrandName] = useState('');
  const [logoError, setLogoError] = useState('');
  const [separatePages, setSeparatePages] = useState([]);
  const [navSettings, setNavSettings] = useState({});
  const [ownerPassword, setOwnerPassword] = useState('');

  const [previewViewport, setPreviewViewport] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  const [previewPath, setPreviewPath] = useState('/');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const previewIframeRef = useRef(null);

  const modulesById = useMemo(() => new Map((modules || []).map((m) => [m.id, m])), [modules]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedIdentity({ name, description });
    }, 280);
    return () => clearTimeout(t);
  }, [name, description]);

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
    setError('');
    const nextModules = selectedModules.length > 0 ? selectedModules : ['base', 'hero', 'features', 'contact'];
    setSelectedModules(nextModules);
    const pages = nextModules.filter((id) => isPageCapableModule(id));
    setSeparatePages(pages.filter((id) => !DEFAULT_HOME_MODULE_IDS.includes(id)));
    setNavSettings(Object.fromEntries(pages.map((id) => [id, { show: true, headerDisplay: null, footerDisplay: null, label: '' }])));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    const onMsg = (e) => {
      if (e.data?.type === 'bc-wizard-preview-nav' && typeof e.data.path === 'string') {
        setPreviewPath(e.data.path);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('message', onMsg);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMsg);
    };
  }, [open, submitting, onClose]);

  const computeRequiredByMap = (modIds) => {
    const map = {};
    const addReq = (targetId, reason) => {
      if (!targetId) return;
      if (!map[targetId]) map[targetId] = [];
      if (!map[targetId].includes(reason)) map[targetId].push(reason);
    };
    for (const id of modIds) {
      const m = modulesById.get(id);
      for (const dep of m?.dependencies || []) {
        if (dep !== 'base') addReq(dep, m?.name || id);
      }
    }
    return map;
  };

  const expandWithRequiredModules = (modIds) => {
    const set = new Set(['base', ...modIds]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const id of Array.from(set)) {
        const m = modulesById.get(id);
        for (const dep of m?.dependencies || []) {
          if (!set.has(dep)) {
            set.add(dep);
            changed = true;
          }
        }
      }
    }
    return Array.from(set);
  };

  if (!open) return null;

  const requiredByMap = computeRequiredByMap(selectedModules);
  const sortedTypeStyles = [...Object.values(typeStyles || {})].sort(
    (a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name)
  );

  const getDefaultLayoutId = (mod) =>
    (mod?.layouts || []).find((l) => l.default)?.id || mod?.layouts?.[0]?.id || '';
  const getChosenLayoutId = (mod) => selectedLayouts[mod.id] || getDefaultLayoutId(mod);

  const selectedLayoutModules = selectedModules
    .map((id) => modulesById.get(id))
    .filter((m) => m && Array.isArray(m.layouts) && m.layouts.length > 0);

  const baseModule = modulesById.get('base');
  const baseChosenLayout = (baseModule?.layouts || []).find(
    (layout) => layout.id === (baseModule ? getChosenLayoutId(baseModule) : '')
  );
  const baseHeaderLayoutId = baseChosenLayout?.group === 'header' ? baseChosenLayout.id : 'header-classic';

  const configurablePageItems = selectedModules
    .filter((id) => isPageCapableModule(id))
    .map((id) => ({ id, ...MODULE_PAGE_ROUTES[id] }));
  const validPageIdSet = new Set(configurablePageItems.map((p) => p.id));

  const isModSeparateInPreview = (modId) => {
    if (!MODULE_PAGE_ROUTES[modId]) return false;
    return separatePages.includes(modId);
  };

  const previewPages = [
    { id: 'home', label: 'Home', path: '/' },
    ...selectedModules
      .filter((id) => id !== 'base' && id !== 'login' && MODULE_PAGE_ROUTES[id])
      .filter((id) => isModSeparateInPreview(id))
      .map((id) => ({
        id,
        label: MODULE_PAGE_ROUTES[id].label,
        path: MODULE_PAGE_ROUTES[id].path
      }))
  ];

  // Ensure previewPath stays on a valid route if user deselects a module or switches to single-page
  const activePreviewPath = previewPages.some((p) => p.path === previewPath) || previewPath === '/login'
    ? previewPath
    : '/';

  const toggleModule = (id, locked) => {
    if (locked) return;
    if (selectedModules.includes(id)) {
      const next = selectedModules.filter((m) => m !== id);
      setSelectedModules(next);
      setSeparatePages((prev) => prev.filter((m) => m !== id));
      setNavSettings((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      if (MODULE_PAGE_ROUTES[id]?.path === previewPath) setPreviewPath('/');
      return;
    }
    const next = expandWithRequiredModules([...selectedModules, id]);
    const addedPages = next.filter((m) => isPageCapableModule(m) && !selectedModules.includes(m));
    setSelectedModules(next);
    setSeparatePages((prev) => Array.from(new Set([...prev, ...addedPages.filter((m) => !DEFAULT_HOME_MODULE_IDS.includes(m))])));
    setNavSettings((prev) => {
      const copy = { ...prev };
      for (const pageId of addedPages) {
        if (!copy[pageId]) copy[pageId] = { show: true, headerDisplay: null, footerDisplay: null, label: '' };
      }
      return copy;
    });
  };

  const updateNavSetting = (id, updates) => {
    setNavSettings((prev) => ({
      ...prev,
      [id]: {
        show: true,
        headerDisplay: null,
        footerDisplay: null,
        label: '',
        ...(prev[id] || {}),
        ...updates
      }
    }));
  };

  const selectModuleForLayoutPreview = (mod) => {
    setFocusedLayoutModId(mod.id);
    if (mod.id === 'base') {
      setPreviewPath('/');
    } else if (mod.id === 'login') {
      setPreviewPath('/login');
    } else if (MODULE_PAGE_ROUTES[mod.id]) {
      if (isModSeparateInPreview(mod.id)) {
        setPreviewPath(MODULE_PAGE_ROUTES[mod.id].path);
      } else {
        setPreviewPath('/');
        setTimeout(() => {
          previewIframeRef.current?.contentWindow?.postMessage(
            { type: 'bc-preview-focus', sectionId: mod.id },
            '*'
          );
        }, 120);
      }
    } else {
      setPreviewPath('/');
      setTimeout(() => {
        previewIframeRef.current?.contentWindow?.postMessage(
          { type: 'bc-preview-focus', sectionId: mod.id },
          '*'
        );
      }, 120);
    }
  };

  // Build moduleConfig payload for both live preview and final submission
  const effectiveModuleConfig = {};
  for (const mod of selectedLayoutModules) {
    const chosen = getChosenLayoutId(mod);
    if (chosen) effectiveModuleConfig[mod.id] = { layout: chosen };
  }
  for (const id of selectedModules) {
    const settings = navSettings[id];
    if (!settings) continue;
    const nextConfig = {
      ...(effectiveModuleConfig[id] || {}),
      showInNav: settings.show !== false
    };
    if (settings.headerDisplay) nextConfig.headerDisplay = settings.headerDisplay;
    if (settings.footerDisplay) nextConfig.footerDisplay = settings.footerDisplay;
    const customLabel = String(settings.label || '').trim();
    if (customLabel) nextConfig.navLabel = customLabel;
    effectiveModuleConfig[id] = nextConfig;
  }
  const currentStep = WIZARD_STEPS[stepIdx] || WIZARD_STEPS[0];

  const previewQuery = new URLSearchParams({
    modules: selectedModules.join(','),
    moduleConfig: JSON.stringify(effectiveModuleConfig),
    path: activePreviewPath,
    mode: themeMode,
    themeAccents: JSON.stringify(themeAccents),
    themeBackgrounds: JSON.stringify(themeBackgrounds),
    foundationStyleId,
    typeStyleId,
    themeTokens: JSON.stringify({ radius: themeRadius, thinLines }),
    separatePages: separatePages.filter((id) => validPageIdSet.has(id)).join(','),
    name: debouncedIdentity.name || '',
    tagline: debouncedIdentity.description || ''
  });
  if (logoDataUrl) {
    previewQuery.set('logoUrl', logoDataUrl);
    previewQuery.set('logoAlt', logoAlt.trim() || debouncedIdentity.name || 'Brand');
    previewQuery.set('logoIncludesBrandName', logoIncludesBrandName || 'no');
  }
  const previewSrc = `/api/wizard/preview?${previewQuery.toString()}`;

  const handleLogoFile = async (file) => {
    if (!file) return;
    setLogoError('');
    if (!String(file.type || '').startsWith('image/')) {
      setLogoError('Choose an image file (PNG, JPG, WebP, GIF, or SVG).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLogoError('Logo must be 5 MB or smaller.');
      return;
    }
    try {
      const dataUrl = await readAndResizeLogo(file);
      setLogoDataUrl(dataUrl);
      setLogoIncludesBrandName('');
    } catch (err) {
      setLogoError(err.message || 'Could not read that image.');
    }
  };

  const clearLogo = () => {
    setLogoDataUrl('');
    setLogoAlt('');
    setLogoIncludesBrandName('');
    setLogoError('');
    setError('');
  };

  const validateLogoSettings = () => {
    if (!logoDataUrl) return true;
    if (logoIncludesBrandName !== 'yes' && logoIncludesBrandName !== 'no') {
      setError('Please specify whether your logo already includes the brand name.');
      setStepIdx(0);
      return false;
    }
    return true;
  };

  const goToStep = (nextIdx) => {
    const clamped = Math.max(0, Math.min(WIZARD_STEPS.length - 1, nextIdx));
    setError('');
    setStepIdx(clamped);
    const targetStep = WIZARD_STEPS[clamped];
    if (targetStep.id === 'layouts') {
      const firstMod =
        selectedLayoutModules.find((m) => m.id === focusedLayoutModId) ||
        selectedLayoutModules[0];
      if (firstMod) selectModuleForLayoutPreview(firstMod);
    }
  };

  const handleNext = () => {
    if (stepIdx === 0 && !name.trim()) {
      setError('Please enter a Business or Project Name to continue.');
      return;
    }
    if (stepIdx === 0 && !validateLogoSettings()) return;
    goToStep(stepIdx + 1);
  };

  const handlePrev = () => {
    goToStep(stepIdx - 1);
  };

  const handleCreate = async () => {
    if (!name.trim()) {
      setStepIdx(0);
      setError('Please enter a Business or Project Name before generating.');
      return;
    }
    if (!validateLogoSettings()) return;
    if (!ownerPassword.trim()) {
      setStepIdx(WIZARD_STEPS.length - 1);
      setError('Please type an Owner Portal Password before generating.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onCreateProject({
        name: name.trim(),
        description: description.trim(),
        modules: selectedModules,
        moduleConfig: effectiveModuleConfig,
        homepageConfig: {
          separatePages: separatePages.filter((id) => validPageIdSet.has(id))
        },
        themeMode,
        themeAccents,
        themeBackgrounds,
        foundationStyleId,
        typeStyleId,
        themeTokens: { radius: themeRadius, thinLines },
        businessDetails: {
          brandLogo: {
            url: logoDataUrl,
            alt: logoAlt.trim() || name.trim(),
            includesBrandName: logoIncludesBrandName === 'yes'
          }
        },
        ownerPassword
      });
      setName('');
      setDescription('');
      setSelectedLayouts({});
      setLogoDataUrl('');
      setLogoAlt('');
      setLogoIncludesBrandName('');
      setLogoError('');
      setOwnerPassword('');
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to create website');
    } finally {
      setSubmitting(false);
    }
  };

  const activeLayoutMod =
    selectedLayoutModules.find((m) => m.id === focusedLayoutModId) ||
    selectedLayoutModules[0] ||
    null;

  const autoNavItems = (() => {
    const pageModules = selectedModules
      .filter((id) => id !== 'base' && id !== 'login' && MODULE_PAGE_ROUTES[id])
      .filter((id) => navSettings[id]?.show !== false)
      .map((id) => String(navSettings[id]?.label || '').trim() || MODULE_PAGE_ROUTES[id].label);
    const hasHomeContent = selectedModules.some((id) => id !== 'base' && id !== 'login' && !isModSeparateInPreview(id));
    return hasHomeContent ? ['Home', ...pageModules] : pageModules;
  })();

  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onClose() : null)}>
      <DialogContent className="flex h-[92vh] w-[calc(100vw-24px)] max-w-[1600px] flex-col gap-0 overflow-hidden p-0">
      <div className="border-b px-6 py-4 pr-12">
        <DialogTitle className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" /> New Website
          {name.trim() && (
            <Badge variant="secondary" className="max-w-[180px] truncate text-[11px] font-medium">
              {name.trim()}
            </Badge>
          )}
        </DialogTitle>
        <DialogDescription>
          Step {stepIdx + 1} of {WIZARD_STEPS.length} — {currentStep.title}
        </DialogDescription>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {WIZARD_STEPS.map((st, idx) => {
            const isCurrent = idx === stepIdx;
            const isDone = idx < stepIdx;
            return (
              <React.Fragment key={st.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (idx > 0 && !name.trim()) {
                      setError('Please enter a Business or Project Name first.');
                      setStepIdx(0);
                      return;
                    }
                    if (idx > 0 && !validateLogoSettings()) return;
                    goToStep(idx);
                  }}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    isCurrent
                      ? 'border-primary bg-primary text-primary-foreground'
                      : isDone
                        ? 'border-primary/40 bg-primary/5 text-primary'
                        : 'bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
                  }`}
                >
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-current/10 text-[10px]">
                    {isDone ? '✓' : idx + 1}
                  </span>
                  {st.short}
                </button>
                {idx < WIZARD_STEPS.length - 1 && <span className="text-xs text-muted-foreground">→</span>}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid min-h-0 flex-1 gap-4 overflow-hidden px-6 py-4 md:grid-cols-[minmax(0,1fr)_420px]">
        {/* Left: Step Configuration Controls */}
        <div className="min-h-0 overflow-y-auto pr-1">
          <div className="space-y-5">
            {error && (
              <div className="rounded-md border border-destructive/40 bg-destructive/15 px-3 py-2 text-xs font-medium text-destructive">
                {error}
              </div>
            )}

            {/* STEP 1: SITE IDENTITY */}
            {currentStep.id === 'identity' && (
              <>
                <div className="space-y-3 rounded-lg border bg-background p-4 shadow-sm">
                  <div>
                    <h2 className="text-sm font-semibold">Business Identity</h2>
                    <p className="text-xs text-muted-foreground">
                      Your business name updates the live website header &amp; footer preview immediately.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Business / Website Name *</Label>
                    <Input
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Acme Plumbing & Heating"
                      autoFocus
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Short Description / Tagline</Label>
                    <Input
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Trusted local heating & plumbing specialists"
                    />
                  </div>

                  <div className="space-y-2.5 rounded-md border bg-muted/20 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Label>Brand Logo</Label>
                        <p className="text-[11px] text-muted-foreground">
                          Optional. PNG, JPG, WebP, GIF, or SVG up to 5 MB. Logos are resized automatically.
                        </p>
                      </div>
                      {logoDataUrl && (
                        <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={clearLogo}>
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </Button>
                      )}
                    </div>

                    {!logoDataUrl ? (
                      <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-accent">
                        <Upload className="h-4 w-4" /> Upload logo
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                          className="hidden"
                          onChange={(e) => {
                            handleLogoFile(e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-3">
                          <img
                            src={logoDataUrl}
                            alt="Logo preview"
                            className="h-14 max-w-[180px] rounded border bg-background object-contain p-1"
                          />
                          <span className="text-xs text-muted-foreground">Logo ready</span>
                        </div>
                        <div className="space-y-1.5">
                          <Label>Logo alt text</Label>
                          <Input
                            value={logoAlt}
                            onChange={(e) => setLogoAlt(e.target.value)}
                            placeholder={name.trim() || 'Business name'}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>
                            Does the logo include your brand name? <span className="text-destructive">*</span>
                          </Label>
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            <button
                              type="button"
                              onClick={() => {
                                setLogoIncludesBrandName('no');
                                if (error) setError('');
                              }}
                              className={`rounded-md border p-2.5 text-left transition-colors ${
                                logoIncludesBrandName === 'no'
                                  ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                                  : 'bg-background hover:bg-accent/50'
                              }`}
                            >
                              <span className="block text-xs font-semibold">No — recommended</span>
                              <span className="block text-[11px] text-muted-foreground">
                                Show the brand name next to the logo.
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setLogoIncludesBrandName('yes');
                                if (error) setError('');
                              }}
                              className={`rounded-md border p-2.5 text-left transition-colors ${
                                logoIncludesBrandName === 'yes'
                                  ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                                  : 'bg-background hover:bg-accent/50'
                              }`}
                            >
                              <span className="block text-xs font-semibold">Yes</span>
                              <span className="block text-[11px] text-muted-foreground">
                                The logo already contains the name.
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                    {logoError && <p className="text-[11px] text-destructive">{logoError}</p>}
                  </div>
                </div>

              </>
            )}

            {/* STEP 2: SITE MODULES */}
            {currentStep.id === 'modules' && (
              <>
                <div className="space-y-2 rounded-lg border bg-background p-3.5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Auto-Generated Header Navigation</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {selectedModules.length} selected
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {autoNavItems.map((label, i) => (
                      <Badge key={label} variant={i === 0 ? 'default' : 'secondary'} className="text-[10px]">
                        {i + 1}. {label}
                      </Badge>
                    ))}
                    {selectedModules.includes('store') && (
                      <Badge variant="outline" className="text-[10px]">Right: Basket</Badge>
                    )}
                    {selectedModules.includes('login') && (
                      <Badge variant="outline" className="text-[10px]">Right: Sign In</Badge>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  {groupModulesByCategory(modules || []).map((group) => (
                    <div key={group.id} className="space-y-2">
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          {group.label}
                        </h3>
                        <p className="text-[11px] text-muted-foreground">{group.description}</p>
                      </div>
                      <div className="grid grid-cols-1 gap-2">
                        {group.modules.map((m) => {
                          const checked = m.required || selectedModules.includes(m.id);
                          const reqReasons = requiredByMap[m.id] || [];
                          const isLocked = m.required || (checked && reqReasons.length > 0);
                          const nonBaseDeps = (m.dependencies || []).filter((d) => d !== 'base');

                          return (
                            <label
                              key={m.id}
                              className={`flex items-start justify-between gap-3 rounded-lg border p-3 transition-colors ${
                                checked
                                  ? 'border-primary/50 bg-primary/5 shadow-sm'
                                  : 'bg-background hover:bg-accent/30'
                              } ${isLocked ? 'opacity-90' : 'cursor-pointer'}`}
                            >
                              <div className="flex min-w-0 items-start gap-2.5">
                                <input
                                  type="checkbox"
                                  className="sr-only"
                                  checked={checked}
                                  disabled={isLocked}
                                  onChange={() => toggleModule(m.id, isLocked)}
                                />
                                <span className="mt-0.5">
                                  <SelectedCheck active={checked} />
                                </span>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                                    <span>{getModuleDisplayName(m.id, m.name, { navLabel: navSettings[m.id]?.label })}</span>
                                    {MODULE_PAGE_ROUTES[m.id] && (
                                      <code className="rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
                                        {MODULE_PAGE_ROUTES[m.id].path}
                                      </code>
                                    )}
                                  </div>
                                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                                    {m.description}
                                  </p>
                                </div>
                              </div>
                              <div className="shrink-0">
                                {m.required ? (
                                  <Badge variant="secondary" className="text-[10px]">Required</Badge>
                                ) : checked && reqReasons.length > 0 ? (
                                  <Badge variant="secondary" className="text-[10px]" title={`Required by ${reqReasons.join(', ')}`}>
                                    Required
                                  </Badge>
                                ) : nonBaseDeps.length > 0 ? (
                                  <Badge variant="outline" className="text-[10px]">
                                    Needs {nonBaseDeps.map((d) => modulesById.get(d)?.name || d).join(', ')}
                                  </Badge>
                                ) : (
                                  <Badge
                                    variant={m.moduleType === 'functional' ? 'default' : 'outline'}
                                    className="text-[10px]"
                                  >
                                    {m.moduleType === 'functional' ? 'Functional' : 'Basic'}
                                  </Badge>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                {configurablePageItems.length > 0 ? (
                  <div className="space-y-2.5 rounded-lg border bg-background p-4 shadow-sm">
                    <div>
                      <h2 className="text-sm font-semibold">Page placement &amp; navigation</h2>
                      <p className="text-xs text-muted-foreground">
                        Choose whether each page module appears on Home or on its own URL, control its combined navigation visibility, and set how it appears in the header and footer.
                      </p>
                    </div>
                    <div className="space-y-2">
                      {configurablePageItems.map((item) => {
                        const isSeparate = separatePages.includes(item.id);
                        const settings = navSettings[item.id] || { show: true, headerDisplay: null, footerDisplay: null, label: '' };
                        const showInNav = settings.show !== false;
                        const headerDisplay = getModuleNavDisplay(
                          { headerDisplay: settings.headerDisplay },
                          'header',
                          baseHeaderLayoutId
                        );
                        const footerDisplay = getModuleNavDisplay(
                          { footerDisplay: settings.footerDisplay },
                          'footer',
                          baseHeaderLayoutId
                        );
                        return (
                          <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-3 py-2">
                            <div className="min-w-0">
                              <div className="text-xs font-medium">{item.label}</div>
                              <div className="font-mono text-[10px] text-muted-foreground">{isSeparate ? item.path : `/#section-${item.id}`}</div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="flex rounded border p-0.5">
                                <button
                                  type="button"
                                  onClick={() => setSeparatePages((prev) => prev.filter((id) => id !== item.id))}
                                  className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${!isSeparate ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                >
                                  On Home
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSeparatePages((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]))}
                                  className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${isSeparate ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                >
                                  Separate
                                </button>
                              </div>
                              {item.id !== 'login' ? (
                                <>
                                  <label className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                                    Name
                                    <Input
                                      value={settings.label || ''}
                                      placeholder={item.label}
                                      onChange={(event) => updateNavSetting(item.id, { label: event.target.value })}
                                      className="h-6 w-28 px-1.5 text-[10px]"
                                    />
                                  </label>
                                  <label className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                                    <input
                                      type="checkbox"
                                      checked={showInNav}
                                      onChange={(event) => updateNavSetting(item.id, { show: event.target.checked })}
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
                                          onChange={(event) => updateNavSetting(item.id, { headerDisplay: event.target.value })}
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
                                          onChange={(event) => updateNavSetting(item.id, { footerDisplay: event.target.value })}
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
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </>
            )}

            {/* STEP 3: MODULE LAYOUTS */}
            {currentStep.id === 'layouts' && (
              <>
                {selectedLayoutModules.length > 0 && (
                  <div className="space-y-3">
                    <div>
                      <h2 className="text-sm font-semibold">Visual Module Layouts</h2>
                      <p className="text-xs text-muted-foreground">
                        Select a module to jump the preview to it, then pick its layout below.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {selectedLayoutModules.map((mod) => {
                        const isFocused = activeLayoutMod?.id === mod.id;
                        const chosenId = getChosenLayoutId(mod);
                        const chosenObj = (mod.layouts || []).find((l) => l.id === chosenId);
                        return (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() => selectModuleForLayoutPreview(mod)}
                            className={`rounded-md border px-3 py-1.5 text-left text-xs transition-colors ${
                              isFocused
                                ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                                : 'bg-background hover:bg-accent'
                            }`}
                          >
                            <div className="font-semibold">{getModuleDisplayName(mod.id, mod.name, { navLabel: navSettings[mod.id]?.label })}</div>
                            {chosenObj && (
                              <div className={`text-[10px] ${isFocused ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                                {chosenObj.name}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {activeLayoutMod && (
                      <div className="space-y-2 rounded-lg border bg-background p-3.5 shadow-sm">
                        <div className="text-xs font-semibold">
                          {getModuleDisplayName(activeLayoutMod.id, activeLayoutMod.name, { navLabel: navSettings[activeLayoutMod.id]?.label })} — Choose Layout
                        </div>
                        <div className="space-y-2">
                          {(activeLayoutMod.layouts || []).map((l) => {
                            const isSelected = getChosenLayoutId(activeLayoutMod) === l.id;
                            return (
                              <button
                                key={l.id}
                                type="button"
                                onClick={() => {
                                  setSelectedLayouts((prev) => ({
                                    ...prev,
                                    [activeLayoutMod.id]: l.id
                                  }));
                                  selectModuleForLayoutPreview(activeLayoutMod);
                                }}
                                className={`w-full rounded-md border p-3 text-left transition-colors ${
                                  isSelected
                                    ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                                    : 'hover:bg-accent/50'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                                  <span>{l.name}</span>
                                  {isSelected && (
                                    <Badge variant="secondary" className="text-[10px]">
                                      <Check className="mr-1 h-3 w-3" /> Selected
                                    </Badge>
                                  )}
                                </div>
                                <p className="mt-1 text-[11px] text-muted-foreground">{l.description}</p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* STEP 4: THEME & LAUNCH */}
            {currentStep.id === 'launch' && (
              <>
                <div className="space-y-4 rounded-lg border bg-background p-4 shadow-sm">
                  <div className="flex items-center gap-2">
                    <Palette className="h-4 w-4 text-primary" />
                    <div>
                      <h2 className="text-sm font-semibold">Design</h2>
                      <p className="text-xs text-muted-foreground">
                        Each website stores its own theme. Choose colours, foundation, typography, and default mode.
                      </p>
                    </div>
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
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                        value={foundationStyleId}
                        onChange={(e) => setFoundationStyleId(e.target.value)}
                      >
                        {Object.values(foundationStyles || {}).map((style) => (
                          <option key={style.id} value={style.id}>{style.name}</option>
                        ))}
                      </select>
                      <p className="text-[11px] text-muted-foreground">
                        {foundationStyles?.[foundationStyleId]?.description || 'Shell, geometry, spacing, and motion.'}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Typography</Label>
                      <select
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                        value={typeStyleId}
                        onChange={(e) => setTypeStyleId(e.target.value)}
                      >
                        {sortedTypeStyles.map((style) => (
                          <option key={style.id} value={style.id}>{style.name}</option>
                        ))}
                      </select>
                      <p className="text-[11px] text-muted-foreground">
                        {typeStyles?.[typeStyleId]?.description || 'Display, heading, body, and label roles.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label>Default mode</Label>
                      <div className="flex items-center gap-1 rounded-md border bg-muted/40 p-0.5">
                        <Button
                          type="button"
                          size="sm"
                          variant={themeMode === 'light' ? 'default' : 'ghost'}
                          className="h-7 px-3 text-xs"
                          onClick={() => setThemeMode('light')}
                        >
                          Light
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={themeMode === 'dark' ? 'default' : 'ghost'}
                          className="h-7 px-3 text-xs"
                          onClick={() => setThemeMode('dark')}
                        >
                          Dark
                        </Button>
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
                      <div className="flex items-center gap-1 rounded-md border bg-muted/40 p-0.5">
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

                <div className="space-y-2 rounded-lg border bg-background p-4 shadow-sm">
                  <Label>Owner Portal Password *</Label>
                  <Input
                    type="password"
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    required
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Used by the website owner to sign into <code>/manage</code> and edit content.
                  </p>
                </div>

                <div className="space-y-2 rounded-lg border bg-muted/25 p-4 text-xs">
                  <div className="font-semibold">Ready to Generate</div>
                  <div className="grid grid-cols-2 gap-y-1.5 text-muted-foreground">
                    <span>Business Name:</span>
                    <span className="font-medium text-foreground">{name.trim() || 'Not set'}</span>
                    <span>Modules:</span>
                    <span className="font-medium text-foreground">{selectedModules.length} installed</span>
                    <span>Page placement:</span>
                    <span className="font-medium text-foreground">
                      {separatePages.length} separate · {configurablePageItems.length - separatePages.length} on Home
                    </span>
                    <span>Colours:</span>
                    <span className="font-medium text-foreground">Custom light &amp; dark</span>
                    <span>Foundation:</span>
                    <span className="font-medium text-foreground">
                      {foundationStyles?.[foundationStyleId]?.name || foundationStyleId}
                    </span>
                    <span>Typography:</span>
                    <span className="font-medium text-foreground">
                      {typeStyles?.[typeStyleId]?.name || typeStyleId}
                    </span>
                    <span>Mode:</span>
                    <span className="font-medium text-foreground capitalize">{themeMode}</span>
                    <span>Thin lines:</span>
                    <span className="font-medium text-foreground">{thinLines ? 'On' : 'Off'}</span>
                  </div>
                </div>
              </>
            )}
          </div>

        </div>

        {/* Right: Persistent Live True-Scale Visual Preview */}
        <div className="flex min-h-0 flex-col overflow-hidden">
          <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                <Globe className="h-3.5 w-3.5 text-primary" /> Live Preview:
              </span>

              {previewPages.map((pg) => {
                  const active = activePreviewPath === pg.path;
                  return (
                    <button
                      key={pg.path}
                      type="button"
                      onClick={() => setPreviewPath(pg.path)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
                      }`}
                    >
                      {pg.label}
                    </button>
                  );
              })}
            </div>

            <div className="flex items-center gap-1 rounded-md border bg-muted/40 p-0.5">
              <Button
                type="button"
                size="sm"
                variant={previewViewport === 'desktop' ? 'default' : 'ghost'}
                className="h-7 gap-1 px-2 text-xs"
                onClick={() => setPreviewViewport('desktop')}
              >
                <Monitor className="h-3.5 w-3.5" /> 1080p
              </Button>
              <Button
                type="button"
                size="sm"
                variant={previewViewport === 'tablet' ? 'default' : 'ghost'}
                className="h-7 gap-1 px-2 text-xs"
                onClick={() => setPreviewViewport('tablet')}
              >
                <Tablet className="h-3.5 w-3.5" /> Tablet
              </Button>
              <Button
                type="button"
                size="sm"
                variant={previewViewport === 'mobile' ? 'default' : 'ghost'}
                className="h-7 gap-1 px-2 text-xs"
                onClick={() => setPreviewViewport('mobile')}
              >
                <Smartphone className="h-3.5 w-3.5" /> Mobile
              </Button>
            </div>
          </div>

          <div className="min-h-0 flex-1">
            <ScaledPreviewFrame
              iframeRef={previewIframeRef}
              viewport={previewViewport}
              src={previewSrc}
              iframeKey={previewSrc}
              title="New Website Live Setup Preview"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t px-6 py-3">
        <div>
          {stepIdx === 0 ? (
            <Button type="button" variant="ghost" size="sm" disabled={submitting} onClick={onClose}>
              Cancel
            </Button>
          ) : (
            <Button type="button" variant="outline" size="sm" disabled={submitting} onClick={handlePrev}>
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {stepIdx < WIZARD_STEPS.length - 1 ? (
            <Button type="button" size="sm" onClick={handleNext}>
              Next <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button type="button" size="sm" disabled={submitting} onClick={handleCreate}>
              <Rocket className="h-3.5 w-3.5" />
              {submitting ? 'Generating Website...' : 'Create & Generate Website'}
            </Button>
          )}
        </div>
      </div>
      </DialogContent>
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
    </Dialog>
  );
}
