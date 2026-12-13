import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Info, Pencil, Plus, Trash2 } from 'lucide-react';
import {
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

const EMPTY_VALUE = { title: '', description: '' };

export function AboutPage({ navigate }) {
  const { data, loading, error, reload } = useModuleData('about');
  const [open, setOpen] = useState(false);
  const [editIdx, setEditIdx] = useState(-1);
  const [draft, setDraft] = useState(EMPTY_VALUE);
  const [busy, setBusy] = useState(false);

  const values = Array.isArray(data?.values) ? data.values : [];

  const persist = async (nextValues) => {
    setBusy(true);
    try {
      await ownerApi.module.post('about', { values: nextValues });
      await reload();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openNew = () => {
    setEditIdx(-1);
    setDraft({ ...EMPTY_VALUE });
    setOpen(true);
  };

  const openEdit = (value, idx) => {
    setEditIdx(idx);
    setDraft({
      title: value.title || '',
      description: value.description || ''
    });
    setOpen(true);
  };

  const saveDraft = async () => {
    const entry = {
      title: draft.title.trim(),
      description: draft.description.trim()
    };
    const next = [...values];
    if (editIdx >= 0 && editIdx < next.length) next[editIdx] = entry;
    else next.push(entry);
    await persist(next);
    setOpen(false);
  };

  const move = async (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= values.length) return;
    const next = [...values];
    [next[idx], next[target]] = [next[target], next[idx]];
    await persist(next);
  };

  const remove = async (idx) => {
    const value = values[idx];
    if (!window.confirm(`Remove “${value?.title || 'this value'}”?`)) return;
    await persist(values.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="About"
        description="Manage the values or principles shown in your About section. The page title, eyebrow, intro, body copy, and images are edited in Edit Website."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('edit')}>
              <Pencil className="h-4 w-4" /> Edit page text &amp; images
            </Button>
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" /> Add value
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
        title={`${values.length} value${values.length === 1 ? '' : 's'}`}
        description="Ordered list of values shown in your About layouts."
      >
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading values...</p>
        ) : values.length === 0 ? (
          <EmptyState
            title="No values added yet"
            description="Add the principles, standards, or commitments that define your business."
            action={
              <Button onClick={openNew}>
                <Info className="h-4 w-4" /> Add value
              </Button>
            }
          />
        ) : (
          <DataList>
            {values.map((value, idx) => (
              <DataRow
                key={`${value.title}-${idx}`}
                avatar={String(idx + 1).padStart(2, '0')}
                title={value.title}
                subtitle={value.description}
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
                      disabled={busy || idx === values.length - 1}
                      onClick={() => move(idx, 1)}
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openEdit(value, idx)}>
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
        title={editIdx >= 0 ? 'Edit value' : 'New value'}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={busy || !draft.title.trim()} onClick={saveDraft}>
              {busy ? 'Saving...' : 'Save value'}
            </Button>
          </>
        }
      >
        <Field label="Value title">
          <TextInput
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Craft over volume"
          />
        </Field>
        <Field label="Description">
          <TextArea
            rows={3}
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            placeholder="Explain what this value means in practice..."
          />
        </Field>
      </Modal>
    </div>
  );
}
