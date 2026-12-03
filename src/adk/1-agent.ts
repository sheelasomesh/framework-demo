// npm run g1   ·   npm run g1 -- "Balaji Stores ka order?"
import { questions, show, title } from '../shared/show.ts';
import { ask } from './agent.ts';

title('Google ADK 1 · Agent + tools');
for (const q of questions(['who has not ordered today?', 'Sai Kirana owes how much?', 'Ganesh ka order?'])) show(q, await ask(q));
