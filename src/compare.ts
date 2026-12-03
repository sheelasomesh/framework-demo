// npm run compare  ·  The same questions to both step-1 agents (same model, same tools, same data): time and tokens.
import { ask as askAdk } from './adk/agent.ts';
import { ask as askMastra } from './mastra/agent.ts';
import { questions, title } from './shared/show.ts';

title('Mastra vs Google ADK · same questions, same model');
const rows: string[][] = [];
for (const q of questions(['who has not ordered today?', 'Sai Kirana owes how much?', 'Ganesh Dairy ka order aur baki batao'])) {
  for (const [name, ask] of [['Mastra', askMastra], ['Google ADK', askAdk]] as const) {
    const a = await ask(q);
    rows.push([q, name, `${(a.ms / 1000).toFixed(1)} s`, `${a.tokensIn} / ${a.tokensOut}`, a.tools.join(', '), a.text]);
  }
}
const head = ['Question', 'Framework', 'Time', 'Tokens in/out', 'Tools', 'Answer'];
const width = head.map((h, i) => Math.min(48, Math.max(h.length, ...rows.map(r => r[i].length))));
const line = (r: string[]) => r.map((c, i) => (c.length > width[i] ? `${c.slice(0, width[i] - 1)}…` : c.padEnd(width[i]))).join(' │ ');
console.log(line(head));
console.log(width.map(w => '─'.repeat(w)).join('─┼─'));
for (const r of rows) console.log(line(r));
console.log();
