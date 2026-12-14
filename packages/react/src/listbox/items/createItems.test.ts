import { expect, vi, describe, it } from 'vitest';
import { ListboxPreview as Listbox } from '@base-ui/react/listbox';

describe('Listbox.createItems', () => {
  const fruits = [
    { id: 'apple', name: 'Apple' },
    { id: 'banana', name: 'Banana' },
  ];

  describe('get', () => {
    it('returns the item with a value', () => {
      const items = Listbox.createItems(fruits, {
        getValue: (fruit) => fruit.id,
        getLabel: (fruit) => fruit.name,
      });

      expect(items.get('banana')).toBe(fruits[1]);
    });

    it('returns undefined for a value that no item has', () => {
      const items = Listbox.createItems(fruits, {
        getValue: (fruit) => fruit.id,
        getLabel: (fruit) => fruit.name,
      });

      expect(items.get('cherry')).toBe(undefined);
    });

    it('returns undefined while the data is loading', () => {
      const items = Listbox.createItems(undefined as typeof fruits | undefined, {
        getValue: (fruit) => fruit.id,
        getLabel: (fruit) => fruit.name,
      });

      expect(items.get('apple')).toBe(undefined);
    });

    it('tells a number from the string with the same digits', () => {
      const rows = [
        { id: 1, name: 'One' },
        { id: 2, name: 'Two' },
      ];
      const items = Listbox.createItems(rows, {
        getValue: (row) => row.id,
        getLabel: (row) => row.name,
      });

      expect(items.get(2)).toBe(rows[1]);
      expect(items.get('2' as unknown as number)).toBe(undefined);
    });

    it('derives the values on the first lookup, not when the collection is created', () => {
      const getValue = vi.fn((fruit: (typeof fruits)[number]) => fruit.id);
      const items = Listbox.createItems(fruits, { getValue, getLabel: (fruit) => fruit.name });
      expect(getValue).not.toHaveBeenCalled();

      items.get('apple');
      items.get('banana');

      expect(getValue).toHaveBeenCalledTimes(fruits.length);
    });

    it('returns the first item and logs an error when two items derive the same value', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const duplicated = [...fruits, { id: 'apple', name: 'Clone' }];

      try {
        const items = Listbox.createItems(duplicated, {
          getValue: (fruit) => fruit.id,
          getLabel: (fruit) => fruit.name,
        });

        expect(items.get('apple')).toBe(duplicated[0]);
        expect(consoleErrorSpy).toHaveBeenCalledWith(
          expect.stringContaining('have the value apple'),
        );
      } finally {
        consoleErrorSpy.mockRestore();
      }
    });
  });
  describe('map', () => {
    it('calls the callback with each item and its position, in order', () => {
      const items = Listbox.createItems(fruits, {
        getValue: (fruit) => fruit.id,
        getLabel: (fruit) => fruit.name,
      });

      expect(items.map((fruit, index) => `${index}:${fruit.id}`)).toEqual(['0:apple', '1:banana']);
    });
  });

  describe('groupBy', () => {
    const tracks = [
      { id: 't1', album: 'First' },
      { id: 't2', album: 'First' },
      { id: 't3', album: 'Second' },
    ];
    const scattered = [tracks[2], tracks[0], tracks[1]];

    function createTracks(data: typeof tracks) {
      return Listbox.createItems(data, {
        getValue: (track) => track.id,
        getLabel: (track) => track.id,
      });
    }

    it('passes each group, its items, its key and its position to `mapGroups`, in order', () => {
      const items = createTracks(tracks).groupBy((track) => track.album);

      expect(
        items.mapGroups((album, albumTracks, key, index) => ({ album, albumTracks, key, index })),
      ).toEqual([
        { album: 'First', albumTracks: [tracks[0], tracks[1]], key: 'First', index: 0 },
        { album: 'Second', albumTracks: [tracks[2]], key: 'Second', index: 1 },
      ]);
    });

    it('groups items by the identity of an object group', () => {
      const first = { title: 'First' };
      const second = { title: 'Second' };
      const data = [
        { id: 't1', album: first },
        { id: 't2', album: second },
        { id: 't3', album: second },
      ];
      const items = Listbox.createItems(data, {
        getValue: (track) => track.id,
        getLabel: (track) => track.id,
      }).groupBy((track) => track.album);

      expect(items.mapGroups((album, albumTracks) => [album, albumTracks.length])).toEqual([
        [first, 1],
        [second, 2],
      ]);
    });

    it('collects the items of a group that are apart, with groups in order of appearance', () => {
      const items = createTracks(scattered).groupBy((track) => track.album);

      expect(items.mapGroups((album, albumTracks) => [album, albumTracks])).toEqual([
        ['Second', [tracks[2]]],
        ['First', [tracks[0], tracks[1]]],
      ]);
    });

    it('visits the items group by group with `map`', () => {
      const items = createTracks([tracks[0], tracks[2], tracks[1]]).groupBy((track) => track.album);

      expect(items.map((track, index) => `${index}:${track.id}`)).toEqual(['0:t1', '1:t2', '2:t3']);
    });

    it('returns an item of any group by its value', () => {
      const items = createTracks(scattered).groupBy((track) => track.album);

      expect(items.get('t2')).toBe(tracks[1]);
    });

    it('leaves the collection it was called on in its order', () => {
      const items = createTracks(scattered);
      items.groupBy((track) => track.album);

      expect(items.map((track) => track.id)).toEqual(['t3', 't1', 't2']);
    });

    it('groups items whose key is the same under a group the second function creates', () => {
      const items = createTracks(scattered).groupBy(
        (track) => track.album,
        (album, albumTracks) => ({ title: album, size: albumTracks.length }),
      );

      expect(items.mapGroups((album, albumTracks) => [album, albumTracks])).toEqual([
        [{ title: 'Second', size: 1 }, [tracks[2]]],
        [{ title: 'First', size: 2 }, [tracks[0], tracks[1]]],
      ]);
    });

    it('passes what the first function returned as the key of a group the second one created', () => {
      const items = createTracks(scattered).groupBy(
        (track) => track.album,
        (album) => ({ title: album }),
      );

      expect(items.mapGroups((album, albumTracks, key, index) => [key, index])).toEqual([
        ['Second', 0],
        ['First', 1],
      ]);
    });

    it('creates each group once and keeps its identity', () => {
      const createGroup = vi.fn((album: string) => ({ title: album }));
      const items = createTracks(tracks).groupBy((track) => track.album, createGroup);

      const first = items.mapGroups((album) => album);
      const second = items.mapGroups((album) => album);

      expect(createGroup).toHaveBeenCalledTimes(2);
      expect(second[0]).toBe(first[0]);
    });

    it('groups a grouped collection again from its items', () => {
      const items = createTracks(tracks)
        .groupBy((track) => track.album)
        .groupBy((track) => track.id === 't2');

      expect(items.mapGroups((group, groupTracks) => [group, groupTracks])).toEqual([
        [false, [tracks[0], tracks[2]]],
        [true, [tracks[1]]],
      ]);
    });
  });
});
