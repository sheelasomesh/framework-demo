// ADK Web (npm run adk-web → http://localhost:8000): chat with the agent, approve changes, and see every event,
// tool call and the session state. ADK's dev UI looks for an export named rootAgent.
import { LlmAgent } from '@google/adk';
import { CHANGE_RULES, INSTRUCTIONS } from '../shared/prompt.ts';
import { model } from './model.ts';
import { changeOrderTool, getDueTool, getOrderTool, noOrderTool } from './tools.ts';

// Everything together: 4 tools and Confirm before change_order. Memory = the session the UI keeps for each chat.
export const rootAgent = new LlmAgent({
  name: 'milk_agent_full',
  description: 'Milk Order Assistant (full)',
  model: model(),
  instruction: `${INSTRUCTIONS}\n${CHANGE_RULES}`,
  tools: [getOrderTool, getDueTool, noOrderTool, changeOrderTool],
});
