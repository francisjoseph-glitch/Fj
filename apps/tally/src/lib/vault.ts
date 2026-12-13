import { isSealed, open, seal, type Sealed, type VaultKey } from './crypto';
import { parseState, STORAGE_KEY } from './storage';
import type { AppState } from './types';

export const VAULT_KEY = 'tally:vault:v1';

/** The encrypted store, if one exists. */
export function readVault(storage: Storage = localStorage): Sealed | null {
  try {
    const text = storage.getItem(VAULT_KEY);
    if (!text) return null;
    const parsed = JSON.parse(text);
    return isSealed(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Data saved by version 0.1, before encryption. Read once to migrate, then deleted. */
export function readLegacyPlaintext(storage: Storage = localStorage): AppState | null {
  try {
    const text = storage.getItem(STORAGE_KEY);
    return text ? parseState(JSON.parse(text)) : null;
  } catch {
    return null;
  }
}

export async function writeVault(vk: VaultKey, state: AppState, storage: Storage = localStorage): Promise<boolean> {
  try {
    const sealed = await seal(vk, state);
    storage.setItem(VAULT_KEY, JSON.stringify(sealed));
    // Never leave an unencrypted copy behind.
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export async function unlockVault(passcode: string, sealed: Sealed): Promise<{ state: AppState; vk: VaultKey }> {
  const { data, vk } = await open(passcode, sealed);
  return { state: parseState(data), vk };
}

export function eraseEverything(storage: Storage = localStorage): void {
  storage.removeItem(VAULT_KEY);
  storage.removeItem(STORAGE_KEY);
}

/** Encrypted backup file contents. Opening it needs the passcode that was in use when it was made. */
export async function makeBackup(vk: VaultKey, state: AppState): Promise<string> {
  const sealed = await seal(vk, state);
  return JSON.stringify({ app: 'tally', kind: 'encrypted-backup', createdAt: new Date().toISOString(), ...sealed }, null, 2);
}

export function readBackupFile(text: string): Sealed | null {
  try {
    const parsed = JSON.parse(text);
    return parsed?.app === 'tally' && isSealed(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
