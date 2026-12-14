'use client';
import * as React from 'react';
import { ListboxPreview as Listbox } from '@base-ui/react/listbox';
import type { SettingsMetadata } from '../_components/SettingsPanel';
import { useExperimentSettings } from '../_components/SettingsPanel';
import listboxClasses from './listbox.module.css';
import classes from './listbox-data-shapes.module.css';

/* ------------------------------------------------------------------------------------------------
 * Data
 *
 * The same twelve tracks in three shapes an application might have them in.
 * ---------------------------------------------------------------------------------------------- */

/** A track on its own, as in a list without groups. */
interface Track {
  id: string;
  title: string;
  explicit: boolean;
}

/** A row that refers to its group by ID, as rows from a database do. */
interface TrackRow extends Track {
  albumId: string;
}

/** The group such a row refers to, which comes from a table of its own. */
interface AlbumRow {
  id: string;
  title: string;
}

/** A group that holds its items. */
interface Album {
  id: string;
  title: string;
  tracks: Track[];
}

const nestedAlbums: Album[] = [
  {
    id: 'album-1',
    title: 'Low Tide',
    tracks: [
      { id: 'track-1', title: 'Harbour Lights', explicit: false },
      { id: 'track-2', title: 'Salt and Rust', explicit: true },
      { id: 'track-3', title: 'Undertow', explicit: false },
      { id: 'track-4', title: 'Driftwood', explicit: false },
    ],
  },
  {
    id: 'album-2',
    title: 'Night Bus',
    tracks: [
      { id: 'track-5', title: 'Last Stop', explicit: false },
      { id: 'track-6', title: 'Window Seat', explicit: false },
      { id: 'track-7', title: 'Fare Dodger', explicit: true },
      { id: 'track-8', title: 'Depot', explicit: false },
    ],
  },
  {
    id: 'album-3',
    title: 'Paper Maps',
    tracks: [
      { id: 'track-9', title: 'Legend', explicit: false },
      { id: 'track-10', title: 'Scale', explicit: false },
      { id: 'track-11', title: 'Fold Lines', explicit: false },
      { id: 'track-12', title: 'Off the Edge', explicit: true },
    ],
  },
];

const trackRows: TrackRow[] = nestedAlbums.flatMap((album) =>
  album.tracks.map((track) => ({ ...track, albumId: album.id })),
);

const albumRows: AlbumRow[] = nestedAlbums.map((album) => ({ id: album.id, title: album.title }));

const flatTracks: Track[] = nestedAlbums.flatMap((album) => album.tracks);

/* ------------------------------------------------------------------------------------------------
 * Collections
 *
 * Everything that depends on the shape of `Listbox.createItems()` is in this section. To try
 * another API on a branch, rewrite this section and the code that renders the groups; the rest of
 * the file stays as it is.
 * ---------------------------------------------------------------------------------------------- */

// 1. Flat data without groups.
const flatCollection = Listbox.createItems(flatTracks, {
  getValue: (track) => track.id,
  getLabel: (track) => track.title,
  isDisabled: (track) => track.explicit,
});

// 2. Flat rows that refer to their group, passed as they are. The rows are grouped by the album's
// ID, and the second function joins each group with its album once.
const albumsById = new Map(albumRows.map((album) => [album.id, album]));

const rowCollection = Listbox.createItems(trackRows, {
  getValue: (track) => track.id,
  getLabel: (track) => track.title,
  isDisabled: (track) => track.explicit,
}).groupBy(
  (track) => track.albumId,
  (albumId) => albumsById.get(albumId)!,
);

// 3. Nested data. This API groups a flat array by what each item says its group is, so the application
// flattens the albums first and keeps a way from each track to its album.
const albumOfTrack = new Map(
  nestedAlbums.flatMap((album) => album.tracks.map((track) => [track, album] as const)),
);

