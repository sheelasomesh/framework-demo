// The business code: plain TypeScript, no framework. Mastra and Google ADK both call these same functions,
// so the two demos give the same numbers. The AI only decides WHICH function to call; it never makes up a number.
import { CUSTOMERS, PRODUCTS, TODAY_ORDERS, type Customer, type OrderLine, type Product } from './data.ts';

/** Find a customer by name or code. Returns several when the name is not clear (e.g. "Ganesh"). */
export function findCustomer(nameOrCode: string): Customer[] {
  const text = nameOrCode.trim().toLowerCase();
  if (!text) return [];
  const exact = CUSTOMERS.filter(c => c.id.toLowerCase() === text || c.name.toLowerCase() === text);
  return exact.length ? exact : CUSTOMERS.filter(c => c.name.toLowerCase().includes(text));
}

/** Find a product by name: "curd", "toned milk", "lassi". Hindi/Telugu words for curd are accepted too. */
export function findProduct(name: string): Product[] {
  let text = name.trim().toLowerCase();
  if (['dahi', 'perugu'].includes(text)) text = 'curd';
  if (!text) return [];
  const exact = PRODUCTS.filter(p => p.name.toLowerCase() === text);
  return exact.length ? exact : PRODUCTS.filter(p => p.name.toLowerCase().includes(text));
}

export const orderValue = (items: OrderLine[]) =>
  items.reduce((sum, i) => sum + i.qty * (PRODUCTS.find(p => p.name === i.product)?.price ?? 0), 0);

function oneCustomer(nameOrCode: string) {
  const found = findCustomer(nameOrCode);
  if (found.length === 0) return { status: 'not_found' as const };
  if (found.length > 1) return { status: 'ask_which' as const, choices: found.map(c => c.name) };
  return { status: 'ok' as const, customer: found[0] };
}

export function getOrder(nameOrCode: string) {
  const r = oneCustomer(nameOrCode);
  if (r.status !== 'ok') return r;
  const items = TODAY_ORDERS[r.customer.id] ?? [];
  return { status: 'ok', customer: r.customer.name, items, valueRupees: orderValue(items) };
}

export function getDue(nameOrCode: string) {
  const r = oneCustomer(nameOrCode);
  if (r.status !== 'ok') return r;
  return { status: 'ok', customer: r.customer.name, dueRupees: r.customer.due };
}

export function customersWithoutOrder() {
  const list = CUSTOMERS.filter(c => !TODAY_ORDERS[c.id]).map(c => c.name);
  return { status: 'ok', count: list.length, customers: list };
}

/** Total money due and who owes it, biggest first. Used by the workflow (no AI). */
export function duesSummary() {
  const owing = CUSTOMERS.filter(c => c.due > 0).sort((a, b) => b.due - a.due).map(c => ({ customer: c.name, dueRupees: c.due }));
  return { totalDueRupees: owing.reduce((s, c) => s + c.dueRupees, 0), owing };
}

/** What a change would do, WITHOUT saving it. The Confirm screen shows this. */
export function previewChange(customer: string, product: string, quantity: number) {
  const r = oneCustomer(customer);
  if (r.status !== 'ok') return r;
  const products = findProduct(product);
  if (products.length !== 1) return { status: 'bad_input' as const, detail: `Which product? ${PRODUCTS.map(p => p.name).join(', ')}` };
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 500) return { status: 'bad_input' as const, detail: 'Quantity must be 0 to 500.' };
  const old = (TODAY_ORDERS[r.customer.id] ?? []).find(i => i.product === products[0].name)?.qty ?? 0;
  return { status: 'ok' as const, customerId: r.customer.id, customer: r.customer.name, product: products[0].name, oldQty: old, newQty: quantity };
}

/** Save a change to today's order (dummy data, in memory). Quantity 0 removes the product. */
export function changeOrder(customer: string, product: string, quantity: number) {
  const p = previewChange(customer, product, quantity);
  if (p.status !== 'ok') return p;
  const items = (TODAY_ORDERS[p.customerId] ?? []).filter(i => i.product !== p.product);
  if (p.newQty > 0) items.push({ product: p.product, qty: p.newQty });
  if (items.length) TODAY_ORDERS[p.customerId] = items;
  else delete TODAY_ORDERS[p.customerId];
  return { status: 'saved', customer: p.customer, items, valueRupees: orderValue(items) };
}
