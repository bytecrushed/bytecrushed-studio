import React, { useEffect, useState } from 'react';
import { Pencil, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader, SectionCard, Field, TextInput } from '../components/ui.jsx';
import { useModuleData } from '../lib/useModuleData.js';
import { ownerApi } from '../lib/api.js';

const EMPTY_BUTTON = { primaryCtaLabel: '', primaryCtaHref: '' };

export function HeroPage({ navigate }) {
  const { data, loading, error, reload } = useModuleData('hero');
  const [draft, setDraft] = useState(EMPTY_BUTTON);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!data) return;
    setDraft({
      primaryCtaLabel: data.primaryCtaLabel || '',
      primaryCtaHref: data.primaryCtaHref || ''
    });
  }, [data]);

  const save = async () => {
    setBusy(true);
    setMessage('');
    try {
      await ownerApi.module.post('hero', {
        primaryCtaLabel: draft.primaryCtaLabel.trim(),
        primaryCtaHref: draft.primaryCtaHref.trim()
      });
      setMessage('Hero button saved.');
      await reload();
    } catch (err) {
      setMessage(err.message || 'Could not save the hero button.');
    } finally {
      setBusy(false);
    }
  };

  const buttonLabel = draft.primaryCtaLabel.trim();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hero"
        description="Configure the call-to-action button on your hero banner. The headline, eyebrow, subheading, and image are edited in Edit Website."
        actions={
          <Button variant="outline" onClick={() => navigate('edit')}>
            <Pencil className="h-4 w-4" /> Edit hero text &amp; image
          </Button>
        }
      />

      {error ? <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}

      <SectionCard
        title="Call-to-action button"
        description="Set the button label and destination. Leave the label empty to hide the button."
      >
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading hero button...</p>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Button label">
                <TextInput
                  value={draft.primaryCtaLabel}
                  onChange={(event) => setDraft({ ...draft, primaryCtaLabel: event.target.value })}
                  placeholder="Start a project"
                />
              </Field>
              <Field
                label="Button link"
                hint="Use an internal path such as /contact, or a full URL such as https://example.com."
              >
                <TextInput
                  value={draft.primaryCtaHref}
                  onChange={(event) => setDraft({ ...draft, primaryCtaHref: event.target.value })}
                  placeholder="/contact"
                />
              </Field>
            </div>

            <div className="rounded-lg border bg-muted/30 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5" /> Button preview
              </div>
              {buttonLabel ? (
                <span className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
                  {buttonLabel}
                </span>
              ) : (
                <p className="text-xs text-muted-foreground">The hero button is hidden while the label is empty.</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button disabled={busy} onClick={save}>{busy ? 'Saving...' : 'Save button'}</Button>
              {message ? <span className="text-xs text-muted-foreground">{message}</span> : null}
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