const nestedCollection = Listbox.createItems(Array.from(albumOfTrack.keys()), {
  getValue: (track) => track.id,
  getLabel: (track) => track.title,
  isDisabled: (track) => track.explicit,
}).groupBy((track) => albumOfTrack.get(track)!);

/* ------------------------------------------------------------------------------------------------
 * Experiment
 * ---------------------------------------------------------------------------------------------- */

export default function ListboxDataShapesExperiment() {
  const { settings } = useExperimentSettings<Settings>();

  return (
    <div className={classes.Page}>
      <h1 className={classes.Title}>Listbox data shapes</h1>
      <div className={classes.Grid} key={String(settings.multiple)}>
        <div />
        <h2 className={classes.ColumnTitle}>Listbox</h2>

        <RowTitle title="Flat" description="An array of tracks, no groups." />
        <Example label="Flat" settings={settings} items={flatCollection}>
          <Listbox.List className={listboxClasses.List}>{flatTracks.map(renderTrack)}</Listbox.List>
        </Example>

        <RowTitle
          title="Flat with a group field"
          description="An array of track rows with an album ID, and the albums in an array of their own."
        />
        <Example label="Flat rows" settings={settings} items={rowCollection}>
          <Listbox.List className={listboxClasses.List}>
            {rowCollection.mapGroups((album, tracks, albumId) =>
              renderGroup(albumId, album.title, tracks),
            )}
          </Listbox.List>
        </Example>

        <RowTitle title="Nested" description="An array of albums, each holding its tracks." />
        <Example label="Nested" settings={settings} items={nestedCollection}>
          <Listbox.List className={listboxClasses.List}>
            {nestedAlbums.map((album) => renderGroup(album.id, album.title, album.tracks))}
          </Listbox.List>
        </Example>
      </div>
    </div>
  );
}

function renderTrack(track: Track) {
  return (
    <Listbox.Item key={track.id} value={track.id} className={listboxClasses.Item}>
      <Listbox.ItemIndicator className={listboxClasses.ItemIndicator}>
        <CheckIcon />
      </Listbox.ItemIndicator>
      <span className={listboxClasses.ItemText}>{track.title}</span>
    </Listbox.Item>
  );
}

function renderGroup(id: string, title: string, tracks: readonly Track[]) {
  return (
    <Listbox.Group key={id}>
      <Listbox.GroupLabel className={listboxClasses.GroupLabel}>{title}</Listbox.GroupLabel>
      {tracks.map(renderTrack)}
    </Listbox.Group>
  );
}

function RowTitle(props: { title: string; description: string }) {
  return (
    <div className={classes.RowTitle}>
      <h2 className={classes.RowName}>{props.title}</h2>
      <p className={classes.RowDescription}>{props.description}</p>
    </div>
  );
}

function Example(props: {
  label: string;
  settings: Settings;
  items: React.ComponentProps<typeof Listbox.Root<string, boolean>>['items'];
  children: React.ReactNode;
}) {
  const { label, settings, items, children } = props;
  const [value, setValue] = React.useState<string | string[] | null>(settings.multiple ? [] : null);

  return (
    <div className={classes.Example}>
      <Listbox.Root
        // Without `items`, the rendered items are the whole list.
        items={settings.passItems ? items : undefined}
        multiple={settings.multiple}
        value={value}
        onValueChange={setValue}
      >
        <div className={listboxClasses.Panel}>
          <div className={listboxClasses.Header}>
            <Listbox.Label className={listboxClasses.Label}>{label}</Listbox.Label>
          </div>
          {children}
        </div>
      </Listbox.Root>
      <p className={classes.Value}>{JSON.stringify(value)}</p>
    </div>
  );
}

interface Settings {
  multiple: boolean;
  passItems: boolean;
}

export const settingsMetadata: SettingsMetadata<Settings> = {
  multiple: {
    type: 'boolean',
    label: 'Multiple',
    default: false,
  },
  passItems: {
    type: 'boolean',
    label: 'Pass items',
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
