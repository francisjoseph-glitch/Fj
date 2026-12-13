import { useState } from 'react';
import { newId } from '../lib/id';
import { entryToItem } from '../lib/lists';
import type { DiaryEntry } from '../lib/types';
import { useStore } from '../state/store';
import { Sheet } from './ui';

export function SaveListSheet({ entries, defaultName, onClose }: { entries: DiaryEntry[]; defaultName: string; onClose: () => void }) {
  const { dispatch } = useStore();
  const items = entries.map(entryToItem).filter((i) => i != null);
  const skipped = entries.length - items.length;
  const [name, setName] = useState(defaultName);
  const ok = name.trim().length > 0 && items.length > 0;

  return (
    <Sheet title="Save as a food list" onClose={onClose}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ok) return;
          dispatch({ type: 'saveFoodList', list: { id: newId(), name: name.trim().slice(0, 60), items } });
          onClose();
        }}
      >
        <label className="field">
          <span>List name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus />
        </label>
        <ul className="plain">
          {items.map((i) => (
            <li key={i.food.id + i.grams}>{i.food.name} <span className="muted">· {i.servingLabel ?? `${i.grams} g`}</span></li>
          ))}
        </ul>
        {skipped > 0 && <p className="small muted">{skipped} quick add{skipped === 1 ? '' : 's'} left out, as they have no food details to reuse.</p>}
        <button className="btn primary block" disabled={!ok}>Save list</button>
      </form>
    </Sheet>
  );
}
