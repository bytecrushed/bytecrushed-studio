import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, Upload, Users } from 'lucide-react';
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
import { assetUrl, fileToDataUrl, ownerApi } from '../lib/api.js';
import { useModuleData } from '../lib/useModuleData.js';

const EMPTY_MEMBER = {
  name: '',
  role: '',
  bio: '',
  portraitUrl: '',
  portraitAlt: ''
};

export function TeamPage({ navigate }) {
  const { data, loading, error, reload } = useModuleData('team');
  const [open, setOpen] = useState(false);
  const [editIdx, setEditIdx] = useState(-1);
  const [draft, setDraft] = useState(EMPTY_MEMBER);
  const [busy, setBusy] = useState(false);

  const members = Array.isArray(data?.members) ? data.members : [];

  const persist = async (nextMembers) => {
    setBusy(true);
    try {
      await ownerApi.module.post('team', { members: nextMembers });
      await reload();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openNew = () => {
    setEditIdx(-1);
    setDraft({ ...EMPTY_MEMBER });
    setOpen(true);
  };

  const openEdit = (member, idx) => {
    setEditIdx(idx);
    setDraft({
      name: member.name || '',
      role: member.role || '',
      bio: member.bio || '',
      portraitUrl: member.portrait?.url || '',
      portraitAlt: member.portrait?.alt || ''
    });
    setOpen(true);
  };

  const uploadPortrait = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await ownerApi.media.upload({ dataUrl, name: file.name });
      setDraft((current) => ({
        ...current,
        portraitUrl: res.item.url,
        portraitAlt: current.portraitAlt || current.name || file.name
      }));
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = async () => {
    const entry = {
      name: draft.name.trim(),
      role: draft.role.trim(),
      bio: draft.bio.trim(),
      portrait: {
        url: draft.portraitUrl.trim(),
        alt: draft.portraitAlt.trim() || draft.name.trim()
      }
    };
    const next = [...members];
    if (editIdx >= 0 && editIdx < next.length) next[editIdx] = entry;
    else next.push(entry);
    await persist(next);
    setOpen(false);
  };

  const move = async (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= members.length) return;
    const next = [...members];
    [next[idx], next[target]] = [next[target], next[idx]];
    await persist(next);
  };

  const remove = async (idx) => {
    const member = members[idx];
    if (!window.confirm(`Remove “${member?.name || 'this team member'}”?`)) return;
    await persist(members.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team & Leadership"
        description="Manage team members, roles, bios, and portraits. The section title, eyebrow, and background image are edited in Edit Website."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('edit')}>
              <Pencil className="h-4 w-4" /> Edit section text &amp; image
            </Button>
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" /> Add team member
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
        title={`${members.length} team member${members.length === 1 ? '' : 's'}`}
        description="Ordered list of people shown in your Team layouts."
      >
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading team members...</p>
        ) : members.length === 0 ? (
          <EmptyState
            title="No team members yet"
            description="Add the people behind your business, their roles, and short bios."
            action={
              <Button onClick={openNew}>
                <Users className="h-4 w-4" /> Add team member
              </Button>
            }
          />
        ) : (
          <DataList>
            {members.map((member, idx) => {
              const initials = String(member.name || 'T').slice(0, 2).toUpperCase();
              return (
                <DataRow
                  key={`${member.name}-${idx}`}
                  avatar={
                    member.portrait?.url ? (
                      <img
                        src={assetUrl(member.portrait.url)}
                        alt={member.portrait.alt || member.name || 'Team member'}
                        className="h-9 w-9 rounded-full object-cover"
                      />
                    ) : (
                      initials
                    )
                  }
                  title={member.name}
                  subtitle={member.role}
                  meta={member.bio}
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
                        disabled={busy || idx === members.length - 1}
                        onClick={() => move(idx, 1)}
                        title="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openEdit(member, idx)}>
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
              );
            })}
          </DataList>
        )}
      </SectionCard>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={editIdx >= 0 ? 'Edit team member' : 'New team member'}
        wide
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={busy || !draft.name.trim()} onClick={saveDraft}>
              {busy ? 'Saving...' : 'Save team member'}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <TextInput
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="Alex Rivera"
            />
          </Field>
          <Field label="Role / Job title">
            <TextInput
              value={draft.role}
              onChange={(e) => setDraft({ ...draft, role: e.target.value })}
              placeholder="Founder & Creative Director"
            />
          </Field>
        </div>

        <Field label="Short bio">
          <TextArea
            rows={3}
            value={draft.bio}
            onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
            placeholder="A short introduction for this team member..."
          />
        </Field>

        <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-sm font-medium">Portrait</div>
              <div className="text-[11px] text-muted-foreground">
                Upload an image or paste a Media Library URL.
              </div>
            </div>
            <label className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-xs font-medium hover:bg-accent ${busy ? 'pointer-events-none opacity-60' : ''}`}>
              <Upload className="h-3.5 w-3.5" /> Upload
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  uploadPortrait(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </label>
          </div>
          <div className="flex flex-wrap items-start gap-3">
            {draft.portraitUrl ? (
              <img
                src={assetUrl(draft.portraitUrl)}
                alt={draft.portraitAlt || draft.name || 'Portrait preview'}
                className="h-20 w-16 rounded border bg-background object-cover"
              />
            ) : null}
            <div className="min-w-0 flex-1 space-y-2">
              <Field label="Image URL">
                <TextInput
                  value={draft.portraitUrl}
                  onChange={(e) => setDraft({ ...draft, portraitUrl: e.target.value })}
                  placeholder="/media/team-member.jpg"
                />
              </Field>
              <Field label="Alt text">
                <TextInput
                  value={draft.portraitAlt}
                  onChange={(e) => setDraft({ ...draft, portraitAlt: e.target.value })}
                  placeholder={draft.name || 'Team member portrait'}
                />
              </Field>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
