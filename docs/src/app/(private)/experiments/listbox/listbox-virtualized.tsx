'use client';
import * as React from 'react';
import clsx from 'clsx';
import { ListboxPreview as Listbox } from '@base-ui/react/listbox';
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import type { Range, VirtualItem } from '@tanstack/react-virtual';
import type { SettingsMetadata } from '../_components/SettingsPanel';
import { useExperimentSettings } from '../_components/SettingsPanel';
import { ValueControls } from './_components/ValueControls';
import classes from './listbox.module.css';

interface Album {
  title: string;
  size: number;
}

interface Track {
  id: number;
  title: string;
  /** The track's position in its album. */
  position: number;
  album: Album;
}

const albums: Album[] = Array.from({ length: 100 }, (_, albumIndex) => ({
  title: `Album ${String(albumIndex + 1).padStart(3, '0')}`,
  size: 30,
}));

const tracks: Track[] = albums.flatMap((album, albumIndex) =>
  Array.from({ length: album.size }, (_, trackIndex) => {
    const id = albumIndex * album.size + trackIndex + 1;
    return { id, title: `Track ${String(id).padStart(4, '0')}`, position: trackIndex + 1, album };
  }),
);

const flatItems = Listbox.createItems(tracks, {
  getValue: (track) => track.id,
  getLabel: (track) => track.title,
  isDisabled: (track) => track.id % 10 === 0,
});
// Tracks share their album object, so they're grouped by it. The grouped collection's rows have a
// label row before each album's tracks.
const groupedItems = flatItems.groupBy((track) => track.album);

const ITEM_SIZE = 32;
const MULTIPLE = { single: false, multiple: true, 'opt-in': 'opt-in' } as const;

export default function ListboxVirtualizedExperiment() {
  const { settings } = useExperimentSettings<Settings>();

  // The virtualizer measures along one axis and the value changes shape with the selection
  // mode, so each combination starts from scratch.
  return (
    <VirtualizedListbox
      key={`${settings.orientation}-${settings.grouped}-${settings.multiple}`}
      settings={settings}
    />
  );
}

function VirtualizedListbox({ settings }: { settings: Settings }) {
  const { grouped, orientation } = settings;
  const horizontal = orientation === 'horizontal';
  const items = grouped ? groupedItems : flatItems;

  const listRef = React.useRef<HTMLDivElement>(null);
  const [highlightedRow, setHighlightedRow] = React.useState(-1);
  const multiple = settings.multiple !== 'single';
  const [value, setValue] = React.useState<number | number[] | null>(multiple ? [] : null);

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
    horizontal,
    getScrollElement: () => listRef.current,
    estimateSize: () => ITEM_SIZE,
    overscan: 5,
    rangeExtractor,
  });

  function getRowStyle(virtualRow: VirtualItem): React.CSSProperties {
    return {
      transform: horizontal
        ? `translateX(${virtualRow.start}px)`
        : `translateY(${virtualRow.start}px)`,
    };
  }

  function renderTrack(virtualRow: VirtualItem, track: Track, setSize: number, position: number) {
    return (
      <Listbox.Item
        key={virtualRow.key}
        value={track.id}
        aria-setsize={setSize}
        aria-posinset={position}
        className={clsx(classes.Item, classes.Row)}
        style={getRowStyle(virtualRow)}
      >
        <Listbox.ItemIndicator className={classes.ItemIndicator}>
          <CheckIcon />
        </Listbox.ItemIndicator>
        <span className={classes.ItemText}>{track.title}</span>
      </Listbox.Item>
    );
  }

  // Collect the rendered rows of each album, so that its items are inside its group.
  const renderedAlbums = new Map<Album, VirtualItem[]>();
  if (grouped) {
    virtualizer.getVirtualItems().forEach((virtualRow) => {
      const album = groupedItems.groupAt(virtualRow.index);
      renderedAlbums.set(album, [...(renderedAlbums.get(album) ?? []), virtualRow]);
    });
  }

  return (
    <div className={classes.Root}>
      <h1>Virtualized listbox</h1>
      <Listbox.Root
        items={items}
        multiple={MULTIPLE[settings.multiple]}
        value={value}
        orientation={orientation}
        highlightItemOnHover={settings.highlightItemOnHover}
        onValueChange={setValue}
        onItemHighlighted={(trackId, eventDetails) => {
          // The highlight clears when the pointer leaves the list, but the item keeps focus, so
          // the last highlighted row stays rendered.
          if (trackId === undefined) {
            return;
          }
          const rowIndex = items.indexOf(trackId);
          setHighlightedRow(rowIndex);
          // Scroll the highlighted item into view.
          if (eventDetails.reason !== 'pointer') {
            virtualizer.scrollToIndex(rowIndex);
          }
        }}
      >
        <div className={classes.Panel}>
          <div className={classes.Header}>
            <Listbox.Label className={classes.Label}>Tracks</Listbox.Label>
          </div>
          <Listbox.List ref={listRef} className={clsx(classes.List, classes.VirtualList)}>
            <div
              role="presentation"
              className={classes.Content}
              style={{ blockSize: virtualizer.getTotalSize() }}
            >
              {grouped
                ? Array.from(renderedAlbums, ([album, virtualRows]) => (
                    <Listbox.Group key={album.title} aria-label={album.title}>
                      {virtualRows.map((virtualRow) => {
                        const row = groupedItems.at(virtualRow.index);
                        if (groupedItems.isGroup(row)) {
                          return (
                            <Listbox.GroupLabel
                              key={virtualRow.key}
                              className={clsx(classes.GroupLabel, classes.Row)}
                              style={getRowStyle(virtualRow)}
                            >
                              {row.title}
                            </Listbox.GroupLabel>
                          );
                        }
                        return renderTrack(virtualRow, row, row.album.size, row.position);
                      })}
                    </Listbox.Group>
                  ))
                : virtualizer
                    .getVirtualItems()
                    .map((virtualRow) =>
                      renderTrack(
                        virtualRow,
                        flatItems.at(virtualRow.index),
                        flatItems.length,
                        virtualRow.index + 1,
                      ),
                    )}
            </div>
          </Listbox.List>
        </div>
      </Listbox.Root>
      <ValueControls
        multiple={multiple}
        defaultItemId="1500"
        onSelectAll={() => setValue(tracks.map((track) => track.id))}
        onSelectNone={() => setValue(multiple ? [] : null)}
        onSelectItem={(itemId) => {
          const id = Number(itemId);
          setValue(multiple ? [id] : id);
        }}
      />
      <p className={classes.Value}>Value: {JSON.stringify(value)}</p>
    </div>
  );
}

interface Settings {
  highlightItemOnHover: boolean;
  orientation: 'vertical' | 'horizontal';
  multiple: keyof typeof MULTIPLE;
  grouped: boolean;
}

export const settingsMetadata: SettingsMetadata<Settings> = {
  highlightItemOnHover: {
    type: 'boolean',
    label: 'Highlight item on hover',
    default: true,
  },
  orientation: {
    type: 'string',
    label: 'Orientation',
    options: ['vertical', 'horizontal'],
    default: 'vertical',
  },
  multiple: {
    type: 'string',
    label: 'Multiple',
    options: ['single', 'multiple', 'opt-in'],
    default: 'single',
  },
  grouped: {
    type: 'boolean',
    label: 'Grouped',
    default: true,
  },
};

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
