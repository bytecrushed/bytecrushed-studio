import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import YooptaEditor, { buildBlockData, createYooptaEditor, useYooptaEditor } from '@yoopta/editor';
import Paragraph from '@yoopta/paragraph';
import { HeadingOne, HeadingTwo, HeadingThree } from '@yoopta/headings';
import { BulletedList, NumberedList, TodoList } from '@yoopta/lists';
import Blockquote from '@yoopta/blockquote';
import Callout from '@yoopta/callout';
import { Code } from '@yoopta/code';
import Divider from '@yoopta/divider';
import Link from '@yoopta/link';
import Image from '@yoopta/image';
import Table from '@yoopta/table';
import Accordion from '@yoopta/accordion';
import Embed from '@yoopta/embed';
import { Bold, Italic, Underline, Strike, CodeMark, Highlight } from '@yoopta/marks';
import { html as htmlExport } from '@yoopta/exports';
import { applyTheme } from '@yoopta/themes-shadcn';
import {
  FloatingToolbar,
  SlashCommandMenu,
  FloatingBlockActions,
  BlockOptions
} from '@yoopta/ui';
import {
  Bold as BoldIcon,
  Italic as ItalicIcon,
  Underline as UnderlineIcon,
  Strikethrough as StrikeIcon,
  Code as CodeIcon,
  Highlighter,
  Pilcrow,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListTodo,
  Quote,
  Image as ImageIcon,
  Table as TableIcon,
  Minus,
  Undo2,
  Redo2,
  Plus,
  GripVertical,
  Copy,
  Trash2
} from 'lucide-react';

const MARKS = [Bold, Italic, Underline, Strike, CodeMark, Highlight];

function plainTextToHtml(text) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  if (/<[a-z][\s\S]*>/i.test(raw)) return raw;
  return raw
    .split(/\n{2,}|\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
    .join('');
}

function buildPlugins(onUpload) {
  const ConfiguredImage = Image.extend({
    options: {
      maxSizes: { maxWidth: 1200, maxHeight: 900 },
      upload: async (file) => {
        if (typeof onUpload === 'function') {
          const uploaded = await onUpload(file);
          return {
            id: uploaded?.id || 'img-' + Date.now(),
            src: uploaded?.url || uploaded?.src || '',
            alt: uploaded?.alt || file?.name || 'Article image',
            sizes: {
              width: uploaded?.width || 800,
              height: uploaded?.height || 450
            }
          };
        }
        throw new Error('Image upload handler is not configured');
      }
    }
  });

  return applyTheme([
    Paragraph,
    HeadingOne,
    HeadingTwo,
    HeadingThree,
    BulletedList,
    NumberedList,
    TodoList,
    Blockquote,
    Callout,
    Code,
    Divider,
    Link,
    ConfiguredImage,
    Table,
    Accordion,
    Embed
  ]);
}

