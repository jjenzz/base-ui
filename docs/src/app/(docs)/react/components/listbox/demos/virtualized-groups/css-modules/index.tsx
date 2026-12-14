'use client';
import * as React from 'react';
import { ListboxPreview as Listbox } from '@base-ui/react/listbox';
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import type { Range, VirtualItem } from '@tanstack/react-virtual';
import styles from './index.module.css';

interface Track {
  id: number;
  title: string;
  albumTitle: string;
}

const tracks: Track[] = Array.from({ length: 3000 }, (_, index) => ({
  id: index + 1,
  title: `Track ${String(index + 1).padStart(4, '0')}`,
  albumTitle: `Album ${String(Math.floor(index / 30) + 1).padStart(3, '0')}`,
}));

// Every track, including those that aren't rendered, so keyboard navigation, typeahead and
// selection reach them all. Tracks are grouped by their album's title, and the grouped
// collection's rows have a label row before each album's tracks.
const items = Listbox.createItems(tracks, {
  getValue: (track) => track.id,
  getLabel: (track) => track.title,
  // For the demo, every tenth track is disabled.
  isDisabled: (track) => track.id % 10 === 0,
}).groupBy((track) => track.albumTitle);

const ITEM_HEIGHT = 32;

export default function ExampleListboxVirtualizedGroups() {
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

  // Collect the rendered rows of each album, so that its items are inside its group.
  const renderedAlbums = new Map<string, VirtualItem[]>();
  virtualizer.getVirtualItems().forEach((virtualRow) => {
    const albumTitle = items.groupAt(virtualRow.index);
    renderedAlbums.set(albumTitle, [...(renderedAlbums.get(albumTitle) ?? []), virtualRow]);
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
      <div className={styles.Panel}>
        <div className={styles.Header}>
          <Listbox.Label className={styles.Label}>Tracks</Listbox.Label>
        </div>
        <Listbox.List ref={listRef} className={styles.List}>
          <div
            role="presentation"
            className={styles.Content}
            style={{ height: virtualizer.getTotalSize() }}
          >
            {Array.from(renderedAlbums, ([albumTitle, virtualRows]) => (
              // The aria-label keeps the group named once its label row scrolls out of view.
              <Listbox.Group key={albumTitle} aria-label={albumTitle}>
                {virtualRows.map((virtualRow) => {
                  const row = items.at(virtualRow.index);
                  const style = { transform: `translateY(${virtualRow.start}px)` };
                  if (items.isGroup(row)) {
                    return (
                      <Listbox.GroupLabel
                        key={virtualRow.key}
                        className={styles.GroupLabel}
                        style={style}
                      >
                        {row}
                      </Listbox.GroupLabel>
                    );
                  }
                  return (
                    <Listbox.Item
                      key={virtualRow.key}
                      value={row.id}
                      className={styles.Item}
                      style={style}
                    >
                      <Listbox.ItemIndicator className={styles.ItemIndicator}>
                        <CheckIcon />
                      </Listbox.ItemIndicator>
                      <span className={styles.ItemText}>{row.title}</span>
                    </Listbox.Item>
                  );
                })}
              </Listbox.Group>
            ))}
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
