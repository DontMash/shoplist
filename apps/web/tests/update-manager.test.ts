import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { registerSW } = vi.hoisted(() => ({ registerSW: vi.fn() }));
vi.mock('virtual:pwa-register', () => ({ registerSW }));

import { createUpdateManager } from '../src/lib/update-manager';

type RegistrationCallbacks = {
  onNeedRefresh?: () => void;
  onRegisteredSW?: (url: string, registration: ServiceWorkerRegistration | undefined) => void;
};

describe('service-worker update manager', () => {
  let callbacks: RegistrationCallbacks;
  let updateSW: ReturnType<typeof vi.fn>;
  let registration: ServiceWorkerRegistration;
  let now: number;

  beforeEach(() => {
    now = 0;
    updateSW = vi.fn(async () => {});
    registration = { update: vi.fn(async () => {}) } as unknown as ServiceWorkerRegistration;
    registerSW.mockImplementation((options: RegistrationCallbacks) => {
      callbacks = options;
      return updateSW;
    });
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  });

  afterEach(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    vi.restoreAllMocks();
    registerSW.mockReset();
  });

  it('checks on registration, throttles lifecycle checks, and removes listeners on dispose', async () => {
    const checkError = vi.fn();
    const manager = createUpdateManager({ now: () => now, onCheckError: checkError });
    manager.register();
    expect(registerSW).toHaveBeenCalledWith(expect.objectContaining({ immediate: true }));

    callbacks.onRegisteredSW?.('/service-worker.js', registration);
    await Promise.resolve();
    expect(registration.update).toHaveBeenCalledTimes(1);

    now = 30_000;
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('online'));
    await Promise.resolve();
    expect(registration.update).toHaveBeenCalledTimes(1);

    now = 60_000;
    window.dispatchEvent(new Event('online'));
    await Promise.resolve();
    expect(registration.update).toHaveBeenCalledTimes(2);

    manager.dispose();
    now = 120_000;
    window.dispatchEvent(new Event('online'));
    await Promise.resolve();
    expect(registration.update).toHaveBeenCalledTimes(2);
    expect(checkError).not.toHaveBeenCalled();
  });

  it('reports a replacement worker but not repeated notifications for the same worker', () => {
    const manager = createUpdateManager();
    const available = vi.fn();
    manager.subscribe(available);
    manager.register();

    const worker = {} as ServiceWorker;
    (registration as ServiceWorkerRegistration & { waiting: ServiceWorker }).waiting = worker;
    callbacks.onRegisteredSW?.('/service-worker.js', registration);
    callbacks.onNeedRefresh?.();
    callbacks.onNeedRefresh?.();
    expect(available).toHaveBeenCalledTimes(1);

    const replacement = {} as ServiceWorker;
    (registration as ServiceWorkerRegistration & { waiting: ServiceWorker }).waiting = replacement;
    callbacks.onNeedRefresh?.();
    expect(available).toHaveBeenCalledTimes(2);
  });

  it('waits for the new worker to take control before reporting activation success', async () => {
    let controllerChanged: (() => void) | undefined;
    const serviceWorker = {
      addEventListener: vi.fn((_type: string, listener: () => void) => { controllerChanged = listener; }),
      removeEventListener: vi.fn(),
    };
    const fakeWindow = {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      navigator: { serviceWorker },
    } as unknown as Window;
    const waiting = {} as ServiceWorker;
    (registration as ServiceWorkerRegistration & { waiting: ServiceWorker }).waiting = waiting;
    const manager = createUpdateManager({ window: fakeWindow });
    manager.register();
    callbacks.onRegisteredSW?.('/service-worker.js', registration);

    const activation = manager.activateWaitingWorker();
    await Promise.resolve();
    expect(updateSW).toHaveBeenCalledWith(false);
    expect(controllerChanged).toBeDefined();
    controllerChanged?.();
    await expect(activation).resolves.toBeUndefined();
    expect(serviceWorker.removeEventListener).toHaveBeenCalledWith('controllerchange', expect.any(Function));
  });

  it('keeps routine check failures non-fatal and propagates explicit activation failures', async () => {
    const checkError = vi.fn();
    const updateError = new Error('offline');
    registration.update = vi.fn(async () => { throw updateError; });
    const manager = createUpdateManager({ onCheckError: checkError });
    manager.register();
    callbacks.onRegisteredSW?.('/service-worker.js', registration);
    await Promise.resolve();
    expect(checkError).toHaveBeenCalledWith(updateError);

    const activationError = new Error('activation failed');
    updateSW.mockRejectedValueOnce(activationError);
    await expect(manager.activateWaitingWorker()).rejects.toBe(activationError);
    expect(updateSW).toHaveBeenCalledWith(false);
  });
});
