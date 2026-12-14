const MARK_TAGS = [
  ['bold', 'strong'],
  ['italic', 'em'],
  ['underline', 'u'],
  ['strikethrough', 's'],
  ['code', 'code'],
  ['highlight', 'mark'],
  ['kbd', 'kbd'],
  ['subscript', 'sub'],
  ['superscript', 'sup']
];

const ORDERED_LIST_TYPES = new Set([
  'decimal',
  'lower-alpha',
  'upper-alpha',
  'lower-roman',
  'upper-roman'
]);

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

function serializeText(node) {
  let html = escapeHtml(node.text);

  if (!html) return '';

  for (const [key, tag] of MARK_TAGS) {
    if (node[key]) html = `<${tag}>${html}</${tag}>`;
  }

  return html;
}

function serializeChildren(children) {
  return (children || []).map(serializeNode).join('');
}

function serializeNode(node) {
  if (!node || typeof node !== 'object') return '';
  if (typeof node.text === 'string') return serializeText(node);

  const children = serializeChildren(node.children);
  const type = node.type || 'p';

  switch (type) {
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
      return `<${type}>${children}</${type}>`;
    case 'blockquote':
      return `<blockquote>${children}</blockquote>`;
    case 'hr':
      return '<hr />';
    case 'a':
      return `<a href="${escapeAttr(node.url || '#')}">${children}</a>`;
    case 'img':
      return `<img src="${escapeAttr(node.url || '')}" alt="${escapeAttr(
        node.alt || ''
      )}" />`;
    case 'code_block':
      return `<pre><code>${children}</code></pre>`;
    case 'p':
    default:
      if (node.listStyleType) {
        const tag = ORDERED_LIST_TYPES.has(node.listStyleType) ? 'ol' : 'ul';
        const indent =
          Number(node.indent) > 0
            ? ` style="margin-left:${Number(node.indent) * 24}px"`
            : '';
        const marker =
          node.listStyleType === 'todo' ? (node.checked ? '☑ ' : '☐ ') : '';

        return `<${tag}${indent}><li>${marker}${children}</li></${tag}>`;
      }

      return `<p>${children}</p>`;
  }
}

export function serializePlateValue(value) {
  if (!Array.isArray(value)) return '';

  const parts = [];
  let index = 0;

  while (index < value.length) {
    const node = value[index];

    if (node?.listStyleType) {
      const tag = ORDERED_LIST_TYPES.has(node.listStyleType) ? 'ol' : 'ul';
      const items = [];

      while (index < value.length && value[index]?.listStyleType) {
        const item = value[index];
        const itemTag = ORDERED_LIST_TYPES.has(item.listStyleType) ? 'ol' : 'ul';
        if (itemTag !== tag) break;

        const children = serializeChildren(item.children);
        const marker =
          item.listStyleType === 'todo' ? (item.checked ? '☑ ' : '☐ ') : '';
        const indent =
          Number(item.indent) > 0
            ? ` style="margin-left:${Number(item.indent) * 24}px"`
            : '';

        items.push(`<li${indent}>${marker}${children}</li>`);
        index += 1;
      }

      parts.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }

    parts.push(serializeNode(node));
    index += 1;
  }

  return parts.join('');
}
