import {
  createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type Dispatch, type ReactNode,
} from 'react';
import type { VaultKey } from '../lib/crypto';
import { targetsForDate, withExercise, type DayTargets } from '../lib/goals';
import { calculateTargets } from '../lib/targets';
import type { AppState, Targets } from '../lib/types';
import { writeVault } from '../lib/vault';
import { reducer, type Action } from './reducer';

/** Lock again after this long in the background. */
export const AUTO_LOCK_MS = 5 * 60 * 1000;

interface Store {
  state: AppState;
  dispatch: Dispatch<Action>;
  /** Everyday targets, before weekday overrides and exercise. */
  targets: Targets | null;
  /** A date's targets: weekday override, plus any exercise added back. */
  targetsFor: (date: string) => DayTargets | null;
  /** False when the browser refused to save (storage full or private mode). */
  saved: boolean;
  vk: VaultKey;
  /** Switch to a new key (after a passcode change) and re-encrypt straight away. */
  rekey: (vk: VaultKey) => Promise<boolean>;
  lock: () => void;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children, initial, vaultKey, onLock }: {
  children: ReactNode;
  initial: AppState;
  vaultKey: VaultKey;
  onLock: () => void;
}) {
  const [state, dispatch] = useReducer(reducer, initial);
  const [saved, setSaved] = useState(true);
  const [vk, setVk] = useState(vaultKey);
  const latest = useRef(state);
  const keyRef = useRef(vk);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = useRef(true);
  latest.current = state;
  keyRef.current = vk;

  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const ok = await writeVault(keyRef.current, latest.current);
    setSaved(ok);
    return ok;
  }, []);

  // Save (encrypted) shortly after each change.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 250);
  }, [state, flush]);

  const lock = useCallback(() => {
    flush().finally(onLock);
  }, [flush, onLock]);

  // Save when the app is hidden, and lock if it stayed hidden for a while.
  useEffect(() => {
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        flush();
      } else if (hiddenAt && Date.now() - hiddenAt > AUTO_LOCK_MS) {
        lock();
      }
    };
    const onPageHide = () => void flush();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [flush, lock]);

  const rekey = useCallback(async (next: VaultKey) => {
    keyRef.current = next;
    setVk(next);
    return flush();
  }, [flush]);

  const targets = useMemo(() => {
    if (state.settings.customTargets) return state.settings.customTargets;
    return state.profile ? calculateTargets(state.profile) : null;
  }, [state.profile, state.settings.customTargets]);

  const targetsFor = useCallback(
    (date: string): DayTargets | null => {
      if (!targets) return null;
      const exerciseKj = state.exercises.filter((x) => x.date === date).reduce((t, x) => t + x.kj, 0);
      return withExercise(targetsForDate(date, targets, state.settings), exerciseKj, state.settings.exercise);
    },
    [targets, state.exercises, state.settings],
  );

  const value = useMemo(
    () => ({ state, dispatch, targets, targetsFor, saved, vk, rekey, lock }),
    [state, targets, targetsFor, saved, vk, rekey, lock],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}
