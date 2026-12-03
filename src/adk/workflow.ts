// Google ADK workflow (ADK 2): a graph of nodes. A node can be a plain function, a tool or an agent.
// Code does the numbers; the AI only writes the message.
// Use a workflow when you know the steps (a daily report, an approval flow); use an agent when the AI must choose.
import { FunctionNode, LlmAgent, Workflow } from '@google/adk';
import { customersWithoutOrder, duesSummary } from '../shared/shop.ts';
import { model } from './model.ts';

// Node 1: code only, no AI. What it returns is the next node's input.
const collectNumbers = new FunctionNode('collect_numbers', () => ({ noOrder: customersWithoutOrder(), dues: duesSummary() }));

// Node 2: one AI call to write the message from those numbers.
const writeMessage = new LlmAgent({
  name: 'write_message',
  model: model(),
  instruction: 'Write a short morning message (2 sentences) for a milk sales officer from the numbers given. Use only these numbers.',
});

export const morningReport = new Workflow({
  name: 'morning_report',
  edges: [['START', collectNumbers, writeMessage]], // START → collect_numbers → write_message
});
