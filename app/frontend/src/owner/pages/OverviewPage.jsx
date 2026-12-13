import React from 'react';
import { ArrowRight, CalendarDays, FileText, Image as ImageIcon, Mail, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader, StatCard, SectionCard, DataList, DataRow, Badge } from '../components/ui.jsx';
import { MODULE_META } from '../lib/modules.js';

export function OverviewPage({ bootstrap, navigate }) {
  const stats = bootstrap?.stats || {};
  const attention = stats.attention || [];
  const modules = bootstrap?.modules || [];
  const moduleRows = modules.filter((mod) => MODULE_META[mod.id]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={bootstrap?.project?.siteTitle || bootstrap?.project?.name || 'Owner Portal'}
        description="Manage website content, media, and incoming activity from one workspace."
        actions={
          <Button onClick={() => navigate('edit')}>
            Edit Website <ArrowRight className="h-4 w-4" />
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 2xl:gap-5">
        <StatCard label="Open activity" value={stats.totalAttention || 0} hint="Orders, bookings, inquiries, quotes, and applications" icon={Mail} />
        <StatCard label="Workspaces" value={moduleRows.length} hint="Installed module workspaces" icon={CalendarDays} />
        <StatCard label="Media" value={bootstrap?.mediaCount || 0} hint="Uploaded and referenced website images" icon={ImageIcon} />
        <StatCard label="Pages" value={bootstrap?.pageCount || 0} hint="Public pages available to edit" icon={FileText} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2 2xl:gap-8">
        <SectionCard title="Action queue" description="Latest items that need attention.">
          {attention.length ? (
            <DataList>
              {attention.map((item, index) => (
                <DataRow
                  key={`${item.title}-${index}`}
                  title={item.title}
                  subtitle={item.sub}
                  badge={<Badge variant={item.tone === 'warning' ? 'destructive' : 'secondary'}>{item.pill}</Badge>}
                  actions={
                    <Button variant="outline" size="sm" onClick={() => navigate((item.href || '').replace(/^\/manage\/?/, ''))}>
                      Open
                    </Button>
                  }
                />
              ))}
            </DataList>
          ) : (
            <div className="rounded-md border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              Everything is up to date. New orders, bookings, and inquiries will appear here.
            </div>
          )}
        </SectionCard>

        <SectionCard title="Workspaces" description="Jump into an installed module.">
          <DataList>
            {moduleRows.map((mod) => {
              const meta = MODULE_META[mod.id];
              return (
                <DataRow
                  key={mod.id}
                  title={meta.label}
                  subtitle={stats.summaries?.[mod.id] || mod.description}
                  badge={stats.badges?.[mod.id] ? <Badge variant="secondary">{stats.badges[mod.id]}</Badge> : null}
                  actions={
                    <Button variant="outline" size="sm" onClick={() => navigate(mod.id)}>
                      Open
                    </Button>
                  }
                />
              );
            })}
          </DataList>
        </SectionCard>
      </div>

      <SectionCard title="Quick actions" description="Common owner tasks.">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => navigate('edit')}>Edit page text & images</Button>
          <Button variant="outline" onClick={() => navigate('media')}>Upload media</Button>
          <Button variant="outline" onClick={() => navigate('settings')}>Appearance & navigation</Button>
        </div>
      </SectionCard>
    </div>
  );
}
