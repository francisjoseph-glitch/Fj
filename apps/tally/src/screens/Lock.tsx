import { useState, type FormEvent } from 'react';
import { MIN_PASSCODE, newVaultKey, WrongPasscodeError, type Sealed, type VaultKey } from '../lib/crypto';
import { emptyState } from '../lib/storage';
import type { AppState } from '../lib/types';
import { eraseEverything, unlockVault, writeVault } from '../lib/vault';

type Unlocked = (state: AppState, vk: VaultKey) => void;

function PassField({ label, value, onChange, autoFocus, autoComplete }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
  autoComplete: 'new-password' | 'current-password';
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type="password" value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} autoComplete={autoComplete} />
    </label>
  );
}

/** First run (or after upgrading from the unencrypted version): choose a passcode. */
export function SetupPasscode({ legacy, onDone }: { legacy: AppState | null; onDone: Unlocked }) {
  const [pass, setPass] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tooShort = pass.length < MIN_PASSCODE;
  const mismatch = again.length > 0 && again !== pass;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (tooShort || pass !== again) return;
    setBusy(true);
    try {
      const vk = await newVaultKey(pass);
      const state = legacy ?? emptyState();
      if (!(await writeVault(vk, state))) throw new Error('save');
      onDone(state, vk);
    } catch {
      setError("Couldn't save on this device. If you're in private browsing, open Tally in a normal tab.");
      setBusy(false);
    }
  }

  return (
    <main className="app">
      <div className="hero">
        <h1>Tally</h1>
        <p className="muted">Choose a passcode. It encrypts your diary, weight and profile on this phone, and you'll enter it when you open Tally.</p>
      </div>
      <form className="card stack" onSubmit={submit}>
        {legacy && <p className="notice">Your existing data will be moved into the encrypted store.</p>}
        <PassField label={`Passcode (at least ${MIN_PASSCODE} characters)`} value={pass} onChange={setPass} autoFocus autoComplete="new-password" />
        <PassField label="Type it again" value={again} onChange={setAgain} autoComplete="new-password" />
        {mismatch && <p className="small" style={{ color: 'var(--danger)' }}>Those don't match.</p>}
        <p className="small muted">
          Longer is stronger: a few words beats a short number. There's no reset, because nobody else holds your key. If
          you forget it, your data can't be recovered, so keep a backup.
        </p>
        {error && <p className="notice error">{error}</p>}
        <button className="btn primary block" type="submit" disabled={tooShort || pass !== again || busy}>
          {busy ? 'Encrypting…' : 'Set passcode'}
        </button>
      </form>
    </main>
  );
}

export function Unlock({ sealed, onUnlocked, onErased }: { sealed: Sealed; onUnlocked: Unlocked; onErased: () => void }) {
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmErase, setConfirmErase] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!pass) return;
    setBusy(true);
    setError(null);
    try {
      const { state, vk } = await unlockVault(pass, sealed);
      onUnlocked(state, vk);
    } catch (err) {
      setError(err instanceof WrongPasscodeError ? 'Wrong passcode. Try again.' : "Couldn't unlock. Try again.");
      setBusy(false);
      setPass('');
    }
  }

  return (
    <main className="app">
      <div className="hero">
        <h1>Tally</h1>
        <p className="muted">Locked. Enter your passcode.</p>
      </div>
      <form className="card stack" onSubmit={submit}>
        <PassField label="Passcode" value={pass} onChange={setPass} autoFocus autoComplete="current-password" />
        {error && <p className="notice error" role="alert">{error}</p>}
        <button className="btn primary block" type="submit" disabled={!pass || busy}>
          {busy ? 'Unlocking…' : 'Unlock'}
        </button>
      </form>
      {!confirmErase ? (
        <button className="btn ghost block" onClick={() => setConfirmErase(true)}>Forgot passcode?</button>
      ) : (
        <div className="card stack">
          <p>Without the passcode your data can't be decrypted. You can erase it and start again, or restore an encrypted backup later if you remember that backup's passcode.</p>
          <button
            className="btn danger block"
            onClick={() => {
              eraseEverything();
              onErased();
            }}
          >
            Erase all data and start again
          </button>
          <button className="btn block" onClick={() => setConfirmErase(false)}>Cancel</button>
        </div>
      )}
    </main>
  );
}
