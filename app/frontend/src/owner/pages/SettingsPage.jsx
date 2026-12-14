import React, { useState } from 'react';
import { Monitor, Moon, Pencil, Plus, Sun, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

import {
  PageHeader,
  SectionCard,
  Field,
  Label,
  TextInput
} from '../components/ui.jsx';
import { ownerApi } from '../lib/api.js';

const MODES = [
  { id: 'auto', label: 'Auto', description: 'Matches the visitor device', icon: Monitor },
  { id: 'light', label: 'Light', description: 'Always bright surfaces', icon: Sun },
  { id: 'dark', label: 'Dark', description: 'Always dark surfaces', icon: Moon }
];

export function SettingsPage({ project, navigate, reload }) {
  const biz = project?.businessDetails || {};
  const [mode, setMode] = useState(project?.themeMode || 'auto');

  const [siteTitle, setSiteTitle] = useState(project?.siteTitle || '');
  const [businessName, setBusinessName] = useState(biz.businessName || '');
  const [tagline, setTagline] = useState(project?.tagline || biz.tagline || '');
  const [contactEmail, setContactEmail] = useState(biz.contactEmail || '');
  const [contactPhone, setContactPhone] = useState(biz.contactPhone || '');
  const [address, setAddress] = useState(biz.address || '');
  const [openingHours, setOpeningHours] = useState(biz.openingHours || '');
  const [copyrightText, setCopyrightText] = useState(biz.copyrightText || '');
  const [logoUrl, setLogoUrl] = useState(biz.brandLogo?.url || '');
  const [logoIncludesBrandName, setLogoIncludesBrandName] = useState(
    Boolean(biz.brandLogo?.includesBrandName)
  );
  const [showSocials, setShowSocials] = useState(biz.showSocials !== false);
  const [socialLinks, setSocialLinks] = useState(
    Array.isArray(biz.socialLinks)
      ? biz.socialLinks.map((link) => ({
          platform: link.platform || '',
          href: link.href || ''
        }))
      : []
  );

  const [busy, setBusy] = useState(false);
  const [appearanceMessage, setAppearanceMessage] = useState('');
  const [businessMessage, setBusinessMessage] = useState('');

  const saveAppearance = async () => {
    setBusy(true);
    setAppearanceMessage('');
    try {
      await ownerApi.saveSettings({ themeMode: mode });
      setAppearanceMessage('Appearance saved.');
      await reload();
    } catch (err) {
      setAppearanceMessage(err.message || 'Could not save appearance.');
    } finally {
      setBusy(false);
    }
  };

  const saveBusiness = async () => {
    setBusy(true);
    setBusinessMessage('');
    try {
      await ownerApi.saveSettings({
        siteTitle: siteTitle.trim(),
        tagline: tagline.trim(),
        businessDetails: {
          businessName: businessName.trim(),
          tagline: tagline.trim(),
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim(),
          address: address.trim(),
          openingHours: openingHours.trim(),
          copyrightText: copyrightText.trim(),
          brandLogo: {
            url: logoUrl.trim(),
            includesBrandName: logoIncludesBrandName
          },
          showSocials,
          socialLinks: socialLinks
            .map((link) => ({
              platform: String(link.platform || '').trim(),
              href: String(link.href || '').trim()
            }))
            .filter((link) => link.href)
        }
      });
      setBusinessMessage('Business details saved.');
      await reload();
    } catch (err) {
      setBusinessMessage(err.message || 'Could not save business details.');
    } finally {
      setBusy(false);
    }
  };

  const updateSocial = (index, key, value) => {
    setSocialLinks((links) =>
      links.map((link, i) => (i === index ? { ...link, [key]: value } : link))
    );
  };

  const addSocial = () => {
    setSocialLinks((links) => [...links, { platform: '', href: '' }]);
  };

  const removeSocial = (index) => {
    setSocialLinks((links) => links.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Site Settings"
        description="Manage site identity, contact details, and visitor appearance. Page copy and images are edited in Edit Website."
        actions={
          <Button variant="outline" onClick={() => navigate('edit')}>
            <Pencil className="h-4 w-4" /> Site Text &amp; Images
          </Button>
        }
      />

      <SectionCard
        title="Business details"
        description="Used across the site header, footer, contact page, and emails."
      >
        <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name">
            <TextInput
              value={businessName}
              onChange={(event) => setBusinessName(event.target.value)}
              placeholder="Acme Studio"
            />
          </Field>
          <Field label="Site title">
            <TextInput
              value={siteTitle}
              onChange={(event) => setSiteTitle(event.target.value)}
              placeholder="Acme Studio"
            />
          </Field>
          <Field label="Tagline">
            <TextInput
              value={tagline}
              onChange={(event) => setTagline(event.target.value)}
              placeholder="Design and development"
            />
          </Field>
          <Field label="Contact email">
            <TextInput
              type="email"
              value={contactEmail}
              onChange={(event) => setContactEmail(event.target.value)}
              placeholder="hello@example.com"
            />
          </Field>
          <Field label="Contact phone">
            <TextInput
              value={contactPhone}
              onChange={(event) => setContactPhone(event.target.value)}
              placeholder="+1 555 123 4567"
            />
          </Field>
          <Field label="Opening hours">
            <TextInput
              value={openingHours}
              onChange={(event) => setOpeningHours(event.target.value)}
              placeholder="Mon–Fri, 9am–5pm"
            />
          </Field>
        </div>

        <Field label="Address">
          <TextInput
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="123 Main Street, City"
          />
        </Field>

        <Field label="Copyright text">
          <TextInput
            value={copyrightText}
            onChange={(event) => setCopyrightText(event.target.value)}
            placeholder="© 2026 Acme Studio. All rights reserved."
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Logo URL" hint="Paste a Media Library URL.">
            <TextInput
              value={logoUrl}
              onChange={(event) => setLogoUrl(event.target.value)}
              placeholder="/uploads/media/logo.png"
            />
          </Field>
          <div className="flex flex-col justify-end gap-2">
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
                checked={logoIncludesBrandName}
                onChange={(event) =>
                  setLogoIncludesBrandName(event.target.checked)
                }
              />
              <span>
                Logo already includes the business name
                <span className="block text-xs text-muted-foreground">
                  Hide the adjacent text title in the header.
                </span>
              </span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input accent-primary"
                checked={showSocials}
                onChange={(event) => setShowSocials(event.target.checked)}
              />
              Show social links in footer
            </label>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label>Social links</Label>
            <Button type="button" size="sm" variant="outline" onClick={addSocial}>
              <Plus className="h-3.5 w-3.5" /> Add link
            </Button>
          </div>
          {socialLinks.length === 0 ? (
            <p className="text-xs text-muted-foreground">No social links added.</p>
          ) : (
            socialLinks.map((link, index) => (
              <div key={index} className="flex flex-wrap items-center gap-2">
                <TextInput
                  value={link.platform}
                  onChange={(event) =>
                    updateSocial(index, 'platform', event.target.value)
                  }
                  placeholder="Platform"
                  className="max-w-[180px]"
                />
                <TextInput
                  value={link.href}
                  onChange={(event) =>
                    updateSocial(index, 'href', event.target.value)
                  }
                  placeholder="https://..."
                  className="min-w-[200px] flex-1"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="text-destructive"
                  title="Remove social link"
                  onClick={() => removeSocial(index)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button disabled={busy} onClick={saveBusiness}>
            {busy ? 'Saving...' : 'Save business details'}
          </Button>
          {businessMessage ? (
            <span className="text-xs text-muted-foreground">{businessMessage}</span>
          ) : null}
        </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Visitor appearance"
        description="Choose how the public website responds to the visitor's colour preference."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {MODES.map((option) => {
            const Icon = option.icon;
            const active = mode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setMode(option.id)}
                className={`rounded-lg border p-4 text-left transition-colors ${active ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'bg-background hover:bg-accent/50'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <Icon className="h-4 w-4 text-primary" />
                    {option.label}
                  </span>
                  {active ? (
                    <Badge variant="secondary" className="text-[10px]">
                      Active
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{option.description}</p>
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button disabled={busy} onClick={saveAppearance}>
            {busy ? 'Saving...' : 'Save appearance'}
          </Button>
          {appearanceMessage ? (
            <span className="text-xs text-muted-foreground">{appearanceMessage}</span>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}
