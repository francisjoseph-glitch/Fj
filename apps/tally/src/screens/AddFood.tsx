import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Icon, Sheet } from '../components/ui';
import { loadAfcd } from '../lib/afcd';
import { energyValue } from '../lib/nutrition';
import { isBarcode, searchProducts } from '../lib/off';
import { searchFoods } from '../lib/search';
import { MEAL_LABELS, type Food, type Meal } from '../lib/types';
import { useStore } from '../state/store';
import { CustomFoodForm } from './CustomFoodForm';
import { FoodLists } from './FoodLists';
import { MealScan } from './MealScan';
import { VoiceLog } from './VoiceLog';
import { FoodDetail } from './FoodDetail';
import { QuickAdd } from './QuickAdd';
import { Scanner } from './Scanner';

type View =
  | { kind: 'search' }
  | { kind: 'food'; food: Food }
  | { kind: 'scan' }
  | { kind: 'quick' }
  | { kind: 'voice' }
  | { kind: 'lists' }
  | { kind: 'mealscan' }
  | { kind: 'custom'; barcode?: string; name?: string; edit?: Food; offHasProduct?: boolean };

type Online = { status: 'idle' } | { status: 'loading' } | { status: 'done'; foods: Food[]; query: string } | { status: 'error' };

export function AddFood({ date, meal, onClose }: { date: string; meal: Meal; onClose: () => void }) {
  const { state } = useStore();
  const unit = state.settings.energyUnit;
  const [view, setView] = useState<View>({ kind: 'search' });
  const [query, setQuery] = useState('');
  const [afcd, setAfcd] = useState<Food[] | null>(null);
  const [online, setOnline] = useState<Online>({ status: 'idle' });
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    loadAfcd().then(setAfcd).catch(() => setAfcd([]));
    return () => abort.current?.abort();
  }, []);

  const local = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return searchFoods([...state.customFoods, ...state.recentFoods.filter((f) => f.source === 'off'), ...(afcd ?? [])], q, 40)
      .filter((f, i, all) => all.findIndex((g) => g.id === f.id) === i);
  }, [query, afcd, state.customFoods, state.recentFoods]);

  async function searchOnline(e?: FormEvent) {
    e?.preventDefault();
    const q = query.trim();
    if (q.length < 2) return;
    if (isBarcode(q)) {
      setView({ kind: 'scan' });
      return;
    }
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setOnline({ status: 'loading' });
    try {
      const foods = await searchProducts(q, fetch, ctrl.signal);
      setOnline({ status: 'done', foods, query: q });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setOnline({ status: 'error' });
    }
  }

  const close = onClose;
  const back = () => setView({ kind: 'search' });
  const title = `Add to ${MEAL_LABELS[meal].toLowerCase()}`;

  if (view.kind === 'food') {
    return <FoodDetail food={view.food} date={date} meal={meal} onBack={back} onDone={close} onEdit={(f) => setView({ kind: 'custom', edit: f })} />;
  }
  if (view.kind === 'scan') {
    return (
      <Scanner
        initialCode={isBarcode(query) ? query.trim() : undefined}
        onBack={back}
        onFound={(food) => setView({ kind: 'food', food })}
        onCreate={(barcode, name, offHasProduct) => setView({ kind: 'custom', barcode, name, offHasProduct })}
      />
    );
  }
  if (view.kind === 'quick') return <QuickAdd date={date} meal={meal} onBack={back} onDone={close} />;
  if (view.kind === 'voice') return <VoiceLog date={date} meal={meal} onBack={back} onDone={close} />;
  if (view.kind === 'lists') return <FoodLists date={date} meal={meal} onBack={back} onDone={close} />;
  if (view.kind === 'mealscan') return <MealScan date={date} meal={meal} onBack={back} onDone={close} />;
  if (view.kind === 'custom') {
    return (
      <CustomFoodForm
        barcode={view.barcode}
        name={view.name ?? (view.edit ? undefined : query.trim())}
        edit={view.edit}
        offHasProduct={view.offHasProduct}
        onBack={back}
        onSaved={(food) => setView({ kind: 'food', food })}
      />
    );
  }

  const showRecent = !query.trim();
  const onlineFoods = online.status === 'done' && online.query === query.trim() ? online.foods : [];

  return (
    <Sheet title={title} onClose={close} full>
      <form onSubmit={searchOnline} className="field search" role="search">
        <label className="visually-hidden" htmlFor="food-search">Search foods</label>
        <input
          id="food-search"
          type="search"
          placeholder="Search foods, e.g. banana or Weet-Bix"
          value={query}
          autoFocus
          autoComplete="off"
          enterKeyHint="search"
          onChange={(e) => setQuery(e.target.value)}
        />
      </form>

      <div className="actions" style={{ marginTop: 12 }}>
        <button className="btn" onClick={() => setView({ kind: 'scan' })}>
          <Icon name="scan" /> Scan barcode
        </button>
        <button className="btn" onClick={() => setView({ kind: 'mealscan' })}>
          <Icon name="camera" /> Meal scan
        </button>
        <button className="btn" onClick={() => setView({ kind: 'voice' })}>
          <Icon name="mic" /> Voice
        </button>
        <button className="btn" onClick={() => setView({ kind: 'lists' })}>
          <Icon name="list" /> Food lists
        </button>
        <button className="btn" onClick={() => setView({ kind: 'quick' })}>
          <Icon name="bolt" /> Quick add
        </button>
        <button className="btn" onClick={() => setView({ kind: 'custom' })}>
          <Icon name="edit" /> Create food
        </button>
      </div>

      {showRecent ? (
        <>
          {state.recentFoods.length > 0 && <p className="section-title">Recent</p>}
          {state.recentFoods.slice(0, 20).map((f) => (
            <FoodRow key={f.id} food={f} unit={unit} onPick={() => setView({ kind: 'food', food: f })} />
          ))}
          {state.customFoods.length > 0 && <p className="section-title">My foods</p>}
          {state.customFoods.map((f) => (
            <FoodRow key={f.id} food={f} unit={unit} onPick={() => setView({ kind: 'food', food: f })} />
          ))}
          {state.recentFoods.length === 0 && state.customFoods.length === 0 && (
            <p className="empty">Search for a food, scan a barcode or create your own. Foods you log show up here.</p>
          )}
        </>
      ) : (
        <>
          <p className="section-title">Matches</p>
          {afcd == null && <p className="muted small">Loading foods…</p>}
          {afcd != null && local.length === 0 && <p className="muted small">No generic or saved foods match.</p>}
          {local.map((f) => (
            <FoodRow key={f.id} food={f} unit={unit} onPick={() => setView({ kind: 'food', food: f })} />
          ))}

          <p className="section-title">Brands and packaged foods</p>
          {online.status === 'loading' && <p className="muted small" aria-live="polite">Searching Open Food Facts…</p>}
          {online.status === 'error' && (
            <p className="notice error">Couldn't reach Open Food Facts. Check your connection and try again.</p>
          )}
          {online.status === 'done' && online.query === query.trim() && onlineFoods.length === 0 && (
            <p className="muted small">No Australian products found. Try a shorter search or scan the barcode.</p>
          )}
          {onlineFoods.map((f) => (
            <FoodRow key={f.id} food={f} unit={unit} onPick={() => setView({ kind: 'food', food: f })} />
          ))}
          {!(online.status === 'done' && online.query === query.trim()) && online.status !== 'loading' && (
            <button className="btn block" onClick={() => searchOnline()} disabled={query.trim().length < 2}>
              Search Australian products for “{query.trim()}”
            </button>
          )}
        </>
      )}
    </Sheet>
  );
}

const SOURCE_LABEL: Record<Food['source'], string> = { afcd: 'Generic', off: 'Product', custom: 'Mine', recipe: 'Recipe' };

function FoodRow({ food, unit, onPick }: { food: Food; unit: 'kJ' | 'Cal'; onPick: () => void }) {
  const serving = food.servings[0];
  const kj = (food.per100g.kj * serving.grams) / 100;
  return (
    <button className="food-row" onClick={onPick}>
      <div className="grow">
        <div className="name">{food.name}</div>
        <div className="meta">
          {[food.brand, serving.label].filter(Boolean).join(' · ')}
        </div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div className="kj">{energyValue(kj, unit).toLocaleString('en-AU')} {unit}</div>
        <span className="tag">{food.energyWarning ? 'Check label' : SOURCE_LABEL[food.source]}</span>
      </div>
    </button>
  );
}
