import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type Dispatch, type ReactNode } from 'react';
import { loadState, saveState } from '../lib/storage';
import { calculateTargets } from '../lib/targets';
import type { AppState, Targets } from '../lib/types';
import { reducer, type Action } from './reducer';

interface Store {
  state: AppState;
  dispatch: Dispatch<Action>;
  targets: Targets | null;
  /** False when the browser refused to save (storage full or private mode). */
  saved: boolean;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children, initial }: { children: ReactNode; initial?: AppState }) {
  const [state, dispatch] = useReducer(reducer, initial, (init) => init ?? loadState());
  const [saved, setSaved] = useState(true);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setSaved(saveState(state));
  }, [state]);

  const targets = useMemo(() => {
    if (state.settings.customTargets) return state.settings.customTargets;
    return state.profile ? calculateTargets(state.profile) : null;
  }, [state.profile, state.settings.customTargets]);

  const value = useMemo(() => ({ state, dispatch, targets, saved }), [state, targets, saved]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}
