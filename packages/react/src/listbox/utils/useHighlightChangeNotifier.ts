'use client';
import * as React from 'react';
import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect';
import { ownerDocument } from '@base-ui/utils/owner';
import { activeElement } from '@base-ui/utils/shadowDom';
import { useRequiredContext } from '../../internals/context';
import { ListboxRootContext, ListboxRootDispatchContext } from '../root/ListboxRootContext';
import type { Navigation } from '../list/useListboxNavigation';
import type { RenderedItems } from './renderedItems';

/** Report a highlight only after React has committed the items and their new positions. */
export function useHighlightChangeNotifier(params: {
  items: RenderedItems;
  elementsRef: React.RefObject<Array<HTMLElement | null>>;
  navigation: { state: Navigation; hoveredIndex: number | null; highlightedIndex: number | null };
}) {
  const { items, elementsRef, navigation } = params;
  const { state, hoveredIndex, highlightedIndex } = navigation;
  const { listRef } = useRequiredContext(ListboxRootContext);
  const dispatch = useRequiredContext(ListboxRootDispatchContext);
  const lastReport = React.useRef<{ index: number; value: any; state: Navigation }>({
    index: -1,
    value: undefined,
    state,
  });

  useIsoLayoutEffect(() => {
    const index = highlightedIndex !== null && items.has(highlightedIndex) ? highlightedIndex : -1;
    // A collection reorder can move the focused element before React commits its new index.
    if (
      index !== -1 &&
      hoveredIndex === null &&
      elementsRef.current[index] !== activeElement(ownerDocument(listRef.current))
    ) {
      return;
    }
    const value = items.valueAt(index);
    const last = lastReport.current;
    lastReport.current = { index, value, state };
    if (last.index !== index || !Object.is(last.value, value)) {
      // A change to the item at the same position wasn't caused by the last navigation event.
      dispatch({
        type: 'highlight',
        index,
        value,
        event: last.state === state ? undefined : state.event,
      });
    }
  });
}
