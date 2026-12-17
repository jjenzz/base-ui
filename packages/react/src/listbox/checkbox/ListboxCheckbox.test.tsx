import { expect, describe, it } from 'vitest';
import { ListboxPreview as Listbox } from '@base-ui/react/listbox';
import { screen } from '@mui/internal-test-utils';
import { createRenderer, describeConformance } from '#test-utils';

describe('<Listbox.Checkbox />', () => {
  const { render } = createRenderer();

  describeConformance(<Listbox.Checkbox />, () => ({
    refInstanceof: window.HTMLSpanElement,
    render(node) {
      return render(
        <Listbox.Root>
          <Listbox.List>
            <Listbox.Item value="a">{node}</Listbox.Item>
          </Listbox.List>
        </Listbox.Root>,
      );
    },
  }));

  function TestListbox(props: { multiple: 'opt-in' | false; defaultValue: any }) {
    return (
      <Listbox.Root multiple={props.multiple} defaultValue={props.defaultValue}>
        <Listbox.List>
          {['a', 'b', 'c'].map((value) => (
            <Listbox.Item key={value} value={value}>
              <Listbox.Checkbox data-testid={`checkbox-${value}`} />
              {value}
            </Listbox.Item>
          ))}
        </Listbox.List>
      </Listbox.Root>
    );
  }

  function selectedOptions() {
    return screen
      .getAllByRole('option')
      .filter((option) => option.getAttribute('aria-selected') === 'true')
      .map((option) => option.textContent);
  }

  it('reflects whether its item is selected', async () => {
    await render(<TestListbox multiple="opt-in" defaultValue={['a']} />);

    expect(screen.getByTestId('checkbox-a')).toHaveAttribute('data-selected');
    expect(screen.getByTestId('checkbox-b')).not.toHaveAttribute('data-selected');
  });

  describe('with multiple="opt-in"', () => {
    it('adds its item to the selection when clicked', async () => {
      const { user } = await render(<TestListbox multiple="opt-in" defaultValue={['a']} />);

      await user.click(screen.getByTestId('checkbox-c'));

      expect(selectedOptions()).toEqual(['a', 'c']);
    });

    it('removes its item from the selection when clicked', async () => {
      const { user } = await render(<TestListbox multiple="opt-in" defaultValue={['a', 'b']} />);

      await user.click(screen.getByTestId('checkbox-a'));

      expect(selectedOptions()).toEqual(['b']);
    });

    it('replaces the selection when the item outside the checkbox is clicked', async () => {
      const { user } = await render(<TestListbox multiple="opt-in" defaultValue={['a']} />);

      await user.click(screen.getByRole('option', { name: 'c' }));

      expect(selectedOptions()).toEqual(['c']);
    });
  });

  it('selects only its item with single selection', async () => {
    const { user } = await render(<TestListbox multiple={false} defaultValue="a" />);

    await user.click(screen.getByTestId('checkbox-c'));

    expect(selectedOptions()).toEqual(['c']);
  });
});
