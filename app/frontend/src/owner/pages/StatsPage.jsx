import React, { useState } from 'react';
import { ArrowDown, ArrowUp, BarChart3, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Button,
  DataList,
  DataRow,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  SectionCard,
  TextInput
} from '../components/ui.jsx';
import { ownerApi } from '../lib/api.js';
import { useModuleData } from '../lib/useModuleData.js';

const EMPTY_METRIC = { value: '', label: '' };

export function StatsPage({ navigate }) {
  const { data, loading, error, reload } = useModuleData('stats');
  const [open, setOpen] = useState(false);
  const [editIdx, setEditIdx] = useState(-1);
  const [draft, setDraft] = useState(EMPTY_METRIC);
  const [busy, setBusy] = useState(false);

  const metrics = Array.isArray(data?.metrics) ? data.metrics : [];

  const persist = async (nextMetrics) => {
    setBusy(true);
    try {
      await ownerApi.module.post('stats', { metrics: nextMetrics });
      await reload();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openNew = () => {
    setEditIdx(-1);
    setDraft({ ...EMPTY_METRIC });
    setOpen(true);
  };

  const openEdit = (metric, idx) => {
    setEditIdx(idx);
    setDraft({ value: metric.value || '', label: metric.label || '' });
    setOpen(true);
  };

  const saveDraft = async () => {
    const entry = {
      value: draft.value.trim(),
      label: draft.label.trim()
    };
    const next = [...metrics];
    if (editIdx >= 0 && editIdx < next.length) next[editIdx] = entry;
    else next.push(entry);
    await persist(next);
    setOpen(false);
  };

  const move = async (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= metrics.length) return;
    const next = [...metrics];
    [next[idx], next[target]] = [next[target], next[idx]];
    await persist(next);
  };

  const remove = async (idx) => {
    const metric = metrics[idx];
    if (!window.confirm(`Remove “${metric?.label || metric?.value || 'this metric'}”?`)) return;
    await persist(metrics.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stats & Metrics"
        description="Manage key figures and outcomes shown in your Stats section. The section title, eyebrow, and background image are edited in Edit Website."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('edit')}>
              <Pencil className="h-4 w-4" /> Edit section text &amp; image
            </Button>
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" /> Add metric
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
        title={`${metrics.length} metric${metrics.length === 1 ? '' : 's'}`}
        description="Key numbers and labels highlighted on your site."
      >
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading metrics...</p>
        ) : metrics.length === 0 ? (
          <EmptyState
            title="No metrics yet"
            description="Add figures such as years in business, projects delivered, or customer satisfaction."
            action={
              <Button onClick={openNew}>
                <BarChart3 className="h-4 w-4" /> Add metric
              </Button>
            }
          />
        ) : (
          <DataList>
            {metrics.map((metric, idx) => (
              <DataRow
                key={`${metric.value}-${metric.label}-${idx}`}
                title={metric.value}
                subtitle={metric.label}
                actions={
                  <>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      disabled={busy || idx === 0}
                      onClick={() => move(idx, -1)}
                      title="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      disabled={busy || idx === metrics.length - 1}
                      onClick={() => move(idx, 1)}
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openEdit(metric, idx)}>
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
        title={editIdx >= 0 ? 'Edit metric' : 'New metric'}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={busy || !draft.value.trim() || !draft.label.trim()}
              onClick={saveDraft}
            >
              {busy ? 'Saving...' : 'Save metric'}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Figure / Value" hint="Examples: 99%, 250+, 12 yrs, 24/7">
            <TextInput
              value={draft.value}
              onChange={(e) => setDraft({ ...draft, value: e.target.value })}
              placeholder="99%"
            />
          </Field>
          <Field label="Label">
            <TextInput
              value={draft.label}
              onChange={(e) => setDraft({ ...draft, label: e.target.value })}
              placeholder="Client satisfaction"
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
