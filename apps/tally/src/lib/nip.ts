/**
 * Reads an Australian/NZ nutrition information panel from OCR text.
 * Labels list a per-serve column then a per-100 g (or 100 mL) column; a %DI column may sit between them.
 */

export interface NipColumn {
  kj?: number;
  protein?: number;
  fat?: number;
  satFat?: number;
  carbs?: number;
  sugars?: number;
  fibre?: number;
  sodium?: number;
}
export type NipKey = keyof NipColumn;

export interface NipResult {
  servingGrams?: number;
  perServe: NipColumn;
  per100: NipColumn;
  warnings: string[];
}

const ROWS: { key: NipKey; test: RegExp }[] = [
  // Order matters: saturated before fat, sugars before carbohydrate.
  { key: 'kj', test: /\benerg/ },
  { key: 'protein', test: /\bprote/ },
  { key: 'satFat', test: /\bsat(urated|\.)?\b|saturat/ },
  { key: 'fat', test: /\bfat\b/ },
  { key: 'sugars', test: /\bsugar/ },
  { key: 'carbs', test: /\bcarbo|\bcarb\b/ },
  { key: 'fibre', test: /\bfib(re|er)\b|dietary/ },
  { key: 'sodium', test: /\bsodium\b/ },
];
// Rows that look like ours but aren't: trans fat, polyunsaturated, lactose and so on.
const SKIP = /\btrans\b|poly|mono|lactose|galactose|added sugar|starch|cholest|potassium|calcium|gluten|omega/;

export const LABELS: Record<NipKey, string> = {
  kj: 'Energy', protein: 'Protein', fat: 'Fat, total', satFat: 'Saturated fat',
  carbs: 'Carbohydrate', sugars: 'Sugars', fibre: 'Dietary fibre', sodium: 'Sodium',
};

/** Fix the usual OCR slips inside numbers: O for 0, l or I for 1, a comma for a decimal point. */
export function cleanOcrText(text: string): string {
  return text
    .replace(/[\dOoIl|]+(?:[.,][\dOoIl|]+)*/g, (run, offset: number, all: string) => {
      const firstDigit = run.search(/\d/);
      if (firstDigit < 0) return run; // a word such as "Oats"
      // Glued to a word ("Protein12"): leave the letters before the first digit alone.
      const from = /[A-Za-z]/.test(all[offset - 1] ?? '') ? firstDigit : 0;
      return run.slice(0, from) + run.slice(from).replace(/[Oo]/g, '0').replace(/[Il|]/g, '1');
    })
    .replace(/(?<=\d\s?)k[J)\]1lI|](?![a-z])/g, 'kJ')
    .replace(/(?<=\d\s?)m[9q](?![a-z])/g, 'mg')
    .replace(/(\d),(\d{3})(?!\d)/g, '$1$2') // 1,600 kJ
    .replace(/(\d),(\d)/g, '$1.$2'); // 3,5 g
}

interface Raw { text: string; unit: string }
/** One way of reading a printed figure, and how much of a stretch that reading is. */
interface Cand { value: number; cost: number }

function rawTokens(line: string): Raw[] {
  const out: Raw[] = [];
  const re = /(\d+(?:\.\d+)?)\s*(kj|kcal|cal|mg|g|ml)?\b(\s*%)?/gi;
  for (const m of line.matchAll(re)) {
    if (m[3]) continue; // a %DI figure
    out.push({ text: m[1], unit: (m[2] ?? '').toLowerCase() });
  }
  return out;
}

function energyFigures(line: string): Cand[][] {
  const all = rawTokens(line);
  const kj = all.filter((t) => t.unit === 'kj');
  const use = kj.length ? kj : all.filter((t) => t.unit === 'cal' || t.unit === 'kcal');
  return use.map((t) => [{ value: kj.length ? Number(t.text) : Math.round(Number(t.text) * 4.184), cost: 0 }]);
}

/**
 * The two classic misreads on nutrition panels are a "g" read as a 9 ("3.5g" becomes "3.59") and a
 * lost decimal point ("1.4" becomes "14"). Offer those readings too; the cross-check between the
 * per-serve and per-100 g columns picks the one that fits.
 */
