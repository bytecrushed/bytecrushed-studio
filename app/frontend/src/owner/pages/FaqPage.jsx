import React, { useState } from 'react';
import { ArrowDown, ArrowUp, HelpCircle, Pencil, Plus, Trash2 } from 'lucide-react';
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

const EMPTY_ITEM = { question: '', answer: '' };

export function FaqPage({ navigate }) {
  const { data, loading, error, reload } = useModuleData('faq');
  const [open, setOpen] = useState(false);
  const [editIdx, setEditIdx] = useState(-1);
  const [draft, setDraft] = useState(EMPTY_ITEM);
  const [busy, setBusy] = useState(false);

  const items = Array.isArray(data?.items) ? data.items : [];

  const persist = async (nextItems) => {
    setBusy(true);
    try {
      await ownerApi.module.post('faq', { items: nextItems });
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
    setDraft({
      question: item.question || '',
      answer: item.answer || ''
    });
    setOpen(true);
  };

  const saveDraft = async () => {
    const entry = {
      question: draft.question.trim(),
      answer: draft.answer.trim()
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
    if (!window.confirm(`Remove “${item?.question || 'this question'}”?`)) return;
    await persist(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="FAQ"
        description="Manage frequently asked questions and answers. The section title, eyebrow, and background image are edited in Edit Website."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('edit')}>
              <Pencil className="h-4 w-4" /> Edit section text &amp; image
            </Button>
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" /> Add question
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
        title={`${items.length} question${items.length === 1 ? '' : 's'}`}
        description="Ordered list of questions shown in your FAQ layouts."
      >
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading questions...</p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No questions yet"
            description="Add common customer questions and clear answers."
            action={
              <Button onClick={openNew}>
                <HelpCircle className="h-4 w-4" /> Add question
              </Button>
            }
          />
        ) : (
          <DataList>
            {items.map((item, idx) => (
              <DataRow
                key={`${item.question}-${idx}`}
                avatar={String(idx + 1).padStart(2, '0')}
                title={item.question}
                subtitle={item.answer}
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
        title={editIdx >= 0 ? 'Edit question' : 'New question'}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={busy || !draft.question.trim()} onClick={saveDraft}>
              {busy ? 'Saving...' : 'Save question'}
            </Button>
          </>
        }
      >
        <Field label="Question">
          <TextInput
            value={draft.question}
            onChange={(e) => setDraft({ ...draft, question: e.target.value })}
            placeholder="How long does a project take?"
          />
        </Field>
        <Field label="Answer">
          <TextArea
            rows={4}
            value={draft.answer}
            onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
            placeholder="Give a clear, helpful answer..."
          />
        </Field>
      </Modal>
    </div>
  );
}
