// npm run g4  ·  Structured output: the AI returns a typed object (checked by zod), not free text.
// Use it to turn a WhatsApp-style message into data that our code can check and save.
import { InMemoryRunner, LlmAgent } from '@google/adk';
import { z } from 'zod';
import { ORDER_DRAFT_PROMPT } from '../shared/prompt.ts';
import { questions, title } from '../shared/show.ts';
import { findCustomer, findProduct } from '../shared/shop.ts';
import { turn } from './agent.ts';
import { model } from './model.ts';

const OrderDraft = z.object({
  customer: z.string(),
  items: z.array(z.object({ product: z.string(), qty: z.number().int().positive() })),
  deliveryDay: z.enum(['today', 'tomorrow']),
});

const extractor = new LlmAgent({
  name: 'order_extractor',
  model: model(),
  instruction: ORDER_DRAFT_PROMPT,
  outputSchema: OrderDraft, // the reply must match this schema
  outputKey: 'draft', // ADK also saves the reply in the session state under this key
});
const runner = new InMemoryRunner({ agent: extractor, appName: 'milk' });

title('Google ADK 4 · Structured output');
for (const q of questions(['Ganesh Dairy ko kal 20 toned milk aur 10 dahi bhejo'])) {
  const session = await runner.sessionService.createSession({ appName: 'milk', userId: 'officer-1' });
  await turn(runner, session.id, q);
  const saved = (await runner.sessionService.getSession({ appName: 'milk', userId: 'officer-1', sessionId: session.id }))?.state.draft;
  const draft = OrderDraft.parse(typeof saved === 'string' ? JSON.parse(saved) : saved); // typed by zod
  console.log(`You:   ${q}`);
  console.log('Draft:', JSON.stringify(draft));
  // The AI only reads the message. Our code checks the names against real data:
  console.log(`Check: customer → ${findCustomer(draft.customer).map(c => c.name).join(' / ') || 'NOT FOUND'};`,
    draft.items.map(i => `${i.product} → ${findProduct(i.product).map(p => p.name).join(' / ') || 'NOT FOUND'}`).join('; '), '\n');
}