function DocumentToolbar({ editor }) {
  const [activeBlock, setActiveBlock] = useState('Paragraph');
  const [activeMarks, setActiveMarks] = useState({});

  useEffect(() => {
    const refresh = () => {
      const block = editor.getBlock ? editor.getBlock({ at: editor.path?.current }) : null;
      setActiveBlock(block?.type || 'Paragraph');
      const next = {};
      MARKS.forEach((mark) => {
        try { next[mark.type] = Boolean(editor.formats?.[mark.type]?.isActive?.()); } catch { next[mark.type] = false; }
      });
      setActiveMarks(next);
    };
    refresh();
    editor.on('change', refresh);
    editor.on('path-change', refresh);
    return () => {
      editor.off('change', refresh);
      editor.off('path-change', refresh);
    };
  }, [editor]);

  const toggleMark = (type) => {
    try { editor.formats?.[type]?.toggle?.(); } catch { /* ignore */ }
  };
  const setBlock = (type) => {
    try { editor.toggleBlock(type, { preserveContent: true, focus: true }); } catch { /* ignore */ }
  };
  const insert = (type) => {
    try { editor.insertBlock(type, { focus: true }); } catch { /* ignore */ }
  };

  const ToolButton = ({ label, active, onClick, children }) => (
    <button
      type="button"
      className={`bc-doc-tool${active ? ' active' : ''}`}
      title={label}
      aria-label={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );

  return (
    <div className="bc-doc-toolbar" role="toolbar" aria-label="Document formatting">
      <div className="bc-doc-toolgroup">
        <ToolButton label="Undo" onClick={() => editor.undo?.()}><Undo2 size={15} /></ToolButton>
        <ToolButton label="Redo" onClick={() => editor.redo?.()}><Redo2 size={15} /></ToolButton>
      </div>
      <div className="bc-doc-toolgroup">
        <ToolButton label="Paragraph" active={activeBlock === 'Paragraph'} onClick={() => setBlock('Paragraph')}><Pilcrow size={15} /></ToolButton>
        <ToolButton label="Heading 1" active={activeBlock === 'HeadingOne'} onClick={() => setBlock('HeadingOne')}><Heading1 size={15} /></ToolButton>
        <ToolButton label="Heading 2" active={activeBlock === 'HeadingTwo'} onClick={() => setBlock('HeadingTwo')}><Heading2 size={15} /></ToolButton>
        <ToolButton label="Heading 3" active={activeBlock === 'HeadingThree'} onClick={() => setBlock('HeadingThree')}><Heading3 size={15} /></ToolButton>
      </div>
      <div className="bc-doc-toolgroup">
        <ToolButton label="Bold" active={activeMarks.bold} onClick={() => toggleMark('bold')}><BoldIcon size={15} /></ToolButton>
        <ToolButton label="Italic" active={activeMarks.italic} onClick={() => toggleMark('italic')}><ItalicIcon size={15} /></ToolButton>
        <ToolButton label="Underline" active={activeMarks.underline} onClick={() => toggleMark('underline')}><UnderlineIcon size={15} /></ToolButton>
        <ToolButton label="Strikethrough" active={activeMarks.strike} onClick={() => toggleMark('strike')}><StrikeIcon size={15} /></ToolButton>
        <ToolButton label="Inline code" active={activeMarks.code} onClick={() => toggleMark('code')}><CodeIcon size={15} /></ToolButton>
        <ToolButton label="Highlight" active={activeMarks.highlight} onClick={() => toggleMark('highlight')}><Highlighter size={15} /></ToolButton>
      </div>
      <div className="bc-doc-toolgroup">
        <ToolButton label="Bulleted list" active={activeBlock === 'BulletedList'} onClick={() => setBlock('BulletedList')}><List size={15} /></ToolButton>
        <ToolButton label="Numbered list" active={activeBlock === 'NumberedList'} onClick={() => setBlock('NumberedList')}><ListOrdered size={15} /></ToolButton>
        <ToolButton label="Checklist" active={activeBlock === 'TodoList'} onClick={() => setBlock('TodoList')}><ListTodo size={15} /></ToolButton>
        <ToolButton label="Blockquote" active={activeBlock === 'Blockquote'} onClick={() => setBlock('Blockquote')}><Quote size={15} /></ToolButton>
      </div>
      <div className="bc-doc-toolgroup">
        <ToolButton label="Insert image" onClick={() => insert('Image')}><ImageIcon size={15} /></ToolButton>
        <ToolButton label="Insert table" onClick={() => insert('Table')}><TableIcon size={15} /></ToolButton>
        <ToolButton label="Insert divider" onClick={() => insert('Divider')}><Minus size={15} /></ToolButton>
      </div>
    </div>
  );
}

function EditorFloatingToolbar() {
  const editor = useYooptaEditor();

  const toggleMark = (markType) => {
    editor.formats?.[markType]?.toggle?.();
  };

  const isMarkActive = (markType) => Boolean(editor.formats?.[markType]?.isActive?.());

  return (
    <FloatingToolbar>
      <FloatingToolbar.Content>
        <FloatingToolbar.Group>
          <FloatingToolbar.Button
            type="button"
            active={isMarkActive('bold')}
            onClick={() => toggleMark('bold')}
            title="Bold"
          >
            <BoldIcon size={14} />
          </FloatingToolbar.Button>
          <FloatingToolbar.Button
            type="button"
            active={isMarkActive('italic')}
            onClick={() => toggleMark('italic')}
            title="Italic"
          >
            <ItalicIcon size={14} />
          </FloatingToolbar.Button>
          <FloatingToolbar.Button
            type="button"
            active={isMarkActive('underline')}
            onClick={() => toggleMark('underline')}
            title="Underline"
          >
            <UnderlineIcon size={14} />
          </FloatingToolbar.Button>
          <FloatingToolbar.Button
            type="button"
            active={isMarkActive('strike')}
            onClick={() => toggleMark('strike')}
            title="Strikethrough"
          >
            <StrikeIcon size={14} />
          </FloatingToolbar.Button>
          <FloatingToolbar.Button
            type="button"
            active={isMarkActive('code')}
            onClick={() => toggleMark('code')}
            title="Inline code"
          >
            <CodeIcon size={14} />
          </FloatingToolbar.Button>
        </FloatingToolbar.Group>
      </FloatingToolbar.Content>
    </FloatingToolbar>
  );
}

function EditorSlashMenu() {
  return (
    <SlashCommandMenu>
      {(props) => (
        <SlashCommandMenu.Content>
          <SlashCommandMenu.Input placeholder="Search blocks..." />
          <SlashCommandMenu.List>
            <SlashCommandMenu.Empty>No matching blocks</SlashCommandMenu.Empty>
            <SlashCommandMenu.Group heading="Blocks">
              {props.items.map((item) => (
                <SlashCommandMenu.Item
                  key={item.id}
                  value={item.id}
                  title={item.title}
                  description={item.description}
                />
              ))}
            </SlashCommandMenu.Group>
          </SlashCommandMenu.List>
          <SlashCommandMenu.Footer showHints />
        </SlashCommandMenu.Content>
      )}
    </SlashCommandMenu>
  );
}

function EditorBlockActions() {
  const editor = useYooptaEditor();
  const [optionsOpen, setOptionsOpen] = useState(false);

  return (
    <FloatingBlockActions frozen={optionsOpen}>
      {({ blockId, blockData }) => (
        <>
          <FloatingBlockActions.Button
            type="button"
            title="Insert block below"
            onClick={() => {
              if (!blockId) return;
              const nextOrder = typeof blockData?.meta?.order === 'number' ? blockData.meta.order + 1 : undefined;
              editor.insertBlock('Paragraph', { at: nextOrder, focus: true });
            }}
          >
            <Plus size={15} />
          </FloatingBlockActions.Button>

          <BlockOptions open={optionsOpen} onOpenChange={setOptionsOpen}>
            <BlockOptions.Trigger asChild>
              <FloatingBlockActions.Button type="button" title="Block options">
                <GripVertical size={15} />
              </FloatingBlockActions.Button>
            </BlockOptions.Trigger>
            <BlockOptions.Content>
              <BlockOptions.Group>
                <BlockOptions.Item
                  onSelect={() => {
                    if (blockId) editor.duplicateBlock({ blockId });
                    setOptionsOpen(false);
                  }}
                >
                  <Copy size={14} />
                  <span>Duplicate</span>
                </BlockOptions.Item>
                <BlockOptions.Item
                  variant="destructive"
                  onSelect={() => {
                    if (blockId) editor.deleteBlock({ blockId });
                    setOptionsOpen(false);
                  }}
                >
                  <Trash2 size={14} />
                  <span>Delete</span>
                </BlockOptions.Item>
              </BlockOptions.Group>
            </BlockOptions.Content>
          </BlockOptions>
        </>
      )}
    </FloatingBlockActions>
  );
}

export const BlogYooptaEditor = React.forwardRef(function BlogYooptaEditor(
  { contentJson = null, contentHtml = '', onUpload = null, onChange = null, placeholder = "Write your article... Type '/' for blocks" },
  ref
) {
  const plugins = useMemo(() => buildPlugins(onUpload), [onUpload]);
  const editor = useMemo(() => createYooptaEditor({ plugins, marks: MARKS }), [plugins]);
  const latestValueRef = useRef({});
  const hydratedRef = useRef(false);
  const [wordCount, setWordCount] = useState(0);

  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    try {
      if (contentJson && typeof contentJson === 'object' && Object.keys(contentJson).length > 0) {
        editor.setEditorValue(contentJson);
        latestValueRef.current = contentJson;
      } else if (contentHtml && String(contentHtml).trim()) {
        const normalizedHtml = plainTextToHtml(contentHtml);
        const deserialized = htmlExport.deserialize(editor, normalizedHtml);
        if (deserialized && Object.keys(deserialized).length > 0) {
          editor.setEditorValue(deserialized);
          latestValueRef.current = deserialized;
        } else {
          const block = buildBlockData({ type: 'Paragraph' });
          editor.setEditorValue({ [block.id]: block });
          latestValueRef.current = { [block.id]: block };
        }
      } else {
        const block = buildBlockData({ type: 'Paragraph' });
        editor.setEditorValue({ [block.id]: block });
        latestValueRef.current = { [block.id]: block };
      }
    } catch (err) {
      console.warn('[bcYooptaEditor] Failed to hydrate initial content:', err);
    }
  }, [editor, contentJson, contentHtml]);

  useImperativeHandle(
    ref,
    () => ({
      getValue() {
        const currentJson = editor.getEditorValue ? editor.getEditorValue() : latestValueRef.current;
        let serializedHtml = '';
        try {
          serializedHtml = editor.getHTML ? editor.getHTML(currentJson || {}) : htmlExport.serialize(editor, currentJson || {});
        } catch (err) {
          console.warn('[bcYooptaEditor] HTML serialization error:', err);
        }
        try {
          const parsed = new DOMParser().parseFromString(serializedHtml, 'text/html');
          const clipboard = parsed.getElementById('yoopta-clipboard');
          if (clipboard) serializedHtml = clipboard.innerHTML;
        } catch {
          // keep the serialized output if the wrapper cannot be unwrapped
        }
        return {
          contentJson: currentJson || {},
          contentHtml: serializedHtml
        };
      }
    }),
    [editor]
  );

  return (
    <div className="bc-doc-shell">
      <DocumentToolbar editor={editor} />
      <div className="bc-doc-scroll">
        <div className="bc-doc-page">
          <YooptaEditor
            editor={editor}
            placeholder={placeholder}
            onChange={(value) => {
              latestValueRef.current = value;
              try {
                const plain = editor.getPlainText ? editor.getPlainText(value) : '';
                setWordCount(String(plain || '').trim().split(/\s+/).filter(Boolean).length);
              } catch {
                // ignore word count failures
              }
              if (typeof onChange === 'function') {
                onChange(value);
              }
            }}
          >
            <EditorFloatingToolbar />
            <EditorSlashMenu />
            <EditorBlockActions />
          </YooptaEditor>
        </div>
      </div>
      <div className="bc-doc-footer">
        <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
        <span>Type <code>/</code> for blocks · Select text for formatting</span>
      </div>
    </div>
  );
});
