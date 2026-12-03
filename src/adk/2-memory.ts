// npm run g2  ·  Memory: the agent remembers the chat, so "how much does he owe?" knows who "he" is.
import { InMemorySessionService, Runner } from '@google/adk';
import { show, title } from '../shared/show.ts';
import { milkAgent, turn } from './agent.ts';

// In ADK a chat is a SESSION: every message, tool call and result is saved as an event in it.
// InMemorySessionService keeps sessions in RAM; DatabaseSessionService (SQLite, Postgres, MySQL) or
// VertexAiSessionService keep them across restarts. The agent itself does not change at all.
const sessionService = new InMemorySessionService();
const runner = new Runner({ appName: 'milk', agent: milkAgent, sessionService });

title('Google ADK 2 · Memory');
const session = await sessionService.createSession({ appName: 'milk', userId: 'officer-1' });
for (const q of ['Ganesh Dairy ka order batao', 'and how much does he owe?']) {
  show(q, (await turn(runner, session.id, q)).answer); // same session id = same chat
}
