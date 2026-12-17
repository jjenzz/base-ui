'use client';
import * as React from 'react';
import { platform } from '@base-ui/utils/platform';
import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect';
import { useRefWithInit } from '@base-ui/utils/useRefWithInit';
import type {
  BaseUIComponentProps,
  BaseUIEvent,
  HTMLProps,
  NonNativeButtonProps,
} from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { useButton } from '../../internals/use-button';
import { useCompositeListItem } from '../../internals/composite/list/useCompositeListItem';
import { isStationaryWebKitPointer, isVirtualPointerEvent } from '../../utils/popups/event';
import { isEventFromCurrentTarget } from '../../utils/popups/element';
import { isMacToggleKey } from '../utils/listKeyCommand';
import type { RenderedItem } from '../utils/renderedItems';
import { ListboxItemContext } from './ListboxItemContext';
import { useRequiredContext } from '../../internals/context';
import { ItemStateContext, ItemDispatchContext } from '../list/ListboxListContext';

/**
 * An individual option in the listbox.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export const ListboxItem = React.memo(
  React.forwardRef(function ListboxItem(
    componentProps: ListboxItem.Props,
    forwardedRef: React.ForwardedRef<HTMLElement>,
  ) {
    const metadata = useRefWithInit(() => ({
      value: componentProps.value,
      disabled: componentProps.disabled ?? false,
      label: componentProps.label,
    })).current;
    const listItem = useCompositeListItem({ guess: true, metadata });
    return (
      <ListboxItemSubscriber
        componentProps={componentProps}
        forwardedRef={forwardedRef}
        metadata={metadata}
        listItem={listItem}
      />
    );
  }),
);

interface SubscriberProps {
  componentProps: ListboxItem.Props;
  forwardedRef: React.ForwardedRef<HTMLElement>;
  metadata: RenderedItem;
  listItem: ReturnType<typeof useCompositeListItem>;
}

// Shared state changes reach every subscriber. Reuse the view, including its effects and
// handlers, when the change didn't affect this item.
function ListboxItemSubscriber(props: SubscriberProps) {
  const state = useRequiredContext(ItemStateContext);
  const { index } = props.listItem;
  const { disabled, multiple } = state;
  const active = state.activeIndex === index;
  const highlighted = state.highlightedIndex === index;
  const selected = state.selectedValues.has(props.componentProps.value);
  return React.useMemo(
    () => (
      <ListboxItemView
        {...props}
        active={active}
        highlighted={highlighted}
        selected={selected}
        rootDisabled={disabled}
        multiple={multiple}
      />
    ),
    [props, active, highlighted, selected, disabled, multiple],
  );
}

function ListboxItemView(
  props: SubscriberProps & {
    active: boolean;
    highlighted: boolean;
    selected: boolean;
    rootDisabled: boolean;
    multiple: boolean | 'opt-in';
  },
) {
  const {
    componentProps,
    forwardedRef,
    metadata,
    listItem,
    active,
    highlighted,
    selected,
    rootDisabled,
    multiple,
  } = props;
  const dispatch = useRequiredContext(ItemDispatchContext);
  const {
    render,
    className,
    style,
    value: itemValue,
    label,
    disabled: disabledProp,
    nativeButton = false,
    ...elementProps
  } = componentProps;

  const ownDisabled = disabledProp ?? false;

  const index = listItem.index;
  const hasRegistered = index !== -1;
  const disabled = rootDisabled || ownDisabled;

  const itemRef = React.useRef<HTMLDivElement | null>(null);
  useIsoLayoutEffect(() => {
    const affectsTabStop =
      !Object.is(metadata.value, itemValue) || metadata.disabled !== ownDisabled;
    if (!affectsTabStop && metadata.label === label) {
      return;
    }
    metadata.value = itemValue;
    metadata.disabled = ownDisabled;
    metadata.label = label;
    if (hasRegistered) {
      dispatch({ type: 'metadata', index, item: metadata, affectsTabStop });
    }
  }, [hasRegistered, index, itemValue, ownDisabled, label, metadata, dispatch]);

  // The list holds focus for an item that stopped rendering. When this is that item, rendered
  // again, it takes focus back.
  useIsoLayoutEffect(() => {
    if (hasRegistered) {
      dispatch({ type: 'mount', element: itemRef.current, value: itemValue });
    }
  }, [hasRegistered, index, itemValue, dispatch]);

  // The list takes focus in place of a focused item that stops rendering, so focus stays in
  // the list, and gives it back once the item renders again, or to another item when it's gone.
  useIsoLayoutEffect(() => {
    const element = itemRef.current;
    return () => {
      // The item's value when it stops rendering, not when the effect ran.
      dispatch({ type: 'unmount', element, value: metadata.value });
    };
  }, [metadata, dispatch]);

  const state: ListboxItemState = {
    disabled,
    selected,
    highlighted,
  };

  // Mobile screen readers can dispatch a mouse-like press followed by a zero-detail click.
  const touchPressRef = React.useRef<'touch' | 'virtual' | null>(null);
  // Whether the key being held is a repeat of Space or Enter.
  const repeatedPressRef = React.useRef(false);

  const { getButtonProps, buttonRef } = useButton({
    disabled,
    focusableWhenDisabled: true,
    disabledKeys: 'activation',
    native: nativeButton,
    composite: true,
  });

  function handleItemKeyDown(event: BaseUIEvent<React.KeyboardEvent>) {
    // The item's button doesn't press it on Option+Space, so it's handled here.
    if (isMacToggleKey(event, { multiple, mac: platform.os.mac })) {
      event.preventDefault();
      event.preventBaseUIHandler();
      // Holding the key presses the item once, not on every repeat.
      if (!event.repeat) {
        dispatch({
          type: 'press',
          index,
          modifiers: { shiftKey: event.shiftKey, ctrlKey: true },
          event: event.nativeEvent,
        });
      }
    }
  }

  const defaultProps: HTMLProps = {
    role: 'option',
    'aria-selected': selected,
    tabIndex: active && !rootDisabled ? 0 : -1,
    onFocus(event) {
      // Track DOM focus even while disabled, so the tab stop is correct on re-enable.
      if (isEventFromCurrentTarget(event)) {
        dispatch({ type: 'focus', index, value: itemValue, event: event.nativeEvent });
      }
    },
    onBlur(event) {
      if (!isEventFromCurrentTarget(event)) {
        return;
      }
      // The key's release goes to whatever has focus next, so the repeat ends here.
      repeatedPressRef.current = false;
      dispatch({ type: 'blur', event });
    },
    onMouseMove(event) {
      if (
        rootDisabled ||
        // The list scrolled under a resting pointer, such as during keyboard navigation.
        isStationaryWebKitPointer(event) ||
        !isEventFromCurrentTarget(event)
      ) {
        return;
      }
      const element = itemRef.current;
      if (element) {
        dispatch({ type: 'hover', index, element, event: event.nativeEvent });
      }
    },
    onKeyDownCapture(event: BaseUIEvent<React.KeyboardEvent>) {
      if (!isEventFromCurrentTarget(event)) {
        return;
      }
      touchPressRef.current = null;
      // Holding Space or Enter presses the item once, not on every repeat of the key.
      repeatedPressRef.current =
        event.repeat && (event.key === ' ' || event.code === 'Space' || event.key === 'Enter');
      // A disabled item's button ignores key presses, so they're handled here.
      if (ownDisabled && !rootDisabled) {
        handleItemKeyDown(event);
      }
    },
    onKeyDown(event: BaseUIEvent<React.KeyboardEvent>) {
      if (isEventFromCurrentTarget(event)) {
        handleItemKeyDown(event);
      }
    },
    onKeyUp(event) {
      if (isEventFromCurrentTarget(event)) {
        repeatedPressRef.current = false;
      }
    },
    onPointerDown(event) {
      if (!isEventFromCurrentTarget(event)) {
        return;
      }
      if ((platform.os.android || platform.os.ios) && isVirtualPointerEvent(event.nativeEvent)) {
        touchPressRef.current = 'virtual';
      } else {
        touchPressRef.current = event.pointerType === 'touch' ? 'touch' : null;
      }
    },
    onPointerCancel(event) {
      if (isEventFromCurrentTarget(event)) {
        touchPressRef.current = null;
      }
    },
    // Handled while capturing, since a disabled item's button ignores presses.
    onMouseDownCapture(event) {
      // A press with a modifier selects items, so it doesn't also select the text between them.
      // Preventing that also keeps the press from moving focus, so the item takes it.
      if (
        !rootDisabled &&
        event.button === 0 &&
        multiple !== false &&
        (event.shiftKey || event.ctrlKey || event.metaKey) &&
        isEventFromCurrentTarget(event)
      ) {
        event.preventDefault();
        itemRef.current?.focus({ preventScroll: true, focusVisible: false });
      }
    },
    onClick(event) {
      if (!isEventFromCurrentTarget(event)) {
        return;
      }
      const touch =
        touchPressRef.current === 'virtual' ||
        (touchPressRef.current === 'touch' && event.detail > 0);
      touchPressRef.current = null;

      if (repeatedPressRef.current) {
        return;
      }

      dispatch({
        type: 'press',
        index,
        modifiers: {
          shiftKey: event.shiftKey,
          ctrlKey: event.ctrlKey || event.metaKey,
          touch,
        },
        event: event.nativeEvent,
      });
    },
  };

  const element = useRenderElement('div', componentProps, {
    ref: [buttonRef, forwardedRef, listItem.ref, itemRef],
    state,
    props: [
      defaultProps,
      elementProps,
      getButtonProps,
      (otherProps) => ({
        ...otherProps,
        onKeyDown(event: BaseUIEvent<React.KeyboardEvent<HTMLDivElement>>) {
          otherProps.onKeyDown?.(event);
          if (!rootDisabled && event.baseUIHandlerPrevented && isEventFromCurrentTarget(event)) {
            dispatch({ type: 'preventedKeyDown', event: event.nativeEvent });
          }
        },
      }),
    ],
  });

  return <ListboxItemContext.Provider value={selected}>{element}</ListboxItemContext.Provider>;
}

export interface ListboxItemState {
  /**
   * Whether the item should ignore user interaction.
   */
  disabled: boolean;
  /**
   * Whether the item is selected.
   */
  selected: boolean;
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean;
}

export interface ListboxItemProps
  extends NonNativeButtonProps, Omit<BaseUIComponentProps<'div', ListboxItemState>, 'id'> {
  children?: React.ReactNode;
  /**
   * A unique value that identifies this listbox item.
   * Keep the value stable across renders. For objects, reuse the same reference or pass a unique ID.
   */
  value: any;
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * Specifies the text label to use when the item is matched during keyboard text navigation.
   *
   * Defaults to the item text content if not provided.
   */
  label?: string | undefined;
}

export namespace ListboxItem {
  export type State = ListboxItemState;
  export type Props = ListboxItemProps;
}
