// Mastra workflow: fixed steps in a fixed order. Code does the numbers; the AI only writes the message.
// Use a workflow when you know the steps (a daily report, an approval flow); use an agent when the AI must choose.
import { Agent } from '@mastra/core/agent';
import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';
import { customersWithoutOrder, duesSummary } from '../shared/shop.ts';
import { model } from './model.ts';

const writer = new Agent({
  id: 'report-writer',
  name: 'Report writer',
  instructions: 'Write a short morning message (2 sentences) for a milk sales officer from the numbers given. Use only these numbers.',
  model,
});

const Numbers = z.object({
  noOrder: z.object({ count: z.number(), customers: z.array(z.string()) }),
  dues: z.object({ totalDueRupees: z.number(), owing: z.array(z.object({ customer: z.string(), dueRupees: z.number() })) }),
});

// Step 1: code only, no AI.
const collect = createStep({
  id: 'collect-numbers',
  inputSchema: z.object({}),
  outputSchema: Numbers,
  execute: async () => ({ noOrder: customersWithoutOrder(), dues: duesSummary() }),
});

// Step 2: one AI call to write the message.
const write = createStep({
  id: 'write-message',
  inputSchema: Numbers,
  outputSchema: z.object({ message: z.string() }),
  execute: async ({ inputData }) => ({ message: (await writer.generate(`Numbers: ${JSON.stringify(inputData)}`)).text }),
});

export const morningReport = createWorkflow({
  id: 'morning-report',
  inputSchema: z.object({}),
  outputSchema: z.object({ message: z.string() }),
})
  .then(collect)
  .then(write)
  .commit();
