'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export const Checkbox = React.forwardRef(
  ({ className, checked, onCheckedChange, ...props }, ref) => (
    <input
      ref={ref}
      type="checkbox"
      checked={Boolean(checked)}
      onChange={(event) => onCheckedChange?.(event.target.checked)}
      className={cn(
        'peer size-4 shrink-0 cursor-pointer rounded-sm border border-primary accent-primary',
        className
      )}
      {...props}
    />
  )
);

Checkbox.displayName = 'Checkbox';
