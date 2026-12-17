import { error } from '@base-ui/utils/error';

/** What a rendered item tells the list about itself. */
export interface RenderedItem {
  value: any;
  /** The item's own disabled state, without the root's. */
  disabled: boolean;
  /** The item's `label` prop. Without one, the item is matched by its text when the user types. */
  label: string | undefined;
}

/**
 * The rendered items of a list that has no data for them, by position. A position has no item
 * while its item is still registering.
 */
export class RenderedItems {
  private items: Array<RenderedItem | undefined> = [];

  get size() {
    return this.items.length;
  }

  has(index: number) {
    return this.items[index] !== undefined;
  }

  valueAt(index: number) {
    return this.items[index]?.value;
  }

  indexOf(value: unknown) {
    return this.findIndex((itemValue) => Object.is(itemValue, value));
  }

  /** The position of the first item whose value passes a test, or `-1`. */
  findIndex(test: (value: any, index: number) => boolean) {
    return this.items.findIndex((item, index) => item !== undefined && test(item.value, index));
  }

  /** Enter the list at the first selected item, or the first enabled item if none is selected. */
  getTabStopIndex(selected: Set<any>) {
    const index = selected.size ? this.findIndex((value) => selected.has(value)) : -1;
    if (index !== -1) {
      return index;
    }
    return Math.max(
      0,
      this.findIndex((_, i) => !this.isDisabled(i)),
    );
  }

  /** Without an explicit label, typeahead matches the item's current text, ignoring indicators. */
  getLabel(index: number, element: HTMLElement | null | undefined) {
    const label = this.items[index]?.label;
    if (label !== undefined || !element) {
      return label ?? null;
    }
    const text = element.querySelector('[aria-hidden="true"]')
      ? collectVisibleText(element)
      : element.textContent;
    return text.trim();
  }

  isDisabled(index: number) {
    return this.items[index]?.disabled ?? false;
  }

  /** Records the item at a position again after its props changed. */
  set(index: number, item: RenderedItem) {
    this.items[index] = { value: item.value, disabled: item.disabled, label: item.label };
  }

  /** Replaces every item when items are added, removed or reordered. */
  replaceAll(items: Iterable<RenderedItem & { index: number }>) {
    this.items = [];
    for (const item of items) {
      this.set(item.index, item);
    }
  }

  /** Check the completed batch so items can swap values without a temporary duplicate. */
  reportDuplicates() {
    if (process.env.NODE_ENV !== 'production') {
      const seenValues = new Set();
      for (const item of this.items) {
        if (item === undefined) {
          continue;
        }
        if (seenValues.has(item.value)) {
          reportDuplicateValue(item.value);
          break;
        }
        seenValues.add(item.value);
      }
    }
  }
}

function collectVisibleText(node: Node): string {
  let text = '';
  node.childNodes.forEach((child) => {
    if (child.nodeType === 3) {
      text += child.nodeValue;
    } else if (child.nodeType === 1 && (child as Element).getAttribute('aria-hidden') !== 'true') {
      text += collectVisibleText(child);
    }
  });
  return text;
}

function reportDuplicateValue(value: unknown) {
  error(
    `Two <Listbox.Item> parts have the value ${String(value)}, so selection and ` +
      'keyboard navigation cannot tell them apart. Give each item a unique value.',
  );
}
