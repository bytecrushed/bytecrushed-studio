import React, { useEffect, useState } from 'react';
import { FileCode2, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { api } from '@/lib/api';

export function DeveloperAccessPage({ activeProject, onNavigate }) {
  const [files, setFiles] = useState([]);
  const [selectedPath, setSelectedPath] = useState('');
  const [content, setContent] = useState('');
  const [fileStatus, setFileStatus] = useState('');
  const [saveMsg, setSaveMsg] = useState('');

  const loadFiles = async () => {
    if (!activeProject) return;
    const res = await api.listFiles(activeProject.slug);
    setFiles(res.files || []);
  };

  useEffect(() => {
    loadFiles();
    setSelectedPath('');
    setContent('');
  }, [activeProject]);

  if (!activeProject) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-12 text-center">
          <p className="text-sm text-muted-foreground">Select a project to inspect and edit its generated source files.</p>
          <Button className="mt-4" onClick={() => onNavigate('projects')}>
            Go to Projects
          </Button>
        </CardContent>
      </Card>
    );
  }

  const openFile = async (relPath) => {
    const res = await api.readFile(activeProject.slug, relPath);
    setSelectedPath(res.path);
    setContent(res.content);
    setFileStatus(res.status);
    setSaveMsg('');
  };

  const handleSave = async () => {
    if (!selectedPath) return;
    await api.writeFile(activeProject.slug, selectedPath, content);
    setSaveMsg('Saved! Rebuilding will preserve your modifications.');
    await loadFiles();
    const updated = await api.readFile(activeProject.slug, selectedPath);
    setFileStatus(updated.status);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Developer Access — {activeProject.name}</h1>
          <p className="text-sm text-muted-foreground">
            Direct source access to <code>projects/{activeProject.slug}/</code>. Modified files are automatically protected from rebuild overwrites.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={loadFiles}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Tree
        </Button>
      </div>

      <div className="grid h-[calc(100vh-11rem)] gap-4 lg:grid-cols-[300px_1fr]">
        <Card className="flex flex-col overflow-hidden">
          <CardHeader className="border-b py-3">
            <CardTitle className="text-sm">Project Files ({files.length})</CardTitle>
          </CardHeader>
          <ScrollArea className="flex-1 p-2">
            <div className="space-y-1">
              {files.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => openFile(f.path)}
                  className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors ${
                    selectedPath === f.path ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate font-mono">
                    <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{f.path}</span>
                  </span>
                  {f.status === 'modified' && (
                    <Badge variant="secondary" className="shrink-0 text-[10px]">
                      modified
                    </Badge>
                  )}
                </button>
              ))}
            </div>
          </ScrollArea>
        </Card>

        <Card className="flex flex-col overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b py-3">
            <div className="flex items-center gap-2">
              <CardTitle className="font-mono text-sm">
                {selectedPath || 'Select a file to inspect or edit'}
              </CardTitle>
              {fileStatus === 'modified' && (
                <Badge className="gap-1">
                  <ShieldCheck className="h-3 w-3" /> Developer Modified
                </Badge>
              )}
            </div>
            {selectedPath && (
              <div className="flex items-center gap-3">
                {saveMsg && <span className="text-xs font-medium text-primary">{saveMsg}</span>}
                <Button size="sm" onClick={handleSave}>
                  <Save className="h-3.5 w-3.5" /> Save File
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent className="flex-1 p-0">
            {selectedPath ? (
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                spellCheck={false}
                className="h-full w-full resize-none bg-background p-4 font-mono text-xs leading-relaxed focus:outline-none"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Choose any file from the left tree to view or edit it directly.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
