export interface AvailableUpdate {
  /** Identity of the waiting worker, stable for this page lifetime. */
  id: unknown;
}

export type UpdateListener = (update: AvailableUpdate) => void;

/**
 * The application-facing seam for frontend release updates. Browser service
 * worker APIs are deliberately kept behind this interface so the rendered app
 * can be tested without depending on the PWA plugin.
 */
export interface UpdateManager {
  register: () => void;
  subscribe: (listener: UpdateListener) => () => void;
  checkForUpdate: () => Promise<void>;
  activateWaitingWorker: () => Promise<void>;
  dispose: () => void;
}

export function createNoopUpdateManager(): UpdateManager {
  return {
    register: () => {},
    subscribe: () => () => {},
    checkForUpdate: async () => {},
    activateWaitingWorker: async () => {},
    dispose: () => {},
  };
}
