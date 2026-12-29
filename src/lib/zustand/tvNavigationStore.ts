import React from 'react';

type Listener = () => void;

interface TVNavigationState {
  /** Route key of the visible tab. */
  activeTabKey: string | null;
  /** Element the navigation rail moves to on D-pad right. */
  activeScreenFocusHandle: number | null;
  /** Tab that was visible when activeScreenFocusHandle was saved. */
  focusHandleTabKey: string | null;
}

const state: TVNavigationState = {
  activeTabKey: null,
  activeScreenFocusHandle: null,
  focusHandleTabKey: null,
};

const listeners = new Set<Listener>();

const emit = () => {
  listeners.forEach(l => l());
};

export const tvNavigationStore = {
  getState: (): TVNavigationState => state,
  subscribe: (listener: Listener): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  setActiveTabKey: (key: string | null) => {
    if (state.activeTabKey === key) return;
    state.activeTabKey = key;
    emit();
  },
  setActiveScreenFocusHandle: (handle: number | null) => {
    const nextTabKey = handle == null ? null : state.activeTabKey;
    if (
      state.activeScreenFocusHandle === handle &&
      state.focusHandleTabKey === nextTabKey
    ) {
      return;
    }
    state.activeScreenFocusHandle = handle;
    state.focusHandleTabKey = nextTabKey;
    emit();
  },
};

/** Rail target for the visible tab; null when the saved one belongs to another tab. */
export const selectRailFocusHandle = (s: TVNavigationState): number | null =>
  s.focusHandleTabKey === s.activeTabKey ? s.activeScreenFocusHandle : null;

/** Subscribe to the rail focus handle for the visible tab (reactive). */
export const useRailFocusHandle = (): number | null => {
  const [handle, setHandle] = React.useState<number | null>(() =>
    selectRailFocusHandle(state),
  );
  React.useEffect(() => {
    const update = () => setHandle(selectRailFocusHandle(state));
    update();
    return tvNavigationStore.subscribe(update);
  }, []);
  return handle;
};

export default tvNavigationStore;