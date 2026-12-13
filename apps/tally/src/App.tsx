import { useState } from 'react';
import { Icon } from './components/ui';
import { today } from './lib/dates';
import type { Meal } from './lib/types';
import { AddFood } from './screens/AddFood';
import { Diary } from './screens/Diary';
import { Explore } from './screens/Explore';
import { Onboarding } from './screens/Onboarding';
import { Progress } from './screens/Progress';
import { Settings } from './screens/Settings';
import { useStore } from './state/store';

type Tab = 'diary' | 'explore' | 'progress' | 'settings';
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'diary', label: 'Diary', icon: 'diary' },
  { id: 'explore', label: 'Explore', icon: 'explore' },
  { id: 'progress', label: 'Progress', icon: 'progress' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

export function App() {
  const { state } = useStore();
  const [tab, setTab] = useState<Tab>('diary');
  const [date, setDate] = useState(today());
  const [adding, setAdding] = useState<Meal | null>(null);

  if (!state.profile) return <Onboarding />;

  return (
    <>
      <main className="app">
        {tab === 'diary' && <Diary date={date} setDate={setDate} onAdd={setAdding} />}
        {tab === 'explore' && <Explore />}
        {tab === 'progress' && <Progress />}
        {tab === 'settings' && <Settings />}
      </main>
      <div className="tabbar">
        <nav aria-label="Main">
          {TABS.map((t) => (
            <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
              <Icon name={t.icon} />
              <span className="tab-label">{t.label}</span>
            </button>
          ))}
        </nav>
      </div>
      {adding && <AddFood date={date} meal={adding} onClose={() => setAdding(null)} />}
    </>
  );
}
