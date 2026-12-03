// npm run g5  ·  Human in the loop: the agent prepares a change, then STOPS until the user taps Confirm.
//   npm run g5 -- --yes    /    npm run g5 -- --no    answer the question for you
import { InMemoryRunner, LlmAgent } from '@google/adk';
import { CHANGE_RULES, INSTRUCTIONS } from '../shared/prompt.ts';
import { confirm, questions, title } from '../shared/show.ts';
import { previewChange } from '../shared/shop.ts';
import { turn } from './agent.ts';
import { model } from './model.ts';
import { changeOrderTool, getOrderTool } from './tools.ts';

const agent = new LlmAgent({
  name: 'milk_agent_changes',
  model: model(),
  instruction: `${INSTRUCTIONS}\n${CHANGE_RULES}`,
  tools: [getOrderTool, changeOrderTool], // change_order has requireConfirmation: true
});
// The paused call is kept in the session, so the Confirm tap can come in a later request.
const runner = new InMemoryRunner({ agent, appName: 'milk' });

title('Google ADK 5 · Confirm before saving');
for (const q of questions(['Ganesh Dairy ke order mein 5 curd add karo'])) {
  console.log(`You:   ${q}`);
  const session = await runner.sessionService.createSession({ appName: 'milk', userId: 'officer-1' });
  const out = await turn(runner, session.id, q);
  // ADK asks for a yes/no with a special call, adk_request_confirmation, that holds the original tool call.
  const ask = out.calls.find(c => c.name === 'adk_request_confirmation');
  if (!ask) {
    console.log(`Agent: ${out.answer.text}\n`);
    continue;
  }
  // Paused before change_order ran. Show what will change (our code, not the AI), then ask.
  const args = (ask.args as any).originalFunctionCall.args as { customer: string; product: string; quantity: number };
  const p = previewChange(args.customer, args.product, args.quantity);
  console.log(p.status === 'ok' ? `Card:  ${p.customer} · ${p.product}: ${p.oldQty} → ${p.newQty}` : `Card:  ${JSON.stringify(p)}`);
  const yes = await confirm('       Confirm?');
  // The app answers that call; ADK then runs (or skips) change_order and the model writes the reply.
  const reply = await turn(runner, session.id, {
    role: 'user',
    parts: [{ functionResponse: { id: ask.id, name: 'adk_request_confirmation', response: { confirmed: yes } } }],
  });
  console.log(`Agent: ${reply.answer.text}\n`);
}
