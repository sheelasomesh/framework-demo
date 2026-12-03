// npm run g3  ·  Streaming: the answer appears word by word (what a chat screen shows while the AI is writing).
import { InMemoryRunner, StreamingMode, getFunctionCalls } from '@google/adk';
import { questions, title } from '../shared/show.ts';
import { failOn, milkAgent } from './agent.ts';

const runner = new InMemoryRunner({ agent: milkAgent, appName: 'milk' });

title('Google ADK 3 · Streaming');
for (const q of questions(['Balaji Stores ka order aur baki batao'])) {
  console.log(`You:   ${q}`);
  const session = await runner.sessionService.createSession({ appName: 'milk', userId: 'officer-1' });
  const events = runner.runAsync({
    userId: 'officer-1',
    sessionId: session.id,
    newMessage: { role: 'user', parts: [{ text: q }] },
    runConfig: { streamingMode: StreamingMode.SSE }, // partial events while the model writes
  });
  for await (const e of events) {
    failOn(e);
    if (e.partial) for (const p of e.content?.parts ?? []) process.stdout.write(p.text ?? '');
    else for (const call of getFunctionCalls(e)) console.log(`       [calling ${call.name}]`);
  }
  console.log('\n');
}
