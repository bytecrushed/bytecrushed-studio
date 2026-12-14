import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  PenSquare,
  RefreshCw,
  Settings2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function SiteAccessDialog({
  open,
  onClose,
  project,
  busy = false,
  genReport = null,
  ownerPortalUrl = '',
  onUpdatePassword,
  onForceRebuild,
  onSwitchToOwnerPreview
}) {
  const [password, setPassword] = useState('');
  const [passwordSaved, setPasswordSaved] = useState(false);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!password.trim()) return;
    await onUpdatePassword(password.trim());
    setPassword('');
    setPasswordSaved(true);
    setTimeout(() => setPasswordSaved(false), 2500);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onClose() : null)}>
      <DialogContent className="flex max-h-[88vh] w-[calc(100vw-24px)] max-w-[540px] flex-col gap-4 overflow-hidden p-0">
        <div className="border-b px-6 pb-4 pt-6 pr-12">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Settings2 className="h-5 w-5 text-primary" />
              Content, Access &amp; Site Tools
            </DialogTitle>
          </DialogHeader>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-3">
          {/* Edit Content & Images Card */}
          <div className="space-y-3 rounded-xl border bg-primary/5 p-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <PenSquare className="h-4 w-4" />
              </span>
              <div>
                <div className="text-sm font-semibold">Edit Site Text, Logo &amp; Images</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pl-12">
              <Button
                type="button"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  onClose();
                  onSwitchToOwnerPreview?.();
                }}
              >
                Open in Builder Preview
              </Button>
              {ownerPortalUrl && (
                <a
                  href={ownerPortalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium transition-colors hover:bg-accent"
                >
                  Open Owner Portal <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>

          {/* Owner Portal Password */}
          <form onSubmit={handlePasswordSubmit} className="space-y-3 rounded-xl border p-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary" />
              <div>
                <Label htmlFor="bc-owner-pw" className="text-sm font-semibold">
                  Owner Portal Password
                </Label>
                <p className="text-xs text-muted-foreground">
                  Used to sign in at <code>/{project?.slug}/manage</code>.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Input
                id="bc-owner-pw"
                type="password"
                value={password}
                disabled={busy}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password…"
                className="h-8 text-xs"
              />
              <Button
                type="submit"
                size="sm"
                variant="outline"
                className="h-8 shrink-0 px-3 text-xs"
                disabled={busy || !password.trim()}
              >
                Update Password
              </Button>
            </div>
            {passwordSaved && (
              <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Owner Portal password updated.
              </div>
            )}
          </form>

          {/* Advanced Sync & Rebuild */}
          <div className="space-y-3 rounded-xl border p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">Sync Module Templates</div>
                <p className="text-xs text-muted-foreground">
                  Your changes already auto-save. Use this if you updated module library source code
                  and want to re-sync template files into this website.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 gap-1.5 text-xs"
                disabled={busy}
                onClick={onForceRebuild}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                Sync Files
              </Button>
            </div>

            {genReport && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-primary">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Synced ({genReport.written.length} written &middot; {genReport.unchanged.length}{' '}
                  unchanged)
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end border-t bg-muted/20 px-6 py-3">
          <Button type="button" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
