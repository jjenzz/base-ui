'use client';
import * as React from 'react';

export interface ListboxItemContextValue {
  /** Whether the item is selected. */
  selected: boolean;
  /** The item's `Listbox.Checkbox`, so the item can tell when a click comes from it. */
  checkboxRef: React.RefObject<HTMLElement | null>;
}

export const ListboxItemContext = React.createContext<ListboxItemContextValue | undefined>(
  undefined,
);

export function useListboxItemContext() {
  const context = React.useContext(ListboxItemContext);
  if (context === undefined) {
    throw new Error(
      'Base UI: ListboxItemContext is missing. ListboxItem parts must be placed within <Listbox.Item>.',
    );
  }
  return context;
}
