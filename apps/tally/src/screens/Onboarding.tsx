import { ProfileForm } from '../components/ProfileForm';
import { Segmented } from '../components/ui';
import { useStore } from '../state/store';
import type { EnergyUnit } from '../lib/types';

export function Onboarding() {
  const { state, dispatch } = useStore();
  const unit = state.settings.energyUnit;
  return (
    <main className="app">
      <div className="hero">
        <h1>Tally</h1>
        <p className="muted">Free food and macro tracking, with Australian food data. Everything stays on your phone.</p>
      </div>
      <div className="card stack">
        <div className="field">
          <span>Show energy in</span>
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
        <ProfileForm unit={unit} submitLabel="Start tracking" onSubmit={(profile) => dispatch({ type: 'setProfile', profile })} />
      </div>
      <p className="small muted" style={{ textAlign: 'center', padding: '0 8px' }}>
        Targets are estimates from the Mifflin-St Jeor equation, not medical advice. If you have a health condition, are pregnant
        or have a history of disordered eating, check with a GP or dietitian first.
      </p>
    </main>
  );
}
