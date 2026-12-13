import { beforeEach, describe, expect, it } from 'vitest';
import { newVaultKey, open, seal, WrongPasscodeError } from './crypto';
import { emptyState, STORAGE_KEY } from './storage';
import { makeBackup, readBackupFile, readLegacyPlaintext, readVault, unlockVault, VAULT_KEY, writeVault } from './vault';

const FAST = 1000; // tests use few iterations; the app uses 600,000

const state = {
  ...emptyState(),
  profile: { sex: 'female', birthYear: 1990, heightCm: 165, weightKg: 68, activity: 'light', goal: 'lose', rateKg: 0.5 },
} as ReturnType<typeof emptyState>;

describe('encryption', () => {
  beforeEach(() => localStorage.clear());

  it('round-trips data with the right passcode', async () => {
    const vk = await newVaultKey('correct horse', FAST);
    const sealed = await seal(vk, { hello: 'world' });
    expect((await open('correct horse', sealed)).data).toEqual({ hello: 'world' });
  });

  it('rejects a wrong passcode', async () => {
    const vk = await newVaultKey('correct horse', FAST);
    const sealed = await seal(vk, { hello: 'world' });
    await expect(open('wrong horse', sealed)).rejects.toBeInstanceOf(WrongPasscodeError);
  });

  it('detects tampering', async () => {
    const vk = await newVaultKey('correct horse', FAST);
    const sealed = await seal(vk, { hello: 'world' });
    const flipped = sealed.ct.startsWith('A') ? 'B' + sealed.ct.slice(1) : 'A' + sealed.ct.slice(1);
    await expect(open('correct horse', { ...sealed, ct: flipped })).rejects.toBeInstanceOf(WrongPasscodeError);
  });

  it('uses a fresh IV and salt every time', async () => {
    const a = await newVaultKey('same pass', FAST);
    const b = await newVaultKey('same pass', FAST);
    expect(a.salt).not.toBe(b.salt);
    const s1 = await seal(a, state);
    const s2 = await seal(a, state);
    expect(s1.iv).not.toBe(s2.iv);
    expect(s1.ct).not.toBe(s2.ct);
  });

  it('stores nothing readable and removes the old plaintext copy', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    expect(readLegacyPlaintext()?.profile?.heightCm).toBe(165);
    const vk = await newVaultKey('correct horse', FAST);
    expect(await writeVault(vk, state)).toBe(true);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    const raw = localStorage.getItem(VAULT_KEY)!;
    expect(raw).not.toContain('165');
    expect(raw).not.toContain('profile');
    const { state: back } = await unlockVault('correct horse', readVault()!);
    expect(back).toEqual(state);
  });

  it('makes backups that need the passcode to open', async () => {
    const vk = await newVaultKey('correct horse', FAST);
    const file = await makeBackup(vk, state);
    expect(file).not.toContain('165');
    const sealed = readBackupFile(file)!;
    expect(sealed).not.toBeNull();
    await expect(unlockVault('nope nope', sealed)).rejects.toBeInstanceOf(WrongPasscodeError);
    expect((await unlockVault('correct horse', sealed)).state).toEqual(state);
    expect(readBackupFile('{"hello":1}')).toBeNull();
  });
});
