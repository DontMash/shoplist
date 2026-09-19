import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('workbox-precaching', () => ({
  cleanupOutdatedCaches: vi.fn(),
  createHandlerBoundToURL: vi.fn(() => vi.fn()),
  precacheAndRoute: vi.fn(),
}));
vi.mock('workbox-routing', () => ({
  NavigationRoute: class NavigationRoute {},
  registerRoute: vi.fn(),
}));

type WorkerEvent = {
  data?: unknown;
  notification?: { close: () => void; data?: unknown };
  waitUntil: (promise: Promise<unknown>) => void;
};

describe('custom service worker boundary', () => {
  const listeners = new Map<string, (event: WorkerEvent) => void>();
  const navigate = vi.fn(async (_url: string) => null);
  const focus = vi.fn(async () => {});
  const windows = [
    { url: 'https://shoplist.test/#/list/abcd', navigate, focus },
    { url: 'https://shoplist.test/#/join/efgh', navigate, focus },
  ];
  const matchAll = vi.fn(async () => windows);
  const claim = vi.fn(async () => {});
  const skipWaiting = vi.fn(async () => {});
  const showNotification = vi.fn(async () => {});
  const workerScope = {
    __WB_MANIFEST: [],
    addEventListener: (type: string, listener: (event: WorkerEvent) => void) => listeners.set(type, listener),
    clients: { claim, matchAll, openWindow: vi.fn(async () => null) },
    location: { origin: 'https://shoplist.test' },
    registration: { showNotification },
    skipWaiting,
  };

  beforeAll(async () => {
    Object.defineProperty(globalThis, 'self', { configurable: true, value: workerScope });
    await import('../src/service-worker');
  });

  it('does not reload on initial activation, then reloads controlled clients at their hash URLs after confirmation', async () => {
    const initialActivationWaits: Promise<unknown>[] = [];
    listeners.get('activate')?.({ waitUntil: (promise) => initialActivationWaits.push(promise) });
    await Promise.all(initialActivationWaits);
    expect(claim).toHaveBeenCalledTimes(1);
    expect(matchAll).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();

    const messageWaits: Promise<unknown>[] = [];
    listeners.get('message')?.({
      data: { type: 'SKIP_WAITING' },
      waitUntil: (promise) => messageWaits.push(promise),
    });
    await Promise.all(messageWaits);
    expect(skipWaiting).toHaveBeenCalledTimes(1);

    const activationWaits: Promise<unknown>[] = [];
    listeners.get('activate')?.({ waitUntil: (promise) => activationWaits.push(promise) });
    await Promise.all(activationWaits);
    expect(claim).toHaveBeenCalledTimes(2);
    expect(matchAll).toHaveBeenCalledWith({ type: 'window' });
    expect(navigate).toHaveBeenNthCalledWith(1, windows[0].url);
    expect(navigate).toHaveBeenNthCalledWith(2, windows[1].url);
  });

  it('keeps push and notification-click handling alongside activation', async () => {
    const pushWaits: Promise<unknown>[] = [];
    listeners.get('push')?.({
      data: { json: () => ({ title: 'List changed', body: 'Milk was added.' }) },
      waitUntil: (promise) => pushWaits.push(promise),
    });
    await Promise.all(pushWaits);
    expect(showNotification).toHaveBeenCalledWith('List changed', expect.objectContaining({ body: 'Milk was added.' }));

    navigate.mockClear();
    const close = vi.fn();
    const clickWaits: Promise<unknown>[] = [];
    listeners.get('notificationclick')?.({
      notification: { close, data: { listId: 'abcd' } },
      waitUntil: (promise) => clickWaits.push(promise),
    });
    await Promise.all(clickWaits);
    expect(close).toHaveBeenCalledTimes(1);
    expect(focus).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('https://shoplist.test/#/list/abcd');
  });
});
