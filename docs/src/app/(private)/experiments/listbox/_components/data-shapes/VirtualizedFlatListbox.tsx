'use client';
import clsx from 'clsx';
import { ListboxPreview as Listbox } from '@base-ui/react/listbox';
import listboxClasses from '../../listbox.module.css';
import { manyFlatTracks } from './data';
import { TrackItem } from './TrackItem';
import { useRowVirtualizer } from './useRowVirtualizer';
import type { DemoProps } from './DemoProps';

// Flat data without groups. The list renders only the tracks in view, so the listbox needs the
// collection to know the rest.
const tracks = Listbox.createItems(manyFlatTracks, {
  getValue: (track) => track.id,
  getLabel: (track) => track.title,
  isDisabled: (track) => track.explicit,
});

export function VirtualizedFlatListbox(props: DemoProps) {
  const { listRef, virtualizer, keepRowRendered } = useRowVirtualizer(tracks.length);

  return (
    <Listbox.Root
      items={tracks}
      {...props}
      onItemHighlighted={(_, eventDetails) => {
        // The highlight clears when the pointer leaves the list, but the item keeps focus, so the
        // last highlighted row stays rendered.
        if (eventDetails.index === -1) {
          return;
        }
        keepRowRendered(eventDetails.index);
        // Scroll the item the keyboard moved to into view.
        if (eventDetails.reason !== 'pointer') {
          virtualizer.scrollToIndex(eventDetails.index);
        }
      }}
    >
      <div className={listboxClasses.Panel}>
        <div className={listboxClasses.Header}>
          <Listbox.Label className={listboxClasses.Label}>Flat, virtualized</Listbox.Label>
        </div>
        <Listbox.List
          ref={listRef}
          className={clsx(listboxClasses.List, listboxClasses.VirtualList)}
        >
          <div
            role="presentation"
            className={listboxClasses.Content}
            style={{ blockSize: virtualizer.getTotalSize() }}
          >
            {virtualizer.getVirtualItems().map((row) => {
              const track = tracks.at(row.index);
              return (
                <TrackItem
                  key={track.id}
                  track={track}
                  className={listboxClasses.Row}
                  style={{ transform: `translateY(${row.start}px)` }}
                />
              );
            })}
          </div>
        </Listbox.List>
      </div>
    </Listbox.Root>
  );
}
