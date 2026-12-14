'use client';
import * as React from 'react';
import { ListboxPreview as Listbox } from '@base-ui/react/listbox';
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import type { Range } from '@tanstack/react-virtual';

interface Track {
  id: number;
  title: string;
}

const tracks: Track[] = Array.from({ length: 3000 }, (_, index) => ({
  id: index + 1,
  title: `Track ${String(index + 1).padStart(4, '0')}`,
}));

// Every track, including those that aren't rendered, so keyboard navigation, typeahead and
// selection reach them all. Its rows are its tracks.
const items = Listbox.createItems(tracks, {
  getValue: (track) => track.id,
  getLabel: (track) => track.title,
  // For the demo, every tenth track is disabled.
  isDisabled: (track) => track.id % 10 === 0,
});

const ITEM_HEIGHT = 32;

export default function ExampleListboxVirtualized() {
  const listRef = React.useRef<HTMLDivElement>(null);
  const [highlightedRow, setHighlightedRow] = React.useState(-1);

  // Keep the highlighted item rendered, so it keeps focus when the list scrolls away from it.
  const rangeExtractor = React.useCallback(
    (range: Range) => {
      const indexes = defaultRangeExtractor(range);
      if (highlightedRow === -1 || indexes.includes(highlightedRow)) {
        return indexes;
      }
      return [...indexes, highlightedRow].sort((a, b) => a - b);
    },
    [highlightedRow],
  );

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => listRef.current,
    estimateSize: () => ITEM_HEIGHT,
    overscan: 5,
    rangeExtractor,
  });

  return (
    <Listbox.Root
      items={items}
      onItemHighlighted={(_, eventDetails) => {
        // The highlight clears when the pointer leaves the list, but the item keeps focus, so the
        // last highlighted row stays rendered.
        if (eventDetails.index === -1) {
          return;
        }
        setHighlightedRow(eventDetails.index);
        // Scroll the highlighted item into view.
        if (eventDetails.reason !== 'pointer') {
          virtualizer.scrollToIndex(eventDetails.index);
        }
      }}
    >
      <div className="w-64 border border-neutral-950 bg-white text-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white has-[[role=listbox]:focus-visible]:outline-2 has-[[role=listbox]:focus-visible]:-outline-offset-1 has-[[role=listbox]:focus-visible]:outline-neutral-950 dark:has-[[role=listbox]:focus-visible]:outline-white">
        <div className="border-b border-neutral-200 px-3.5 py-3 dark:border-neutral-800">
          <Listbox.Label className="cursor-default text-sm font-bold">Tracks</Listbox.Label>
        </div>
        <Listbox.List ref={listRef} className="h-80 overflow-y-auto outline-hidden">
          <div
            role="presentation"
            className="relative w-full"
            style={{ height: virtualizer.getTotalSize() }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const track = items.at(virtualRow.index);
              const style = { transform: `translateY(${virtualRow.start}px)` };
              return (
                <Listbox.Item
                  key={virtualRow.key}
                  value={track.id}
                  aria-setsize={items.length}
                  aria-posinset={virtualRow.index + 1}
                  className="absolute top-0 left-0 grid h-8 w-full cursor-default grid-cols-[1rem_1fr] items-center gap-3 px-3.5 text-sm outline-0 select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white data-highlighted:bg-neutral-100 dark:data-highlighted:bg-neutral-800 data-disabled:text-neutral-500 dark:data-disabled:text-neutral-400"
                  style={style}
                >
                  <Listbox.ItemIndicator className="col-start-1">
                    <CheckIcon />
                  </Listbox.ItemIndicator>
                  <span className="col-start-2">{track.title}</span>
                </Listbox.Item>
              );
            })}
          </div>
        </Listbox.List>
      </div>
    </Listbox.Root>
  );
}

function CheckIcon(props: React.ComponentProps<'svg'>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      {...props}
      style={{ display: 'block', ...props.style }}
    >
      <path d="m2.5 8.5 4 4 7-9" />
    </svg>
  );
}
