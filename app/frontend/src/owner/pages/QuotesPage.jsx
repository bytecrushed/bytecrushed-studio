import React, { useEffect, useState } from 'react';
import { Plus, Quote, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader, SectionCard, DataList, DataRow, EmptyState, Field, TextInput, TextArea } from '../components/ui.jsx';
import { useModuleData } from '../lib/useModuleData.js';
import { ownerApi } from '../lib/api.js';

const STATUSES = ['new', 'pending', 'quoted', 'accepted', 'declined'];

export function QuotesPage() {
  const { data, loading, error, reload } = useModuleData('quotes');
  const [tab, setTab] = useState('requests');
  const [settingsDraft, setSettingsDraft] = useState({ baseFee: 0, options: [] });
  const [busy, setBusy] = useState(false);
  const requests = data?.requests || [];
  const settings = data?.settings || {};

  useEffect(() => {
    setSettingsDraft({ baseFee: Number(settings.baseFee || 0), options: Array.isArray(settings.options) ? settings.options.map((option) => ({ ...option })) : [] });
  }, [data]);

  const setStatus = async (request, status) => {
    try { await ownerApi.module.post('quotes', { id: request.id, status }, '/status'); await reload(); }
    catch (err) { window.alert(err.message); }
  };

  const saveOptions = async () => {
    setBusy(true);
    try {
      await ownerApi.module.post('quotes', { baseFee: Number(settingsDraft.baseFee || 0), options: settingsDraft.options });
      await reload();
    } catch (err) { window.alert(err.message); }
    finally { setBusy(false); }
  };

  const updateOption = (index, patch) => {
    setSettingsDraft((current) => ({
      ...current,
      options: current.options.map((option, i) => (i === index ? { ...option, ...patch } : option))
    }));
  };

  const addOption = () => {
    setSettingsDraft((current) => ({
      ...current,
      options: [...current.options, { id: `opt-${Date.now()}`, label: 'New option', price: 0, description: '' }]
    }));
  };

  const removeOption = (index) => {
    setSettingsDraft((current) => ({ ...current, options: current.options.filter((_, i) => i !== index) }));
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Quotes" description="Quote requests and the public estimator options." />
      {error ? <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}

      <div className="flex flex-wrap gap-1 rounded-lg border bg-card p-1">
        {[{ id: 'requests', label: `Requests (${requests.length})` }, { id: 'builder', label: 'Pricing builder' }].map((item) => (
          <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${tab === item.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'}`}>{item.label}</button>
        ))}
      </div>

      {tab === 'requests' ? (
        <SectionCard title="Quote requests" description="Estimates submitted by visitors.">
          {loading ? <p className="text-sm text-muted-foreground">Loading requests...</p> : requests.length === 0 ? <EmptyState title="No quote requests yet" description="Visitor estimates will appear here." /> : (
            <DataList>
              {requests.map((request) => (
                <DataRow
                  key={request.id}
                  title={request.name || 'Visitor'}
                  subtitle={(request.selectedOptions || []).map((option) => option.label).join(', ') || request.notes}
                  meta={`${request.email || ''} · ${request.estimate != null ? `£${Number(request.estimate).toFixed(2)}` : ''} · ${request.createdAt ? new Date(request.createdAt).toLocaleString() : ''}`}
                  badge={<Badge variant={request.status === 'new' ? 'destructive' : 'secondary'}>{request.status || 'new'}</Badge>}
                  actions={
                    <select className="h-7 rounded-md border border-input bg-background px-2 text-xs" value={request.status || 'new'} onChange={(event) => setStatus(request, event.target.value)}>
                      {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                    </select>
                  }
                />
              ))}
            </DataList>
          )}
        </SectionCard>
      ) : (
        <SectionCard
          title="Pricing builder"
          description="Base fee and optional services shown in the public quote estimator."
          actions={<Button size="sm" variant="outline" onClick={addOption}><Plus className="h-3.5 w-3.5" /> Add option</Button>}
        >
          <Field label="Base fee"><TextInput type="number" value={settingsDraft.baseFee} onChange={(event) => setSettingsDraft({ ...settingsDraft, baseFee: event.target.value })} className="max-w-xs" /></Field>
          <div className="mt-4 space-y-3">
            {settingsDraft.options.map((option, index) => (
              <div key={option.id || index} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_120px_auto]">
                <div className="grid gap-2">
                  <TextInput value={option.label || ''} onChange={(event) => updateOption(index, { label: event.target.value })} placeholder="Option label" />
                  <TextArea rows={2} value={option.description || ''} onChange={(event) => updateOption(index, { description: event.target.value })} placeholder="Description" />
                </div>
                <div className="space-y-2">
                  <TextInput type="number" value={option.price || 0} onChange={(event) => updateOption(index, { price: Number(event.target.value) })} />
                  <Button size="sm" variant="ghost" className="w-full text-destructive" onClick={() => removeOption(index)}><Trash2 className="h-3.5 w-3.5" /> Remove</Button>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4"><Button disabled={busy} onClick={saveOptions}>Save pricing</Button></div>
        </SectionCard>
      )}
    </div>
  );
}
