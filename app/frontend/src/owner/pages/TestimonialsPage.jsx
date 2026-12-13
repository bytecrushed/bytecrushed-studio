import React, { useState } from 'react';
import { ArrowDown, ArrowUp, MessageSquareQuote, Pencil, Plus, Trash2 } from 'lucide-react';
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

const EMPTY_QUOTE = { quote: '', author: '', role: '' };

export function TestimonialsPage({ navigate }) {
  const { data, loading, error, reload } = useModuleData('testimonials');
  const [open, setOpen] = useState(false);
  const [editIdx, setEditIdx] = useState(-1);
  const [draft, setDraft] = useState(EMPTY_QUOTE);
  const [busy, setBusy] = useState(false);

  const quotes = Array.isArray(data?.quotes) ? data.quotes : [];

  const persist = async (nextQuotes) => {
    setBusy(true);
    try {
      await ownerApi.module.post('testimonials', { quotes: nextQuotes });
      await reload();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openNew = () => {
    setEditIdx(-1);
    setDraft({ ...EMPTY_QUOTE });
    setOpen(true);
  };

  const openEdit = (item, idx) => {
    setEditIdx(idx);
    setDraft({
      quote: item.quote || '',
      author: item.author || '',
      role: item.role || ''
    });
    setOpen(true);
  };

  const saveDraft = async () => {
    const entry = {
      quote: draft.quote.trim(),
      author: draft.author.trim(),
      role: draft.role.trim()
    };
    const next = [...quotes];
    if (editIdx >= 0 && editIdx < next.length) next[editIdx] = entry;
    else next.push(entry);
    await persist(next);
    setOpen(false);
  };

  const move = async (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= quotes.length) return;
    const next = [...quotes];
    [next[idx], next[target]] = [next[target], next[idx]];
    await persist(next);
  };

  const remove = async (idx) => {
    const item = quotes[idx];
    if (!window.confirm(`Remove testimonial from “${item?.author || 'this client'}”?`)) return;
    await persist(quotes.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Testimonials"
        description="Manage client reviews and endorsements. The section title, eyebrow, and background image are edited in Edit Website."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('edit')}>
              <Pencil className="h-4 w-4" /> Edit section text &amp; image
            </Button>
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" /> Add testimonial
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
        title={`${quotes.length} testimonial${quotes.length === 1 ? '' : 's'}`}
        description="The first entry is highlighted as the lead quote in featured layouts."
      >
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading testimonials...</p>
        ) : quotes.length === 0 ? (
          <EmptyState
            title="No testimonials yet"
            description="Add client reviews to build trust with visitors."
            action={
              <Button onClick={openNew}>
                <MessageSquareQuote className="h-4 w-4" /> Add testimonial
              </Button>
            }
          />
        ) : (
          <DataList>
            {quotes.map((item, idx) => (
              <DataRow
                key={`${item.author}-${idx}`}
                title={item.author}
                subtitle={`“${item.quote}”`}
                meta={item.role || undefined}
                badge={
                  idx === 0 ? (
                    <Badge variant="secondary" className="text-[10px]">
                      Lead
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
                      title="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      disabled={busy || idx === quotes.length - 1}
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
        title={editIdx >= 0 ? 'Edit testimonial' : 'New testimonial'}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={busy || !draft.quote.trim() || !draft.author.trim()}
              onClick={saveDraft}
            >
              {busy ? 'Saving...' : 'Save testimonial'}
            </Button>
          </>
        }
      >
        <Field label="Review / Quote">
          <TextArea
            rows={4}
            value={draft.quote}
            onChange={(e) => setDraft({ ...draft, quote: e.target.value })}
            placeholder="Share what the client said about working with you..."
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Client name">
            <TextInput
              value={draft.author}
              onChange={(e) => setDraft({ ...draft, author: e.target.value })}
              placeholder="Alex Rivera"
            />
          </Field>
          <Field label="Role or company (optional)">
            <TextInput
              value={draft.role}
              onChange={(e) => setDraft({ ...draft, role: e.target.value })}
              placeholder="Founder, Studio North"
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
