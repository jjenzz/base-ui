'use client';
import * as React from 'react';
import type { PressModifiers } from '../utils/listSelection';
import type { RenderedItem } from '../utils/renderedItems';

interface ItemState {
  activeIndex: number | null;
  highlightedIndex: number | null;
  selectedValues: Set<any>;
  disabled: boolean;
  multiple: boolean | 'opt-in';
}

export type NavigationAction =
  | { type: 'press'; index: number; modifiers: PressModifiers; event: MouseEvent | KeyboardEvent }
  | { type: 'focus'; index: number; value: any; event: FocusEvent }
  | { type: 'blur'; event: React.FocusEvent }
  | { type: 'hover'; index: number; element: HTMLElement; event: MouseEvent };

export type ItemAction =
  | NavigationAction
  | { type: 'mount' | 'unmount'; element: HTMLElement | null; value: any }
  | { type: 'metadata'; index: number; item: RenderedItem; affectsTabStop: boolean }
  | { type: 'preventedKeyDown'; event: KeyboardEvent };

export const ItemStateContext = React.createContext<ItemState | undefined>(undefined);
export const ItemDispatchContext = React.createContext<React.Dispatch<ItemAction> | undefined>(
  undefined,
);

ItemStateContext.displayName = 'Listbox.List';
ItemDispatchContext.displayName = 'Listbox.List';
