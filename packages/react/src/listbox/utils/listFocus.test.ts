import { expect, describe, it, afterEach } from 'vitest';
import { NOOP } from '@base-ui/utils/empty';
import { ListFocus } from './listFocus';

function createFocusable(parent: HTMLElement) {
  const element = document.createElement('div');
  element.tabIndex = -1;
  parent.appendChild(element);
  return element;
}

describe('ListFocus', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('uses the new index while moving focus before the item renders at its new position', () => {
    const list = createFocusable(document.body);
    const items = [createFocusable(list), createFocusable(list)];
    const focus = new ListFocus({
      state: { itemFocused: false, activeIndex: null, listElement: list },
      context: { elementsRef: { current: items } },
      getValueAt: (index) => items[index],
      indexOfValue: (value) => items.indexOf(value),
      highlightItem: NOOP,
      setActiveIndex: NOOP,
      getTabStopIndex: () => 0,
    });

    let focusedIndex: number | undefined;
    items[1].addEventListener('focus', () => {
      focusedIndex = focus.getFocusedIndex(0);
    });

    focus.moveTo(1, undefined);

    expect(focusedIndex).toBe(1);
    // Once the move has ended, the item's own position counts again.
    expect(focus.getFocusedIndex(0)).toBe(0);
  });
});