function figureCands(key: NipKey, line: string): Cand[][] {
  const all = rawTokens(line).filter((t) => !['kj', 'cal', 'kcal', 'ml'].includes(t.unit));
  const withUnit = all.filter((t) => t.unit === 'g' || t.unit === 'mg');
  const use = withUnit.length >= 2 || (withUnit.length > 0 && withUnit.length === all.length) ? withUnit : all;
  // Every figure ends in 9 with no unit, or its neighbour kept its "g": the trailing 9 is almost surely a g.
  const gAsNine = use.length > 0 && (use.every((t) => !t.unit && /\d9$/.test(t.text)) || use.some((t) => t.unit === 'g'));
  return use.map((t) => {
    const out: Cand[] = [];
    const add = (text: string, cost: number) => {
      let v = Number(text);
      if (!text || !Number.isFinite(v)) return;
      if (key === 'sodium') v = t.unit === 'g' ? v * 1000 : v;
      else if (t.unit === 'mg') v /= 1000;
      out.push({ value: v, cost });
    };
    const bases: [string, number][] =
      !t.unit && /\d9$/.test(t.text)
        ? [[t.text.slice(0, -1).replace(/\.$/, ''), gAsNine ? 0 : 1], [t.text, gAsNine ? 2 : 0]]
        : [[t.text, 0]];
    for (const [text, cost] of bases) {
      if (key !== 'sodium' && !text.includes('.') && text.length >= 2) {
        // "04" can only be 0.4; otherwise a lost decimal point is possible but less likely.
        const leadingZero = text.startsWith('0');
        add(text, cost + (leadingZero ? 3 : 0));
        add(`${text.slice(0, -1)}.${text.slice(-1)}`, cost + (leadingZero ? 0 : 1.5));
      } else add(text, cost);
    }
    return out;
  });
}

function servingSize(text: string): number | undefined {
  const line = text.split(/\r?\n/).find((l) => /serv(?:ing|e)\s*size/i.test(l));
  if (!line) return undefined;
  const rest = line.replace(/^.*?serv(?:ing|e)\s*size/i, '');
  const withUnit = rest.match(/(\d+(?:\.\d+)?)\s*(g|ml|kg|l)\b/i);
  if (withUnit) {
    const n = Number(withUnit[1]);
    return /^(kg|l)$/i.test(withUnit[2]) ? n * 1000 : n;
  }
  // "35g" read as "359".
  const bare = rest.match(/(\d+(?:\.\d+)?)/);
  if (bare && /\d9$/.test(bare[1])) return Number(bare[1].slice(0, -1));
  return undefined;
}

/** Which column holds per-100 g values, judged from the header row. */
function columnOrder(lines: string[]): 'serve-first' | '100-first' | 'only-100' | 'only-serve' | 'unknown' {
  for (const line of lines) {
    if (/serv(?:ing|e)s?\s*(per|size)/.test(line)) continue;
    const serve = line.search(/per\s*serv|serv(ing|e)\b/);
    const hundred = line.search(/(per\s*)?100\s*(g|ml)/);
    if (serve >= 0 && hundred >= 0) return serve < hundred ? 'serve-first' : '100-first';
    if (hundred >= 0 && /quantity|per\s*100|avg|average/.test(line)) return 'only-100';
    if (serve >= 0 && /quantity|avg|average/.test(line)) return 'only-serve';
  }
  return 'unknown';
}

const GRAM_KEYS: NipKey[] = ['protein', 'fat', 'satFat', 'carbs', 'sugars', 'fibre'];

/** How implausible a value is, given what's already been read in the same column. */
function misfit(key: NipKey, v: number, col: NipColumn, limit: number | undefined): number {
  let p = 0;
  if (limit && GRAM_KEYS.includes(key) && v > limit) p += 10;
  if (key === 'satFat' && col.fat != null && v > col.fat + 0.05) p += 10;
  if (key === 'sugars' && col.carbs != null && v > col.carbs + 0.05) p += 10;
  return p;
}

interface Pick { s?: number; h?: number; score: number }

