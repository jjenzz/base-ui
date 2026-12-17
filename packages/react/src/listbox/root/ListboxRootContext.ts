'use client';
import * as React from 'react';
import type { ListboxRoot } from './ListboxRoot';

interface RootState {
  id: string | undefined;
  labelId: string | undefined;
  listRef: React.RefObject<HTMLDivElement | null>;
  multiple: boolean | 'opt-in';
  value: any[];
  disabled: boolean;
  orientation: 'horizontal' | 'vertical';
  highlightItemOnHover: boolean;
}

export type RootAction =
  | { type: 'label'; id: React.SetStateAction<string | undefined> }
  | { type: 'select'; values: any[]; details: ListboxRoot.ChangeEventDetails }
  | { type: 'highlight'; index: number; value: any; event: Event | undefined };

export const ListboxRootContext = React.createContext<RootState | undefined>(undefined);
export const ListboxRootDispatchContext = React.createContext<
  React.Dispatch<RootAction> | undefined
>(undefined);

ListboxRootContext.displayName = 'Listbox.Root';
ListboxRootDispatchContext.displayName = 'Listbox.Root';
