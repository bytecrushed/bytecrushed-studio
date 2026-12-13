import React, { useState } from 'react';
import { ArrowDown, ArrowUp, LayoutGrid, Pencil, Plus, Trash2 } from 'lucide-react';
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

const EMPTY_ITEM = { title: '', description: '' };

export function FeaturesPage({ navigate }) {
  const { data, loading, error, reload } = useModuleData('features');
  const [open, setOpen] = useState(false);
  const [editIdx, setEditIdx] = useState(-1);
  const [draft, setDraft] = useState(EMPTY_ITEM);
  const [busy, setBusy] = useState(false);

  const items = Array.isArray(data?.items) ? data.items : [];

  const persist = async (nextItems) => {
    setBusy(true);
    try {
      await ownerApi.module.post('features', { items: nextItems });
      await reload();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openNew = () => {
    setEditIdx(-1);
    setDraft({ ...EMPTY_ITEM });
    setOpen(true);
  };

  const openEdit = (item, idx) => {
    setEditIdx(idx);
    setDraft({ title: item.title || '', description: item.description || '' });
    setOpen(true);
  };

  const saveDraft = async () => {
    const entry = {
      title: draft.title.trim(),
      description: draft.description.trim()
    };
    const next = [...items];
    if (editIdx >= 0 && editIdx < next.length) next[editIdx] = entry;
    else next.push(entry);
    await persist(next);
    setOpen(false);
  };

  const move = async (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[idx], next[target]] = [next[target], next[idx]];
    await persist(next);
  };

  const remove = async (idx) => {
    const item = items[idx];
    if (!window.confirm(`Remove “${item?.title || 'this feature'}”?`)) return;
    await persist(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Features & Capabilities"
        description="Manage the feature cards and highlights shown in this section. The section title, eyebrow, intro paragraph, and showcase image are edited in Edit Website."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('edit')}>
              <Pencil className="h-4 w-4" /> Edit section text &amp; image
            </Button>
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" /> Add feature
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
        title={`${items.length} feature${items.length === 1 ? '' : 's'}`}
        description="Ordered list of capabilities displayed in your Features layout."
      >
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading features...</p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No features added yet"
            description="Add feature items to showcase your services or capabilities."
            action={
              <Button onClick={openNew}>
                <LayoutGrid className="h-4 w-4" /> Add feature
              </Button>
            }
          />
        ) : (
          <DataList>
            {items.map((item, idx) => (
              <DataRow
                key={`${item.title}-${idx}`}
                avatar={String(idx + 1).padStart(2, '0')}
                title={item.title}
                subtitle={item.description}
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
                      disabled={busy || idx === items.length - 1}
                      onClick={() => move(idx, 1)}
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openEdit(item, idx)}>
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
        title={editIdx >= 0 ? 'Edit feature' : 'New feature'}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={busy || !draft.title.trim()} onClick={saveDraft}>
              {busy ? 'Saving...' : 'Save feature'}
            </Button>
          </>
        }
      >
        <Field label="Feature title">
          <TextInput
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Tailored Design Architecture"
          />
        </Field>
        <Field label="Description">
          <TextArea
            rows={3}
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            placeholder="Explain what this feature or service delivers..."
          />
        </Field>
      </Modal>
    </div>
  );
}
