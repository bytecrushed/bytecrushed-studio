/**
 * Studio Component System & Editable Content Field Registry
 * Provides a shared contract for shadcn/ui Studio components and
 * developer-controlled editable content field types used by modules.
 */

export const EDITABLE_FIELD_TYPES = {
  text: {
    type: 'text',
    label: 'Single-line Text',
    supportsValidation: ['required', 'minLength', 'maxLength', 'pattern']
  },
  textarea: {
    type: 'textarea',
    label: 'Multi-line Text',
    supportsValidation: ['required', 'minLength', 'maxLength']
  },
  richtext: {
    type: 'richtext',
    label: 'Rich Text / HTML',
    supportsValidation: ['required']
  },
  image: {
    type: 'image',
    label: 'Image URL / Asset',
    supportsValidation: ['required']
  },
  link: {
    type: 'link',
    label: 'Link (Label + URL)',
    supportsValidation: ['required']
  },
  boolean: {
    type: 'boolean',
    label: 'Toggle Switch',
    supportsValidation: []
  },
  number: {
    type: 'number',
    label: 'Number',
    supportsValidation: ['required', 'min', 'max']
  },
  select: {
    type: 'select',
    label: 'Select Option',
    supportsValidation: ['required']
  },
  list: {
    type: 'list',
    label: 'Repeatable Item List',
    supportsReorder: true,
    supportsAddRemove: true
  }
};

export const STUDIO_UI_COMPONENTS = [
  'accordion',
  'badge',
  'button',
  'card',
  'dialog',
  'dropdown-menu',
  'input',
  'label',
  'scroll-area',
  'select',
  'separator',
  'sheet',
  'switch',
  'tabs',
  'textarea',
  'tooltip'
];

export function getComponentSystemMetadata() {
  return {
    uiLibrary: 'shadcn/ui',
    primitives: '@radix-ui/*',
    icons: 'lucide-react',
    components: STUDIO_UI_COMPONENTS,
    editableFieldTypes: EDITABLE_FIELD_TYPES
  };
}
