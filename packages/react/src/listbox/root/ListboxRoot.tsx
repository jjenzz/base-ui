'use client';
import * as React from 'react';
import { useRefWithInit } from '@base-ui/utils/useRefWithInit';
import { useControlled } from '@base-ui/utils/useControlled';
import { EMPTY_ARRAY } from '@base-ui/utils/empty';
import { useDispatch } from '../../internals/context';
import { createGenericEventDetails } from '../../internals/createBaseUIEventDetails';
import type {
  BaseUIChangeEventDetails,
  BaseUIHighlightEventDetails,
} from '../../internals/createBaseUIEventDetails';
import type { REASONS } from '../../internals/reasons';
import { useBaseUiId } from '../../internals/useBaseUiId';
import { getHighlightReason } from '../../utils/getHighlightReason';
import { ListboxRootContext, ListboxRootDispatchContext } from './ListboxRootContext';
import type { RootAction } from './ListboxRootContext';
import { getSelectedValueSet } from '../utils/listSelection';

/**
 * Groups all parts of the listbox.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export function ListboxRoot<Value, Multiple extends boolean | 'opt-in' | undefined = false>(
  props: ListboxRoot.Props<Value, Multiple>,
): React.JSX.Element {
  const {
    value: valueProp,
    defaultValue,
    onValueChange,
    disabled = false,
    multiple: multipleProp = false,
    orientation = 'vertical',
    highlightItemOnHover = true,
    onItemHighlighted,
    children,
  } = props;

  const generatedId = useBaseUiId();
  const [labelId, setLabelId] = React.useState<string>();
  const listRef = React.useRef<HTMLDivElement>(null);
  const multiple = multipleProp !== false;

  // The value of an empty selection. An uncontrolled listbox keeps the one it started with as its
  // default, since the default must not change with `multiple`.
  const initialEmptyValue = useRefWithInit(() => (multiple ? EMPTY_ARRAY : null)).current;

  // `value` keeps the public shape: a single value, or an array when `multiple` is set.
  const [value, setValue] = useControlled<any>({
    controlled: valueProp,
    default: defaultValue ?? initialEmptyValue,
    name: 'Listbox',
    state: 'value',
  });

  // An uncontrolled value changes shape with `multiple`: a single value becomes the only selected
  // one, and the first of the selected values stays selected.
  const [previousMultiple, setPreviousMultiple] = React.useState(multiple);
  if (previousMultiple !== multiple) {
    setPreviousMultiple(multiple);
    if (valueProp === undefined) {
      if (multiple) {
        setValue(value == null ? EMPTY_ARRAY : [value]);
      } else if (Array.isArray(value)) {
        setValue(() => value[0] ?? null);
      }
    }
  }

  // Internally, selection is always tracked as an array of selected values.
  const selectedValues: any[] = React.useMemo(() => {
    if (multiple) {
      return Array.isArray(value) ? value : EMPTY_ARRAY;
    }
    // `null` is a value an item can have, as in Select, so it's selected while the value is
    // `null`. It's also the value when nothing is selected.
    return [value];
  }, [value, multiple]);

  const state = React.useMemo(
    () => ({
      id: generatedId,
      labelId,
      listRef,
      multiple: multipleProp,
      disabled,
      orientation,
      highlightItemOnHover,
      value: selectedValues,
    }),
    [
      generatedId,
      labelId,
      multipleProp,
      disabled,
      orientation,
      highlightItemOnHover,
      selectedValues,
    ],
  );

  const dispatch = useDispatch<RootAction>((action) => {
    switch (action.type) {
      case 'label':
        setLabelId(action.id);
        break;
      case 'select': {
        const { values, details } = action;
        if (isSameSelection(values, selectedValues)) {
          break;
        }

        const nextValue = multiple ? values : (values[0] ?? null);
        onValueChange?.(nextValue, details);

        if (!details.isCanceled) {
          // A function can itself be an item value.
          setValue(() => nextValue);
        }
        break;
      }
      case 'highlight': {
        const { event, index } = action;
        onItemHighlighted?.(
          action.value,
          createGenericEventDetails(getHighlightReason(event), event, {
            index,
          }) as ListboxRoot.HighlightEventDetails,
        );
        break;
      }
      default:
    }
  });

  return (
    <ListboxRootDispatchContext.Provider value={dispatch}>
      <ListboxRootContext.Provider value={state}>{children}</ListboxRootContext.Provider>
    </ListboxRootDispatchContext.Provider>
  );
}

type ListboxInputValue<Value, Multiple extends boolean | 'opt-in' | undefined> = Multiple extends
  true | 'opt-in'
  ? readonly Value[]
  : Value;

type ListboxOutputValue<Value, Multiple extends boolean | 'opt-in' | undefined> = Multiple extends
  true | 'opt-in'
  ? Value[]
  : Value;

type ListboxItemValue<Value, Multiple> = Multiple extends true | 'opt-in' ? Value : Value | null;

export interface ListboxRootProps<Value, Multiple extends boolean | 'opt-in' | undefined = false> {
  children?: React.ReactNode;
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * Whether multiple items can be selected, and how selecting an item affects the current selection.
   * - `false`: only one item can be selected.
   * - `true`: each item is toggled independently.
   * - `'opt-in'`: selecting an item moves the current selection to it, and users hold a modifier key
   *   to select more than one item. On touch devices, where there are no modifier keys, it behaves
   *   like `true`.
   * @default false
   */
  multiple?: Multiple | undefined;
  /**
   * The orientation of the listbox for keyboard navigation.
   * @default 'vertical'
   */
  orientation?: 'vertical' | 'horizontal' | undefined;
  /**
   * Whether moving the pointer over items should highlight them.
   * No item is highlighted once the pointer moves off the items, until a key is pressed or focus moves.
   * Disabling this prop allows CSS `:hover` to be differentiated from the `:focus` (`data-highlighted`) state.
   * While focus is in the listbox, the hovered item also receives focus, except with `multiple="opt-in"`.
   * The pointer never takes focus from outside the listbox.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined;
  /**
   * The uncontrolled value of the listbox when it's initially rendered.
   *
   * To render a controlled listbox, use the `value` prop instead.
   */
  defaultValue?: ListboxInputValue<Value, Multiple> | null | undefined;
  /**
   * The value of the listbox. Use when controlled.
   */
  value?: ListboxInputValue<Value, Multiple> | null | undefined;
  /**
   * Event handler called when the value of the listbox changes.
   */
  onValueChange?:
    | ((
        value:
          ListboxOutputValue<Value, Multiple> | (Multiple extends true | 'opt-in' ? never : null),
        eventDetails: ListboxRootChangeEventDetails,
      ) => void)
    | undefined;
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   * Receives the highlighted item's value, which can be `null` in single selection mode,
   * or `undefined` if no item is highlighted. The event details describe why the highlight changed.
   * The `reason` can be:
   * - `'keyboard'`: the highlight changed due to keyboard navigation or typeahead.
   * - `'pointer'`: the highlight changed due to pointer hovering. The event may be a `MouseEvent`
   *   rather than a `PointerEvent`.
   * - `'none'`: the highlight changed for another reason, such as an item receiving or losing focus.
   *
   * `eventDetails.index` is `-1` when no item is highlighted.
   */
  onItemHighlighted?:
    | ((
        highlightedValue: ListboxItemValue<Value, Multiple> | undefined,
        eventDetails: ListboxRootHighlightEventDetails,
      ) => void)
    | undefined;
}

