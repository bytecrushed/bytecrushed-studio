import React from 'react';
import { createRoot } from 'react-dom/client';
import { BlogYooptaEditor } from './BlogYooptaEditor.jsx';
import './styles.css';

export function mount(container, options = {}) {
  if (!container) {
    throw new Error('bcYooptaEditor.mount requires a valid DOM container');
  }

  const editorRef = React.createRef();
  const root = createRoot(container);

  root.render(
    <BlogYooptaEditor
      ref={editorRef}
      contentJson={options.contentJson || null}
      contentHtml={options.contentHtml || ''}
      onUpload={options.onUpload || null}
      onChange={options.onChange || null}
      placeholder={options.placeholder}
    />
  );

  return {
    getValue() {
      if (editorRef.current && typeof editorRef.current.getValue === 'function') {
        return editorRef.current.getValue();
      }
      return {
        contentJson: options.contentJson || null,
        contentHtml: options.contentHtml || ''
      };
    },
    unmount() {
      try {
        root.unmount();
      } catch {
        // Ignore unmount race conditions
      }
    }
  };
}

if (typeof window !== 'undefined') {
  window.bcYooptaEditor = { mount };
}
