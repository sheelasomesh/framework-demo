// npm run m4  ·  Structured output: the AI returns a typed object (checked by zod), not free text.
// Use it to turn a WhatsApp-style message into data that our code can check and save.
import { Agent } from '@mastra/core/agent';
import { z } from 'zod';
import { ORDER_DRAFT_PROMPT } from '../shared/prompt.ts';
import { questions, title } from '../shared/show.ts';
import { findCustomer, findProduct } from '../shared/shop.ts';
import { model } from './model.ts';

const OrderDraft = z.object({
  customer: z.string(),
  items: z.array(z.object({ product: z.string(), qty: z.number().int().positive() })),
  deliveryDay: z.enum(['today', 'tomorrow']),
});

const extractor = new Agent({ id: 'order-extractor', name: 'Order extractor', instructions: ORDER_DRAFT_PROMPT, model });

title('Mastra 4 · Structured output');
for (const q of questions(['Ganesh Dairy ko kal 20 toned milk aur 10 dahi bhejo'])) {
  const res = await extractor.generate(q, {
    // 'auto': the model's own JSON mode if it has one, otherwise Mastra adds the schema to the prompt
    structuredOutput: { schema: OrderDraft, jsonPromptInjection: 'auto' },
  });
  const draft = res.object; // typed: { customer: string; items: {...}[]; deliveryDay: 'today' | 'tomorrow' }
  console.log(`You:   ${q}`);
  console.log('Draft:', JSON.stringify(draft));
  // The AI only reads the message. Our code checks the names against real data:
  console.log(`Check: customer → ${findCustomer(draft.customer).map(c => c.name).join(' / ') || 'NOT FOUND'};`,
    draft.items.map(i => `${i.product} → ${findProduct(i.product).map(p => p.name).join(' / ') || 'NOT FOUND'}`).join('; '), '\n');
}
