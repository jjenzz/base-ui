'use client';
import * as React from 'react';
import { useRefWithInit } from '@base-ui/utils/useRefWithInit';
import { useStableCallback } from '@base-ui/utils/useStableCallback';
import { activeElement, contains } from '@base-ui/utils/shadowDom';
import { ownerDocument } from '@base-ui/utils/owner';
import { useRequiredContext } from '../../internals/context';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { ListboxRootContext, ListboxRootDispatchContext } from '../root/ListboxRootContext';
import { ListFocus } from '../utils/listFocus';
import { resolveItemReference } from '../utils/itemReference';
import { ListSelection, getSelectedValueSet } from '../utils/listSelection';
import type { RenderedItems } from '../utils/renderedItems';
import type { ListKeyCommand } from '../utils/listKeyCommand';
import type { NavigationAction } from './ListboxListContext';

export interface Navigation {
  activeIndex: number | null;
  itemFocused: boolean;
  hoveredIndex: number | null;
  event?: Event | undefined;
}

// Focus can fire synchronously inside a key or pointer handler. Preserve the originating event
// when that second action targets the same item.
function navigate(prev: Navigation, patch: Partial<Navigation>) {
  const next = { ...prev, event: undefined, ...patch };
  return next.activeIndex === prev.activeIndex &&
    next.itemFocused === prev.itemFocused &&
    next.hoveredIndex === prev.hoveredIndex
    ? prev
    : next;
}

