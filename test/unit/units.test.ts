import { test } from 'node:test';
import assert from 'node:assert/strict';
import { availableOfType, formatPrice, summarize, type ListedUnit } from '../../src/utils/units.ts';

const unit = (uniqueId: string, type: string, price: number, size: number, sold = false) =>
  ({ _type: 'unit', uniqueId, name: uniqueId, type, price, size, sold }) as ListedUnit;

const units = [
  unit('no-price', '2.5', 0, 50),
  unit('dear', '2.5', 139000, 60.45),
  unit('cheap', '2.5', 127000, 53),
  unit('sold', '2.5', 1, 56, true),
  unit('two', '2', 130000, 55.2),
];

test('available units of a type: unsold only, cheapest first, unpriced last', () => {
  const ids = availableOfType(units, '2.5').map((u) => u.uniqueId);
  assert.deepEqual(ids, ['cheap', 'dear', 'no-price']);
  assert.deepEqual(
    availableOfType(units, '2').map((u) => u.uniqueId),
    ['two']
  );
});

test('summary ignores missing prices and handles no units', () => {
  assert.deepEqual(summarize(availableOfType(units, '2.5')), {
    count: 3,
    minPrice: 127000,
    minSize: 50,
    maxSize: 60.45,
  });
  assert.equal(summarize([units[0]])?.minPrice, null);
  assert.equal(summarize([]), null);
});

test('a price of 0 is never shown as a price', () => {
  assert.equal(formatPrice(0), 'Preț la cerere');
  assert.equal(formatPrice(127000), '127.000 €');
});
