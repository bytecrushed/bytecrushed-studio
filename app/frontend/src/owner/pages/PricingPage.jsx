import React, { useState } from 'react';
import { ArrowDown, ArrowUp, CreditCard, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import {
  Badge,
  Button,
  DataList,
  DataRow,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  SectionCard,
  TextArea,
  TextInput
} from '../components/ui.jsx';
import { ownerApi } from '../lib/api.js';
import { useModuleData } from '../lib/useModuleData.js';

const EMPTY_PLAN = {
  name: '',
  price: '',
  period: '',
  description: '',
  featuresText: '',
  featured: false,
  ctaLabel: '',
  ctaHref: ''
};

export function PricingPage({ navigate }) {
  const { data, loading, error, reload } = useModuleData('pricing');
  const [open, setOpen] = useState(false);
  const [editIdx, setEditIdx] = useState(-1);
  const [draft, setDraft] = useState(EMPTY_PLAN);
  const [busy, setBusy] = useState(false);

  const tiers = Array.isArray(data?.tiers) ? data.tiers : [];

  const persist = async (nextTiers) => {
    setBusy(true);
    try {
      await ownerApi.module.post('pricing', { tiers: nextTiers });
      await reload();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openNew = () => {
    setEditIdx(-1);
    setDraft({ ...EMPTY_PLAN });
    setOpen(true);
  };

  const openEdit = (tier, idx) => {
    setEditIdx(idx);
    setDraft({
      name: tier.name || '',
      price: tier.price || '',
      period: tier.period || '',
      description: tier.description || '',
      featuresText: Array.isArray(tier.features) ? tier.features.join('\n') : '',
      featured: Boolean(tier.featured),
      ctaLabel: tier.ctaLabel || '',
      ctaHref: tier.ctaHref || ''
    });
    setOpen(true);
  };

  const saveDraft = async () => {
    const plan = {
      name: draft.name.trim(),
      price: draft.price.trim(),
      period: draft.period.trim(),
      description: draft.description.trim(),
      features: draft.featuresText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      featured: Boolean(draft.featured),
      ctaLabel: draft.ctaLabel.trim(),
      ctaHref: draft.ctaHref.trim()
    };
    const next = [...tiers];
    if (editIdx >= 0 && editIdx < next.length) next[editIdx] = plan;
    else next.push(plan);
    await persist(next);
    setOpen(false);
  };

  const move = async (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= tiers.length) return;
    const next = [...tiers];
    [next[idx], next[target]] = [next[target], next[idx]];
    await persist(next);
  };

  const remove = async (idx) => {
    const plan = tiers[idx];
    if (!window.confirm(`Remove “${plan?.name || 'this plan'}”?`)) return;
    await persist(tiers.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pricing Plans"
        description="Manage your pricing tiers, included features, and plan buttons. The section title, eyebrow, description, and background image are edited in Edit Website."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('edit')}>
              <Pencil className="h-4 w-4" /> Edit section text &amp; image
            </Button>
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" /> Add plan
            </Button>
          </>
        }
      />

      {error ? (
        <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      ) : null}

      <SectionCard
        title={`${tiers.length} pricing plan${tiers.length === 1 ? '' : 's'}`}
        description="Displayed across all Pricing visual layouts."
      >
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading plans...</p>
        ) : tiers.length === 0 ? (
          <EmptyState
            title="No pricing plans yet"
            description="Add your first package or service tier."
            action={
              <Button onClick={openNew}>
                <CreditCard className="h-4 w-4" /> Add plan
              </Button>
            }
          />
        ) : (
          <DataList>
            {tiers.map((tier, idx) => (
              <DataRow
                key={`${tier.name}-${idx}`}
                title={`${tier.name} — ${tier.price}${tier.period ? ` / ${tier.period}` : ''}`}
                subtitle={tier.description}
                meta={
                  (tier.features || []).length
                    ? `${tier.features.length} included feature${tier.features.length === 1 ? '' : 's'}${tier.ctaLabel ? ` · Button: ${tier.ctaLabel}` : ''}`
                    : tier.ctaLabel
                      ? `Button: ${tier.ctaLabel}`
                      : undefined
                }
                badge={
                  tier.featured ? (
                    <Badge variant="default" className="gap-1 text-[10px]">
                      <Star className="h-3 w-3" /> Recommended
                    </Badge>
                  ) : null
                }
                actions={
                  <>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      disabled={busy || idx === 0}
                      onClick={() => move(idx, -1)}
                      title="Move earlier"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      disabled={busy || idx === tiers.length - 1}
                      onClick={() => move(idx, 1)}
                      title="Move later"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openEdit(tier, idx)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      disabled={busy}
                      onClick={() => remove(idx)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </>
                }
              />
            ))}
          </DataList>
        )}
      </SectionCard>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={editIdx >= 0 ? 'Edit pricing plan' : 'New pricing plan'}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={busy || !draft.name.trim() || !draft.price.trim()}
              onClick={saveDraft}
            >
              {busy ? 'Saving...' : 'Save plan'}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Plan name">
            <TextInput
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="Starter"
            />
          </Field>
          <Field label="Price">
            <TextInput
              value={draft.price}
              onChange={(e) => setDraft({ ...draft, price: e.target.value })}
              placeholder="$499"
            />
          </Field>
          <Field label="Billing period">
            <TextInput
              value={draft.period}
              onChange={(e) => setDraft({ ...draft, period: e.target.value })}
              placeholder="month / one-time"
            />
          </Field>
        </div>

        <Field label="Short summary">
          <TextInput
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            placeholder="Ideal for growing teams and new launches."
          />
        </Field>

        <Field label="Included features (one per line)">
          <TextArea
            rows={4}
            value={draft.featuresText}
            onChange={(e) => setDraft({ ...draft, featuresText: e.target.value })}
            placeholder={'Dedicated onboarding\nPriority email support\nMonthly analytics review'}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Button label (optional)">
            <TextInput
              value={draft.ctaLabel}
              onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })}
              placeholder="Get started"
            />
          </Field>
          <Field label="Button link (optional)">
            <TextInput
              value={draft.ctaHref}
              onChange={(e) => setDraft({ ...draft, ctaHref: e.target.value })}
              placeholder="/contact"
            />
          </Field>
        </div>

        <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3">
          <div>
            <div className="text-sm font-medium">Highlight as Recommended</div>
            <div className="text-xs text-muted-foreground">
              Adds a visual featured highlight and badge on pricing cards.
            </div>
          </div>
          <Switch
            checked={draft.featured}
            onCheckedChange={(checked) => setDraft({ ...draft, featured: checked })}
          />
        </div>
      </Modal>
    </div>
  );
}