/** Coordinates the list's focus and selection gestures with React's navigation state. */
export function useListboxNavigation(params: {
  items: RenderedItems;
  elementsRef: React.RefObject<Array<HTMLElement | null>>;
  pointerPressed: React.RefObject<boolean>;
}) {
  const { items, elementsRef, pointerPressed } = params;
  const { value, multiple, disabled, highlightItemOnHover, listRef } =
    useRequiredContext(ListboxRootContext);
  const dispatchRoot = useRequiredContext(ListboxRootDispatchContext);
  const [state, update] = React.useReducer(navigate, {
    activeIndex: null,
    itemFocused: false,
    hoveredIndex: null,
  });
  const { activeIndex, itemFocused } = state;
  const hoveredIndex = highlightItemOnHover ? state.hoveredIndex : null;
  const highlightedIndex =
    disabled || hoveredIndex === -1 ? null : (hoveredIndex ?? (itemFocused ? activeIndex : null));

  // The gesture helpers remember focus handoffs and range anchors between events.
  // Give them the committed React inputs only when handling a gesture, never during render.
  const readInputs = useStableCallback(() => ({
    value,
    multiple,
    disabled,
    activeIndex,
    itemFocused,
    listElement: listRef.current,
  }));
  const { focus, selection, source, highlightItem } = useRefWithInit(() => {
    const source = {
      getValueAt: (index: number) => items.valueAt(index),
      indexOfValue: (item: any) => items.indexOf(item),
      getTabStopIndex: () => items.getTabStopIndex(getSelectedValueSet(readInputs().value)),
    };
    const selection = new ListSelection({
      ...source,
      get state() {
        return readInputs();
      },
      getCount: () => items.size,
      isItemDisabled: (index) => readInputs().disabled || items.isDisabled(index),
      commitSelection(values, reason, event) {
        const details = createChangeEventDetails(reason, event);
        dispatchRoot({ type: 'select', values, details });
        return details;
      },
    });

    function highlightItem(index: number, event: Event | undefined, fromListPress = false) {
      if (index !== readInputs().activeIndex) {
        selection.endKeyboardRange();
      }
      // A press on a gap passes focus through the list without hovering an item.
      update({
        activeIndex: index,
        itemFocused: true,
        hoveredIndex: fromListPress ? -1 : null,
        event,
      });
    }

    const focus = new ListFocus({
      ...source,
      get state() {
        // On entry, items can register and receive focus in the same commit, before
        // React has rendered the new tab stop. Resolve it from the current collection.
        const inputs = readInputs();
        return inputs.itemFocused ? inputs : { ...inputs, activeIndex: null };
      },
      context: { elementsRef },
      setActiveIndex(index) {
        // Don't schedule a layout-effect update for a selection that kept its tab stop.
        if (index !== readInputs().activeIndex) {
          update({ activeIndex: index });
        }
      },
      highlightItem,
    });
    return { focus, selection, source, highlightItem };
  }).current;

  const itemMove = React.useRef<MouseEvent | null>(null);
  function handleItemAction(action: NavigationAction) {
    switch (action.type) {
      case 'press':
        if (!disabled && !items.isDisabled(action.index)) {
          selection.press(action.index, action.modifiers, action.event);
        }
        break;
      case 'focus': {
        const resolved = resolveItemReference(source, action);
        const index = focus.getFocusedIndex(resolved === -1 ? action.index : resolved);
        highlightItem(
          index,
          action.event,
          pointerPressed.current && action.event.relatedTarget === listRef.current,
        );
        focus.itemFocused();
        break;
      }
      case 'blur': {
        const next = action.event.relatedTarget;
        if (!contains(listRef.current, next) || (next === listRef.current && !focus.isPending())) {
          update({ itemFocused: false, hoveredIndex: null, event: action.event.nativeEvent });
        }
        break;
      }
      case 'hover': {
        if (!highlightItemOnHover || disabled) {
          return;
        }
        const { element, index, event } = action;
        itemMove.current = event;
        const focused = activeElement(ownerDocument(element));
        if (multiple !== 'opt-in' && contains(listRef.current, focused)) {
          highlightItem(index, event);
          if (focused !== element) {
            element.focus({ preventScroll: true, focusVisible: false });
          }
        } else {
          update({ hoveredIndex: index, event });
        }
        break;
      }
      default:
    }
  }

  function moveTo(index: number, event: KeyboardEvent) {
    if (focus.moveTo(index, event) && multiple === 'opt-in') {
      return selection.moveTo(index, event);
    }
    return undefined;
  }

  function runKeyCommand(command: ListKeyCommand, event: KeyboardEvent) {
    switch (command.type) {
      case 'move':
        if (command.focusOnly) {
          focus.moveTo(command.index, event);
        } else {
          moveTo(command.index, event);
        }
        break;
      case 'extend': {
        const anchor = selection.getRangeAnchor(activeIndex!);
        focus.moveTo(command.index, event);
        selection.extendTo(command.index, anchor, event);
        break;
      }
      case 'selectRange':
        selection.selectRange(command.from, command.to, command.focusIndex, event);
        focus.moveTo(command.focusIndex, event);
        break;
      case 'selectAll':
        selection.selectAll(event);
        break;
      default:
    }
  }

  function leaveList(event: React.FocusEvent) {
    focus.cancel();
    if (event.target === event.currentTarget) {
      update({ itemFocused: false, hoveredIndex: null, event: event.nativeEvent });
    }
    // When the window loses focus, its document keeps the focused element and tab stop.
    if (!contains(event.currentTarget, activeElement(ownerDocument(event.currentTarget)))) {
      update({ activeIndex: source.getTabStopIndex(), event: event.nativeEvent });
    }
  }

  function hoverNoItem(event: MouseEvent) {
    // A move over an item reaches its handler first, before React commits the new highlight.
    if (event !== itemMove.current && highlightedIndex !== null) {
      update({ hoveredIndex: -1, event });
    }
  }

  const clearHover = useStableCallback((event?: Event) => {
    if (state.hoveredIndex !== null) {
      update({ hoveredIndex: null, event });
    }
  });

  return {
    state,
    hoveredIndex,
    highlightedIndex,
    focus,
    handleItemAction,
    moveTo,
    runKeyCommand,
    leaveList,
    hoverNoItem,
    clearHover,
  };
}
