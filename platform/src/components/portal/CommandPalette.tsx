'use client';

import { useEffect } from 'react';
import { Command } from 'cmdk';
import { Search } from 'lucide-react';

export interface CommandItemSpec {
  id: string;
  label: string;
  group: string;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  items
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: CommandItemSpec[];
}) {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === 'Escape' && open) {
        onOpenChange(false);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, [open, onOpenChange]);

  if (!open) return null;

  const groups = Array.from(new Set(items.map((i) => i.group)));

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[15vh] backdrop-blur-xs"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Command className="w-full">
          <div className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-3">
            <Search className="h-4 w-4 text-[var(--ink-subtle)]" />
            <Command.Input
              autoFocus
              placeholder="Jump to a section or action..."
              className="w-full bg-transparent text-sm text-[var(--ink)] outline-none placeholder:text-[var(--ink-subtle)]"
            />
            <kbd className="font-mono-label rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px] text-[var(--ink-subtle)]">
              ESC
            </kbd>
          </div>
          <Command.List className="max-h-72 overflow-y-auto p-2">
            <Command.Empty className="py-6 text-center text-xs text-[var(--ink-muted)]">
              No matching portal actions.
            </Command.Empty>
            {groups.map((group) => (
              <Command.Group
                key={group}
                heading={group}
                className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-subtle)]"
              >
                {items
                  .filter((i) => i.group === group)
                  .map((item) => (
                    <Command.Item
                      key={item.id}
                      value={`${item.label} ${item.group}`}
                      onSelect={() => {
                        item.onSelect();
                        onOpenChange(false);
                      }}
                      className="mt-1 flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-xs font-medium text-[var(--ink)] aria-selected:bg-[var(--bg)] aria-selected:text-[var(--accent)]"
                    >
                      <span>{item.label}</span>
                    </Command.Item>
                  ))}
              </Command.Group>
            ))}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
