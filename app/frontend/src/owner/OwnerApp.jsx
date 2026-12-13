import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Moon,
  Newspaper,
  Pencil,
  Quote,
  Settings,
  ShoppingBag,
  Sun,
  Ticket,
  Users,
  Briefcase,
  X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ownerApi, getSitePrefix } from './lib/api.js';
import { MODULE_META } from './lib/modules.js';
import { OverviewPage } from './pages/OverviewPage.jsx';
import { EditPage } from './pages/EditPage.jsx';
import { MediaPage } from './pages/MediaPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { ContactPage } from './pages/ContactPage.jsx';
import { BookingPage } from './pages/BookingPage.jsx';
import { GalleryPage } from './pages/GalleryPage.jsx';
import { BlogPage } from './pages/BlogPage.jsx';
import { BlogEditorPage } from './pages/BlogEditorPage.jsx';
import { StorePage } from './pages/StorePage.jsx';
import { QuotesPage } from './pages/QuotesPage.jsx';
import { EventsPage } from './pages/EventsPage.jsx';
import { JobsPage } from './pages/JobsPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { HeroPage } from './pages/HeroPage.jsx';
import { FeaturesPage } from './pages/FeaturesPage.jsx';
import { StatsPage } from './pages/StatsPage.jsx';
import { TestimonialsPage } from './pages/TestimonialsPage.jsx';
import { TeamPage } from './pages/TeamPage.jsx';
import { PricingPage } from './pages/PricingPage.jsx';
import { FaqPage } from './pages/FaqPage.jsx';
import { AboutPage } from './pages/AboutPage.jsx';

const WORKSPACE_NAV = [
  { id: '', label: 'Overview', icon: LayoutDashboard },
  { id: 'edit', label: 'Edit Website', icon: Pencil },
  { id: 'media', label: 'Media Library', icon: ImageIcon },
  { id: 'settings', label: 'Site Settings', icon: Settings }
];

const PAGE_COMPONENTS = {
  '': OverviewPage,
  edit: EditPage,
  media: MediaPage,
  settings: SettingsPage,
  hero: HeroPage,
  features: FeaturesPage,
  stats: StatsPage,
  testimonials: TestimonialsPage,
  team: TeamPage,
  pricing: PricingPage,
  faq: FaqPage,
  about: AboutPage,
  contact: ContactPage,
  booking: BookingPage,
  gallery: GalleryPage,
  blog: BlogPage,
  store: StorePage,
  quotes: QuotesPage,
  events: EventsPage,
  jobs: JobsPage,
  login: LoginPage
};

function currentRoute() {
  const pathname = window.location.pathname || '/';
  const idx = pathname.indexOf('/manage');
  if (idx < 0) return '';
  return pathname.slice(idx + '/manage'.length).replace(/^\/+|\/+$/g, '');
}

function themePreference() {
  try {
    return window.localStorage.getItem('bc-owner-theme') || 'auto';
  } catch {
    return 'auto';
  }
}

function applyTheme(pref) {
  const root = document.documentElement;
  let dark = false;
  if (pref === 'dark') dark = true;
  else if (pref === 'light') dark = false;
  else {
    dark = root.dataset.studioMode === 'dark';
  }
  root.classList.toggle('dark', dark);
  try {
    window.localStorage.setItem('bc-owner-theme', pref);
  } catch {
    // ignore
  }
}

