'use client';
import * as React from 'react';
import type { BaseUIComponentProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { useListboxItemContext } from '../item/ListboxItemContext';

/**
 * A checkbox that toggles the listbox item when clicked, without clearing other selected items.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export const ListboxCheckbox = React.forwardRef(function ListboxCheckbox(
  componentProps: ListboxCheckbox.Props,
  forwardedRef: React.ForwardedRef<HTMLSpanElement>,
) {
  const { render, className, style, ...elementProps } = componentProps;
  const { selected, checkboxRef } = useListboxItemContext();

  const state: ListboxCheckboxState = { selected };

  return useRenderElement('span', componentProps, {
    ref: [forwardedRef, checkboxRef],
    state,
    // The item's `aria-selected` already announces its selection.
    props: [{ 'aria-hidden': true }, elementProps],
  });
});

export interface ListboxCheckboxState {
  /**
   * Whether the item is selected.
   */
  selected: boolean;
}

export interface ListboxCheckboxProps extends BaseUIComponentProps<'span', ListboxCheckboxState> {
  children?: React.ReactNode;
}

export namespace ListboxCheckbox {
  export type State = ListboxCheckboxState;
  export type Props = ListboxCheckboxProps;
}
