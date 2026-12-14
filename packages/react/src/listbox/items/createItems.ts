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

interface ListboxItemGroup<Item> {
  /** What the first function passed to `groupBy()` returned for the items. */
  key: unknown;
  /** The key, or what the second function passed to `groupBy()` created from it. */
  group: unknown;
  /** The items of the group, in order. */
  items: readonly Item[];
}

/**
 * A collection created by `Listbox.createItems()`. Pass it to the root's `items` prop.
 *
 * `Value` is the type `getValue` returns, which is what an item's `value` is.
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
   * Calls a function for each item, in order, and returns the results. Use it to render the items,
   * so they stay in the collection's order. The items of a grouped collection are visited without
   * their groups.
   */
  map<Result>(callback: (item: Item, index: number) => Result): Result[];
  /**
   * Returns a collection of the same items by group. The function returns the group an item
   * belongs to: a value that is the same for every item of the group, such as the group's ID or
   * the group object itself.
   *
   * Groups are in the order their first items appear, and the items of a group are moved next to
   * each other, so the order of the items can differ from this collection's.
   *
   * To describe a group with an object created for it, pass a second function. It's called once
   * per group, with what the first function returned for the group's items and the items, and
   * what it returns is the group. The first function then returns the group's key, which only
   * has to tell the groups apart.
   */
  groupBy<Group>(
    getGroup: (item: Item) => Group,
  ): ListboxGroupedItemCollection<Item, Value, Group, Group>;
  groupBy<GroupKey, Group>(
    getGroupKey: (item: Item) => GroupKey,
    createGroup: (key: GroupKey, items: readonly Item[]) => Group,
  ): ListboxGroupedItemCollection<Item, Value, Group, GroupKey>;
}

/**
 * A collection whose items are grouped, created by the `groupBy()` method of a collection. Pass
 * it to the root's `items` prop.
 */
export declare class ListboxGroupedItemCollection<
  in out Item,
  in out Value,
  out Group,
  out GroupKey = Group,
> extends ListboxItemCollection<Item, Value> {
  private constructor();
  private readonly __listboxGroupedItemCollectionBrand: [Group, GroupKey];
  /**
   * Calls a function for each group, in order, with the group, its items, its key and its
   * position, and returns the results. Use it to render the items by group.
   *
   * The key is what the first function passed to `groupBy()` returned for the group's items. It
   * is the group itself unless a second function created the group.
   */
  mapGroups<Result>(
    callback: (group: Group, items: readonly Item[], key: GroupKey, index: number) => Result,
  ): Result[];
}

/** The collection's internal shape, read by the listbox's parts. */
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
  /** Calls a function for each item, in order. */
  map: <Result>(callback: (item: Item, index: number) => Result) => Result[];
  /** Returns a collection of the same items by group. */
  groupBy: (
    getGroupKey: (item: Item) => unknown,
    createGroup?: ((key: unknown, items: readonly Item[]) => unknown) | undefined,
  ) => ListboxItems<Item, Key>;
  /** Calls a function for each group, in order. Only a grouped collection has it. */
  mapGroups?:
    | (<Result>(
        callback: (group: any, items: readonly Item[], key: any, index: number) => Result,
      ) => Result[])
    | undefined;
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
  return createCollection(data ?? [], options, undefined) as unknown as ListboxItemCollection<
    Item,
    Key
  >;
}

function createCollection<Item, Key extends ListboxPrimitiveValue>(
  source: readonly Item[],
  options: CreateListboxItemsOptions<Item, Key>,
  groups: readonly ListboxItemGroup<Item>[] | undefined,
): ListboxItems<Item, Key> {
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
    map: (callback) => source.map((item, index) => callback(item, index)),
    groupBy(getGroupKey, createGroup) {
      // A `Map` keeps the groups in the order their first items appear.
      const itemsByGroup = new Map<unknown, Item[]>();
      for (let index = 0; index < source.length; index += 1) {
        const item = source[index];
        const key = getGroupKey(item);
        const groupItems = itemsByGroup.get(key);
        if (groupItems) {
          groupItems.push(item);
        } else {
          itemsByGroup.set(key, [item]);
        }
      }
      const nextGroups = Array.from(itemsByGroup, ([key, groupItems]) => ({
        key,
        group: createGroup ? createGroup(key, groupItems) : key,
        items: groupItems,
      }));
      return createCollection(
        nextGroups.flatMap((entry) => entry.items),
        options,
        nextGroups,
      );
    },
    mapGroups: groups
      ? (callback) =>
          groups.map((entry, index) => callback(entry.group, entry.items, entry.key, index))
      : undefined,
  };

  return items;
}