function LoginScreen({ onAuthenticated }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="text-lg font-bold tracking-tight">ByteCrushed Studio</div>
          <div className="text-xs text-muted-foreground">Website Owner Portal</div>
        </div>
        <div className="rounded-lg border bg-card p-6 shadow-sm">
          <h1 className="text-base font-semibold">Owner sign in</h1>
          <p className="mt-1 text-xs text-muted-foreground">Enter the owner password for this website.</p>
          <form
            className="mt-5 space-y-3"
            onSubmit={async (event) => {
              event.preventDefault();
              setBusy(true);
              setError('');
              try {
                await ownerApi.login(password);
                await onAuthenticated();
              } catch (err) {
                setError(err.message || 'Sign in failed');
              } finally {
                setBusy(false);
              }
            }}
          >
            <input
              type="password"
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Owner password"
              autoFocus
              required
            />
            {error ? <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}
            <Button className="w-full" type="submit" disabled={busy || !password.trim()}>
              {busy ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function OwnerApp() {
  const [bootstrap, setBootstrap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [route, setRoute] = useState(currentRoute);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('bc-owner-sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState(themePreference);

  const loadBootstrap = async () => {
    setLoading(true);
    try {
      const data = await ownerApi.bootstrap();
      setBootstrap(data);
      setNeedsAuth(false);
    } catch (err) {
      if (err.status === 401) {
        setNeedsAuth(true);
        setBootstrap(null);
      } else {
        setNeedsAuth(true);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBootstrap();
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(currentRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem('bc-owner-sidebar-collapsed', collapsed ? '1' : '0');
    } catch {
      // ignore
    }
  }, [collapsed]);

  const modules = bootstrap?.modules || [];
  const ownerModules = useMemo(
    () =>
      modules
        .filter((mod) => MODULE_META[mod.id])
        .map((mod) => ({ ...mod, ...MODULE_META[mod.id] })),
    [modules]
  );
  const operations = ownerModules.filter((mod) => mod.group === 'operations');
  const content = ownerModules.filter((mod) => mod.group === 'content');

  const navigate = (next) => {
    const prefix = getSitePrefix();
    const target = `${prefix}/manage${next ? `/${next}` : ''}`;
    window.history.pushState(null, '', target);
    setRoute(next);
    setMobileOpen(false);
  };

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-muted/30 text-sm text-muted-foreground">Loading owner portal...</div>;
  }

  if (needsAuth) {
    return <LoginScreen onAuthenticated={loadBootstrap} />;
  }

  const routeRoot = route.split('/')[0];
  const isBlogEditor = routeRoot === 'blog' && route !== 'blog';
  const ActivePage = isBlogEditor ? BlogEditorPage : PAGE_COMPONENTS[route] || OverviewPage;
  const activeModule = modules.find((mod) => mod.id === routeRoot);
  const activeLabel =
    WORKSPACE_NAV.find((item) => item.id === routeRoot)?.label ||
    MODULE_META[routeRoot]?.label ||
    activeModule?.name ||
    'Overview';
  const isActiveRoute = (id) => (id === '' ? route === '' : route === id || route.startsWith(`${id}/`));

  const navButton = (item, active) => {
    const Icon = item.icon;
    return (
      <button
        key={item.id || 'overview'}
        type="button"
        onClick={() => navigate(item.id)}
        title={item.label}
        className={cn(
          'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors',
          collapsed && 'lg:justify-center lg:px-0',
          active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className={cn('truncate', collapsed && 'lg:hidden')}>{item.label}</span>
        {item.badge ? (
          <Badge variant={active ? 'secondary' : 'outline'} className={cn('ml-auto h-5 px-1.5 text-[10px]', collapsed && 'lg:hidden')}>
            {item.badge}
          </Badge>
        ) : null}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-card px-3 lg:hidden">
        <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
          <Menu className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold tracking-tight">{bootstrap?.project?.siteTitle || bootstrap?.project?.name || 'Owner Portal'}</div>
          <div className="truncate text-[11px] text-muted-foreground">{activeLabel}</div>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme">
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </header>

      <div className="flex">
        {mobileOpen ? <button type="button" aria-label="Close navigation" className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setMobileOpen(false)} /> : null}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r bg-card transition-[transform,width] duration-200 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:max-w-none lg:translate-x-0',
            mobileOpen ? 'translate-x-0' : '-translate-x-full',
            collapsed ? 'lg:w-[76px]' : 'lg:w-64'
          )}
        >
          <div className={cn('flex items-center justify-between gap-2 border-b px-4 py-4', collapsed && 'lg:flex-col lg:px-2')}>
            <div className={cn('min-w-0', collapsed && 'lg:hidden')}>
              <div className="truncate text-sm font-bold tracking-tight">ByteCrushed Studio</div>
              <div className="truncate text-[11px] text-muted-foreground">Owner Portal</div>
            </div>
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close navigation">
              <X className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="hidden lg:inline-flex" onClick={() => setCollapsed((value) => !value)} aria-label="Toggle sidebar">
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </Button>
          </div>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4">
            <div className="space-y-1">
              {!collapsed ? <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Workspace</div> : null}
              {WORKSPACE_NAV.map((item) => navButton(item, isActiveRoute(item.id)))}
            </div>
            {operations.length ? (
              <div className="space-y-1">
                {!collapsed ? <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Operations</div> : null}
                {operations.map((mod) => navButton({ ...mod, badge: bootstrap?.stats?.badges?.[mod.id] }, isActiveRoute(mod.id)))}
              </div>
            ) : null}
            {content.length ? (
              <div className="space-y-1">
                {!collapsed ? <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Content</div> : null}
                {content.map((mod) => navButton({ ...mod, badge: bootstrap?.stats?.badges?.[mod.id] }, isActiveRoute(mod.id)))}
              </div>
            ) : null}
          </div>

          <div className={cn('border-t p-3', collapsed && 'lg:px-2')}>
            <div className={cn('mb-2 flex items-center gap-2 rounded-md bg-muted/50 px-2.5 py-2', collapsed && 'lg:justify-center lg:px-0')}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                {(bootstrap?.project?.siteTitle || bootstrap?.project?.name || 'S').slice(0, 2).toUpperCase()}
              </span>
              <div className={cn('min-w-0', collapsed && 'lg:hidden')}>
                <div className="truncate text-xs font-medium">{bootstrap?.project?.siteTitle || bootstrap?.project?.name}</div>
                <div className="truncate text-[10px] text-muted-foreground">Owner workspace</div>
              </div>
            </div>
            <div className={cn('flex items-center gap-1', collapsed && 'lg:flex-col')}>
              <Button variant="ghost" size="sm" className="flex-1 justify-start gap-2" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                <span className={cn(collapsed && 'lg:hidden')}>Theme</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="flex-1 justify-start gap-2 text-muted-foreground"
                onClick={async () => {
                  await ownerApi.logout();
                  window.location.href = `${getSitePrefix()}/manage`;
                }}
              >
                <LogOut className="h-4 w-4" />
                <span className={cn(collapsed && 'lg:hidden')}>Sign out</span>
              </Button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8 2xl:px-10">
            <ActivePage
              key={route || 'overview'}
              bootstrap={bootstrap}
              project={bootstrap?.project}
              modules={modules}
              navigate={navigate}
              reload={loadBootstrap}
              postId={isBlogEditor && route.split('/')[1] !== 'new' ? route.split('/')[1] : null}
              route={route}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
