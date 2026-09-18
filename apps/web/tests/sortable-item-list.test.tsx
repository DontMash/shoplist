import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SortableItemList } from '../src/components/list/sortable-item-list';

const { createSortable, sortableOptions } = vi.hoisted(() => ({
  createSortable: vi.fn(),
  sortableOptions: { current: null as Record<string, any> | null },
}));

vi.mock('sortablejs', () => ({
  default: {
    create: createSortable,
  },
}));

const items = [
  { id: 'one', name: 'One', collected: false },
  { id: 'two', name: 'Two', collected: false },
];

function connection() {
  return { option: vi.fn(), sort: vi.fn(), destroy: vi.fn() };
}

describe('sortable item list', () => {
  beforeEach(() => {
    createSortable.mockReset();
    sortableOptions.current = null;
    createSortable.mockImplementation((_element: HTMLElement, options: Record<string, any>) => {
      sortableOptions.current = options;
      return connection();
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it('commits the React item order when a drag ends', () => {
    const onReorder = vi.fn();
    const view = render(
      <SortableItemList items={items} groupCollected revision={0} onReorder={onReorder}>
        <li data-id="one" data-collected="false">One</li>
        <li data-id="two" data-collected="false">Two</li>
      </SortableItemList>,
    );
    const list = view.container.querySelector('ul')!;
    sortableOptions.current?.onStart({ from: list });
    list.append(list.children[0]);
    sortableOptions.current?.onEnd({ to: list, oldIndex: 0, newIndex: 1 });

    expect(onReorder).toHaveBeenCalledWith(['two', 'one']);
  });

  it('does not allow a collected item to cross the grouping boundary', () => {
    render(
      <SortableItemList items={items} groupCollected revision={0} onReorder={vi.fn()}>
        <li data-id="one" data-collected="false">One</li>
        <li data-id="two" data-collected="true">Two</li>
      </SortableItemList>,
    );
    const list = document.querySelector('ul')!;
    const options = sortableOptions.current!;
    expect(options.onMove({ dragged: list.children[0], related: list.children[1] })).toBe(false);
    expect(options.onMove({ dragged: list.children[0], related: list.children[0] })).toBe(true);
  });

  it('cancels a drag when the accepted revision changes', async () => {
    const onDragCancel = vi.fn();
    const onDragStateChange = vi.fn();
    const sort = connection();
    createSortable.mockImplementation((_element: HTMLElement, options: Record<string, any>) => {
      sortableOptions.current = options;
      return sort;
    });
    const view = render(
      <SortableItemList items={items} groupCollected revision={1} onReorder={vi.fn()} onDragStateChange={onDragStateChange} onDragCancel={onDragCancel}>
        <li data-id="one" data-collected="false">One</li>
        <li data-id="two" data-collected="false">Two</li>
      </SortableItemList>,
    );
    const list = view.container.querySelector('ul')!;
    sortableOptions.current?.onStart({ from: list });
    expect(onDragStateChange).toHaveBeenCalledWith(true);
    view.rerender(
      <SortableItemList items={[items[1], items[0]]} groupCollected revision={2} onReorder={vi.fn()} onDragCancel={onDragCancel}>
        <li data-id="two" data-collected="false">Two</li>
        <li data-id="one" data-collected="false">One</li>
      </SortableItemList>,
    );

    await waitFor(() => expect(sort.sort).toHaveBeenCalledWith(['two', 'one'], false));
    expect(onDragCancel).toHaveBeenCalledOnce();
  });
});
