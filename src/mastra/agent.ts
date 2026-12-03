// Mastra step 1: create an agent = name + instructions + model + tools.
import { Agent } from '@mastra/core/agent';
import { INSTRUCTIONS } from '../shared/prompt.ts';
import type { Answer } from '../shared/show.ts';
import { model } from './model.ts';
import { getDueTool, getOrderTool, noOrderTool } from './tools.ts';

export const milkAgent = new Agent({
  id: 'milk-agent',
  name: 'Milk Order Assistant',
  instructions: INSTRUCTIONS,
  model,
  tools: { get_order: getOrderTool, get_due: getDueTool, customers_without_order: noOrderTool },
});

/** Ask one question. maxSteps 5 = at most 5 rounds of "AI picks a tool → tool runs → AI reads the result". */
export async function ask(question: string): Promise<Answer> {
  const start = Date.now();
  const res = await milkAgent.generate(question, { maxSteps: 5 });
  return {
    text: res.text,
    tools: (res.toolCalls ?? []).map((t: any) => t.payload?.toolName),
    ms: Date.now() - start,
    tokensIn: res.totalUsage?.inputTokens ?? 0,
    tokensOut: res.totalUsage?.outputTokens ?? 0,
  };
}
