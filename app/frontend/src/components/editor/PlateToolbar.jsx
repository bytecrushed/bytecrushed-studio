'use client';

import * as React from 'react';
import {
  useEditorRef,
  useEditorSelector,
  useMarkToolbarButton,
  useMarkToolbarButtonState
} from 'platejs/react';
import {
  useIndentTodoToolBarButton,
  useIndentTodoToolBarButtonState,
  useListToolbarButton,
  useListToolbarButtonState
} from '@platejs/list/react';
import { upsertLink } from '@platejs/link';
import { PathApi } from 'platejs';
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

const ToolButton = React.forwardRef(
  ({ active, className, onMouseDown, ...props }, ref) => (
    <Button
      ref={ref}
      type="button"
      variant="ghost"
      size="icon"
      className={cn(
        'h-8 w-8 shrink-0',
        active && 'bg-accent text-accent-foreground',
        className
      )}
      onMouseDown={onMouseDown || ((event) => event.preventDefault())}
      {...props}
    />
  )
);
ToolButton.displayName = 'ToolButton';

function MarkButton({ nodeType, label, icon: Icon }) {
  const state = useMarkToolbarButtonState({ nodeType });
  const { props } = useMarkToolbarButton(state);
  const { pressed, ...buttonProps } = props;

  return (
    <ToolButton
      {...buttonProps}
      active={pressed}
      title={label}
      aria-label={label}
    >
      <Icon className="h-4 w-4" />
    </ToolButton>
  );
}

function ListButton({ nodeType, label, icon: Icon }) {
  const state = useListToolbarButtonState({ nodeType });
  const { props } = useListToolbarButton(state);
  const { pressed, ...buttonProps } = props;

  return (
    <ToolButton
      {...buttonProps}
      active={pressed}
      title={label}
      aria-label={label}
    >
      <Icon className="h-4 w-4" />
    </ToolButton>
  );
}

function TodoButton() {
  const state = useIndentTodoToolBarButtonState({ nodeType: 'todo' });
  const { props } = useIndentTodoToolBarButton(state);
  const { pressed, ...buttonProps } = props;

  return (
    <ToolButton
      {...buttonProps}
      active={pressed}
      title="To-do list"
      aria-label="To-do list"
    >
      <ListTodo className="h-4 w-4" />
    </ToolButton>
  );
}

function BlockButton({ type, label, icon: Icon, active, onSelect }) {
  return (
    <ToolButton
      onClick={() => onSelect(type)}
      active={active}
      title={label}
      aria-label={label}
    >
      <Icon className="h-4 w-4" />
    </ToolButton>
  );
}

export function PlateToolbar() {
  const editor = useEditorRef();
  const activeBlock = useEditorSelector(
    (ed) => ed.api.block()?.[0]?.type ?? 'p',
    []
  );
  const inBlockquote = useEditorSelector(
    (ed) => ed.api.some({ match: { type: 'blockquote' } }),
    []
  );

  const setBlock = (type) => {
    if (type === 'blockquote') {
      editor.tf.toggleBlock('blockquote', { wrap: true });
    } else {
      editor.tf.withoutNormalizing(() => {
        const entries = Array.from(editor.api.blocks({ mode: 'lowest' }));
        entries.forEach(([node, path]) => {
          if (node.listStyleType) {
            editor.tf.unsetNodes(['listStyleType', 'indent'], { at: path });
          }
          if (node.type !== type) {
            editor.tf.setNodes({ type }, { at: path });
          }
        });
      });
    }
    editor.tf.focus();
  };

  const insertDivider = () => {
    const block = editor.api.block();
    const at = block ? PathApi.next(block[1]) : undefined;

    editor.tf.insertNodes(
      { type: 'hr', children: [{ text: '' }] },
      { at, select: true }
    );
    editor.tf.focus();
  };

  const insertLink = () => {
    const url = window.prompt('Link URL', 'https://');
    if (!url) return;

    try {
      upsertLink(editor, { url });
    } catch {
      // Ignore invalid selections/URLs.
    }
    editor.tf.focus();
  };

  return (
    <div className="sticky top-0 z-20 flex flex-wrap items-center gap-0.5 border-b border-border bg-card px-2 py-1.5">
      <ToolButton
        onClick={() => editor.tf.undo()}
        title="Undo"
        aria-label="Undo"
      >
        <Undo2 className="h-4 w-4" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.tf.redo()}
        title="Redo"
        aria-label="Redo"
      >
        <Redo2 className="h-4 w-4" />
      </ToolButton>

      <Separator orientation="vertical" className="mx-1 h-6" />

      <BlockButton
        type="p"
        label="Paragraph"
        icon={Pilcrow}
        active={activeBlock === 'p'}
        onSelect={setBlock}
      />
      <BlockButton
        type="h1"
        label="Heading 1"
        icon={Heading1}
        active={activeBlock === 'h1'}
        onSelect={setBlock}
      />
      <BlockButton
        type="h2"
        label="Heading 2"
        icon={Heading2}
        active={activeBlock === 'h2'}
        onSelect={setBlock}
      />
      <BlockButton
        type="h3"
        label="Heading 3"
        icon={Heading3}
        active={activeBlock === 'h3'}
        onSelect={setBlock}
      />
      <BlockButton
        type="blockquote"
        label="Blockquote"
        icon={Quote}
        active={inBlockquote}
        onSelect={setBlock}
      />

      <Separator orientation="vertical" className="mx-1 h-6" />

      <MarkButton nodeType="bold" label="Bold" icon={Bold} />
      <MarkButton nodeType="italic" label="Italic" icon={Italic} />
      <MarkButton nodeType="underline" label="Underline" icon={Underline} />
      <MarkButton
        nodeType="strikethrough"
        label="Strikethrough"
        icon={Strikethrough}
      />
      <MarkButton nodeType="code" label="Inline code" icon={Code} />
      <MarkButton nodeType="highlight" label="Highlight" icon={Highlighter} />

      <Separator orientation="vertical" className="mx-1 h-6" />

      <ListButton nodeType="disc" label="Bulleted list" icon={List} />
      <ListButton nodeType="decimal" label="Numbered list" icon={ListOrdered} />
      <TodoButton />

      <Separator orientation="vertical" className="mx-1 h-6" />

      <ToolButton
        onClick={insertDivider}
        title="Divider"
        aria-label="Divider"
      >
        <Minus className="h-4 w-4" />
      </ToolButton>
      <ToolButton onClick={insertLink} title="Link" aria-label="Link">
        <LinkIcon className="h-4 w-4" />
      </ToolButton>
    </div>
  );
}
