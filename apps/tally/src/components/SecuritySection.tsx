import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { MIN_PASSCODE, newVaultKey, open as openSealed, WrongPasscodeError, type Sealed } from '../lib/crypto';
import { today } from '../lib/dates';
import { parseState } from '../lib/storage';
import { makeBackup, readBackupFile, readVault } from '../lib/vault';
import { useStore } from '../state/store';
import { Sheet } from './ui';

export function SecuritySection() {
  const { state, dispatch, vk, rekey, lock } = useStore();
  const [changing, setChanging] = useState(false);
  const [restoring, setRestoring] = useState<Sealed | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function download() {
    const blob = new Blob([await makeBackup(vk, state)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tally-backup-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMessage('Backup downloaded. It is encrypted with your current passcode.');
  }

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const sealed = readBackupFile(await file.text());
    if (sealed) setRestoring(sealed);
    else setMessage("That file isn't a Tally encrypted backup.");
  }

  return (
    <section className="card stack" aria-labelledby="security-title">
      <h2 id="security-title">Privacy and security</h2>
      <p className="small muted">
        Your diary, weight, profile and saved logins are encrypted on this phone with your passcode (AES-256). Nothing is
        uploaded unless you share a product to Open Food Facts. Tally locks itself after 5 minutes in the background.
      </p>
      <div className="row">
        <button className="btn" onClick={lock}>Lock now</button>
        <button className="btn" onClick={() => setChanging(true)}>Change passcode</button>
      </div>
      <div className="row">
        <button className="btn" onClick={download}>Download backup</button>
        <button className="btn" onClick={() => fileRef.current?.click()}>Restore backup</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={pick} />
      </div>
      {message && <p className="small" role="status">{message}</p>}
      {!confirmWipe ? (
        <button className="btn danger" onClick={() => setConfirmWipe(true)}>Delete all data</button>
      ) : (
        <div className="notice error stack">
          <p>This deletes everything on this phone and can't be undone.</p>
          <div className="row">
            <button className="btn danger" onClick={() => dispatch({ type: 'replaceAll', state: parseState({ version: 1 }) })}>Delete everything</button>
            <button className="btn" onClick={() => setConfirmWipe(false)}>Cancel</button>
          </div>
        </div>
      )}

      {changing && (
        <ChangePasscode
          onClose={() => setChanging(false)}
          onChanged={async (next) => {
            const ok = await rekey(next);
            setChanging(false);
            setMessage(ok ? 'Passcode changed. Older backups still need the old passcode.' : "Couldn't save with the new passcode.");
          }}
        />
      )}
      {restoring && (
        <RestoreSheet
          sealed={restoring}
          onClose={() => setRestoring(null)}
          onRestored={(count) => {
            setRestoring(null);
            setMessage(`Backup restored (${count} diary entries).`);
          }}
        />
      )}
    </section>
  );
}

function ChangePasscode({ onClose, onChanged }: { onClose: () => void; onChanged: (vk: Awaited<ReturnType<typeof newVaultKey>>) => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const valid = current.length > 0 && next.length >= MIN_PASSCODE && next === again;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      const sealed = readVault();
      if (sealed) await openSealed(current, sealed); // proves the current passcode
      onChanged(await newVaultKey(next));
    } catch (err) {
      setError(err instanceof WrongPasscodeError ? 'Current passcode is wrong.' : "Couldn't change the passcode.");
      setBusy(false);
    }
  }

  return (
    <Sheet title="Change passcode" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <label className="field"><span>Current passcode</span><input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} autoFocus /></label>
        <label className="field"><span>New passcode (at least {MIN_PASSCODE} characters)</span><input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></label>
        <label className="field"><span>Type it again</span><input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></label>
        {error && <p className="notice error">{error}</p>}
        <button className="btn primary block" type="submit" disabled={!valid || busy}>{busy ? 'Encrypting…' : 'Change passcode'}</button>
      </form>
    </Sheet>
  );
}

function RestoreSheet({ sealed, onClose, onRestored }: { sealed: Sealed; onClose: () => void; onRestored: (entries: number) => void }) {
  const { dispatch } = useStore();
  const [pass, setPass] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data } = await openSealed(pass, sealed);
      const next = parseState(data);
      dispatch({ type: 'replaceAll', state: next });
      onRestored(next.entries.length);
    } catch {
      setError("Wrong passcode for this backup. Use the passcode you had when it was made.");
      setBusy(false);
    }
  }

  return (
    <Sheet title="Restore backup" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p className="small muted">This replaces everything on this phone with the backup. Your current passcode stays the same.</p>
        <label className="field"><span>Backup's passcode</span><input type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} autoFocus /></label>
        {error && <p className="notice error">{error}</p>}
        <button className="btn primary block" type="submit" disabled={!pass || busy}>{busy ? 'Decrypting…' : 'Restore'}</button>
      </form>
    </Sheet>
  );
}
