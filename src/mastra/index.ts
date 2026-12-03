// Mastra Studio (npm run studio → http://localhost:4111): chat with the agent, approve changes, run the workflow,
// and see every step, tool call and token count in Traces. Everything registered here shows up there.
import { Agent } from '@mastra/core/agent';
import { Mastra } from '@mastra/core/mastra';
import { LibSQLStore } from '@mastra/libsql';
import { Memory } from '@mastra/memory';
import { CHANGE_RULES, INSTRUCTIONS } from '../shared/prompt.ts';
import { milkAgent } from './agent.ts';
import { model } from './model.ts';
import { changeOrderTool, getDueTool, getOrderTool, noOrderTool } from './tools.ts';
import { morningReport } from './workflow.ts';

const storage = new LibSQLStore({ id: 'studio', url: 'file:./mastra-studio.db' });

// Everything together: 4 tools, memory, and Confirm before change_order.
const fullAgent = new Agent({
  id: 'milk-agent-full',
  name: 'Milk Order Assistant (full)',
  instructions: `${INSTRUCTIONS}\n${CHANGE_RULES}`,
  model,
  tools: { get_order: getOrderTool, get_due: getDueTool, customers_without_order: noOrderTool, change_order: changeOrderTool },
  memory: new Memory({ storage, options: { lastMessages: 10 } }),
});

export const mastra = new Mastra({
  agents: { milkAgent, fullAgent },
  workflows: { morningReport },
  storage,
});
