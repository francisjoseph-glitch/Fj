/**
 * Share a product to Open Food Facts with the user's own account.
 * Only product data is sent: barcode, name, brand, nutrition values and optionally the label photo.
 */
import type { Food, OffAccount } from './types';

const WRITE_URL = 'https://world.openfoodfacts.org/cgi/product_jqm2.pl';
const IMAGE_URL = 'https://world.openfoodfacts.org/cgi/product_image_upload.pl';
export const SIGN_UP_URL = 'https://world.openfoodfacts.org/cgi/user.pl';
const APP_NAME = 'Tally';

const round = (n: number, d = 1) => String(Math.round(n * 10 ** d) / 10 ** d);

/**
 * Form fields for a product write. Values are sent per 100 g.
 * Name and brand are only sent for products Open Food Facts doesn't have yet, so an
 * existing entry's name is never overwritten.
 */
export function productFields(food: Food, account: OffAccount, isNew: boolean): URLSearchParams {
  if (!food.barcode) throw new Error('A barcode is needed to share a product');
  const n = food.per100g;
  const p = new URLSearchParams({
    code: food.barcode,
    user_id: account.user,
    password: account.password,
    app_name: APP_NAME,
    comment: 'Nutrition entered from the pack label in Tally',
    nutrition_data_per: '100g',
    'nutriment_energy-kj': round(n.kj, 0),
    'nutriment_energy-kj_unit': 'kJ',
    nutriment_proteins: round(n.protein),
    nutriment_proteins_unit: 'g',
    nutriment_fat: round(n.fat),
    nutriment_fat_unit: 'g',
    nutriment_carbohydrates: round(n.carbs),
    nutriment_carbohydrates_unit: 'g',
  });
  const optional: [string, number | null | undefined, string][] = [
    ['saturated-fat', n.satFat, 'g'],
    ['sugars', n.sugars, 'g'],
    ['fiber', n.fibre, 'g'],
    ['sodium', n.sodium, 'mg'],
  ];
  for (const [key, value, unit] of optional) {
    if (value == null) continue;
    p.set(`nutriment_${key}`, round(value, unit === 'mg' ? 0 : 1));
    p.set(`nutriment_${key}_unit`, unit);
  }
  const serve = food.servings.find((s) => s.label !== '100 g');
  if (serve) p.set('serving_size', `${round(serve.grams)} g`);
  if (isNew) {
    p.set('product_name', food.name);
    if (food.brand) p.set('brands', food.brand);
    p.set('countries', 'en:australia');
  }
  return p;
}

export type ShareResult = { ok: true; photo?: boolean } | { ok: false; message: string };

function friendly(verbose: unknown): string {
  const text = typeof verbose === 'string' ? verbose : '';
  if (/credential|password|user/i.test(text)) return 'Open Food Facts rejected the username or password. Check them in Settings.';
  return text ? `Open Food Facts said: ${text}` : 'Open Food Facts did not accept the product.';
}

export async function shareProduct(
  food: Food,
  account: OffAccount,
  opts: { isNew: boolean; photo?: Blob | null },
  fetcher: typeof fetch = fetch,
): Promise<ShareResult> {
  let res: Response;
  try {
    res = await fetcher(WRITE_URL, { method: 'POST', body: productFields(food, account, opts.isNew) });
  } catch {
    return { ok: false, message: "Couldn't reach Open Food Facts. It's saved on your phone; try sharing again later." };
  }
  const body = (await res.json().catch(() => ({}))) as { status?: number; status_verbose?: string };
  if (!res.ok || body.status !== 1) return { ok: false, message: friendly(body.status_verbose) };

  if (!opts.photo) return { ok: true };
  try {
    const form = new FormData();
    form.set('code', food.barcode!);
    form.set('user_id', account.user);
    form.set('password', account.password);
    form.set('imagefield', 'nutrition_en');
    form.set('imgupload_nutrition_en', opts.photo, 'nutrition.jpg');
    const img = await fetcher(IMAGE_URL, { method: 'POST', body: form });
    const imgBody = (await img.json().catch(() => ({}))) as { status?: string };
    return { ok: true, photo: img.ok && imgBody.status === 'status ok' };
  } catch {
    return { ok: true, photo: false };
  }
}
