import { useState, type FormEvent } from 'react';
import { SIGN_UP_URL } from '../lib/offWrite';
import { useStore } from '../state/store';

export function OffAccountSection() {
  const { state, dispatch } = useStore();
  const account = state.settings.off;
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');

  function save(e: FormEvent) {
    e.preventDefault();
    if (!user.trim() || !password) return;
    dispatch({ type: 'updateSettings', settings: { off: { user: user.trim(), password } } });
    setUser('');
    setPassword('');
  }

  return (
    <section className="card stack" aria-labelledby="off-title">
      <h2 id="off-title">Share to Open Food Facts</h2>
      <p className="small muted">
        When you add a product that isn't in the database yet, Tally can add it to Open Food Facts, the free public food
        database, so it scans for you on any device and for everyone else. Only the barcode, name, brand, nutrition values
        and the label photo are sent. Nothing about you.
      </p>
      {account ? (
        <div className="row between">
          <span>Signed in as <strong>{account.user}</strong></span>
          <button className="btn" onClick={() => dispatch({ type: 'updateSettings', settings: { off: null } })}>Remove</button>
        </div>
      ) : (
        <form className="stack" onSubmit={save}>
          <p className="small">
            Needs a free account:{' '}
            <a href={SIGN_UP_URL} target="_blank" rel="noreferrer">create one at Open Food Facts</a>, then enter it here.
            It's stored encrypted on this phone.
          </p>
          <div className="grid-2">
            <label className="field"><span>Username</span><input autoComplete="username" autoCapitalize="none" value={user} onChange={(e) => setUser(e.target.value)} /></label>
            <label className="field"><span>Password</span><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          </div>
          <button className="btn" type="submit" disabled={!user.trim() || !password}>Save account</button>
        </form>
      )}
    </section>
  );
}