export interface ListboxRootState {}

export type ListboxRootChangeEventReason = typeof REASONS.itemPress | typeof REASONS.listNavigation;

export type ListboxRootChangeEventDetails = BaseUIChangeEventDetails<ListboxRootChangeEventReason>;

export type ListboxRootHighlightEventReason =
  typeof REASONS.keyboard | typeof REASONS.pointer | typeof REASONS.none;

export type ListboxRootHighlightEventDetails = BaseUIHighlightEventDetails<
  ListboxRootHighlightEventReason,
  {
    /**
     * The index of the highlighted item in the list, or `-1` when no item is highlighted.
     */
    index: number;
  }
>;

export namespace ListboxRoot {
  export type Props<
    Value,
    Multiple extends boolean | 'opt-in' | undefined = false,
  > = ListboxRootProps<Value, Multiple>;
  export type State = ListboxRootState;
  export type ChangeEventReason = ListboxRootChangeEventReason;
  export type ChangeEventDetails = ListboxRootChangeEventDetails;
  export type HighlightEventReason = ListboxRootHighlightEventReason;
  export type HighlightEventDetails = ListboxRootHighlightEventDetails;
}

/** Whether two selections hold the same values, in any order. */
function isSameSelection(a: any[], b: any[]) {
  if (a === b) {
    return true;
  }
  if (a.length !== b.length) {
    return false;
  }
  const selected = getSelectedValueSet(b);
  return a.every((value) => selected.has(value));
}
