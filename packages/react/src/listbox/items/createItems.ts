import { error } from '@base-ui/utils/error';
import { warn } from '@base-ui/utils/warn';

export type ListboxPrimitiveValue = string | number | bigint | boolean;

export interface CreateListboxItemsOptions<Item, Key extends ListboxPrimitiveValue> {
  /**
   * Projects an item to the primitive value that identifies it. Each item must derive a unique
   * value. Prefer stable IDs from your application data.
   *
   * Give each `Listbox.Item` this value as its `value`. The selection holds the same values.
   */
  getValue: (item: Item) => Key;
  /**
   * Projects an item to the label used for typeahead.
   */
  getLabel: (item: Item) => string;
  /**
   * Whether an item is disabled. Users can't select a disabled item, including with Ctrl/Cmd+A or
   * a range that reaches items that aren't rendered. With multiple selection, they can't deselect
   * one either.
   * @default () => false
   */
  isDisabled?: ((item: Item) => boolean) | undefined;
}

declare const listboxRowGroupBrand: unique symbol;

/**
 * A group as a grouped collection's `at()` returns it on a label row. The brand is only in its
 * type, so that `isGroup()` narrows correctly even when items have the same type as the groups.
 */
export type ListboxRowGroup<Group> = Group & {
  readonly [listboxRowGroupBrand]: true;
};

/**
 * A collection created by `Listbox.createItems()`. Pass it to the root's `items` prop.
 *
 * `Value` is the type `getValue` returns, which is what an item's `value` is. Its rows are its
 * items, so a virtualizer reads it the same way as a collection grouped by `groupBy()`.
 */
export declare class ListboxItemCollection<in out Item, in out Value> {
  protected constructor();
  // The list emits the collection's values and looks items up by them, so a collection fits only
  // a listbox with the same value type.
  private readonly __listboxItemCollectionBrand: (item: Item, value: Value) => Value;
  /**
   * Returns the item with a value, or `undefined` when there's none.
   */
  get(value: Value): Item | undefined;
  /**
   * How many items there are. Use it as a virtualizer's count.
   */
  readonly length: number;
  /**
   * Returns the item at an index from `0` to `length - 1`.
   */
  at(index: number): Item;
  /**
   * Returns the index of the item with a value, or `-1` when there's none. Use it to scroll a
   * virtualizer to an item.
   */
  indexOf(value: Value): number;
  /**
   * Returns a collection of the same items by group. The function returns the group an item
   * belongs to. Return a primitive, such as the group's ID, or an object your data already
   * shares, such as `track.album` when tracks share their album object. Don't create an object
   * per item: groups are compared by identity, so each one would be a group of its own.
   *
   * Groups are in the order their first items appear, and the items of a group are moved next to
   * each other, so the order of the items can differ from the data's. Read them with `at()` to
   * keep the collection's order.
   */
  groupBy<Group>(getGroup: (item: Item) => Group): ListboxGroupedItemCollection<Item, Value, Group>;
}

/**
 * A collection whose items are grouped, created by the `groupBy()` method of a collection. Pass
 * it to the root's `items` prop.
 *
 * Its rows are numbered the way a virtualizer lays them out: a label row before each group's
 * items. `length`, `at()`, `indexOf()` and `groupAt()` take or return row indexes.
 */
export declare class ListboxGroupedItemCollection<in out Item, in out Value, out Group> {
  private constructor();
  // Like a collection's brand, it fits only a listbox with the same value type.
  private readonly __listboxGroupedItemCollectionBrand: (
    item: Item,
    value: Value,
  ) => [Value, Group];
  /**
   * Returns the item with a value, or `undefined` when there's none.
   */
  get(value: Value): Item | undefined;
  /**
   * How many rows there are: the items, and a label row per group. Use it as a virtualizer's
   * count.
   */
  readonly length: number;
  /**
   * Returns the row at an index from `0` to `length - 1`: the group on a group's label row, and
   * the item on an item's row. Use `isGroup()` to tell them apart.
   */
  at(rowIndex: number): Item | ListboxRowGroup<Group>;
  /**
   * Whether a row returned by `at()` is a group. Groups are recognized by identity, so an item
   * that is the same value as a group, such as a string grouped by an equal string, reads as a
   * group.
   */
  isGroup(row: Item | ListboxRowGroup<Group>): row is ListboxRowGroup<Group>;
  /**
   * Returns the row index of the item with a value, or `-1` when there's none. Use it to scroll a
   * virtualizer to an item.
   */
  indexOf(value: Value): number;
  /**
   * Returns the group the row at an index is in, whether it's the group's label row or one of
   * its items' rows.
   */
  groupAt(rowIndex: number): Group;
  /**
   * Returns a collection of the same items grouped another way. See the `groupBy()` of a
   * collection created by `Listbox.createItems()`.
   */
  groupBy<NextGroup>(
    getGroup: (item: Item) => NextGroup,
  ): ListboxGroupedItemCollection<Item, Value, NextGroup>;
}

