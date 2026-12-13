import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  CreditCard,
  ExternalLink,
  Globe,
  Mail,
  Palette,
  RefreshCw,
  Send,
  Server,
  ShieldCheck
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ColorSeedSwatches, ThemeColorsDialog } from '@/components/ThemeColorEditor';
import { DEFAULT_THEME_SEEDS } from '@/lib/themeDefaults';
import { api } from '@/lib/api';

export function GlobalSettingsPage({
  studioTheme,
  foundationStylesConfig,
  typeStylesConfig,
  onSaveStudioTheme
}) {
  const foundationStyles = foundationStylesConfig?.foundationStyles || {};
  const typeStyles = typeStylesConfig?.typeStyles || {};
  const [studioDraft, setStudioDraft] = useState({
    accents: [...DEFAULT_THEME_SEEDS.accents],
    backgrounds: [...DEFAULT_THEME_SEEDS.backgrounds],
    foundationStyleId: 'minimal',
    typeStyleId: 'editorial-contrast',
    mode: 'light',
    radius: '1.6rem',
    thinLines: true
  });
  const [colorsOpen, setColorsOpen] = useState(false);
  const [studioSaving, setStudioSaving] = useState(false);
  const [studioStatus, setStudioStatus] = useState('');

  useEffect(() => {
    if (!studioTheme) return;
    setStudioDraft({
      accents: studioTheme.accents?.length ? [...studioTheme.accents] : [...DEFAULT_THEME_SEEDS.accents],
      backgrounds: studioTheme.backgrounds?.length
        ? [...studioTheme.backgrounds]
        : [...DEFAULT_THEME_SEEDS.backgrounds],
      foundationStyleId: studioTheme.foundationStyleId || 'minimal',
      typeStyleId: studioTheme.typeStyleId || 'editorial-contrast',
      mode: studioTheme.mode === 'dark' ? 'dark' : 'light',
      radius: studioTheme.tokens?.radius || '1.6rem',
      thinLines: studioTheme.tokens?.thinLines !== false
    });
  }, [studioTheme]);

  const selectedTypeStyle = typeStyles[studioDraft.typeStyleId] || null;
  const sortedTypeStyles = [...Object.values(typeStyles)].sort(
    (a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name)
  );

  const saveStudioTheme = async () => {
    setStudioSaving(true);
    setStudioStatus('');
    try {
      await onSaveStudioTheme?.({
        accents: studioDraft.accents,
        backgrounds: studioDraft.backgrounds,
        foundationStyleId: studioDraft.foundationStyleId,
        typeStyleId: studioDraft.typeStyleId,
        mode: studioDraft.mode,
        tokens: { radius: studioDraft.radius, thinLines: studioDraft.thinLines }
      });
      setStudioStatus('Studio theme saved.');
    } catch (err) {
      setStudioStatus(err.message || 'Could not save Studio theme.');
    } finally {
      setStudioSaving(false);
    }
  };

  const [providerData, setProviderData] = useState(null);

  // Cloudflare Tunnel state
  const [serverName, setServerName] = useState('');
  const [studioDomain, setStudioDomain] = useState('');
  const [accountId, setAccountId] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [dnsAutoInfo, setDnsAutoInfo] = useState(null);
  const [studioDnsCheck, setStudioDnsCheck] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');

  // Global Resend Email state
  const [fromEmail, setFromEmail] = useState('noreply@bytecrushed.com');
  const [resendApiUrl, setResendApiUrl] = useState('https://api.resend.com/emails');
  const [resendApiKey, setResendApiKey] = useState('');
  const [testRecipient, setTestRecipient] = useState('');

  // Global Stripe Payments state
  const [stripeSecretKey, setStripeSecretKey] = useState('');
  const [stripeWebhookSecret, setStripeWebhookSecret] = useState('');
  const [stripeCurrency, setStripeCurrency] = useState('gbp');
  const [stripeApiUrl, setStripeApiUrl] = useState('https://api.stripe.com/v1');

  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const flash = (msg) => {
    setErrorMsg('');
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 4500);
  };

  const flashError = (err) => {
    setStatusMsg('');
    setErrorMsg(err?.message || String(err));
  };

  const refreshProvider = async () => {
    const pRes = await api.getHostingProvider();
    setProviderData(pRes);
    setServerName(pRes.provider?.serverName || '');
    setStudioDomain(pRes.provider?.cloudflare?.studioDomain || '');
    setAccountId(pRes.provider?.cloudflare?.accountId || '');
    setFromEmail(pRes.provider?.resend?.fromEmail || 'noreply@bytecrushed.com');
    setResendApiUrl(pRes.provider?.resend?.apiUrl || 'https://api.resend.com/emails');
    setStripeCurrency(pRes.provider?.stripe?.currency || 'gbp');
    setStripeApiUrl(pRes.provider?.stripe?.apiUrl || 'https://api.stripe.com/v1');
    return pRes;
  };

  useEffect(() => {
    refreshProvider().catch(console.error);
  }, []);

  const copyValue = async (key, text) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const handleSaveCloudflare = async (e) => {
    if (e) e.preventDefault();
    setBusy(true);
    setStudioDnsCheck(null);
    try {
      const res = await api.setupCloudflareProvider({
        serverName,
        cloudflare: {
          studioDomain,
          accountId,
          ...(apiToken ? { apiToken } : {})
        }
      });
      setApiToken('');
      setProviderData(res);
      setStudioDomain(res.provider?.cloudflare?.studioDomain || '');
      setDnsAutoInfo(res.dnsAutoConfigured || null);
      if (res.dnsAutoConfigured?.ok) {
        flash('Cloudflare Tunnel connected, routes synced, and DNS record auto-configured in Cloudflare.');
      } else {
        flash('Cloudflare Tunnel connected and routes synced automatically.');
      }
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleCheckStudioDns = async () => {
    setBusy(true);
    try {
      const res = await api.checkStudioDns();
      setStudioDnsCheck(res);
      if (res.status === 'connected') {
        flash('Studio DNS record is live and resolving.');
      }
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveResend = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.updateHostingProvider({
        resend: {
          fromEmail,
          apiUrl: resendApiUrl,
          ...(resendApiKey ? { apiKey: resendApiKey } : {})
        }
      });
      setResendApiKey('');
      await refreshProvider();
      flash('Global Resend email settings saved (shared across all websites).');
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleSendTestEmail = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.testGlobalResendEmail(testRecipient);
      flash(`Test email sent from ${res.from} to ${res.to}.`);
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveStripe = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        stripe: {
          currency: stripeCurrency,
          apiUrl: stripeApiUrl
        }
      };
      if (stripeSecretKey.trim()) payload.stripe.secretKey = stripeSecretKey.trim();
      if (stripeWebhookSecret.trim()) payload.stripe.webhookSecret = stripeWebhookSecret.trim();
      const res = await api.updateHostingProvider(payload);
      setProviderData(res);
      setStripeSecretKey('');
      setStripeWebhookSecret('');
      flash('Global Stripe payment settings saved. Restart running sites/previews to apply updated keys.');
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyStripe = async () => {
    setBusy(true);
    try {
      const res = await api.verifyGlobalStripe();
      setProviderData(res);
      flash(
        `Verified Stripe account "${res.verification?.accountName}" (${String(res.verification?.mode || 'test').toUpperCase()} mode).`
      );
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleClearStripeKey = async () => {
    setBusy(true);
    try {
      const res = await api.updateHostingProvider({
        stripe: { clearSecretKey: true, clearWebhookSecret: true }
      });
      setProviderData(res);
      flash('Cleared global Stripe keys. Client stores will fall back to manual order placement.');
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const cf = providerData?.provider?.cloudflare || {};
  const resend = providerData?.provider?.resend || {};
  const stripe = providerData?.provider?.stripe || {};
  const tunnelProc = providerData?.tunnelProcess || { running: false, connected: false, logs: [] };
  const studioRoute = providerData?.studioRoute || null;
  const studioDnsRecords = providerData?.studioDnsRecords || [];
  const siteRoutes = providerData?.siteRoutes || [];
  const tunnelBadgeLabel = tunnelProc.connected
    ? 'Connected'
    : tunnelProc.running
      ? 'Connecting...'
      : cf.hasApiToken && cf.tunnelId
        ? 'Reconnecting'
        : 'Not Configured';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Global Settings</h1>
          <p className="text-sm text-muted-foreground">
            Configure the Studio interface theme and shared platform services — Cloudflare Tunnel, Resend email delivery, and Stripe payments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={tunnelProc.connected ? 'default' : tunnelProc.running ? 'secondary' : 'outline'}>
            Tunnel: {tunnelBadgeLabel}
          </Badge>
          <Badge variant={resend.hasApiKey ? 'default' : 'outline'}>
            Email: {resend.hasApiKey ? 'Resend Ready' : 'Console Fallback'}
          </Badge>
          <Badge variant={stripe.hasSecretKey ? 'default' : 'outline'}>
            Stripe: {stripe.hasSecretKey ? `${String(stripe.mode || 'ready').toUpperCase()}` : 'Not Connected'}
          </Badge>
        </div>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {errorMsg}
        </div>
      )}

      <Tabs defaultValue="theme">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 md:grid-cols-4">
          <TabsTrigger value="theme" className="h-full whitespace-normal px-2 py-1.5 text-center text-xs leading-tight">Studio Theme (Global)</TabsTrigger>
          <TabsTrigger value="cloudflare" className="h-full whitespace-normal px-2 py-1.5 text-center text-xs leading-tight">Cloudflare Tunnel (Global)</TabsTrigger>
          <TabsTrigger value="email" className="h-full whitespace-normal px-2 py-1.5 text-center text-xs leading-tight">Email Delivery / Resend (Global)</TabsTrigger>
          <TabsTrigger value="stripe" className="h-full whitespace-normal px-2 py-1.5 text-center text-xs leading-tight">Stripe Payments (Global)</TabsTrigger>
        </TabsList>

        <TabsContent value="theme" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-primary" />
                ByteCrushed Studio Theme
              </CardTitle>
              <CardDescription>
                Configure the theme used by the ByteCrushed Studio interface. Client websites keep their own themes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Colours</Label>
                  <div className="rounded-md border bg-muted/20 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ColorSeedSwatches
                          accents={studioDraft.accents}
                          backgrounds={studioDraft.backgrounds}
                          size="h-5 w-5"
                        />
                        <span className="text-xs text-muted-foreground">
                          {studioDraft.accents.length} accent{studioDraft.accents.length === 1 ? '' : 's'} ·{' '}
                          {studioDraft.backgrounds.length} background
                          {studioDraft.backgrounds.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <Button type="button" size="sm" variant="outline" onClick={() => setColorsOpen(true)}>
                        Edit colours
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Foundation</Label>
                    <select
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={studioDraft.foundationStyleId}
                      onChange={(e) => setStudioDraft((current) => ({ ...current, foundationStyleId: e.target.value }))}
                    >
                      {Object.values(foundationStyles).map((style) => (
                        <option key={style.id} value={style.id}>{style.name}</option>
                      ))}
                    </select>
                    <p className="text-[11px] text-muted-foreground">
                      {foundationStyles[studioDraft.foundationStyleId]?.description || 'Shell, spacing, surfaces, and motion.'}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Typography</Label>
                    <select
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={studioDraft.typeStyleId}
                      onChange={(e) => setStudioDraft((current) => ({ ...current, typeStyleId: e.target.value }))}
                    >
                      {sortedTypeStyles.map((style) => (
                        <option key={style.id} value={style.id}>{style.name}</option>
                      ))}
                    </select>
                    <p className="text-[11px] text-muted-foreground">
                      {selectedTypeStyle?.description || 'Display, heading, body, and label roles.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="space-y-1.5">
                  <Label>Appearance</Label>
                  <div className="flex items-center gap-1 rounded-md border bg-muted/40 p-0.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={studioDraft.mode === 'light' ? 'default' : 'ghost'}
                      className="h-8 flex-1 px-3 text-xs"
                      onClick={() => setStudioDraft((current) => ({ ...current, mode: 'light' }))}
                    >
                      Light
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={studioDraft.mode === 'dark' ? 'default' : 'ghost'}
                      className="h-8 flex-1 px-3 text-xs"
                      onClick={() => setStudioDraft((current) => ({ ...current, mode: 'dark' }))}
                    >
                      Dark
                    </Button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Corner radius</Label>
                  <Input
                    value={studioDraft.radius}
                    onChange={(e) => setStudioDraft((current) => ({ ...current, radius: e.target.value }))}
                    placeholder="1.6rem"
                    className="font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Thin lines</Label>
                  <div className="flex items-center gap-1 rounded-md border bg-muted/40 p-0.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={studioDraft.thinLines ? 'default' : 'ghost'}
                      className="h-8 flex-1 px-3 text-xs"
                      onClick={() => setStudioDraft((current) => ({ ...current, thinLines: true }))}
                    >
                      On
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={!studioDraft.thinLines ? 'default' : 'ghost'}
                      className="h-8 flex-1 px-3 text-xs"
                      onClick={() => setStudioDraft((current) => ({ ...current, thinLines: false }))}
                    >
                      Off
                    </Button>
                  </div>
                </div>
                <div className="flex items-end gap-2">
                  <Button type="button" onClick={saveStudioTheme} disabled={studioSaving}>
                    {studioSaving ? 'Saving...' : 'Save Studio Theme'}
                  </Button>
                </div>
              </div>

              <div className="rounded-md border bg-muted/20 p-3 text-xs text-muted-foreground">
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <span><strong className="text-foreground">Colours:</strong> Custom light &amp; dark</span>
                  <span><strong className="text-foreground">Foundation:</strong> {foundationStyles[studioDraft.foundationStyleId]?.name || studioDraft.foundationStyleId}</span>
                  <span><strong className="text-foreground">Typography:</strong> {selectedTypeStyle?.name || studioDraft.typeStyleId}</span>
                  <span><strong className="text-foreground">Mode:</strong> {studioDraft.mode}</span>
                  <span><strong className="text-foreground">Radius:</strong> {studioDraft.radius}</span>
                  <span><strong className="text-foreground">Thin lines:</strong> {studioDraft.thinLines ? 'On' : 'Off'}</span>
                </div>
                {studioStatus && <p className="mt-2 font-medium text-primary">{studioStatus}</p>}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cloudflare" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Server className="h-4 w-4 text-primary" />
                    Cloudflare Tunnel &amp; Studio Hosting
                  </CardTitle>
                  <Badge variant={tunnelProc.connected ? 'default' : tunnelProc.running ? 'secondary' : 'outline'}>
                    {tunnelBadgeLabel}
                  </Badge>
                </div>
                <CardDescription>
                  Enter your settings once — ByteCrushed Studio automatically provisions the tunnel, keeps the connector running, and routes both this Studio app and every client website.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveCloudflare} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Studio App Domain</Label>
                    <Input
                      value={studioDomain}
                      onChange={(e) => setStudioDomain(e.target.value)}
                      placeholder="studio.yourdomain.com"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Public domain for hosting this ByteCrushed Studio interface and all <code>/&lt;site-slug&gt;/</code> client preview links.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Hosting Server Label</Label>
                      <Input
                        value={serverName}
                        onChange={(e) => setServerName(e.target.value)}
                        placeholder="Server 01 — London"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Cloudflare Account ID</Label>
                      <Input
                        value={accountId}
                        onChange={(e) => setAccountId(e.target.value)}
                        placeholder="32-character Cloudflare Account ID"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>
                      Cloudflare API Token{' '}
                      {cf.hasApiToken && <span className="text-xs text-primary">(Saved)</span>}
                    </Label>
                    <Input
                      type="password"
                      value={apiToken}
                      onChange={(e) => setApiToken(e.target.value)}
                      placeholder={cf.hasApiToken ? '•••••••• (leave blank to keep)' : 'Paste Cloudflare API token'}
                      required={!cf.hasApiToken}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Required permission: <code>Account → Cloudflare Tunnel: Edit</code>. Optional: <code>Zone → DNS: Edit</code> to auto-create DNS records.
                    </p>
                  </div>

                  <div className="pt-1">
                    <Button type="submit" disabled={busy}>
                      {busy ? 'Connecting & Syncing...' : 'Save & Connect Cloudflare'}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-primary" />
                      Main Studio App DNS Record
                    </CardTitle>
                    <CardDescription>
                      Add this record at your domain&apos;s DNS provider to publish ByteCrushed Studio.
                    </CardDescription>
                  </div>
                  {studioDnsRecords.length > 0 && cf.tunnelId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={handleCheckStudioDns}
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Check DNS
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {!cf.tunnelId ? (
                  <div className="rounded-md border border-dashed p-4 text-xs text-muted-foreground">
                    Enter your <strong>Studio App Domain</strong>, <strong>Cloudflare Account ID</strong>, and <strong>API Token</strong> on the left and click <strong>Save &amp; Connect Cloudflare</strong> to generate your tunnel target and DNS record.
                  </div>
                ) : studioDnsRecords.length === 0 ? (
                  <div className="space-y-2 rounded-md border border-dashed p-4 text-xs text-muted-foreground">
                    <div>
                      Tunnel is active (<code className="text-foreground">{cf.tunnelTarget}</code>). Enter a <strong>Studio App Domain</strong> on the left and save to generate the exact DNS record for hosting ByteCrushed Studio.
                    </div>
                  </div>
                ) : (
                  <>
                    {dnsAutoInfo?.ok && (
                      <div className="flex items-center gap-2 rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>Automatically created/updated in your Cloudflare DNS zone.</span>
                      </div>
                    )}

                    <div className="overflow-x-auto rounded-md border">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b bg-muted/50">
                          <tr>
                            <th className="px-3 py-2 font-medium">Type</th>
                            <th className="px-3 py-2 font-medium">Name</th>
                            <th className="px-3 py-2 font-medium">Target</th>
                          </tr>
                        </thead>
                        <tbody>
                          {studioDnsRecords.map((rec) => (
                            <tr key={rec.fqdn} className="border-b last:border-0">
                              <td className="px-3 py-2.5">
                                <Badge variant="secondary" className="font-mono text-[11px]">
                                  {rec.type}
                                </Badge>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="flex items-center gap-1.5">
                                  <code className="font-mono font-semibold">{rec.name}</code>
                                  <button
                                    type="button"
                                    onClick={() => copyValue(`name-${rec.fqdn}`, rec.name)}
                                    className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                                    title="Copy Name"
                                  >
                                    {copiedKey === `name-${rec.fqdn}` ? (
                                      <Check className="h-3.5 w-3.5 text-primary" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                                <div className="text-[10px] text-muted-foreground">{rec.fqdn}</div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="flex items-center gap-1.5">
                                  <code className="break-all font-mono text-[11px]">{rec.target}</code>
                                  <button
                                    type="button"
                                    onClick={() => copyValue(`target-${rec.fqdn}`, rec.target)}
                                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                                    title="Copy Target"
                                  >
                                    {copiedKey === `target-${rec.fqdn}` ? (
                                      <Check className="h-3.5 w-3.5 text-primary" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {studioDnsCheck?.records?.length > 0 && (
                      <div className="space-y-1 rounded-md border bg-muted/30 p-2.5 text-xs">
                        {studioDnsCheck.records.map((r) => (
                          <div key={r.fqdn} className="flex items-center justify-between gap-2">
                            <span className="font-mono">{r.fqdn}</span>
                            <span className={r.status === 'verified' ? 'font-medium text-primary' : 'text-muted-foreground'}>
                              {r.detail}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {cf.studioDomain && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/20 px-3 py-2 text-xs">
                        <span className="text-muted-foreground">Public Studio URL:</span>
                        <a
                          href={`https://${cf.studioDomain}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono font-medium text-primary hover:underline"
                        >
                          https://{cf.studioDomain}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Cloud className="h-4 w-4 text-primary" />
                Active Tunnel Routes on {providerData?.provider?.serverName || 'This Server'}
              </CardTitle>
              <CardDescription>
                Managed automatically whenever you save your Studio domain or update a client website&apos;s domain.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!studioRoute && siteRoutes.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No public domains routed yet. Set your Studio App Domain above or assign client domains under each website&apos;s Hosting &amp; Deploy page.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-muted/50">
                      <tr>
                        <th className="px-3 py-2 font-medium">Application / Website</th>
                        <th className="px-3 py-2 font-medium">Public Hostnames</th>
                        <th className="px-3 py-2 font-medium">Local Origin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studioRoute && (
                        <tr className="border-b last:border-0 bg-primary/5">
                          <td className="px-3 py-2 font-medium">
                            ByteCrushed Studio{' '}
                            <Badge variant="secondary" className="ml-1 text-[10px]">
                              Main App &amp; Previews
                            </Badge>
                          </td>
                          <td className="px-3 py-2 font-mono">{studioRoute.hostname}</td>
                          <td className="px-3 py-2 font-mono text-muted-foreground">{studioRoute.service}</td>
                        </tr>
                      )}
                      {siteRoutes.map((r) => (
                        <tr key={r.slug} className="border-b last:border-0">
                          <td className="px-3 py-2 font-medium">{r.name}</td>
                          <td className="px-3 py-2 font-mono">{r.hostnames.join(', ')}</td>
                          <td className="px-3 py-2 font-mono text-muted-foreground">http://127.0.0.1:{r.port}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="email" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-primary" />
                  Global Resend Configuration
                </CardTitle>
                <CardDescription>
                  Shared across every hosted and previewed client website for transactional emails (e.g. account verification emails sent from your ByteCrushed address).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveResend} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>From Email Address</Label>
                    <Input
                      value={fromEmail}
                      onChange={(e) => setFromEmail(e.target.value)}
                      placeholder="ByteCrushed <noreply@bytecrushed.com>"
                      required
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Use a domain verified in your Resend account (e.g. <code>noreply@bytecrushed.com</code>).
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Resend API URL</Label>
                    <Input
                      value={resendApiUrl}
                      onChange={(e) => setResendApiUrl(e.target.value)}
                      placeholder="https://api.resend.com/emails"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>
                      Resend API Key{' '}
                      {resend.hasApiKey && <span className="text-xs text-primary">(Configured)</span>}
                    </Label>
                    <Input
                      type="password"
                      value={resendApiKey}
                      onChange={(e) => setResendApiKey(e.target.value)}
                      placeholder={resend.hasApiKey ? '•••••••• (leave blank to keep)' : 're_...'}
                    />
                  </div>

                  <Button type="submit" disabled={busy}>
                    Save Global Email Settings
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Send Test Email</CardTitle>
                <CardDescription>
                  Verify your global Resend API URL, key, and sender address right from the Studio GUI.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSendTestEmail} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Recipient Email</Label>
                    <Input
                      type="email"
                      value={testRecipient}
                      onChange={(e) => setTestRecipient(e.target.value)}
                      placeholder="you@bytecrushed.com"
                      required
                    />
                  </div>
                  <Button type="submit" variant="outline" disabled={busy || !resend.hasApiKey}>
                    <Send className="h-4 w-4" /> Send Test Email
                  </Button>
                  {!resend.hasApiKey && (
                    <p className="text-xs text-muted-foreground">
                      Save a Resend API key on the left first. Without a key, sites safely log verification emails to the server console.
                    </p>
                  )}
                </form>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="stripe" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-primary" />
                    Managed Stripe Account
                  </CardTitle>
                  {stripe.hasSecretKey && (
                    <Badge variant={stripe.mode === 'live' ? 'default' : 'secondary'} className="uppercase">
                      {stripe.mode || 'Configured'} Mode
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  Managed centrally by you in gitignored <code>configuration/hosting.json</code>. Every client website with the Store module automatically gets real Stripe Checkout with zero client setup.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveStripe} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>
                      Stripe Secret Key{' '}
                      {stripe.hasSecretKey && <span className="text-xs text-primary">(Saved)</span>}
                    </Label>
                    <Input
                      type="password"
                      value={stripeSecretKey}
                      onChange={(e) => setStripeSecretKey(e.target.value)}
                      placeholder={
                        stripe.hasSecretKey ? '•••••••• (leave blank to keep)' : 'sk_test_... or sk_live_...'
                      }
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Use <code>sk_test_...</code> for testing and <code>sk_live_...</code> for production. Never exposed to visitors or client portals.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Default Currency</Label>
                    <select
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={stripeCurrency}
                      onChange={(e) => setStripeCurrency(e.target.value)}
                    >
                      <option value="gbp">GBP (£) — British Pound</option>
                      <option value="usd">USD ($) — US Dollar</option>
                      <option value="eur">EUR (€) — Euro</option>
                      <option value="cad">CAD (CA$) — Canadian Dollar</option>
                      <option value="aud">AUD (A$) — Australian Dollar</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>
                      Webhook Signing Secret (optional){' '}
                      {stripe.hasWebhookSecret && <span className="text-xs text-primary">(Saved)</span>}
                    </Label>
                    <Input
                      type="password"
                      value={stripeWebhookSecret}
                      onChange={(e) => setStripeWebhookSecret(e.target.value)}
                      placeholder={stripe.hasWebhookSecret ? '•••••••• (leave blank to keep)' : 'whsec_...'}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Stripe API Base URL</Label>
                    <Input
                      value={stripeApiUrl}
                      onChange={(e) => setStripeApiUrl(e.target.value)}
                      placeholder="https://api.stripe.com/v1"
                      required
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button type="submit" disabled={busy}>
                      Save Stripe Settings
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy || !stripe.hasSecretKey}
                      onClick={handleVerifyStripe}
                    >
                      <ShieldCheck className="h-4 w-4" /> Verify Connection
                    </Button>
                    {stripe.hasSecretKey && (
                      <Button
                        type="button"
                        variant="ghost"
                        className="text-destructive"
                        disabled={busy}
                        onClick={handleClearStripeKey}
                      >
                        Disconnect
                      </Button>
                    )}
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>How Dev-Managed Stripe Works</CardTitle>
                <CardDescription>
                  Zero payment configuration for clients — handled entirely through your Stripe account.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="rounded-md border bg-muted/30 p-3 space-y-1">
                  <div className="font-semibold text-foreground">Connection Status</div>
                  {stripe.verifiedAt ? (
                    <div className="text-primary">
                      Verified as <strong>{stripe.accountName}</strong> ({String(stripe.mode || 'test').toUpperCase()}) •{' '}
                      {new Date(stripe.verifiedAt).toLocaleString()}
                    </div>
                  ) : stripe.hasSecretKey ? (
                    <div className="text-muted-foreground">
                      Secret key saved. Click &quot;Verify Connection&quot; to test against the Stripe API.
                    </div>
                  ) : (
                    <div className="text-muted-foreground">
                      Not connected yet. While disconnected, Store checkouts fall back to manual order requests.
                    </div>
                  )}
                </div>

                <div className="rounded-md border p-3 space-y-1.5">
                  <div className="font-semibold text-foreground">Multi-Site Payment Tracking</div>
                  <p className="text-muted-foreground">
                    Every Checkout Session automatically attaches Stripe metadata (<code>project_slug</code>,{' '}
                    <code>site_name</code>, and <code>order_id</code>) so you can filter and reconcile payouts per client website in your Stripe Dashboard.
                  </p>
                </div>

                <div className="rounded-md border p-3 space-y-1.5">
                  <div className="font-semibold text-foreground">Optional Webhook Endpoint</div>
                  <p className="text-muted-foreground">
                    Orders confirm automatically when customers return from Stripe Checkout. For guaranteed confirmation even if a customer closes their tab early, point a Stripe webhook to:
                  </p>
                  <code className="block rounded bg-muted px-2.5 py-1.5 font-mono text-[11px] text-foreground">
                    https://&lt;client-domain&gt;/api/public/store/webhook
                  </code>
                  <p className="text-muted-foreground">
                    Events: <code>checkout.session.completed</code>, <code>checkout.session.expired</code>,{' '}
                    <code>charge.refunded</code>.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <ThemeColorsDialog
        open={colorsOpen}
        title="Studio colours"
        description="Choose 1–3 accents and 1–2 backgrounds. The foundation generates every other colour."
        foundationName={foundationStyles?.[studioDraft.foundationStyleId]?.name || ''}
        accents={studioDraft.accents}
        backgrounds={studioDraft.backgrounds}
        onClose={() => setColorsOpen(false)}
        onSave={(colors) => {
          setStudioDraft((current) => ({
            ...current,
            accents: colors.accents,
            backgrounds: colors.backgrounds
          }));
        }}
      />
    </div>
  );
}
