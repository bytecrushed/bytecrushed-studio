import React, { useMemo, useState } from 'react';
import { Briefcase, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader, SectionCard, DataList, DataRow, EmptyState, Field, TextInput, TextArea, Modal } from '../components/ui.jsx';
import { useModuleData } from '../lib/useModuleData.js';
import { ownerApi } from '../lib/api.js';

const EMPTY_JOB = { id: '', title: '', department: '', location: '', type: '', salary: '', description: '', open: true };
const APP_STATUSES = ['new', 'reviewing', 'interview', 'offer', 'hired', 'rejected'];

export function JobsPage() {
  const { data, loading, error, reload } = useModuleData('jobs');
  const [tab, setTab] = useState('roles');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(EMPTY_JOB);
  const [busy, setBusy] = useState(false);
  const jobs = data?.jobs || [];
  const applications = data?.applications || [];
  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);

  const save = async () => {
    setBusy(true);
    try {
      await ownerApi.module.post('jobs', draft);
      setOpen(false);
      await reload();
    } catch (err) { window.alert(err.message); }
    finally { setBusy(false); }
  };

  const remove = async (job) => {
    if (!window.confirm(`Delete “${job.title}”?`)) return;
    try { await ownerApi.module.del('jobs', `/${encodeURIComponent(job.id)}`); await reload(); }
    catch (err) { window.alert(err.message); }
  };

  const setAppStatus = async (app, status) => {
    try { await ownerApi.module.post('jobs', { id: app.id, status }, '/app-status'); await reload(); }
    catch (err) { window.alert(err.message); }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Careers" description="Manage open roles and applications. Page copy and imagery are edited in Edit Website." actions={<Button onClick={() => { setDraft({ ...EMPTY_JOB }); setOpen(true); }}><Plus className="h-4 w-4" /> New role</Button>} />
      {error ? <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}
      <div className="flex flex-wrap gap-1 rounded-lg border bg-card p-1">
        {[{ id: 'roles', label: `Roles (${jobs.length})` }, { id: 'applications', label: `Applications (${applications.length})` }].map((item) => (
          <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${tab === item.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'}`}>{item.label}</button>
        ))}
      </div>

      {tab === 'roles' ? (
        <SectionCard title="Open roles" description="Roles shown on the public careers page.">
          {loading ? <p className="text-sm text-muted-foreground">Loading roles...</p> : jobs.length === 0 ? <EmptyState title="No roles yet" action={<Button onClick={() => { setDraft({ ...EMPTY_JOB }); setOpen(true); }}><Briefcase className="h-4 w-4" /> New role</Button>} /> : (
            <DataList>
              {jobs.map((job) => (
                <DataRow
                  key={job.id}
                  title={job.title}
                  subtitle={`${job.department || ''} ${job.location ? `· ${job.location}` : ''} ${job.type ? `· ${job.type}` : ''}`}
                  meta={job.description}
                  badge={<Badge variant={job.open !== false ? 'secondary' : 'outline'}>{job.open !== false ? 'Open' : 'Closed'}</Badge>}
                  actions={<><Button size="sm" variant="outline" onClick={() => { setDraft({ ...EMPTY_JOB, ...job }); setOpen(true); }}><Pencil className="h-3.5 w-3.5" /> Edit</Button><Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(job)}><Trash2 className="h-3.5 w-3.5" /></Button></>}
                />
              ))}
            </DataList>
          )}
        </SectionCard>
      ) : (
        <SectionCard title="Applications" description="Candidate applications and hiring stages.">
          {applications.length === 0 ? <EmptyState title="No applications yet" /> : (
            <DataList>
              {applications.map((app) => (
                <DataRow
                  key={app.id}
                  avatar={String(app.name || 'C').slice(0, 2).toUpperCase()}
                  title={app.name || 'Candidate'}
                  subtitle={`${jobById.get(app.jobId)?.title || 'Role'} · ${app.email || ''}`}
                  meta={app.notes || ''}
                  badge={<Badge variant={app.status === 'new' ? 'destructive' : 'secondary'}>{app.status || 'new'}</Badge>}
                  actions={
                    <select className="h-7 rounded-md border border-input bg-background px-2 text-xs" value={app.status || 'new'} onChange={(event) => setAppStatus(app, event.target.value)}>
                      {APP_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                    </select>
                  }
                />
              ))}
            </DataList>
          )}
        </SectionCard>
      )}

      <Modal open={open} onOpenChange={setOpen} title={draft.id ? 'Edit role' : 'New role'} footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={busy || !draft.title.trim()} onClick={save}>Save role</Button></>}>
        <Field label="Role title"><TextInput value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Department"><TextInput value={draft.department || ''} onChange={(event) => setDraft({ ...draft, department: event.target.value })} /></Field>
          <Field label="Location"><TextInput value={draft.location || ''} onChange={(event) => setDraft({ ...draft, location: event.target.value })} /></Field>
          <Field label="Type"><TextInput value={draft.type || ''} onChange={(event) => setDraft({ ...draft, type: event.target.value })} /></Field>
          <Field label="Salary"><TextInput value={draft.salary || ''} onChange={(event) => setDraft({ ...draft, salary: event.target.value })} /></Field>
        </div>
        <Field label="Description"><TextArea rows={4} value={draft.description || ''} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></Field>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={draft.open !== false} onChange={(event) => setDraft({ ...draft, open: event.target.checked })} /> Role is open</label>
      </Modal>
    </div>
  );
}
