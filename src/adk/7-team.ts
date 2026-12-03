// npm run g7  ·  Agent of agents: a supervisor sends each question to a specialist agent.
// ADK has two ways: AgentTool (the supervisor calls a specialist like a tool and gets its answer back, used here)
// or subAgents (the supervisor hands the whole chat over to a specialist).
import { AgentTool, InMemoryRunner, LlmAgent } from '@google/adk';
import { questions, show, title } from '../shared/show.ts';
import { turn } from './agent.ts';
import { model } from './model.ts';
import { getDueTool, getOrderTool, noOrderTool } from './tools.ts';

const RULES = `Always use a tool to get the data. Never guess a number.
If a tool says ask_which, say which customers match. If it says not_found, say so.`;

const ordersAgent = new LlmAgent({
  name: 'orders_agent',
  description: "Answers questions about today's orders: what a shop ordered, and which shops have not ordered.",
  instruction: `You answer only questions about today's milk orders.\n${RULES}`,
  model: model(),
  tools: [getOrderTool, noOrderTool],
});

const paymentsAgent = new LlmAgent({
  name: 'payments_agent',
  description: 'Answers questions about money: how much a shop owes (dues, baki, balance).',
  instruction: `You answer only questions about money a shop owes.\n${RULES}`,
  model: model(),
  tools: [getDueTool],
});

const supervisor = new LlmAgent({
  name: 'milk_supervisor',
  instruction: `You are the main assistant for a milk sales officer. You do not have the data yourself.
Send order questions to the orders agent and money questions to the payments agent.
If one question asks about both, ask both agents, then combine their answers.
Pass on the shop name exactly as the user wrote it.
Reply in the user's language (English, Hindi, Hinglish or Telugu), in one to three short sentences.`,
  model: model(),
  tools: [new AgentTool({ agent: ordersAgent }), new AgentTool({ agent: paymentsAgent })],
});
const runner = new InMemoryRunner({ agent: supervisor, appName: 'milk' });

title('Google ADK 7 · Agent of agents');
for (const q of questions(['Sai Kirana ka baki kitna hai, aur kisne order nahi diya?'])) {
  const session = await runner.sessionService.createSession({ appName: 'milk', userId: 'officer-1' });
  show(q, (await turn(runner, session.id, q)).answer); // tokens: the supervisor's own AI calls only
}
