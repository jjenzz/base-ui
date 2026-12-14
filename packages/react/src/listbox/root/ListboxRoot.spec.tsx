import * as React from 'react';
import { expectType } from '#test-utils';
import { ListboxPreview as Listbox } from '@base-ui/react/listbox';

// Single selection takes and emits a single value.
<Listbox.Root
  defaultValue="a"
  onValueChange={(value) => {
    expectType<string | null, typeof value>(value);
  }}
/>;

// @ts-expect-error -- single selection doesn't accept an array
<Listbox.Root defaultValue={['a']} />;

// Multiple selection takes and emits an array.
<Listbox.Root
  multiple
  defaultValue={['a']}
  onValueChange={(value) => {
    expectType<string[], typeof value>(value);
  }}
/>;

// @ts-expect-error -- multiple selection doesn't accept a single value
<Listbox.Root multiple defaultValue="a" />;

function ControlledSingle() {
  const [value, setValue] = React.useState<string | null>('a');
  return <Listbox.Root value={value} onValueChange={setValue} />;
}

function ControlledMultiple() {
  const [value, setValue] = React.useState<string[]>([]);
  return <Listbox.Root multiple value={value} onValueChange={setValue} />;
}

// `multiple="opt-in"` also takes and emits an array.
<Listbox.Root
  multiple="opt-in"
  defaultValue={['a']}
  onValueChange={(value) => {
    expectType<string[], typeof value>(value);
  }}
/>;

// @ts-expect-error -- `multiple="opt-in"` doesn't accept a single value
<Listbox.Root multiple="opt-in" defaultValue="a" />;
<Listbox.Root<string>
  onItemHighlighted={(itemValue, eventDetails) => {
    expectType<string | undefined, typeof itemValue>(itemValue);
    expectType<number, typeof eventDetails.index>(eventDetails.index);
    if (eventDetails.reason === 'pointer') {
      expectType<MouseEvent | PointerEvent, typeof eventDetails.event>(eventDetails.event);
    }
  }}
/>;

// @ts-expect-error -- Listbox doesn't take part in form submission
<Listbox.Root name="fruit" />;

// @ts-expect-error -- focus doesn't wrap, following the APG listbox pattern
<Listbox.Root loopFocus />;

// @ts-expect-error -- use the Item's `label` prop to override the typeahead text
<Listbox.ItemText />;

// @ts-expect-error -- set the id on `Listbox.List`, which renders the listbox element
<Listbox.Root id="artists" />;

// `createItems` infers the item and value types from the data and `getValue`.
const fruits = Listbox.createItems([{ id: 'a', name: 'Apple' }], {
  getValue: (fruit) => {
    expectType<{ id: string; name: string }, typeof fruit>(fruit);
    return fruit.id;
  },
  getLabel: (fruit) => fruit.name,
  isDisabled: () => false,
});

// The value is what `getValue` returns.
<Listbox.Root items={fruits} defaultValue="a" />;

// @ts-expect-error -- the value is what `getValue` returns, not the item
<Listbox.Root items={fruits} defaultValue={{ id: 'a', name: 'Apple' }} />;

// @ts-expect-error -- the value has the type `getValue` returns
<Listbox.Root items={fruits} defaultValue={1} />;

// `getValue` returns a primitive key.
Listbox.createItems([{ id: 'a', name: 'Apple' }], {
  // @ts-expect-error -- the key must be a primitive
  getValue: (fruit) => fruit,
  getLabel: (fruit) => fruit.name,
});

// A state setter of the value type fits.
function ControlledFruits() {
  const [values, setValues] = React.useState<string[]>([]);
  const [value, setValue] = React.useState<string | null>(null);
  return (
    <React.Fragment>
      <Listbox.Root items={fruits} multiple value={values} onValueChange={setValues} />
      <Listbox.Root items={fruits} value={value} onValueChange={setValue} />
    </React.Fragment>
  );
}

// Without `value` or `defaultValue`, the value type comes from the items.
<Listbox.Root
  items={fruits}
  multiple
  onValueChange={(value) => {
    expectType<string[], typeof value>(value);
  }}
/>;

// `get` maps a value back to its item.
expectType<{ id: string; name: string } | undefined, ReturnType<typeof fruits.get>>(
  fruits.get('a'),
);

