// Dummy data for one sales officer: the same 6 shops as simple-agent-poc, plus a price list.
// In the real app this comes from the ERP. Both frameworks use this same data.

export type Customer = { id: string; name: string; route: string; due: number };
export type OrderLine = { product: string; qty: number };
export type Product = { name: string; price: number };

export const CUSTOMERS: Customer[] = [
  { id: 'C101', name: 'Ganesh Dairy', route: 'R1', due: 1250 },
  { id: 'C102', name: 'Lakshmi Milk Centre', route: 'R1', due: 0 },
  { id: 'C103', name: 'Sai Kirana', route: 'R2', due: 3400 },
  { id: 'C104', name: 'Balaji Stores', route: 'R2', due: 560 },
  { id: 'C105', name: 'Durga Sweets', route: 'R1', due: 0 },
  { id: 'C106', name: 'Ganesh Sweets', route: 'R2', due: 800 },
];

// Price per packet, in rupees (dummy).
export const PRODUCTS: Product[] = [
  { name: 'Toned Milk 500ml', price: 28 },
  { name: 'Full Cream Milk 500ml', price: 34 },
  { name: 'Curd 400g', price: 40 },
  { name: 'Buttermilk 200ml', price: 12 },
  { name: 'Lassi 200ml', price: 20 },
];

// Today's orders by customer id. Sai Kirana and Durga Sweets have not ordered.
export const TODAY_ORDERS: Record<string, OrderLine[]> = {
  C101: [
    { product: 'Toned Milk 500ml', qty: 20 },
    { product: 'Curd 400g', qty: 10 },
  ],
  C102: [{ product: 'Full Cream Milk 500ml', qty: 15 }],
  C104: [
    { product: 'Toned Milk 500ml', qty: 12 },
    { product: 'Buttermilk 200ml', qty: 30 },
  ],
  C106: [{ product: 'Lassi 200ml', qty: 24 }],
};
