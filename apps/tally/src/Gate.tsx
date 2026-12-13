import { useCallback, useState } from 'react';
import { App } from './App';
import type { Sealed, VaultKey } from './lib/crypto';
import type { AppState } from './lib/types';
import { readLegacyPlaintext, readVault } from './lib/vault';
import { SetupPasscode, Unlock } from './screens/Lock';
import { StoreProvider } from './state/store';

type Phase =
  | { kind: 'setup'; legacy: AppState | null }
  | { kind: 'locked'; sealed: Sealed }
  | { kind: 'open'; state: AppState; vk: VaultKey; session: number };

function initialPhase(): Phase {
  const sealed = readVault();
  return sealed ? { kind: 'locked', sealed } : { kind: 'setup', legacy: readLegacyPlaintext() };
}

/** Nothing renders or decrypts until the passcode is entered. Locking drops the decrypted data from memory. */
export function Gate() {
  const [phase, setPhase] = useState<Phase>(initialPhase);
  const open = useCallback((state: AppState, vk: VaultKey) => setPhase({ kind: 'open', state, vk, session: Date.now() }), []);
  const lock = useCallback(() => setPhase(initialPhase()), []);

  if (phase.kind === 'setup') return <SetupPasscode legacy={phase.legacy} onDone={open} />;
  if (phase.kind === 'locked') return <Unlock sealed={phase.sealed} onUnlocked={open} onErased={() => setPhase(initialPhase())} />;
  return (
    <StoreProvider key={phase.session} initial={phase.state} vaultKey={phase.vk} onLock={lock}>
      <App />
    </StoreProvider>
  );
}
