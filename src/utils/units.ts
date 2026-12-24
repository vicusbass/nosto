/** Apartment helpers shared by the listing pages. No Astro imports, so plain Node can test them. */

export interface ListedUnit {
  _type: 'unit' | 'unitCorpB';
  uniqueId: string;
  name: string;
  type: string;
  price: number;
  size: number;
  sold?: boolean;
  floor?: string | null;
}

const priceFormatter = new Intl.NumberFormat('ro-RO');
const sizeFormatter = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 2 });

/** Corp B units not yet on sale carry price 0. */
export const formatPrice = (price: number) =>
  price > 0 ? `${priceFormatter.format(price)} €` : 'Preț la cerere';

export const formatSize = (size: number) => `${sizeFormatter.format(size)} mp`;

export const buildingName = (unit: Pick<ListedUnit, '_type'>) =>
  unit._type === 'unitCorpB' ? 'Corp B' : 'Corp A';

/** Unsold units of one type, cheapest first; units without a price go last. */
export function availableOfType<T extends ListedUnit>(units: T[], type: string): T[] {
  const rank = (unit: T) => (unit.price > 0 ? unit.price : Number.MAX_SAFE_INTEGER);
  return units
    .filter((unit) => !unit.sold && unit.type === type)
    .sort((a, b) => rank(a) - rank(b) || a.size - b.size);
}

/** Lowest price and size range; `minPrice` is null when no unit has a price. */
export function summarize(units: ListedUnit[]) {
  if (units.length === 0) return null;
  const prices = units.map((unit) => unit.price).filter((price) => price > 0);
  const sizes = units.map((unit) => unit.size);
  return {
    count: units.length,
    minPrice: prices.length > 0 ? Math.min(...prices) : null,
    minSize: Math.min(...sizes),
    maxSize: Math.max(...sizes),
  };
}
