// Mastra: tools. Each tool = id + description (the AI reads it) + input schema (zod) + execute (our code).
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { changeOrder, customersWithoutOrder, getDue, getOrder } from '../shared/shop.ts';

const customerInput = z.object({ customer: z.string().describe('Customer name or code, as the user wrote it') });

export const getOrderTool = createTool({
  id: 'get_order',
  description: "A customer's order for today: products, quantities and value.",
  inputSchema: customerInput,
  execute: async ({ customer }) => getOrder(customer),
});

export const getDueTool = createTool({
  id: 'get_due',
  description: 'How much money a customer owes (in rupees).',
  inputSchema: customerInput,
  execute: async ({ customer }) => getDue(customer),
});

export const noOrderTool = createTool({
  id: 'customers_without_order',
  description: 'Customers who have NOT placed an order today.',
  inputSchema: z.object({}),
  execute: async () => customersWithoutOrder(),
});

// A tool that CHANGES data. requireApproval: Mastra pauses the agent before running it, until the user approves.
export const changeOrderTool = createTool({
  id: 'change_order',
  description: "Set the quantity of one product in a customer's order for today. Quantity 0 removes the product.",
  inputSchema: customerInput.extend({
    product: z.string().describe('Product name, e.g. "curd" or "toned milk"'),
    quantity: z.number().int().min(0).max(500).describe('The NEW total quantity in packets'),
  }),
  requireApproval: true,
  execute: async ({ customer, product, quantity }) => changeOrder(customer, product, quantity),
});