export function parseNip(raw: string): NipResult {
  const text = cleanOcrText(raw);
  const lines = text.split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter(Boolean);
  let order = columnOrder(lines);
  const servingGrams = servingSize(text);

  const rows: Partial<Record<NipKey, Cand[][]>> = {};
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (SKIP.test(line)) continue;
    const row = ROWS.find((r) => r.test.test(line));
    if (!row || rows[row.key]) continue;
    const read = (l: string) => (row.key === 'kj' ? energyFigures(l) : figureCands(row.key, l));
    let figs = read(line.replace(row.test, ' '));
    // OCR sometimes puts a row's numbers on the next line.
    if (!figs.length && lines[i + 1] && !ROWS.some((r) => r.test.test(lines[i + 1]))) figs = read(lines[i + 1]);
    if (figs.length) rows[row.key] = figs;
  }

  // If the header was unreadable, the serving size tells us which column is which.
  const kj = rows.kj;
  if (order === 'unknown' && servingGrams && servingGrams !== 100 && kj && kj.length >= 2) {
    const [a, b] = [kj[0][0].value, kj[kj.length - 1][0].value];
    const expected = servingGrams / 100;
    if (Math.abs(Math.log(b / a / expected)) < Math.abs(Math.log(a / b / expected))) order = '100-first';
  }
  const serveFirst = order !== '100-first';
  const singleTo: 'serve' | '100' = order === 'only-serve' ? 'serve' : '100';

  const perServe: NipColumn = {};
  const per100: NipColumn = {};

  /** Every sensible reading of a row, best first. */
  const options = (key: NipKey): Pick[] => {
    const figs = rows[key];
    if (!figs) return [];
    const picks: Pick[] = [];
    if (figs.length >= 2) {
      const serveC = serveFirst ? figs[0] : figs[figs.length - 1];
      const hundredC = serveFirst ? figs[figs.length - 1] : figs[0];
      for (const s of serveC) {
        for (const h of hundredC) {
          let score = s.cost + h.cost + misfit(key, h.value, per100, 100) + misfit(key, s.value, perServe, servingGrams);
          if (servingGrams) {
            const expected = (h.value * servingGrams) / 100;
            score += (Math.abs(s.value - expected) / Math.max(0.5, expected)) * 3;
          }
          picks.push({ s: s.value, h: h.value, score });
        }
      }
    } else {
      const toServe = singleTo === 'serve';
      for (const c of figs[0]) {
        const v = c.value;
        const score = c.cost + (toServe ? misfit(key, v, perServe, servingGrams) : misfit(key, v, per100, 100));
        picks.push(toServe ? { s: v, score } : { h: v, score });
      }
    }
    return picks.sort((a, b) => a.score - b.score);
  };
  const apply = (key: NipKey, p: Pick | undefined) => {
    if (!p) return;
    if (p.s != null) perServe[key] = p.s;
    if (p.h != null) per100[key] = p.h;
  };

  apply('kj', options('kj')[0]);
  // Protein, fat, carbs and fibre have to add up to roughly the stated energy. Use that to settle
  // readings the columns can't, such as "9.6g" read as "96g" in both columns.
  const macroKeys: NipKey[] = ['protein', 'fat', 'carbs', 'fibre'];
  const macroOpts = macroKeys.map((k) => options(k).slice(0, 4));
  let best: { picks: (Pick | undefined)[]; score: number } | null = null;
  const combo = (i: number, picks: (Pick | undefined)[]) => {
    if (i === macroKeys.length) {
      let score = picks.reduce((a, p) => a + (p?.score ?? 0), 0);
      const col = (p: Pick | undefined) => (p ? (p.h ?? (p.s != null && servingGrams ? (p.s * 100) / servingGrams : undefined)) : undefined);
      const [pr, fa, ca, fi] = picks.map(col);
      const kj100 = per100.kj ?? (perServe.kj && servingGrams ? (perServe.kj * 100) / servingGrams : undefined);
      if (kj100 && pr != null && fa != null && ca != null) {
        const implied = pr * 17 + fa * 37 + ca * 17 + (fi ?? 0) * 8;
        score += (Math.abs(implied - kj100) / Math.max(kj100, 100)) * 10;
      }
      if ((pr ?? 0) + (fa ?? 0) + (ca ?? 0) + (fi ?? 0) > 105) score += 10;
      if (!best || score < best.score) best = { picks: [...picks], score };
      return;
    }
    const opts = macroOpts[i];
    if (!opts.length) return combo(i + 1, [...picks, undefined]);
    for (const p of opts) combo(i + 1, [...picks, p]);
  };
  combo(0, []);
  const chosen = (best as { picks: (Pick | undefined)[] } | null)?.picks ?? [];
  macroKeys.forEach((k, i) => apply(k, chosen[i]));
  for (const key of ['satFat', 'sugars', 'sodium'] as NipKey[]) apply(key, options(key)[0]);

  const round = (c: NipColumn) => {
    for (const k of Object.keys(c) as NipKey[]) c[k] = Math.round(c[k]! * 1000) / 1000;
  };
  round(perServe);
  round(per100);
  return { servingGrams, perServe, per100, warnings: checkColumn(per100, true) };
}

const REQUIRED: NipKey[] = ['kj', 'protein', 'fat', 'carbs'];

export function isComplete(col: NipColumn): boolean {
  return REQUIRED.every((k) => col[k] != null);
}

/** Flags numbers that can't be right, so the person checks them against the pack. */
export function checkColumn(col: NipColumn, per100: boolean): string[] {
  const w: string[] = [];
  const grams: NipKey[] = ['protein', 'fat', 'satFat', 'carbs', 'sugars', 'fibre'];
  if (per100) {
    for (const k of grams) if ((col[k] ?? 0) > 100) w.push(`${LABELS[k]} is over 100 g per 100 g.`);
    if ((col.kj ?? 0) > 3800) w.push('Energy is higher than pure fat, so it is probably misread.');
    if ((col.sodium ?? 0) > 40000) w.push('Sodium looks too high.');
  }
  if (col.satFat != null && col.fat != null && col.satFat > col.fat + 0.05) w.push('Saturated fat is more than total fat.');
  if (col.sugars != null && col.carbs != null && col.sugars > col.carbs + 0.05) w.push('Sugars are more than total carbohydrate.');
  if (isComplete(col)) {
    const implied = col.protein! * 17 + col.fat! * 37 + col.carbs! * 17 + (col.fibre ?? 0) * 8;
    if (col.kj! > 60 && implied > 0 && Math.abs(implied - col.kj!) / col.kj! > 0.25) {
      w.push("Energy doesn't match the protein, fat and carbs. One of them may be misread.");
    }
  }
  const missing = REQUIRED.filter((k) => col[k] == null);
  if (missing.length && missing.length < REQUIRED.length) w.push(`Couldn't read: ${missing.map((k) => LABELS[k].toLowerCase()).join(', ')}.`);
  return w;
}
