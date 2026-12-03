// npm run m5  ·  Human in the loop: the agent prepares a change, then STOPS until the user taps Confirm.
//   npm run m5 -- --yes    /    npm run m5 -- --no    answer the question for you
import { Agent } from '@mastra/core/agent';
import { Mastra } from '@mastra/core/mastra';
import { LibSQLStore } from '@mastra/libsql';
import { CHANGE_RULES, INSTRUCTIONS } from '../shared/prompt.ts';
import { confirm, questions, title } from '../shared/show.ts';
import { previewChange } from '../shared/shop.ts';
import { model } from './model.ts';
import { changeOrderTool, getOrderTool } from './tools.ts';

const agent = new Agent({
  id: 'milk-agent-changes',
  name: 'Milk Order Assistant (changes)',
  instructions: `${INSTRUCTIONS}\n${CHANGE_RULES}`,
  model,
  tools: { get_order: getOrderTool, change_order: changeOrderTool }, // change_order has requireApproval: true
});

// The paused run is saved in storage, so the Confirm tap can come later (even after a server restart).
new Mastra({ agents: { agent }, storage: new LibSQLStore({ id: 'demo-runs', url: 'file:./mastra-memory.db' }) });

title('Mastra 5 · Confirm before saving');
for (const q of questions(['Ganesh Dairy ke order mein 5 curd add karo'])) {
  console.log(`You:   ${q}`);
  const out = await agent.generate(q, { maxSteps: 5 });
  if (out.finishReason !== 'suspended') {
    console.log(`Agent: ${out.text}\n`);
    continue;
  }
  // Paused before change_order ran. Show what will change (our code, not the AI), then ask.
  const { toolCallId, args } = out.suspendPayload as { toolCallId: string; args: { customer: string; product: string; quantity: number } };
  const p = previewChange(args.customer, args.product, args.quantity);
  console.log(p.status === 'ok' ? `Card:  ${p.customer} · ${p.product}: ${p.oldQty} → ${p.newQty}` : `Card:  ${JSON.stringify(p)}`);
  const yes = await confirm('       Confirm?');
  const res = yes
    ? await agent.approveToolCallGenerate({ runId: out.runId!, toolCallId })
    : await agent.declineToolCallGenerate({ runId: out.runId!, toolCallId, reason: 'The user tapped Cancel.' });
  console.log(`Agent: ${res.text}\n`);
}
