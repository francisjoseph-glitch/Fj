import { energyValue, scale } from '../lib/nutrition';
import type { EnergyUnit } from '../lib/types';
import { amountFor, type MatchedItem } from '../lib/voiceMatch';

export interface ReviewItem extends MatchedItem {
  key: number;
  include: boolean;
  gramsText: string;
}

export function readyItems(rows: ReviewItem[]) {
  return rows
    .filter((r) => r.include && r.food && Number(r.gramsText) > 0 && Number(r.gramsText) <= 5000)
    .map((r) => {
      const grams = Number(r.gramsText);
      return { food: r.food!, grams, servingLabel: grams === r.amount.grams ? r.amount.servingLabel : undefined };
    });
}

export function toReviewItem(m: MatchedItem, key: number): ReviewItem {
  return { ...m, key, include: m.food != null, gramsText: String(m.amount.grams) };
}

/** One matched food to check before logging: which food, how much, and whether to include it. */
export function ReviewRow({ row, title, unit, onChange }: {
  row: ReviewItem;
  title: string;
  unit: EnergyUnit;
  onChange: (patch: Partial<ReviewItem>) => void;
}) {
  const grams = Number(row.gramsText);
  const kj = row.food && grams > 0 ? scale(row.food.per100g, grams).kj : 0;

  function pick(id: string) {
    const food = row.options.find((f) => f.id === id) ?? null;
    if (!food) return onChange({ food: null, include: false });
    const amount = amountFor(food, row.spoken, row.portion);
    onChange({ food, amount, gramsText: String(amount.grams), include: true });
  }

  return (
    <div className={`card voice-row${row.include ? '' : ' off'}`}>
      <div className="row between">
        <label className="check">
          <input type="checkbox" checked={row.include} disabled={!row.food} onChange={(e) => onChange({ include: e.target.checked })} />
          <span>{title}</span>
        </label>
        {row.food && <span className="kj">{energyValue(kj, unit).toLocaleString('en-AU')} {unit}</span>}
      </div>
      {row.options.length > 0 ? (
        <label className="field">
          <span className="visually-hidden">Food for {row.spoken.text}</span>
          <select value={row.food?.id ?? ''} onChange={(e) => pick(e.target.value)}>
            {row.options.map((f) => (
              <option key={f.id} value={f.id}>{f.brand ? `${f.name} (${f.brand})` : f.name}</option>
            ))}
            <option value="">None of these, skip it</option>
          </select>
        </label>
      ) : (
        <p className="small muted">No match in the database. Skip it here and search for it afterwards.</p>
      )}
      {row.food && (
        <label className="field">
          <span>Grams{row.amount.servingLabel && grams === row.amount.grams ? <span className="muted"> ({row.amount.servingLabel})</span> : null}</span>
          <input type="number" inputMode="decimal" min={0} step="any" value={row.gramsText} onChange={(e) => onChange({ gramsText: e.target.value })} />
        </label>
      )}
      {row.food && row.amount.estimated && grams === row.amount.grams && <p className="tiny muted">Typical portion. Adjust if yours was bigger or smaller.</p>}
    </div>
  );
}
