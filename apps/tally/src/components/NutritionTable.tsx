import { formatEnergy, formatGrams } from '../lib/nutrition';
import type { EnergyUnit, Nutrients } from '../lib/types';

export function NutritionTable({ n, unit }: { n: Nutrients; unit: EnergyUnit }) {
  const other: EnergyUnit = unit === 'kJ' ? 'Cal' : 'kJ';
  return (
    <table className="nutrition-table">
      <tbody>
        <tr>
          <td>Energy</td>
          <td>
            <strong>{formatEnergy(n.kj, unit)}</strong> <span className="muted">({formatEnergy(n.kj, other)})</span>
          </td>
        </tr>
        <tr><td>Protein</td><td>{formatGrams(n.protein)}</td></tr>
        <tr><td>Fat, total</td><td>{formatGrams(n.fat)}</td></tr>
        {n.satFat != null && <tr className="sub"><td>Saturated</td><td>{formatGrams(n.satFat)}</td></tr>}
        <tr><td>Carbohydrate</td><td>{formatGrams(n.carbs)}</td></tr>
        {n.sugars != null && <tr className="sub"><td>Sugars</td><td>{formatGrams(n.sugars)}</td></tr>}
        {n.polyols != null && n.polyols > 0 && <tr className="sub"><td>Sugar alcohols</td><td>{formatGrams(n.polyols)}</td></tr>}
        {n.fibre != null && <tr><td>Dietary fibre</td><td>{formatGrams(n.fibre)}</td></tr>}
        {n.sodium != null && <tr><td>Sodium</td><td>{Math.round(n.sodium)} mg</td></tr>}
      </tbody>
    </table>
  );
}
