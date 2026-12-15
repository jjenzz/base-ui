'use client';
import type { VirtualItem } from '@tanstack/react-virtual';
import clsx from 'clsx';
import { ListboxPreview as Listbox } from '@base-ui/react/listbox';
import listboxClasses from '../../listbox.module.css';
import { manyAlbumRows, manyTrackRows } from './data';
import { TrackItem } from './TrackItem';
import { useRowVirtualizer } from './useRowVirtualizer';
import type { DemoProps } from './DemoProps';

// Flat rows that refer to their group, passed as they are. The rows are grouped by the album's
// ID, so a group is that ID, and the application looks the album up to render its title.
const albumsById = new Map(manyAlbumRows.map((album) => [album.id, album]));

const tracksByAlbum = Listbox.createItems(manyTrackRows, {
  getValue: (track) => track.id,
  getLabel: (track) => track.title,
  isDisabled: (track) => track.explicit,
}).groupBy((track) => track.albumId);

export function VirtualizedFlatWithGroupsListbox(props: DemoProps) {
  const { listRef, virtualizer, keepRowRendered } = useRowVirtualizer(tracksByAlbum.length);

  // Collect the rendered rows of each album, so that its items are inside its group.
  const renderedAlbums = new Map<string, VirtualItem[]>();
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
          <Listbox.Label className={listboxClasses.Label}>
            Flat with groups, virtualized
          </Listbox.Label>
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
              <Listbox.Group key={album} aria-label={albumsById.get(album)!.title}>
                {albumRows.map((row) => {
                  const trackOrAlbum = tracksByAlbum.at(row.index);
                  const style = { transform: `translateY(${row.start}px)` };
                  if (tracksByAlbum.isGroup(trackOrAlbum)) {
                    return (
                      <Listbox.GroupLabel
                        key={album}
                        className={clsx(listboxClasses.GroupLabel, listboxClasses.Row)}
                        style={style}
                      >
                        {albumsById.get(album)!.title}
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
