import { describe, expect, it } from 'vitest';
import { checkColumn, cleanOcrText, isComplete, parseNip } from './nip';

// Made-up panels in the standard FSANZ layout, typed the way OCR tends to return them.
const CEREAL = `NUTRITION INFORMATION
Servings per package: 12
Serving size: 30 g
Avg. Quantity Avg. Quantity
per Serving per 100 g
Energy 480 kJ 1600 kJ
(115 Cal) (383 Cal)
Protein 3.5 g 11.7 g
Fat, total 0.4 g 1.3 g
- saturated 0.1 g 0.3 g
Carbohydrate 20.1 g 67.0 g
- sugars 1.0 g 3.3 g
Dietary Fibre 3.3 g 11.0 g
Sodium 81 mg 270 mg`;

const WITH_DI = `NUTRITION INFORMATION
Servings per package: 4
Serving size: 250mL
Quantity per serving %Daily Intake* Quantity per 100mL
Energy 690kJ 8% 276kJ
Protein 8.5g 17% 3.4g
Fat, total 8.0g 11% 3.2g
- saturated 5.3g 22% 2.1g
Carbohydrate 12.0g 4% 4.8g
- sugars 12.0g 13% 4.8g
Sodium 105mg 5% 42mg
Calcium 300mg 38% 120mg`;

describe('parseNip', () => {
  it('reads a standard two-column panel', () => {
    const r = parseNip(CEREAL);
    expect(r.servingGrams).toBe(30);
    expect(r.per100).toEqual({ kj: 1600, protein: 11.7, fat: 1.3, satFat: 0.3, carbs: 67, sugars: 3.3, fibre: 11, sodium: 270 });
    expect(r.perServe.kj).toBe(480);
    expect(r.perServe.sodium).toBe(81);
    expect(r.warnings).toEqual([]);
  });

  it('skips the %DI column and rows that are not ours', () => {
    const r = parseNip(WITH_DI);
    expect(r.servingGrams).toBe(250);
    expect(r.per100).toEqual({ kj: 276, protein: 3.4, fat: 3.2, satFat: 2.1, carbs: 4.8, sugars: 4.8, sodium: 42 });
    expect(r.perServe.protein).toBe(8.5);
  });

  it('copes with common OCR slips', () => {
    const noisy = `Serving size: 4Og
Quantity per serving Quantity per 100g
Energy 72O k) 1,8OO kJ
Protein l2.0g 3O.0g
Fat, total 9,6 g 24,0 g
- saturated 2.0g 5.0g
Carbohydrate 6.O g 15.0 g
- sugars 1.69 4.0g
Sodium 200mg 500mg`;
    const r = parseNip(noisy);
    expect(r.servingGrams).toBe(40);
    expect(r.per100.kj).toBe(1800);
    expect(r.perServe.kj).toBe(720);
    expect(r.per100.protein).toBe(30);
    expect(r.perServe.protein).toBe(12);
    expect(r.per100.fat).toBe(24);
    expect(r.per100.carbs).toBe(15);
    expect(r.perServe.sugars).toBe(1.6);
  });

  it('works out the columns from the serving size when the header is unreadable', () => {
    const r = parseNip(`Serving size: 30 g
Energy 1600 kJ 480 kJ
Protein 11.7 g 3.5 g
Fat, total 1.3 g 0.4 g
Carbohydrate 67.0 g 20.1 g`);
    expect(r.per100.kj).toBe(1600);
    expect(r.perServe.kj).toBe(480);
    expect(r.per100.carbs).toBe(67);
  });

  it('handles per-100 g first and values on the next line', () => {
    const r = parseNip(`Per 100 g Per serve
Energy
1500 kJ 750 kJ
Protein 10 g 5 g
Fat 20 g 10 g
Carbohydrate 30 g 15 g`);
    expect(r.per100).toMatchObject({ kj: 1500, protein: 10, fat: 20, carbs: 30 });
    expect(r.perServe.kj).toBe(750);
  });

  it('uses Cal when there is no kJ figure, and converts sodium in grams', () => {
    const r = parseNip(`Quantity per 100g
Energy 383 Cal
Protein 11.7 g
Fat 1.3 g
Carbohydrate 67 g
Sodium 0.27 g`);
    expect(r.per100.kj).toBe(1602);
    expect(r.per100.sodium).toBe(270);
  });

  it('returns nothing useful for text that is not a panel', () => {
    const r = parseNip('Ingredients: wholegrain wheat (97%), sugar, salt, barley malt extract.');
    expect(isComplete(r.per100)).toBe(false);
    expect(isComplete(r.perServe)).toBe(false);
  });
});

