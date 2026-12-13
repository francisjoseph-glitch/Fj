import { useState, type FormEvent } from 'react';
import { NumberField, parseNum, Segmented, Sheet } from '../components/ui';
import { calToKj } from '../lib/nutrition';
import { newId } from '../lib/id';
import type { Food, Nutrients } from '../lib/types';
import { useStore } from '../state/store';

type Basis = 'serve' | '100g';
const FIELDS = ['energy', 'protein', 'fat', 'satFat', 'carbs', 'sugars', 'fibre', 'sodium'] as const;
type FieldKey = (typeof FIELDS)[number];

function initialValues(edit: Food | undefined, unit: 'kJ' | 'Cal'): Record<FieldKey, string> {
  const blank = Object.fromEntries(FIELDS.map((k) => [k, ''])) as Record<FieldKey, string>;
  if (!edit) return blank;
  const n = edit.per100g;
  const r = (v: number | null | undefined, d = 1) => (v == null ? '' : String(Math.round(v * 10 ** d) / 10 ** d));
  return {
    energy: r(unit === 'kJ' ? n.kj : n.kj / 4.184, 0),
    protein: r(n.protein),
    fat: r(n.fat),
    satFat: r(n.satFat),
    carbs: r(n.carbs),
    sugars: r(n.sugars),
    fibre: r(n.fibre),
    sodium: r(n.sodium, 0),
  };
}

export function CustomFoodForm({ barcode, name: initialName, edit, onBack, onSaved }: {
  barcode?: string;
  name?: string;
  edit?: Food;
  onBack: () => void;
  onSaved: (food: Food) => void;
}) {
  const { state, dispatch } = useStore();
  const unit = state.settings.energyUnit;
  const editServing = edit?.servings.find((s) => s.label !== '100 g');
  const [name, setName] = useState(edit?.name ?? initialName ?? '');
  const [brand, setBrand] = useState(edit?.brand ?? '');
  const code = edit?.barcode ?? barcode ?? '';
  const [serveGrams, setServeGrams] = useState(editServing ? String(editServing.grams) : '');
  // Editing shows the stored per-100 g values; new foods default to the per-serve column on the pack.
  const [basis, setBasis] = useState<Basis>(edit ? '100g' : 'serve');
  const [values, setValues] = useState(() => initialValues(edit, unit));
  const set = (k: FieldKey) => (v: string) => setValues((s) => ({ ...s, [k]: v }));

  const serve = parseNum(serveGrams);
  const energy = parseNum(values.energy);
  const protein = parseNum(values.protein);
  const fat = parseNum(values.fat);
  const carbs = parseNum(values.carbs);
  const needsServe = basis === 'serve';
  const valid =
    name.trim().length > 0 &&
    energy != null && protein != null && fat != null && carbs != null &&
    (!needsServe || (serve != null && serve > 0)) &&
    (serve == null || serve > 0);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    const factor = needsServe ? 100 / serve! : 1;
    const opt = (v: string) => {
      const n = parseNum(v);
      return n == null ? null : n * factor;
    };
    const per100g: Nutrients = {
      kj: Math.round((unit === 'kJ' ? energy! : calToKj(energy!)) * factor),
      protein: protein! * factor,
      fat: fat! * factor,
      carbs: carbs! * factor,
      satFat: opt(values.satFat),
      sugars: opt(values.sugars),
      fibre: opt(values.fibre),
      sodium: opt(values.sodium),
    };
    const servings = [{ label: '100 g', grams: 100 }];
    if (serve && serve !== 100) servings.unshift({ label: `1 serve (${serve} g)`, grams: serve });
    const food: Food = {
      id: edit?.id ?? `custom:${newId()}`,
      source: 'custom',
      name: name.trim(),
      brand: brand.trim() || undefined,
      barcode: code.trim() || undefined,
      per100g,
      servings,
    };
    dispatch({ type: 'saveCustomFood', food });
    onSaved(food);
  }

  return (
    <Sheet title={edit ? 'Edit food' : 'Create food'} onClose={onBack} full>
      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required autoFocus={!name} />
        </label>
        <div className="grid-2">
          <label className="field">
            <span>Brand <span className="muted">(optional)</span></span>
            <input value={brand} onChange={(e) => setBrand(e.target.value)} />
          </label>
          <NumberField label="Serving size" suffix="g" value={serveGrams} onChange={setServeGrams} />
        </div>
        {code && <p className="small muted">Barcode {code}. Scanning it will find this food.</p>}
        <div className="field">
          <span>Values from the nutrition panel</span>
          <Segmented<Basis>
            label="Values are"
            value={basis}
            onChange={setBasis}
            options={[
              { value: 'serve', label: 'Per serve' },
              { value: '100g', label: 'Per 100 g' },
            ]}
          />
        </div>
        <div className="grid-2">
          <NumberField label="Energy" suffix={unit} value={values.energy} onChange={set('energy')} required />
          <NumberField label="Protein" suffix="g" value={values.protein} onChange={set('protein')} required />
          <NumberField label="Fat, total" suffix="g" value={values.fat} onChange={set('fat')} required />
          <NumberField label="Saturated fat" suffix="g" value={values.satFat} onChange={set('satFat')} />
          <NumberField label="Carbohydrate" suffix="g" value={values.carbs} onChange={set('carbs')} required />
          <NumberField label="Sugars" suffix="g" value={values.sugars} onChange={set('sugars')} />
          <NumberField label="Dietary fibre" suffix="g" value={values.fibre} onChange={set('fibre')} />
          <NumberField label="Sodium" suffix="mg" value={values.sodium} onChange={set('sodium')} />
        </div>
        {needsServe && (serve == null || serve <= 0) && <p className="small muted">Add the serving size to save per-serve values.</p>}
        <button className="btn primary block" type="submit" disabled={!valid}>
          Save food
        </button>
        {edit && (
          <button
            type="button"
            className="btn danger block"
            onClick={() => {
              dispatch({ type: 'deleteCustomFood', id: edit.id });
              onBack();
            }}
          >
            Delete this food
          </button>
        )}
      </form>
    </Sheet>
  );
}
