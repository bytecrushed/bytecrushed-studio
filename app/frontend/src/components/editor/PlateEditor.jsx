'use client';

import * as React from 'react';
import { Plate, usePlateEditor } from 'platejs/react';

import { PlateToolbar } from '@/components/editor/PlateToolbar';
import { EditorKit } from '@/components/editor/plugins/editor-kit';
import { serializePlateValue } from '@/components/editor/serializePlateValue';
import { Editor, EditorContainer } from '@/components/ui/editor';
import { cn } from '@/lib/utils';

function plainTextToHtml(text) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  if (/<[a-z][\s\S]*>/i.test(raw)) return raw;

  return raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map(
      (line) =>
        `<p>${line
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')}</p>`
    )
    .join('');
}

/**
 * Plate editor wired to the shadcn/Plate components in components/ui.
 *
 * `value` is a Plate (Slate) value: an array of block elements. `html` is used
 * as a fallback for older articles whose content was stored as HTML.
 */
export const PlateEditor = React.forwardRef(function PlateEditor(
  {
    value,
    html = '',
    onChange,
    placeholder = 'Start writing…',
    className,
    containerClassName,
    readOnly = false
  },
  ref
) {
  const editor = usePlateEditor({
    plugins: EditorKit,
    value: Array.isArray(value) && value.length > 0 ? value : undefined
  });
  const hydratedRef = React.useRef(false);
  const readyRef = React.useRef(false);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      readyRef.current = true;
    }, 50);

    return () => clearTimeout(timer);
  }, []);

  React.useImperativeHandle(
    ref,
    () => ({
      getValue() {
        return {
          contentJson: editor.children,
          contentHtml: serializePlateValue(editor.children)
        };
      }
    }),
    [editor]
  );

  React.useEffect(() => {
    if (!html || hydratedRef.current) return;
    hydratedRef.current = true;

    try {
      const source = plainTextToHtml(html);
      if (!source) return;

      const nextValue = editor.api.html.deserialize({ element: source });
      if (Array.isArray(nextValue) && nextValue.length > 0) {
        editor.tf.setValue(nextValue);
      }
    } catch (err) {
      console.warn('[bcPlateEditor] Failed to hydrate HTML content:', err);
    }
  }, [editor, html]);

  return (
    <Plate
      editor={editor}
      readOnly={readOnly}
      onChange={({ value: nextValue }) => {
        if (readyRef.current) onChange?.(nextValue);
      }}
    >
      <div
        className={cn(
          'flex min-h-[60vh] flex-col overflow-hidden rounded-lg border border-border bg-background',
          containerClassName
        )}
      >
        <PlateToolbar />
        <EditorContainer className="min-h-0 flex-1 overflow-y-auto">
          <Editor
            variant="default"
            placeholder={placeholder}
            className={cn('min-h-[52vh] px-6 pb-24 sm:px-10', className)}
          />
        </EditorContainer>
      </div>
    </Plate>
  );
});