/** Where a collection keeps its internal shape, which the listbox's parts read. */
const LISTBOX_ITEMS = Symbol('listboxItems');

/**
 * Returns the internal shape of a collection created by `createItems()` or `groupBy()`, or
 * `undefined` for anything else.
 */
export function getListboxItems(collection: unknown): ListboxItems | undefined {
  return typeof collection === 'object' && collection !== null
    ? (collection as { [LISTBOX_ITEMS]?: ListboxItems | undefined })[LISTBOX_ITEMS]
    : undefined;
}

/**
 * The collection's internal shape, read by the listbox's parts. Positions are item positions,
 * without a grouped collection's label rows.
 */
export interface ListboxItems<Item = any, Key extends ListboxPrimitiveValue = any> {
  /** How many items there are, including those that aren't rendered. */
  size: number;
  /** The item with a value. */
  get: (value: Key) => Item | undefined;
  /** The value of the item at a position. */
  valueAt: (index: number) => Key | undefined;
  /** The position of the item with a value, or `-1`. */
  indexOf: (value: unknown) => number;
  /** The label of the item at a position. */
  getLabel: (index: number) => string | null;
  /** Whether the item at a position is disabled. */
  isDisabled: (index: number) => boolean;
  /** Every item, in order. */
  list: readonly Item[];
  /** The size of the item's set for `aria-setsize`: every item, or its group's items. */
  setSizeAt: (index: number) => number;
  /** The item's position in its set from 1, for `aria-posinset`. */
  posInSetAt: (index: number) => number;
}

/**
 * Creates a collection for the root's `items` prop from data of any shape. Items are identified
 * by the value `getValue` returns, and a virtualized list reaches items that aren't rendered.
 *
 * To group the items, call the collection's `groupBy()`.
 *
 * Create static collections at module scope, and wrap dynamic ones in `React.useMemo()` keyed by
 * their data.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 *
 * @param data The items, or `undefined` while they are loading.
 * @param options Accessors for an item's value, label and disabled state.
 */
export function createListboxItems<Item, Key extends ListboxPrimitiveValue>(
  /** @type readonly Item[] | undefined */
  data: readonly Item[] | undefined,
  /** @type CreateListboxItemsOptions<Item, Key> */
  options: CreateListboxItemsOptions<Item, Key>,
): ListboxItemCollection<Item, Key> {
  const source = data ?? [];
  const { getValue, getLabel, isDisabled } = options;

  // Built on first lookup, which a list makes as soon as it renders an item, so only a collection
  // that's never rendered skips deriving every key. It's a memo of `data`, which doesn't change,
  // so filling it is idempotent.
  let indexByKey: Map<Key, number> | undefined;

  function getIndexByKey() {
    if (indexByKey) {
      return indexByKey;
    }
    indexByKey = new Map();
    for (let index = 0; index < source.length; index += 1) {
      const key = getValue(source[index]);
      // Keys should be unique. When they aren't, the first item with a key wins.
      if (!indexByKey.has(key)) {
        indexByKey.set(key, index);
      } else if (process.env.NODE_ENV !== 'production') {
        error(
          `Two items in the \`items\` of <Listbox.Root> have the value ${String(key)}, so ` +
            'selection cannot tell them apart: the first item wins and every item carrying the ' +
            'value renders as selected. Give each item a unique value, or return one from `getValue`.',
        );
      }
    }
    return indexByKey;
  }

  function isInRange(index: number) {
    return index >= 0 && index < source.length;
  }

  function indexOf(value: unknown) {
    return getIndexByKey().get(value as Key) ?? -1;
  }

  const items: ListboxItems<Item, Key> = {
    size: source.length,
    get(value) {
      const index = indexOf(value);
      return index === -1 ? undefined : source[index];
    },
    valueAt: (index) => (isInRange(index) ? getValue(source[index]) : undefined),
    indexOf,
    getLabel: (index) => {
      if (!isInRange(index)) {
        return null;
      }
      const label: unknown = getLabel(source[index]);
      if (typeof label === 'string') {
        return label;
      }
      if (process.env.NODE_ENV !== 'production') {
        warn(
          `An item passed to the \`items\` of <Listbox.Root> has the label ${String(label)}, which ` +
            "is not a string, so keyboard text navigation can't match it reliably. Return a string " +
            'from `getLabel`.',
        );
      }
      return label == null ? null : String(label);
    },
    isDisabled: (index) =>
      isDisabled != null && isInRange(index) ? isDisabled(source[index]) : false,
    list: source,
    setSizeAt: () => source.length,
    posInSetAt: (index) => index + 1,
  };

  // The plain collection is its own internal shape: its item-indexed methods are the same.
  const collection = Object.assign(items, {
    length: source.length,
    at: (index: number) => source[index],
    groupBy: createGroupBy(items, options),
    [LISTBOX_ITEMS]: items,
  });
  return collection as unknown as ListboxItemCollection<Item, Key>;
}

