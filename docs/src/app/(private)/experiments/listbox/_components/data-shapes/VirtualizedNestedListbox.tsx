'use client';
import type { VirtualItem } from '@tanstack/react-virtual';
import clsx from 'clsx';
import { ListboxPreview as Listbox } from '@base-ui/react/listbox';
import listboxClasses from '../../listbox.module.css';
import { manyNestedAlbums } from './data';
import type { AlbumWithTracks } from './data';
import { TrackItem } from './TrackItem';
import { useRowVirtualizer } from './useRowVirtualizer';
import type { DemoProps } from './DemoProps';

// Nested data. This API groups a flat array by what each item says its group is, so the application
// flattens the albums first and keeps a way from each track to its album.
const albumOfTrack = new Map(
  manyNestedAlbums.flatMap((album) => album.tracks.map((track) => [track, album] as const)),
);

const tracksByAlbum = Listbox.createItems(Array.from(albumOfTrack.keys()), {
  getValue: (track) => track.id,
  getLabel: (track) => track.title,
  isDisabled: (track) => track.explicit,
}).groupBy((track) => albumOfTrack.get(track)!);

export function VirtualizedNestedListbox(props: DemoProps) {
  const { listRef, virtualizer, keepRowRendered } = useRowVirtualizer(tracksByAlbum.length);

  // Collect the rendered rows of each album, so that its items are inside its group.
  const renderedAlbums = new Map<AlbumWithTracks, VirtualItem[]>();
  virtualizer.getVirtualItems().forEach((row) => {
    const album = tracksByAlbum.groupAt(row.index);
    renderedAlbums.set(album, [...(renderedAlbums.get(album) ?? []), row]);
  });

  return (
    <Listbox.Root
      items={tracksByAlbum}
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
          <Listbox.Label className={listboxClasses.Label}>Nested, virtualized</Listbox.Label>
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
            {Array.from(renderedAlbums, ([album, albumRows]) => (
              <Listbox.Group key={album.id} aria-label={album.title}>
                {albumRows.map((row) => {
                  const trackOrAlbum = tracksByAlbum.at(row.index);
                  const style = { transform: `translateY(${row.start}px)` };
                  if (tracksByAlbum.isGroup(trackOrAlbum)) {
                    return (
                      <Listbox.GroupLabel
                        key={album.id}
                        className={clsx(listboxClasses.GroupLabel, listboxClasses.Row)}
                        style={style}
                      >
                        {album.title}
                      </Listbox.GroupLabel>
                    );
                  }
                  return (
                    <TrackItem
                      key={trackOrAlbum.id}
                      track={trackOrAlbum}
                      className={listboxClasses.Row}
                      style={style}
                    />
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