describe('checkColumn', () => {
  it('flags impossible numbers', () => {
    expect(checkColumn({ kj: 1600, protein: 117, fat: 1.3, carbs: 67 }, true).join(' ')).toMatch(/Protein is over 100 g/);
    expect(checkColumn({ fat: 1, satFat: 3 }, true).join(' ')).toMatch(/Saturated fat is more than total fat/);
    expect(checkColumn({ kj: 160, protein: 11.7, fat: 1.3, carbs: 67 }, true).join(' ')).toMatch(/doesn't match/);
    expect(checkColumn({ kj: 1600, protein: 11.7 }, true).join(' ')).toMatch(/Couldn't read: fat, total, carbohydrate/);
  });
});

describe('cleanOcrText', () => {
  it('leaves words alone', () => {
    expect(cleanOcrText('Protein Total Oats')).toBe('Protein Total Oats');
  });
});

describe('parseNip with real OCR output', () => {
  // Tesseract's reading of a rendered test panel: every "g" came out as "9", and some decimal points vanished.
  const OCR = `NUTRITION INFORMATION
Servings per package: 6
Serving size: 359
Avg. Quantity         Avg. Quantity
per Serving              per 100 g
Energy                              610 kJ                1740 kJ
Protein                                   3.29                     9.19
Fat, total                                 5.649                    16.09
— saturated                             149                     409
Carbohydrate                        19.69                   56.09
— sugars                                7.09                   20.09
Dietary fibre                            219                    6.09
Sodium                              32mg                  91 mg`;

  it('recovers the right numbers using the serving size cross-check', () => {
    const r = parseNip(OCR);
    expect(r.servingGrams).toBe(35);
    expect(r.per100).toEqual({ kj: 1740, protein: 9.1, fat: 16, satFat: 4, carbs: 56, sugars: 20, fibre: 6, sodium: 91 });
    expect(r.perServe).toMatchObject({ protein: 3.2, satFat: 1.4, fibre: 2.1, sugars: 7 });
    expect(r.warnings).toEqual([]);
  });

  it('keeps whole numbers that really are whole', () => {
    const r = parseNip(`Serving size: 50 g
Quantity per serving Quantity per 100 g
Energy 800 kJ 1600 kJ
Protein 12 g 24 g
Fat, total 10 g 20 g
Carbohydrate 15 g 30 g`);
    expect(r.per100).toMatchObject({ protein: 24, fat: 20, carbs: 30 });
  });
});

describe('parseNip with lost decimal points', () => {
  it('uses the stated energy to settle readings both columns agree on', () => {
    // Tesseract on a blurry, tilted cracker panel.
    const r = parseNip(`NUTRITION INFORMATION
SENINGS per package: g—————
Serving size: 25 g
Quantity             Quantity
per serving          per 100 g
Energy                                      515 kJ              2060 kJ
Protein                                    249                96g
Fat, total                                   50g               200g
- Saturated                              06g               24g
Carbohydrate                             153g                612g
- Sugars                                   04g                16g
Dietary fibre                               09g                 36g
Sodium                                    170 mg              680 mg
"M9 680mg`);
    expect(r.per100).toEqual({ kj: 2060, protein: 9.6, fat: 20, satFat: 2.4, carbs: 61.2, sugars: 1.6, fibre: 3.6, sodium: 680 });
  });

  it('reads small, low-resolution text', () => {
    const r = parseNip(`NUTRITION INFORMATION
Sevmgsperpackagerd
Serving size: 170g
Quantity      Quantity
perserving per 100 g
Energy                 540 kJ       318k]
Protein                   1509          88g
Fat, total                  03g         02g
“saturated                02g         01g
Carbohydrate            1369          80g
“sugars                  102g          60g
Sodium                 85 mg        50 mg`);
    expect(r.servingGrams).toBe(170);
    expect(r.per100).toEqual({ kj: 318, protein: 8.8, fat: 0.2, satFat: 0.1, carbs: 8, sugars: 6, sodium: 50 });
  });
});