function createGroupBy<Item, Key extends ListboxPrimitiveValue>(
  items: ListboxItems<Item, Key>,
  options: CreateListboxItemsOptions<Item, Key>,
) {
  return (getGroup: (item: Item) => unknown) => groupListboxItems(items, options, getGroup);
}

// Collects the items of each group, moving a group's items next to each other, in one pass. The
// row methods count a label row before each group's items, while the listbox's parts read the
// items, in their grouped order, through the internal shape.
function groupListboxItems<Item, Key extends ListboxPrimitiveValue>(
  sourceItems: ListboxItems<Item, Key>,
  options: CreateListboxItemsOptions<Item, Key>,
  getGroup: (item: Item) => unknown,
) {
  // A `Map` keeps the groups in the order their first items appear.
  const itemsByGroup = new Map<unknown, Item[]>();
  for (const item of sourceItems.list) {
    const group = getGroup(item);
    const groupItems = itemsByGroup.get(group);
    if (groupItems) {
      groupItems.push(item);
    } else {
      itemsByGroup.set(group, [item]);
    }
  }
  const firstGroup: unknown = itemsByGroup.keys().next().value;
  if (
    process.env.NODE_ENV !== 'production' &&
    sourceItems.size > 1 &&
    itemsByGroup.size === sourceItems.size &&
    typeof firstGroup === 'object' &&
    firstGroup !== null
  ) {
    warn(
      'Every item passed to `groupBy()` for the `items` of <Listbox.Root> is in a group of its ' +
        'own, which usually means the function creates a new object for each item. Groups are ' +
        'compared by identity, so those objects never match. Return a primitive, such as the ' +
        "group's ID, or an object the items already share.",
    );
  }

  // The rows a virtualizer lays out: a label row before each group's items. `groupOfRow` holds
  // each row's group and `rowOfItem` each item's row, so the row methods are array reads.
  const rows: unknown[] = [];
  const groupOfRow: unknown[] = [];
  const rowOfItem: number[] = [];
  // Each item's group's size and its position in the group, for `aria-setsize` and
  // `aria-posinset`.
  const setSizeOfItem: number[] = [];
  const posInSetOfItem: number[] = [];
  const ordered: Item[] = [];
  itemsByGroup.forEach((groupItems, group) => {
    rows.push(group);
    groupOfRow.push(group);
    groupItems.forEach((item, position) => {
      rowOfItem.push(rows.length);
      setSizeOfItem.push(groupItems.length);
      posInSetOfItem.push(position + 1);
      rows.push(item);
      groupOfRow.push(group);
      ordered.push(item);
    });
  });

  // The listbox's parts read the items in their grouped order.
  const items = getListboxItems(createListboxItems(ordered, options)) as ListboxItems<Item, Key>;

  return {
    length: rows.length,
    at: (rowIndex: number) => rows[rowIndex],
    isGroup: (row: unknown) => itemsByGroup.has(row),
    get: items.get,
    indexOf(value: unknown) {
      const index = items.indexOf(value);
      return index === -1 ? -1 : rowOfItem[index];
    },
    groupBy: createGroupBy(items, options),
    groupAt: (rowIndex: number) => groupOfRow[rowIndex],
    [LISTBOX_ITEMS]: {
      ...items,
      setSizeAt: (index: number) => setSizeOfItem[index],
      posInSetAt: (index: number) => posInSetOfItem[index],
    },
  };
}
