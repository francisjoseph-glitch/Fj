import { useRef, useState, type FormEvent } from 'react';
import { NumberField, parseNum, Segmented, Sheet } from '../components/ui';
import { calToKj } from '../lib/nutrition';
import { newId } from '../lib/id';
import { checkColumn, isComplete, parseNip, type NipColumn } from '../lib/nip';
import { photoForUpload, readTextFromPhoto } from '../lib/ocr';
import { shareProduct } from '../lib/offWrite';
import type { Food, Nutrients } from '../lib/types';
import { useStore } from '../state/store';

type OcrState =
  | { kind: 'idle' }
  | { kind: 'working'; text: string }
  | { kind: 'done'; column: string; warnings: string[] }
  | { kind: 'failed'; message: string };

type ShareState = { kind: 'idle' } | { kind: 'sharing' } | { kind: 'failed'; message: string; food: Food };

const filled = (col: NipColumn) => Object.values(col).filter((v) => v != null).length;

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

export function CustomFoodForm({ barcode, name: initialName, edit, offHasProduct = false, onBack, onSaved }: {
  barcode?: string;
  name?: string;
  edit?: Food;
  /** True when Open Food Facts has the product but not its nutrition. */
  offHasProduct?: boolean;
  onBack: () => void;
  onSaved: (food: Food) => void;
}) {
  const { state, dispatch } = useStore();
  const account = state.settings.off ?? null;
  const photoInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [ocr, setOcr] = useState<OcrState>({ kind: 'idle' });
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
  const canShare = Boolean(code && !edit);
  const [share, setShare] = useState(Boolean(account) && canShare);
  const [sharePhoto, setSharePhoto] = useState(true);
  const [shareState, setShareState] = useState<ShareState>({ kind: 'idle' });

  async function fillFromPhoto(file: File | undefined) {
    if (!file) return;
    setPhoto(file);
    setOcr({ kind: 'working', text: 'Loading the reader…' });
    try {
      const text = await readTextFromPhoto(file, (stage, f) =>
        setOcr({ kind: 'working', text: stage === 'reading' ? `Reading the panel… ${Math.round(f * 100)}%` : 'Loading the reader…' }),
      );
      const nip = parseNip(text);
      const useServe = !isComplete(nip.per100) && (isComplete(nip.perServe) || filled(nip.perServe) > filled(nip.per100));
      const col = useServe ? nip.perServe : nip.per100;
      if (filled(col) === 0) {
        setOcr({ kind: 'failed', message: "Couldn't find a nutrition panel in that photo. Try again closer up, straight on and without glare, or type the numbers in." });
        return;
      }
      const r = (v: number | undefined, d = 1) => (v == null ? '' : String(Math.round(v * 10 ** d) / 10 ** d));
      setValues((s) => ({
        ...s,
        energy: col.kj == null ? s.energy : r(unit === 'kJ' ? col.kj : col.kj / 4.184, 0),
        protein: r(col.protein) || s.protein,
        fat: r(col.fat) || s.fat,
        satFat: r(col.satFat) || s.satFat,
        carbs: r(col.carbs) || s.carbs,
        sugars: r(col.sugars) || s.sugars,
        fibre: r(col.fibre) || s.fibre,
        sodium: r(col.sodium, 0) || s.sodium,
      }));
      if (nip.servingGrams) setServeGrams(String(nip.servingGrams));
      setBasis(useServe ? 'serve' : '100g');
      setOcr({ kind: 'done', column: useServe ? 'per serve' : 'per 100 g', warnings: useServe ? checkColumn(col, false) : nip.warnings });
    } catch {
      setOcr({ kind: 'failed', message: "The reader couldn't start on this phone. Type the numbers in instead." });
    }
  }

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

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || shareState.kind === 'sharing') return;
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
    if (share && account && canShare) return runShare(food);
    onSaved(food);
  }

  async function runShare(food: Food) {
    if (!account) return onSaved(food);
    setShareState({ kind: 'sharing' });
    const upload = sharePhoto && photo ? await photoForUpload(photo).catch(() => null) : null;
    const result = await shareProduct(food, account, { isNew: !offHasProduct, photo: upload });
    if (!result.ok) return setShareState({ kind: 'failed', message: result.message, food });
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
        {!edit && (
          <div className="stack tight">
            <button type="button" className="btn block" onClick={() => photoInput.current?.click()} disabled={ocr.kind === 'working'}>
              {photo ? 'Retake nutrition panel photo' : 'Fill from a photo of the nutrition panel'}
            </button>
            <input ref={photoInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { fillFromPhoto(e.target.files?.[0]); e.target.value = ''; }} />
            {ocr.kind === 'working' && <p className="small muted" aria-live="polite">{ocr.text}</p>}
            {ocr.kind === 'failed' && <p className="notice">{ocr.message}</p>}
            {ocr.kind === 'done' && (
              <div className={ocr.warnings.length ? 'notice' : 'small muted'} aria-live="polite">
                Filled from the {ocr.column} column. Check each number against the pack before saving.
                {ocr.warnings.length > 0 && <ul>{ocr.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
              </div>
            )}
          </div>
        )}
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
        {canShare && account && (
          <div className="stack tight">
            <label className="check">
              <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />
              <span>Share this product to Open Food Facts as {account.user}</span>
            </label>
            {share && photo && (
              <label className="check">
                <input type="checkbox" checked={sharePhoto} onChange={(e) => setSharePhoto(e.target.checked)} />
                <span>Include the nutrition panel photo</span>
              </label>
            )}
            {share && <p className="small muted">Only the name, brand, barcode, nutrition and photo are shared. Nothing about you or your diary.</p>}
          </div>
        )}
        {canShare && !account && (
          <p className="small muted">Want this product to scan for everyone? Add your free Open Food Facts account in Settings and Tally can share new products for you.</p>
        )}
        {shareState.kind === 'failed' && (
          <div className="notice error stack tight">
            <span>Saved on your phone, but sharing failed. {shareState.message}</span>
            <div className="row">
              <button type="button" className="btn" onClick={() => runShare(shareState.food)}>Try again</button>
              <button type="button" className="btn primary" onClick={() => onSaved(shareState.food)}>Continue</button>
            </div>
          </div>
        )}
        {shareState.kind !== 'failed' && (
          <button className="btn primary block" type="submit" disabled={!valid || shareState.kind === 'sharing'}>
            {shareState.kind === 'sharing' ? 'Sharing to Open Food Facts…' : share && account && canShare ? 'Save and share' : 'Save food'}
          </button>
        )}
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
