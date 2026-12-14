'use client';

import * as React from 'react';
import { getLinkAttributes } from '@platejs/link';
import { PlateElement } from 'platejs/react';
import { cn } from '@/lib/utils';

export function LinkElement(props) {
  return (
    <PlateElement
      {...props}
      as="a"
      className={cn(
        'font-medium text-primary underline decoration-primary underline-offset-4'
      )}
      attributes={{
        ...props.attributes,
        ...getLinkAttributes(props.editor, props.element),
        onMouseOver: (event) => {
          event.stopPropagation();
        }
      }}
    >
      {props.children}
    </PlateElement>
  );
}
