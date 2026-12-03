// npm run g6  ·  Workflow: collect numbers (code) → write the message (AI).
import { InMemoryRunner, isFinalResponse } from '@google/adk';
import { title } from '../shared/show.ts';
import { failOn } from './agent.ts';
import { morningReport } from './workflow.ts';

title('Google ADK 6 · Workflow (morning report)');
const start = Date.now();
const runner = new InMemoryRunner({ agent: morningReport, appName: 'milk' });
const session = await runner.sessionService.createSession({ appName: 'milk', userId: 'officer-1' });
let message = '';
// Every node reports what it did as events, so you can follow the run step by step.
for await (const e of runner.runAsync({ userId: 'officer-1', sessionId: session.id, newMessage: { role: 'user', parts: [{ text: 'Morning report' }] } })) {
  failOn(e);
  const text = (e.content?.parts ?? []).map(p => p.text ?? '').join('');
  const output = (e as { output?: unknown }).output;
  if (output !== undefined) console.log(`Step ${e.author}: ${JSON.stringify(output)}`);
  else if (text) console.log(`Step ${e.author}: ${JSON.stringify({ message: text })}`);
  if (text && isFinalResponse(e)) message = text;
}
console.log(`\nMessage: ${message}\n       (${((Date.now() - start) / 1000).toFixed(1)} s)\n`);
