// Google ADK: tools. Each tool = name + description (the AI reads it) + parameters (zod) + execute (our code).
import { FunctionTool } from '@google/adk';
import { z } from 'zod';
import { changeOrder, customersWithoutOrder, getDue, getOrder } from '../shared/shop.ts';

const customerInput = z.object({ customer: z.string().describe('Customer name or code, as the user wrote it') });

export const getOrderTool = new FunctionTool({
  name: 'get_order',
  description: "A customer's order for today: products, quantities and value.",
  parameters: customerInput,
  execute: ({ customer }) => getOrder(customer),
});

export const getDueTool = new FunctionTool({
  name: 'get_due',
  description: 'How much money a customer owes (in rupees).',
  parameters: customerInput,
  execute: ({ customer }) => getDue(customer),
});

export const noOrderTool = new FunctionTool({
  name: 'customers_without_order',
  description: 'Customers who have NOT placed an order today.',
  parameters: z.object({}),
  execute: () => customersWithoutOrder(),
});

// A tool that CHANGES data. requireConfirmation: ADK pauses before running it and asks the app for a yes/no.
export const changeOrderTool = new FunctionTool({
  name: 'change_order',
  description: "Set the quantity of one product in a customer's order for today. Quantity 0 removes the product.",
  parameters: customerInput.extend({
    product: z.string().describe('Product name, e.g. "curd" or "toned milk"'),
    quantity: z.number().int().min(0).max(500).describe('The NEW total quantity in packets'),
  }),
  requireConfirmation: true,
  execute: ({ customer, product, quantity }) => changeOrder(customer, product, quantity),
});
