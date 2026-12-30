'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Database, HardDriveDownload, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/portal/ConfirmDialog';

export function AdminDatabaseInspector({
  site,
  embedded = false
}: {
  site: { id: string; slug: string; name: string };
  embedded?: boolean;
}) {
  const [tables, setTables] = useState<Array<{ name: string; rowCount: number }>>([]);
  const [activeTable, setActiveTable] = useState<string>('');
  const [columns, setColumns] = useState<Array<{ name: string; type: string }>>([]);
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [backupsList, setBackupsList] = useState<Array<any>>([]);
  const [busy, setBusy] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<{ id: string; filename: string } | null>(null);

  async function loadTables(selectedTable?: string) {
    const query = selectedTable ? `?table=${encodeURIComponent(selectedTable)}` : '';
    const res = await fetch(`/api/admin/sites/${encodeURIComponent(site.slug)}/database${query}`);
    const out = await res.json();
    if (!res.ok) return toast.error(out.error || 'Could not load database');
    setTables(out.tables || []);
    if (selectedTable) {
      setActiveTable(selectedTable);
      setColumns(out.columns || []);
      setRows(out.rows || []);
    } else if (out.tables?.length) {
      loadTables(out.tables[0].name);
    }
  }

  async function loadBackups() {
    const res = await fetch(`/api/admin/sites/${encodeURIComponent(site.slug)}/backups`);
    const out = await res.json();
    if (res.ok) setBackupsList(out.backups || []);
  }

  useEffect(() => {
    setActiveTable('');
    setColumns([]);
    setRows([]);
    loadTables();
    loadBackups();
  }, [site.slug]);

  async function handleCreateBackup() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/sites/${encodeURIComponent(site.slug)}/backups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create' })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Backup failed');
      toast.success(`Snapshot created: ${out.backup.filename}`);
      await loadBackups();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Backup failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmRestore() {
    if (!restoreTarget) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/sites/${encodeURIComponent(site.slug)}/backups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore', backupId: restoreTarget.id })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Restore failed');
      toast.success(`Restored ${out.restoredFrom} (saved safety snapshot ${out.safetySnapshot})`);
      setRestoreTarget(null);
      await loadBackups();
      await loadTables(activeTable);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Restore failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRow(id: string) {
    const res = await fetch(
      `/api/admin/sites/${encodeURIComponent(site.slug)}/database?table=${encodeURIComponent(activeTable)}&id=${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      toast.success(`Deleted row ${id}`);
      loadTables(activeTable);
    }
  }

  return (
    <div className={embedded ? 'text-[var(--ink)]' : 'min-h-screen bg-[var(--bg)] text-[var(--ink)]'}>
      {!embedded ? (
        <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-3.5">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link href="/admin" className="bc-btn-outline !px-2.5 !py-1.5 !text-xs">
                <ArrowLeft className="h-3.5 w-3.5" />
                Admin
              </Link>
              <div>
                <h1 className="text-sm font-semibold">SQLite Table Inspector &amp; Backups · {site.name}</h1>
                <p className="font-mono-label text-[11px] text-[var(--ink-subtle)]">
                  projects/{site.slug}/data/site.db
                </p>
              </div>
            </div>

            <button type="button" onClick={handleCreateBackup} disabled={busy} className="bc-btn-accent !px-3.5 !py-1.5 !text-xs">
              <HardDriveDownload className="h-3.5 w-3.5" />
              Create Snapshot Now
            </button>
          </div>
        </header>
      ) : (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--surface)] px-5 py-3.5 shadow-xs">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              SQLite Database &amp; Snapshots · {site.name}
            </h2>
            <p className="font-mono-label text-[11px] text-[var(--ink-subtle)]">
              projects/{site.slug}/data/site.db
            </p>
          </div>
          <button
            type="button"
            onClick={handleCreateBackup}
            disabled={busy}
            className="bc-btn-primary !px-3.5 !py-1.5 !text-xs"
          >
            <HardDriveDownload className="h-3.5 w-3.5" />
            Create Snapshot Now
          </button>
        </div>
      )}

      <main className={embedded ? 'grid gap-6 lg:grid-cols-12' : 'mx-auto grid max-w-7xl gap-6 px-5 py-8 lg:grid-cols-12'}>
        {/* Tables List */}
        <aside className="space-y-4 lg:col-span-3">
          <div className="bc-surface rounded-xl p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
              <Database className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              SQLite Tables ({tables.length})
            </div>
            <div className="mt-3 max-h-[55vh] space-y-1 overflow-y-auto">
              {tables.map((t) => (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => loadTables(t.name)}
                  className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs cursor-pointer ${
                    activeTable === t.name
                      ? 'bg-[var(--bg)] text-[var(--accent-text)] border border-[var(--border-strong)]'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--bg)]/60 hover:text-[var(--ink)]'
                  }`}
                >
                  <span className="font-mono-label truncate">{t.name}</span>
                  <span className="font-mono-label text-[10px] opacity-70">{t.rowCount}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Backups */}
          <div className="bc-surface rounded-xl p-4">
            <p className="text-xs font-semibold text-[var(--ink)]">Snapshots ({backupsList.length})</p>
            <div className="mt-3 space-y-2">
              {backupsList.length === 0 ? (
                <p className="text-xs text-[var(--ink-subtle)]">No snapshots yet.</p>
              ) : (
                backupsList.map((b) => (
                  <div key={b.id} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-[11px]">
                    <div className="font-mono-label truncate text-[var(--ink)]">{b.filename}</div>
                    <div className="mt-1 flex items-center justify-between text-[var(--ink-muted)]">
                      <span>{(b.sizeBytes / 1024).toFixed(1)} KB · {b.source}</span>
                      <button
                        type="button"
                        onClick={() => setRestoreTarget({ id: b.id, filename: b.filename })}
                        className="inline-flex items-center gap-1 text-[var(--accent-text)] hover:underline cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Restore
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>

        {/* Table Data Grid */}
        <section className="bc-surface overflow-hidden rounded-xl p-5 lg:col-span-9">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-mono-label text-sm font-semibold text-[var(--ink)]">
              {activeTable || 'Select a table'} ({rows.length} rows shown)
            </h2>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--bg)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface)]">
                  {columns.map((c) => (
                    <th key={c.name} className="font-mono-label whitespace-nowrap px-3 py-2 text-[11px] text-[var(--ink-muted)]">
                      {c.name}
                    </th>
                  ))}
                  {columns.some((c) => c.name === 'id') ? <th className="px-3 py-2" /> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length + 1} className="px-4 py-8 text-center text-[var(--ink-muted)]">
                      Table is empty.
                    </td>
                  </tr>
                ) : (
                  rows.map((r, i) => (
                    <tr key={r.id || i} className="hover:bg-[var(--surface)]/50">
                      {columns.map((c) => (
                        <td key={c.name} className="max-w-[240px] truncate px-3 py-2 font-mono text-[11px]">
                          {r[c.name] === null || r[c.name] === undefined ? '' : String(r[c.name])}
                        </td>
                      ))}
                      {r.id ? (
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(String(r.id))}
                            className="text-[var(--ink-subtle)] hover:text-[var(--danger)] cursor-pointer"
                            title="Delete row"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        onOpenChange={(o) => !o && setRestoreTarget(null)}
        title="Restore database snapshot?"
        description={`Restore "${restoreTarget?.filename}" onto live site.db? A pre-restore safety snapshot of the current database will be created automatically first.`}
        confirmLabel="Restore Snapshot"
        destructive={false}
        onConfirm={handleConfirmRestore}
      />
    </div>
  );
}
