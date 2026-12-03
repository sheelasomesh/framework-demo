// npm run m7  ·  Agent of agents: a supervisor sends each question to a specialist agent (same as simple-agent-poc/src/team.ts).
import { Agent } from '@mastra/core/agent';
import { questions, show, title } from '../shared/show.ts';
import { model } from './model.ts';
import { getDueTool, getOrderTool, noOrderTool } from './tools.ts';

const RULES = `Always use a tool to get the data. Never guess a number.
If a tool says ask_which, say which customers match. If it says not_found, say so.`;

const ordersAgent = new Agent({
  id: 'orders-agent',
  name: 'Orders agent',
  description: "Answers questions about today's orders: what a shop ordered, and which shops have not ordered.",
  instructions: `You answer only questions about today's milk orders.\n${RULES}`,
  model,
  tools: { get_order: getOrderTool, customers_without_order: noOrderTool },
});

const paymentsAgent = new Agent({
  id: 'payments-agent',
  name: 'Payments agent',
  description: 'Answers questions about money: how much a shop owes (dues, baki, balance).',
  instructions: `You answer only questions about money a shop owes.\n${RULES}`,
  model,
  tools: { get_due: getDueTool },
});

// Mastra turns each agent in `agents` into a tool the supervisor can call.
const supervisor = new Agent({
  id: 'milk-supervisor',
  name: 'Milk Assistant',
  instructions: `You are the main assistant for a milk sales officer. You do not have the data yourself.
Send order questions to the orders agent and money questions to the payments agent.
If one question asks about both, ask both agents, then combine their answers.
Pass on the shop name exactly as the user wrote it.
Reply in the user's language (English, Hindi, Hinglish or Telugu), in one to three short sentences.`,
  model,
  agents: { orders: ordersAgent, payments: paymentsAgent },
});

title('Mastra 7 · Agent of agents');
for (const q of questions(['Sai Kirana ka baki kitna hai, aur kisne order nahi diya?'])) {
  const start = Date.now();
  const res = await supervisor.generate(q, { maxSteps: 5 });
  show(q, {
    text: res.text,
    tools: (res.toolCalls ?? []).map((t: any) => t.payload?.toolName),
    ms: Date.now() - start,
    tokensIn: res.totalUsage?.inputTokens ?? 0, // the supervisor's own AI calls only
    tokensOut: res.totalUsage?.outputTokens ?? 0,
  });
}
