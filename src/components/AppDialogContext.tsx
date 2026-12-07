import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import AppDialog, { AppDialogProps } from './AppDialog';

interface AppDialogState {
  visible: boolean;
  props: Omit<AppDialogProps, 'visible' | 'onDismiss'> | null;
}

interface AppDialogContextValue {
  showDialog: (props: Omit<AppDialogProps, 'visible' | 'onDismiss'>) => void;
  hideDialog: () => void;
}

const AppDialogContext = createContext<AppDialogContextValue | null>(null);

export function AppDialogProvider({ children }: { children: ReactNode }) {
  const [dialogState, setDialogState] = useState<AppDialogState>({ visible: false, props: null });

  const showDialog = useCallback((props: Omit<AppDialogProps, 'visible' | 'onDismiss'>) => {
    setDialogState({ visible: true, props });
  }, []);

  const hideDialog = useCallback(() => {
    setDialogState({ visible: false, props: null });
  }, []);

  return (
    <AppDialogContext.Provider value={{ showDialog, hideDialog }}>
      {children}
      {dialogState.visible && dialogState.props && (
        <AppDialog
          {...dialogState.props}
          visible={true}
          onDismiss={hideDialog}
        />
      )}
    </AppDialogContext.Provider>
  );
}

export function useAppDialog() {
  const context = useContext(AppDialogContext);
  if (!context) {
    throw new Error('useAppDialog must be used within AppDialogProvider');
  }
  return context;
}

// Export a simple function for non-React contexts
let globalShowDialog: (props: Omit<AppDialogProps, 'visible' | 'onDismiss'>) => void = () => {};
let globalHideDialog: () => void = () => {};

export function setGlobalDialogHandlers(
  show: (props: Omit<AppDialogProps, 'visible' | 'onDismiss'>) => void,
  hide: () => void
) {
  globalShowDialog = show;
  globalHideDialog = hide;
}

export function showAppDialog(props: Omit<AppDialogProps, 'visible' | 'onDismiss'>) {
  globalShowDialog(props);
}

export function hideAppDialog() {
  globalHideDialog();
}