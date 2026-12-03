// npm run m3  ·  Streaming: the answer appears word by word (what a chat screen shows while the AI is writing).
import { questions, title } from '../shared/show.ts';
import { milkAgent } from './agent.ts';

title('Mastra 3 · Streaming');
for (const q of questions(['Balaji Stores ka order aur baki batao'])) {
  console.log(`You:   ${q}`);
  const stream = await milkAgent.stream(q, { maxSteps: 5 });
  // fullStream also gives tool calls and results as they happen
  for await (const chunk of stream.fullStream) {
    if (chunk.type === 'tool-call') console.log(`       [calling ${chunk.payload.toolName}]`);
    if (chunk.type === 'text-delta') process.stdout.write(chunk.payload.text);
  }
  console.log('\n');
}
