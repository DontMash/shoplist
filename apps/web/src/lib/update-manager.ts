import { registerSW as registerPwaServiceWorker } from 'virtual:pwa-register';
import type { AvailableUpdate, UpdateListener, UpdateManager } from './update-manager-types';

const UPDATE_CHECK_THROTTLE_MS = 60_000;
const ACTIVATION_TIMEOUT_MS = 10_000;

type RegisterServiceWorker = typeof registerPwaServiceWorker;

export interface UpdateManagerOptions {
  document?: Document;
  window?: Window;
  now?: () => number;
  registerSW?: RegisterServiceWorker;
  onCheckError?: (error: unknown) => void;
  onRegisterError?: (error: unknown) => void;
}

/**
 * Adapt vite-plugin-pwa's registration callbacks and browser lifecycle events
 * to the small interface consumed by the application boundary.
 */
export function createUpdateManager(options: UpdateManagerOptions = {}): UpdateManager {
  const documentRef = options.document ?? (typeof document === 'undefined' ? undefined : document);
  const windowRef = options.window ?? (typeof window === 'undefined' ? undefined : window);
  const registerSW = options.registerSW ?? registerPwaServiceWorker;
  const now = options.now ?? (() => Date.now());
  const listeners = new Set<UpdateListener>();

  let registration: ServiceWorkerRegistration | undefined;
  let updateSW: ((reloadPage?: boolean) => Promise<void>) | undefined;
  let waitingWorker: ServiceWorker | undefined;
  let waitingUpdateReported = false;
  let fallbackUpdateId: symbol | undefined;
  let lastCheckAt: number | undefined;
  let lifecycleStarted = false;
  let disposed = false;
  let documentWasHidden = documentRef?.visibilityState === 'hidden';

  const reportUpdate = (): void => {
    waitingUpdateReported = true;
    const waiting = registration?.waiting;
    if (waiting && waiting === waitingWorker) return;
    if (waiting) waitingWorker = waiting;
    else fallbackUpdateId = Symbol('waiting-update');

    const update: AvailableUpdate = { id: waiting ?? fallbackUpdateId };
    for (const listener of listeners) {
      try {
        listener(update);
      } catch (error) {
        // A participant-facing update notification must not interfere with
        // service-worker registration or another listener.
        options.onCheckError?.(error);
      }
    }
  };

  const checkForUpdate = async (force = false): Promise<void> => {
    if (disposed || !registration?.update) return;
    const currentTime = now();
    if (!force && lastCheckAt !== undefined && currentTime - lastCheckAt < UPDATE_CHECK_THROTTLE_MS) return;
    lastCheckAt = currentTime;
    try {
      await registration.update();
    } catch (error) {
      // Offline startup and a temporarily unavailable server are expected
      // failure modes. The cached app remains usable and lifecycle checks can
      // try again after the throttle expires.
      options.onCheckError?.(error);
    }
  };

  const onVisibilityChange = (): void => {
    if (!documentRef) return;
    const isHidden = documentRef.visibilityState === 'hidden';
    const becameVisible = documentWasHidden && !isHidden;
    documentWasHidden = isHidden;
    if (becameVisible) void checkForUpdate();
  };
  const onOnline = (): void => { void checkForUpdate(); };

  const startLifecycleListeners = (): void => {
    if (lifecycleStarted || disposed) return;
    lifecycleStarted = true;
    documentRef?.addEventListener('visibilitychange', onVisibilityChange);
    windowRef?.addEventListener('online', onOnline);
  };

  const register = (): void => {
    if (disposed || updateSW) return;
    startLifecycleListeners();
    try {
      updateSW = registerSW({
        immediate: true,
        // The custom worker reloads every controlled client after activation.
        // Suppress the plugin's default reload of only the initiating client.
        onNeedReload: () => {},
        onNeedRefresh: reportUpdate,
        onRegisteredSW: (_scriptUrl, registered) => {
          registration = registered;
          void checkForUpdate(true);
        },
        onRegisterError: (error) => {
          options.onRegisterError?.(error);
        },
      });
    } catch (error) {
      // Registration is enhancement-only. Keep the app rendered if the
      // browser rejects service-worker setup synchronously.
      options.onRegisterError?.(error);
    }
  };

  const subscribe = (listener: UpdateListener): (() => void) => {
    if (disposed) return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  const activateWaitingWorker = async (): Promise<void> => {
    if (disposed) throw new Error('The update manager has been disposed');
    if (!updateSW) throw new Error('The service worker is not registered');

    const serviceWorker = windowRef?.navigator.serviceWorker;
    const waitingWorkerWasPresent = Boolean(registration?.waiting || waitingUpdateReported);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controllerChanged = () => {};
    const activation = serviceWorker && waitingWorkerWasPresent
      ? new Promise<void>((resolve, reject) => {
        const finish = (error?: unknown) => {
          serviceWorker.removeEventListener('controllerchange', controllerChanged);
          if (timer) clearTimeout(timer);
          if (error) reject(error);
          else resolve();
        };
        controllerChanged = () => finish();
        serviceWorker.addEventListener('controllerchange', controllerChanged);
        timer = setTimeout(() => finish(new Error('The service worker did not take control')), ACTIVATION_TIMEOUT_MS);
      })
      : Promise.resolve();

    try {
      // The custom worker handles SKIP_WAITING and navigates every controlled
      // Shoplist window. Wait for control to change before declaring explicit
      // activation successful; otherwise the banner remains retryable.
      await updateSW(false);
      await activation;
    } catch (error) {
      serviceWorker?.removeEventListener('controllerchange', controllerChanged);
      if (timer) clearTimeout(timer);
      throw error;
    }
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    documentRef?.removeEventListener('visibilitychange', onVisibilityChange);
    windowRef?.removeEventListener('online', onOnline);
    listeners.clear();
  };

  return { register, subscribe, checkForUpdate: () => checkForUpdate(), activateWaitingWorker, dispose };
}

export { UPDATE_CHECK_THROTTLE_MS };
