import { useCallback, useEffect, useState } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { Button } from './components/ui/button';
import { Alert, AlertDescription, AlertTitle } from './components/ui/alert';
import { DialogHost } from './components/dialog-host';
import { NotificationToaster, notify } from './components/notification-toaster';
import { HomePage } from './pages/home-page';
import { JoinPage } from './pages/join-page';
import { ListPage } from './pages/list-page';
import { createNoopUpdateManager, type AvailableUpdate, type UpdateManager } from './lib/update-manager-types';
import { useDialogStore } from './stores/dialog-store';
import { useSavedListsStore } from './stores/saved-lists-store';

const defaultUpdateManager = createNoopUpdateManager();
const UPDATE_WARNING = 'Reloading will update Shoplist in every open tab or installed Shoplist window. Finish any open forms and wait for changes to sync first. Any unsaved or unsynced changes will be lost.';

interface UpdateBannerProps {
  activationFailed: boolean;
  activationPending: boolean;
  onReload: () => void;
  onDismiss: () => void;
  onRetry: () => void;
}

function UpdateBanner({
  activationFailed,
  activationPending,
  onReload,
  onDismiss,
  onRetry,
}: UpdateBannerProps) {
  return (
    <Alert
      className="update-banner"
      variant={activationFailed ? 'destructive' : 'default'}
      role="region"
      aria-label="Shoplist update available"
      aria-live="polite"
    >
      <div className="update-banner-copy">
        <AlertTitle>A new Shoplist update is ready.</AlertTitle>
        {activationFailed && (
          <AlertDescription role="alert">Shoplist could not activate the update. Your current release is still running.</AlertDescription>
        )}
      </div>
      <div className="update-banner-actions">
        {activationFailed ? (
          <Button type="button" variant="danger" disabled={activationPending} onClick={onRetry}>
            {activationPending ? 'Retrying…' : 'Retry'}
          </Button>
        ) : (
          <Button type="button" variant="primary" onClick={onReload}>Reload</Button>
        )}
        <Button type="button" variant="ghost" onClick={onDismiss}>Dismiss</Button>
      </div>
    </Alert>
  );
}

export interface AppProps {
  updateManager?: UpdateManager;
}

export function App({ updateManager = defaultUpdateManager }: AppProps = {}) {
  const [route] = useLocation();
  const lists = useSavedListsStore((state) => state.lists);
  const closeDialog = useDialogStore((state) => state.closeDialog);
  const openConfirm = useDialogStore((state) => state.openConfirm);
  const [availableUpdate, setAvailableUpdate] = useState<AvailableUpdate | null>(null);
  const [dismissedUpdateId, setDismissedUpdateId] = useState<unknown>();
  const [activationFailed, setActivationFailed] = useState(false);
  const [activationPending, setActivationPending] = useState(false);

  useEffect(() => {
    setAvailableUpdate(null);
    setDismissedUpdateId(undefined);
    setActivationFailed(false);
    const unsubscribe = updateManager.subscribe((update) => {
      setAvailableUpdate(update);
      setActivationFailed(false);
      setDismissedUpdateId((dismissed: unknown) => Object.is(dismissed, update.id) ? dismissed : undefined);
    });
    updateManager.register();
    return () => {
      unsubscribe();
      updateManager.dispose();
    };
  }, [updateManager]);

  useEffect(() => {
    let wasHidden = document.visibilityState === 'hidden';
    const onVisibilityChange = () => {
      const isHidden = document.visibilityState === 'hidden';
      if (wasHidden && !isHidden) setDismissedUpdateId(undefined);
      wasHidden = isHidden;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    closeDialog();
  }, [closeDialog, route]);

  useEffect(() => {
    const online = () => notify('Back online');
    const offline = () => notify('You are offline');
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, []);

  const activateUpdate = useCallback(() => {
    setActivationPending(true);
    setActivationFailed(false);
    void updateManager.activateWaitingWorker()
      .then(() => setAvailableUpdate(null))
      .catch(() => setActivationFailed(true))
      .finally(() => setActivationPending(false));
  }, [updateManager]);

  const requestReload = useCallback(() => {
    openConfirm({
      title: 'Update Shoplist?',
      body: UPDATE_WARNING,
      confirmLabel: 'Reload all tabs',
      danger: true,
      onConfirm: activateUpdate,
    });
  }, [activateUpdate, openConfirm]);

  const dismissUpdate = useCallback(() => {
    if (availableUpdate) setDismissedUpdateId(availableUpdate.id);
  }, [availableUpdate]);

  const updateVisible = availableUpdate && !Object.is(dismissedUpdateId, availableUpdate.id);

  return (
    <NotificationToaster>
      {updateVisible && (
        <UpdateBanner
          activationFailed={activationFailed}
          activationPending={activationPending}
          onReload={requestReload}
          onDismiss={dismissUpdate}
          onRetry={activateUpdate}
        />
      )}
      <main id="app">
        <Switch>
          <Route path="/list/:id">
            {({ id }: { id: string }) => lists.some((entry) => entry.id === id) ? <ListPage id={id} /> : <JoinPage id={id} />}
          </Route>
          <Route path="/join/:id">
            {({ id }: { id: string }) => <JoinPage id={id} />}
          </Route>
          <Route>
            <HomePage />
          </Route>
        </Switch>
      </main>
      <DialogHost />
    </NotificationToaster>
  );
}

export { UPDATE_WARNING };
