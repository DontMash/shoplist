import { useEffect, useRef, type ReactNode } from 'react';
import Sortable from 'sortablejs';
import type { ListItem } from '../../lib/list';

interface SortableItemListProps {
  items: ListItem[];
  groupCollected: boolean;
  revision: number;
  onReorder: (itemIds: string[]) => void;
  onDragStateChange?: (dragging: boolean) => void;
  onDragCancel?: () => void;
  children: ReactNode;
}

function itemIds(element: HTMLElement): string[] {
  return Array.from(element.children)
    .map((child) => child.getAttribute('data-id'))
    .filter((id): id is string => Boolean(id));
}

function sameOrder(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

export function SortableItemList({
  items,
  groupCollected,
  revision,
  onReorder,
  onDragStateChange,
  onDragCancel,
  children,
}: SortableItemListProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const sortableRef = useRef<Sortable | null>(null);
  const draggingRef = useRef(false);
  const originalIdsRef = useRef<string[]>([]);
  const revisionRef = useRef(revision);
  const latestRef = useRef({ items, groupCollected, onReorder, onDragStateChange, onDragCancel });
  latestRef.current = { items, groupCollected, onReorder, onDragStateChange, onDragCancel };

  useEffect(() => {
    const element = listRef.current;
    if (!element) return undefined;

    const sortable = Sortable.create(element, {
      animation: 150,
      chosenClass: 'item-sortable-chosen',
      dragClass: 'item-sortable-drag',
      ghostClass: 'item-sortable-ghost',
      handle: '[data-drag-handle]',
      filter: 'input',
      onStart: (event) => {
        draggingRef.current = true;
        originalIdsRef.current = itemIds(event.from);
        latestRef.current.onDragStateChange?.(true);
      },
      onMove: (event) => {
        if (!latestRef.current.groupCollected || !event.related) return true;
        const draggedCollected = event.dragged.getAttribute('data-collected');
        const relatedCollected = event.related.getAttribute('data-collected');
        return draggedCollected === relatedCollected;
      },
      onEnd: (event) => {
        const nextIds = itemIds(event.to);
        const originalIds = originalIdsRef.current;
        const wasCanceled = !draggingRef.current;
        draggingRef.current = false;
        originalIdsRef.current = [];
        latestRef.current.onDragStateChange?.(false);
        if (wasCanceled || sameOrder(originalIds, nextIds)) return;
        latestRef.current.onReorder(nextIds);
      },
    });
    sortable.option('disabled', items.length < 2);
    sortableRef.current = sortable;

    return () => {
      draggingRef.current = false;
      sortable.destroy();
      sortableRef.current = null;
    };
  }, []);

  useEffect(() => {
    const previousRevision = revisionRef.current;
    revisionRef.current = revision;
    if (previousRevision === revision || !draggingRef.current) return;

    const sortable = sortableRef.current;
    const nextIds = items.map((item) => item.id);
    draggingRef.current = false;
    originalIdsRef.current = [];
    if (sortable) sortable.sort(nextIds, false);
    latestRef.current.onDragStateChange?.(false);
    latestRef.current.onDragCancel?.();
  }, [items, revision]);

  useEffect(() => {
    sortableRef.current?.option('disabled', items.length < 2);
  }, [items.length]);

  return <ul ref={listRef} className="items">{children}</ul>;
}

