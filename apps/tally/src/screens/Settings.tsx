import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ProfileForm } from '../components/ProfileForm';
import { NumberField, parseNum, Segmented, Sheet } from '../components/ui';
import { AFCD_ATTRIBUTION } from '../lib/afcd';
import { today } from '../lib/dates';
import { calToKj, energyValue, formatEnergy } from '../lib/nutrition';
import { exportState, parseState } from '../lib/storage';
import { calculateTargets } from '../lib/targets';
import type { EnergyUnit, Targets } from '../lib/types';
import { useStore } from '../state/store';

export function Settings() {
  const { state, dispatch, targets, saved } = useStore();
  const unit = state.settings.energyUnit;
  const [editProfile, setEditProfile] = useState(false);
  const [editTargets, setEditTargets] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const calculated = state.profile ? calculateTargets(state.profile) : null;

  function download() {
    const blob = new Blob([exportState(state)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tally-backup-${today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function restore(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const next = parseState(JSON.parse(await file.text()));
      if (!next.profile && next.entries.length === 0) throw new Error('empty');
      if (!confirm(`Replace everything on this device with the backup (${next.entries.length} diary entries)?`)) return;
      dispatch({ type: 'replaceAll', state: next });
      setMessage('Backup restored.');
    } catch {
      setMessage("That file isn't a Tally backup.");
    }
  }

  function wipe() {
    if (!confirm('Delete all your Tally data from this device? This cannot be undone.')) return;
    dispatch({ type: 'replaceAll', state: parseState({ version: 1 }) });
  }

  return (
    <>
      <header className="topbar">
        <h1>Settings</h1>
      </header>

      {!saved && (
        <p className="notice error" style={{ marginBottom: 12 }}>
          Your browser isn't letting Tally save. Changes will be lost when you close it. Private browsing can cause this.
        </p>
      )}

      <section className="card stack">
        <div className="field">
          <span>Energy unit</span>
          <Segmented<EnergyUnit>
            label="Energy unit"
            value={unit}
            onChange={(energyUnit) => dispatch({ type: 'updateSettings', settings: { energyUnit } })}
            options={[
              { value: 'kJ', label: 'Kilojoules (kJ)' },
              { value: 'Cal', label: 'Calories (Cal)' },
            ]}
          />
        </div>
      </section>

      <section className="card stack" aria-labelledby="targets-title">
        <div className="card-head">
          <h2 id="targets-title">Daily targets</h2>
          <span className="tag">{state.settings.customTargets ? 'Custom' : 'Calculated'}</span>
        </div>
        {targets && (
          <p>
            {formatEnergy(targets.kj, unit)} · Protein {targets.protein} g · Fat {targets.fat} g · Carbs {targets.carbs} g
          </p>
        )}
        {calculated && !state.settings.customTargets && (
          <p className="small muted">Maintenance is about {formatEnergy(calculated.maintenanceKj, unit)} a day.</p>
        )}
        <div className="row">
          <button className="btn" onClick={() => setEditProfile(true)}>Edit profile</button>
          <button className="btn" onClick={() => setEditTargets(true)}>Set my own targets</button>
        </div>
        {state.settings.customTargets && (
          <button className="btn ghost" onClick={() => dispatch({ type: 'updateSettings', settings: { customTargets: null } })}>
            Go back to calculated targets
          </button>
        )}
      </section>

      <section className="card stack" aria-labelledby="data-title">
        <h2 id="data-title">Your data</h2>
        <p className="small muted">
          Everything is stored on this device only. There's no account and nothing is sent anywhere except food searches and
          barcode lookups to Open Food Facts. Back up now and then, especially before changing phones.
        </p>
        <div className="row">
          <button className="btn" onClick={download}>Download backup</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>Restore backup</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={restore} />
        </div>
        {message && <p className="small" role="status">{message}</p>}
        <button className="btn danger" onClick={wipe}>Delete all data</button>
      </section>

      <section className="card stack small muted" aria-labelledby="about-title">
        <h2 id="about-title" style={{ color: 'var(--ink)' }}>About</h2>
        <p>Tally is free. Targets are estimates from the Mifflin-St Jeor equation and are not medical advice.</p>
        <p>{AFCD_ATTRIBUTION}</p>
        <p>
          Packaged food data from Open Food Facts, available under the Open Database Licence. It's crowdsourced, so check
          anything that looks off against the label.
        </p>
      </section>

      {editProfile && (
        <Sheet title="Edit profile" onClose={() => setEditProfile(false)}>
          <ProfileForm
            initial={state.profile}
            unit={unit}
            submitLabel="Save"
            onSubmit={(profile) => {
              dispatch({ type: 'setProfile', profile });
              setEditProfile(false);
            }}
          />
        </Sheet>
      )}
      {editTargets && (
        <TargetsSheet
          unit={unit}
          initial={targets}
          onClose={() => setEditTargets(false)}
          onSave={(customTargets) => {
            dispatch({ type: 'updateSettings', settings: { customTargets } });
            setEditTargets(false);
          }}
        />
      )}
    </>
  );
}

function TargetsSheet({ unit, initial, onClose, onSave }: {
  unit: EnergyUnit;
  initial: Targets | null;
  onClose: () => void;
  onSave: (t: Targets) => void;
}) {
  const [energy, setEnergy] = useState(initial ? String(energyValue(initial.kj, unit)) : '');
  const [protein, setProtein] = useState(initial ? String(initial.protein) : '');
  const [fat, setFat] = useState(initial ? String(initial.fat) : '');
  const [carbs, setCarbs] = useState(initial ? String(initial.carbs) : '');
  const e = parseNum(energy);
  const kj = e == null ? null : unit === 'kJ' ? e : calToKj(e);
  const p = parseNum(protein);
  const f = parseNum(fat);
  const c = parseNum(carbs);
  const valid = kj != null && kj >= 1000 && kj <= 40000 && p != null && f != null && c != null;

  function submit(ev: FormEvent) {
    ev.preventDefault();
    if (valid) onSave({ kj: Math.round(kj!), protein: p!, fat: f!, carbs: c! });
  }

  return (
    <Sheet title="My own targets" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p className="small muted">Use this if a dietitian or coach has given you numbers.</p>
        <NumberField label="Energy" suffix={unit} value={energy} onChange={setEnergy} />
        <div className="grid-3">
          <NumberField label="Protein" suffix="g" value={protein} onChange={setProtein} />
          <NumberField label="Fat" suffix="g" value={fat} onChange={setFat} />
          <NumberField label="Carbs" suffix="g" value={carbs} onChange={setCarbs} />
        </div>
        <button className="btn primary block" type="submit" disabled={!valid}>Save targets</button>
      </form>
    </Sheet>
  );
}