// @ts-expect-error -- `get` takes the value type
fruits.get(1);

// An array of strings or numbers is its own values.
<Listbox.Root
  items={['a', 'b']}
  multiple
  onValueChange={(value) => {
    expectType<string[], typeof value>(value);
  }}
/>;
<Listbox.Root items={[1, 2]} defaultValue={1} />;

// @ts-expect-error -- the values are the array's items
<Listbox.Root items={['a', 'b']} defaultValue={1} />;

// @ts-expect-error -- other data goes through `Listbox.createItems()`
<Listbox.Root items={[{ id: 'a' }]} />;

// @ts-expect-error -- objects go through `Listbox.createItems()`
<Listbox.Root items={[{ value: 'a', label: 'Apple' }]} />;

// `groupBy` receives an item, and `groupAt` returns what it returned.
const groupedFruits = Listbox.createItems([{ id: 'a', name: 'Apple', kind: { label: 'Fruits' } }], {
  getValue: (fruit) => fruit.id,
  getLabel: (fruit) => fruit.name,
}).groupBy((fruit) => {
  expectType<{ id: string; name: string; kind: { label: string } }, typeof fruit>(fruit);
  return fruit.kind;
});
<Listbox.Root items={groupedFruits} defaultValue="a" />;
expectType<{ label: string }, ReturnType<typeof groupedFruits.groupAt>>(groupedFruits.groupAt(0));

// @ts-expect-error -- `groupBy` takes one function
groupedFruits.groupBy((fruit) => fruit.id, String);

// Only a grouped collection has groups.
// @ts-expect-error -- `fruits` isn't grouped
fruits.groupAt(0);

// A grouped collection's `at` returns an item or a group, which `isGroup` narrows, and `groupAt`
// returns the group of any row.
const album = { title: 'First', size: 1 };
const albumTracks = Listbox.createItems([{ id: 1, position: 1, album }], {
  getValue: (track) => track.id,
  getLabel: (track) => String(track.id),
}).groupBy((track) => track.album);
const row = albumTracks.at(0);
if (albumTracks.isGroup(row)) {
  expectType<string, typeof row.title>(row.title);
} else {
  expectType<number, typeof row.position>(row.position);
}
expectType<{ title: string; size: number }, ReturnType<typeof albumTracks.groupAt>>(
  albumTracks.groupAt(0),
);
expectType<number, ReturnType<typeof albumTracks.indexOf>>(albumTracks.indexOf(1));
expectType<number, typeof albumTracks.length>(albumTracks.length);
// @ts-expect-error -- `indexOf` takes the value type
albumTracks.indexOf('1');
<Listbox.Root items={albumTracks} defaultValue={1} />;

// Items of the same type as the groups still narrow to the item.
const letters = Listbox.createItems(['apple', 'avocado', 'banana'], {
  getValue: (word) => word,
  getLabel: (word) => word,
}).groupBy((word) => word[0]);
const letterRow = letters.at(0);
if (!letters.isGroup(letterRow)) {
  expectType<string, typeof letterRow>(letterRow);
}

// An ungrouped collection's rows are its items.
expectType<number, typeof fruits.length>(fruits.length);
expectType<{ id: string; name: string }, ReturnType<typeof fruits.at>>(fruits.at(0));
expectType<number, ReturnType<typeof fruits.indexOf>>(fruits.indexOf('a'));

// Collections are read by row. A list that renders every item renders from its own data.
// @ts-expect-error -- use `at()`
fruits.map(() => null);
// @ts-expect-error -- use `at()`
albumTracks.map(() => null);

// The list takes elements, not a function.
// @ts-expect-error -- render the items as elements
<Listbox.List>{(item: string) => <Listbox.Item value={item} />}</Listbox.List>;

// An item needs a value.
// @ts-expect-error -- `value` is required
<Listbox.Item />;
<Listbox.Item value={null} />;

// A collection with more values than the listbox's value type doesn't fit, since the listbox
// would emit values outside that type.
const statuses = Listbox.createItems(['draft', 'published'] as const, {
  getValue: (status) => status,
  getLabel: (status) => status,
});
<Listbox.Root<'draft' | 'published'> items={statuses} />;
// @ts-expect-error -- the collection also holds 'published'
<Listbox.Root<'draft'> items={statuses} />;
