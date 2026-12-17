'use client';
import * as React from 'react';
import { useForcedRerendering } from '@base-ui/utils/useForcedRerendering';
import { platform } from '@base-ui/utils/platform';
import { useRefWithInit } from '@base-ui/utils/useRefWithInit';
import { useStableCallback } from '@base-ui/utils/useStableCallback';
import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect';
import { contains } from '@base-ui/utils/shadowDom';
import type { BaseUIComponentProps, BaseUIEvent, HTMLProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { makeEventPreventable } from '../../merge-props';
import { useDirection } from '../../internals/direction-context';
import { TYPEAHEAD_RESET_MS } from '../../internals/constants';
import { CompositeList } from '../../internals/composite/list/CompositeList';
import { isStationaryWebKitPointer } from '../../utils/popups/event';
import { useTypeahead } from '../../utils/popups/interactions/useTypeahead';
import { isEventFromCurrentTarget } from '../../utils/popups/element';
import { resolveListKeyCommand } from '../utils/listKeyCommand';
import { getSelectedValueSet } from '../utils/listSelection';
import { RenderedItems } from '../utils/renderedItems';
import type { RenderedItem } from '../utils/renderedItems';
import { useHighlightChangeNotifier } from '../utils/useHighlightChangeNotifier';
import { useDispatch, useRequiredContext } from '../../internals/context';
import { ListboxRootContext } from '../root/ListboxRootContext';
import { ItemStateContext, ItemDispatchContext } from './ListboxListContext';
import type { ItemAction } from './ListboxListContext';
import { useListboxNavigation } from './useListboxNavigation';

const KEYS_THAT_KEEP_HOVER = new Set(['Shift', 'Control', 'Meta', 'Alt', 'AltGraph', 'Tab']);
const KEYS_THAT_KEEP_TYPING = new Set(['Shift', 'CapsLock', 'AltGraph', 'Dead']);

/**
 * A container for the listbox items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export const ListboxList = React.forwardRef(function ListboxList(
  componentProps: ListboxList.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const { className, render, style, children, ...elementProps } = componentProps;

  const { id, labelId, orientation, disabled, multiple, listRef, highlightItemOnHover, value } =
    useRequiredContext(ListboxRootContext);
  const direction = useDirection();
  const elementsRef = React.useRef<Array<HTMLElement | null>>([]);
  const items = useRefWithInit(() => new RenderedItems()).current;
  const pointerPressed = React.useRef(false);
  const navigation = useListboxNavigation({ items, elementsRef, pointerPressed });
  const { focus, clearHover, highlightedIndex } = navigation;
  const { activeIndex } = navigation.state;
  const matchedItemRef = React.useRef<HTMLElement | null>(null);

  // Typeahead, like Select and Menu: keys typed in quick succession build one search, which resets
  // after a pause, and typing the same letter again cycles through the items that start with it.
  const { onKeyDown: handleTypeahead, endSession } = useTypeahead({
    getLabel: (index) => items.getLabel(index, elementsRef.current[index]),
    getCount: () => items.size,
    elementsRef,
    getActiveIndex: () => activeIndex,
    resetMs: TYPEAHEAD_RESET_MS,
    onMatch(index, event) {
      event.preventDefault();
      matchedItemRef.current = elementsRef.current[index];
      const details = navigation.moveTo(index, event.nativeEvent);
      matchedItemRef.current = null;
      if (!details?.isPropagationAllowed) {
        event.stopPropagation();
      }
    },
  });

  // DOM focus can remain on an item while the list is disabled. Discard only the hover.
  useIsoLayoutEffect(() => {
    if (disabled) {
      clearHover();
      endSession();
    }
  }, [disabled, clearHover, endSession]);

  const state: ListboxListState = {
    disabled,
    orientation,
  };

  const defaultProps: HTMLProps = {
    id: id ? `${id}-list` : undefined,
    role: 'listbox',
    'aria-labelledby': labelId,
    'aria-multiselectable': multiple ? true : undefined,
    'aria-disabled': disabled || undefined,
    'aria-orientation': orientation,
    // Takes focus from a label press or a press between items, to pass it on to an item.
    tabIndex: disabled ? undefined : -1,
    onFocus(event) {
      if (event.target === event.currentTarget) {
        focus.listFocused(pointerPressed.current);
      }
      // Focus that moves to another item ends the search, even when it comes back to the match.
      if (event.target !== matchedItemRef.current && isEventFromCurrentTarget(event)) {
        endSession();
      }
    },
    onBlur(event) {
      if (!isEventFromCurrentTarget(event) || contains(event.currentTarget, event.relatedTarget)) {
        return;
      }
      pointerPressed.current = false;
      endSession();
      navigation.leaveList(event);
    },
    onMouseMove(event) {
      if (
        !highlightItemOnHover ||
        disabled ||
        // The list scrolled under a resting pointer, such as during keyboard navigation.
        isStationaryWebKitPointer(event) ||
        !isEventFromCurrentTarget(event)
      ) {
        return;
      }
      navigation.hoverNoItem(event.nativeEvent);
    },
    onMouseLeave(event) {
      if (!highlightItemOnHover || disabled || !isEventFromCurrentTarget(event)) {
        return;
      }
      // The highlight follows the pointer, so it doesn't stay behind on the focused item.
      navigation.hoverNoItem(event.nativeEvent);
    },
    onClick(event) {
      // A click in the list ends the search, so the next key starts a new one and Space presses
      // the focused item.
      if (isEventFromCurrentTarget(event)) {
        endSession();
      }
    },
    onPointerDown(event) {
      if (isEventFromCurrentTarget(event)) {
        pointerPressed.current = true;
      }
    },
    onPointerUp(event) {
      if (isEventFromCurrentTarget(event)) {
        pointerPressed.current = false;
      }
    },
    onPointerCancel(event) {
      if (isEventFromCurrentTarget(event)) {
        pointerPressed.current = false;
      }
    },
  };

  function handleKeyDown(event: React.KeyboardEvent) {
    if (disabled || !isEventFromCurrentTarget(event)) {
      return;
    }

    pointerPressed.current = false;

    // A handler passed to an item or the list can call `preventBaseUIHandler()` to use a key
    // for something else. An item's own button does the same for Enter and Space.
    const prevented = (event as BaseUIEvent<React.KeyboardEvent>).baseUIHandlerPrevented === true;

    const isCharacterKey =
      event.key.length === 1 &&
      event.key !== ' ' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey;

    // Space always presses the focused item, even during a multi-word search.
    // Non-typing keys (commands, Escape, Enter on a disabled item, modified keys) also end the
    // search so the next typed letter starts a fresh one.
    if (prevented || (!isCharacterKey && !KEYS_THAT_KEEP_TYPING.has(event.key))) {
      endSession();
    } else if (isCharacterKey) {
      handleTypeahead(event);
    }

    const command = resolveListKeyCommand(event, {
      orientation,
      rtl: direction === 'rtl',
      currentIndex: activeIndex,
      count: items.size,
      multiple,
      mac: platform.os.mac,
    });
    if (command && !prevented) {
      event.preventDefault();
      navigation.runKeyCommand(command, event.nativeEvent);
    }

    finishKeyDown(event.nativeEvent);
  }

  function finishKeyDown(event: KeyboardEvent) {
    // The keyboard takes over from the pointer, so the highlight returns to the focused item
    // until the pointer moves again. A modifier held for a click leaves the highlight under the
    // pointer, and so does Tab, which moves focus out of the list.
    if (!KEYS_THAT_KEEP_HOVER.has(event.key)) {
      clearHover(event);
    }
  }

  // Keep the tab stop on an item that exists when the selection or rendered items change.
  const itemsDirty = React.useRef(false);
  const requestItemSync = useForcedRerendering();
  const syncItems = useStableCallback((map?: Map<Element, RenderedItem & { index: number }>) => {
    if (map) {
      items.replaceAll(map.values());
    }
    if (process.env.NODE_ENV !== 'production' && (map || itemsDirty.current)) {
      items.reportDuplicates();
    }
    itemsDirty.current = false;
    focus.itemsChanged((element) => map?.get(element)?.index);
  });
  useIsoLayoutEffect(() => {
    syncItems();
  }, [syncItems, value]);
  useIsoLayoutEffect(() => {
    if (itemsDirty.current) {
      syncItems();
    }
  });
  useHighlightChangeNotifier({ items, elementsRef, navigation });

  const dispatch = useDispatch<ItemAction>((action) => {
    switch (action.type) {
      case 'mount':
        focus.itemMounted(action.element, action.value);
        break;
      case 'unmount':
        focus.itemUnmounting(action.element, action.value);
        break;
      case 'metadata':
        items.set(action.index, action.item);
        if (action.affectsTabStop && !itemsDirty.current) {
          itemsDirty.current = true;
          requestItemSync();
        }
        break;
      case 'preventedKeyDown':
        pointerPressed.current = false;
        endSession();
        finishKeyDown(action.event);
        break;
      default:
        navigation.handleItemAction(action);
    }
  });

  const itemState = React.useMemo(
    () => ({
      activeIndex,
      highlightedIndex,
      selectedValues: getSelectedValueSet(value),
      disabled,
      multiple,
    }),
    [activeIndex, highlightedIndex, value, disabled, multiple],
  );

  const element = useRenderElement('div', componentProps, {
    ref: [forwardedRef, listRef],
    state,
    props: [
      defaultProps,
      { children },
      elementProps,
      (otherProps) => ({
        ...otherProps,
        onKeyDown(event: BaseUIEvent<React.KeyboardEvent<HTMLDivElement>>) {
          makeEventPreventable(event);
          otherProps.onKeyDown?.(event);
          handleKeyDown(event);
        },
      }),
    ],
  });

  return (
    <ItemDispatchContext.Provider value={dispatch}>
      <ItemStateContext.Provider value={itemState}>
        <CompositeList elementsRef={elementsRef} onMapChange={syncItems}>
          {element}
        </CompositeList>
      </ItemStateContext.Provider>
    </ItemDispatchContext.Provider>
  );
});

export interface ListboxListState {
  /**
   * Whether the listbox is disabled.
   */
  disabled: boolean;
  /**
   * The orientation of the listbox.
   */
  orientation: 'vertical' | 'horizontal';
}

export interface ListboxListProps extends BaseUIComponentProps<'div', ListboxListState> {}

export namespace ListboxList {
  export type Props = ListboxListProps;
  export type State = ListboxListState;
}
