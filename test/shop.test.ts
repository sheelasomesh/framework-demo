// The business code both frameworks share. No AI, no key.
import { describe, expect, it } from 'vitest';
import { changeOrder, customersWithoutOrder, duesSummary, findProduct, getDue, getOrder, previewChange } from '../src/shared/shop.ts';

describe('shop', () => {
  it('asks which customer when the name is not clear', () => {
    expect(getOrder('Ganesh')).toEqual({ status: 'ask_which', choices: ['Ganesh Dairy', 'Ganesh Sweets'] });
  });

  it('gives an order with its value, and a due', () => {
    expect(getOrder('Ganesh Dairy')).toMatchObject({ status: 'ok', valueRupees: 20 * 28 + 10 * 40 });
    expect(getDue('c103')).toEqual({ status: 'ok', customer: 'Sai Kirana', dueRupees: 3400 });
    expect(getDue('Ravi')).toEqual({ status: 'not_found' });
  });

  it('lists shops without an order and the dues, biggest first', () => {
    expect(customersWithoutOrder()).toEqual({ status: 'ok', count: 2, customers: ['Sai Kirana', 'Durga Sweets'] });
    expect(duesSummary()).toMatchObject({ totalDueRupees: 6010, owing: [{ customer: 'Sai Kirana' }, {}, {}, {}] });
  });

  it('understands dahi as curd', () => {
    expect(findProduct('dahi').map(p => p.name)).toEqual(['Curd 400g']);
  });

  it('previews a change without saving it, then saves it', () => {
    expect(previewChange('Ganesh Dairy', 'curd', 15)).toMatchObject({ status: 'ok', oldQty: 10, newQty: 15 });
    expect(getOrder('Ganesh Dairy')).toMatchObject({ valueRupees: 960 });
    expect(changeOrder('Ganesh Dairy', 'curd', 15)).toMatchObject({ status: 'saved', valueRupees: 20 * 28 + 15 * 40 });
    expect(previewChange('Ganesh Dairy', 'milk', 5)).toMatchObject({ status: 'bad_input' }); // toned or full cream?
    expect(previewChange('Ganesh Dairy', 'curd', -1)).toMatchObject({ status: 'bad_input' });
  });
});
