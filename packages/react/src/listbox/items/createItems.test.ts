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
  describe('rows', () => {
    it('reads an ungrouped collection with one row per item', () => {
      const items = Listbox.createItems(fruits, {
        getValue: (fruit) => fruit.id,
        getLabel: (fruit) => fruit.name,
      });

      expect(items.length).toBe(2);
      expect(items.at(1)).toBe(fruits[1]);
      expect(['banana', 'cherry'].map((value) => items.indexOf(value))).toEqual([1, -1]);
    });
  });

  describe('groupBy', () => {
    const tracks = [
      { id: 't1', album: 'First' },
      { id: 't2', album: 'First' },
      { id: 't3', album: 'Second' },
    ];

    function createTracks(data: typeof tracks) {
      return Listbox.createItems(data, {
        getValue: (track) => track.id,
        getLabel: (track) => track.id,
      });
    }

    // Every row, in order: a group on a label row and an item on an item row.
    function rowsOf<Row>(items: { length: number; at: (rowIndex: number) => Row }) {
      return Array.from({ length: items.length }, (_, rowIndex) => items.at(rowIndex));
    }

    it('lays out a label row with its group before the items of each group', () => {
      const items = createTracks(tracks).groupBy((track) => track.album);

      expect(rowsOf(items)).toEqual(['First', tracks[0], tracks[1], 'Second', tracks[2]]);
    });

    it('groups items by the identity of an object the items share, without a warning', () => {
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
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

      expect(rowsOf(items)).toEqual([first, data[0], second, data[1], data[2]]);
      expect(consoleWarnSpy).not.toHaveBeenCalled();
    });

    it('warns when every item is in a group of its own because each has its own object', () => {
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const items = createTracks(tracks).groupBy((track) => ({ title: track.album }));

      expect(items.length).toBe(tracks.length * 2);
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        expect.stringContaining('is in a group of its own'),
      );
    });

    it('collects the items of a group that are apart, with groups in order of appearance', () => {
      const items = createTracks([tracks[0], tracks[2], tracks[1]]).groupBy((track) => track.album);

      expect(rowsOf(items)).toEqual(['First', tracks[0], tracks[1], 'Second', tracks[2]]);
      expect(items.indexOf('t3')).toBe(4);
    });

    it('leaves the collection it was called on in its order', () => {
      const items = createTracks([tracks[2], tracks[0], tracks[1]]);
      items.groupBy((track) => track.album);

      expect(rowsOf(items)).toEqual([tracks[2], tracks[0], tracks[1]]);
    });

    it('groups a grouped collection again from its items', () => {
      const items = createTracks(tracks)
        .groupBy((track) => track.album)
        .groupBy((track) => track.id === 't3');

      expect(rowsOf(items)).toEqual([false, tracks[0], tracks[1], true, tracks[2]]);
    });

    describe('rows', () => {
      const albumA = { title: 'A' };
      const albumB = { title: 'B' };
      const albumC = { title: 'C' };
      const songs = [
        { id: 'a1', album: albumA },
        { id: 'a2', album: albumA },
        { id: 'b1', album: albumB },
        { id: 'c1', album: albumC },
        { id: 'c2', album: albumC },
        { id: 'c3', album: albumC },
      ];

      const albums = Listbox.createItems(songs, {
        getValue: (song) => song.id,
        getLabel: (song) => song.id,
      }).groupBy((song) => song.album);

      it('counts a label row before each group', () => {
        expect(albums.length).toBe(9);
      });

      it('returns the group on a label row and the item on an item row', () => {
        const rows = Array.from({ length: albums.length }, (_, rowIndex) => {
          const row = albums.at(rowIndex);
          return albums.isGroup(row) ? `label ${row.title}` : row.id;
        });

        expect(rows).toEqual(['label A', 'a1', 'a2', 'label B', 'b1', 'label C', 'c1', 'c2', 'c3']);
      });

      it('returns the group of any row', () => {
        expect([0, 2, 3, 4, 5, 8].map((rowIndex) => albums.groupAt(rowIndex))).toEqual([
          albumA,
          albumA,
          albumB,
          albumB,
          albumC,
          albumC,
        ]);
      });

      it('returns the row index of the item with a value, counting the label rows', () => {
        expect(['a1', 'b1', 'c3', 'missing'].map((value) => albums.indexOf(value))).toEqual([
          1, 4, 8, -1,
        ]);
      });

      it('returns an item by its value', () => {
        expect(albums.get('b1')).toBe(songs[2]);
      });

      it('tells label rows from items when items have the same type as the groups', () => {
        const letters = Listbox.createItems(['apple', 'avocado', 'banana'], {
          getValue: (word) => word,
          getLabel: (word) => word,
        }).groupBy((word) => word[0]);

        expect(
          Array.from({ length: letters.length }, (_, rowIndex) => {
            const row = letters.at(rowIndex);
            return letters.isGroup(row) ? `label ${row}` : row;
          }),
        ).toEqual(['label a', 'apple', 'avocado', 'label b', 'banana']);
      });
    });
  });
});
