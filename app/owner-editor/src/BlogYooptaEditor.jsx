import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import YooptaEditor, { createYooptaEditor, useYooptaEditor } from '@yoopta/editor';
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

const QUICK_BLOCKS = [
  { type: 'HeadingTwo', label: 'H2' },
  { type: 'HeadingThree', label: 'H3' },
  { type: 'BulletedList', label: '• List' },
  { type: 'NumberedList', label: '1. List' },
  { type: 'Blockquote', label: 'Quote' },
  { type: 'Callout', label: 'Callout' },
  { type: 'Code', label: 'Code' },
  { type: 'Image', label: 'Image' },
  { type: 'Table', label: 'Table' },
  { type: 'Accordion', label: 'Accordion' },
  { type: 'Embed', label: 'Embed' },
  { type: 'Divider', label: 'Divider' }
];

export const BlogYooptaEditor = React.forwardRef(function BlogYooptaEditor(
  { contentJson = null, contentHtml = '', onUpload = null, onChange = null, placeholder = "Write your article... Type '/' for blocks" },
  ref
) {
  const plugins = useMemo(() => buildPlugins(onUpload), [onUpload]);
  const editor = useMemo(() => createYooptaEditor({ plugins, marks: MARKS }), [plugins]);
  const latestValueRef = useRef({});
  const hydratedRef = useRef(false);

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
        }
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
          serializedHtml = htmlExport.serialize(editor, currentJson || {});
        } catch (err) {
          console.warn('[bcYooptaEditor] HTML serialization error:', err);
        }
        return {
          contentJson: currentJson || {},
          contentHtml: serializedHtml
        };
      }
    }),
    [editor]
  );

  const handleQuickInsert = (blockType) => {
    try {
      const current = editor.getEditorValue ? editor.getEditorValue() : {};
      const nextOrder = Object.keys(current || {}).length;
      editor.insertBlock(blockType, { at: nextOrder, focus: true });
    } catch (err) {
      console.warn('[bcYooptaEditor] Quick insert failed:', blockType, err);
    }
  };

  return (
    <div className="bc-yoopta-shell">
      <div className="bc-yoopta-header">
        <div className="bc-yoopta-quickbar">
          {QUICK_BLOCKS.map((item) => (
            <button
              key={item.type}
              type="button"
              className="bc-yoopta-quickbtn"
              onClick={() => handleQuickInsert(item.type)}
            >
              + {item.label}
            </button>
          ))}
        </div>
        <span className="bc-yoopta-hint">Tip: Type <code>/</code> for commands</span>
      </div>
      <div className="bc-yoopta-canvas">
        <YooptaEditor
          editor={editor}
          placeholder={placeholder}
          onChange={(value) => {
            latestValueRef.current = value;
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
  );
});
