// npm run m2  ·  Memory: the agent remembers the chat, so "how much does he owe?" knows who "he" is.
import { Agent } from '@mastra/core/agent';
import { LibSQLStore } from '@mastra/libsql';
import { Memory } from '@mastra/memory';
import { INSTRUCTIONS } from '../shared/prompt.ts';
import { show, title } from '../shared/show.ts';
import { model } from './model.ts';
import { getDueTool, getOrderTool, noOrderTool } from './tools.ts';

// Mastra keeps the chat in a database (SQLite file here; Postgres, LibSQL/Turso, MongoDB… in production).
const memory = new Memory({
  storage: new LibSQLStore({ id: 'demo-memory', url: 'file:./mastra-memory.db' }),
  options: { lastMessages: 10 }, // send the last 10 messages of this chat to the model
});

const agent = new Agent({
  id: 'milk-agent-memory',
  name: 'Milk Order Assistant (memory)',
  instructions: INSTRUCTIONS,
  model,
  tools: { get_order: getOrderTool, get_due: getDueTool, customers_without_order: noOrderTool },
  memory, // the only new line compared with step 1
});

title('Mastra 2 · Memory');
// thread = one chat; resource = the user. A new thread id starts a fresh chat.
const chat = { thread: `demo-${Date.now()}`, resource: 'sales-officer-1' };
for (const q of ['Ganesh Dairy ka order batao', 'and how much does he owe?']) {
  const start = Date.now();
  const res = await agent.generate(q, { memory: chat, maxSteps: 5 });
  show(q, {
    text: res.text,
    tools: (res.toolCalls ?? []).map((t: any) => t.payload?.toolName),
    ms: Date.now() - start,
    tokensIn: res.totalUsage?.inputTokens ?? 0,
    tokensOut: res.totalUsage?.outputTokens ?? 0,
  });
}
