// Small helpers to print the demo the same way for both frameworks.
import { createInterface } from 'node:readline/promises';

export type Answer = { text: string; tools: string[]; ms: number; tokensIn: number; tokensOut: number };

export function title(text: string) {
  console.log(`\n=== ${text} ===\n`);
}

/** Questions from the command line (npm run m1 -- "Sai Kirana ka baki?"), or the defaults. */
export function questions(defaults: string[]) {
  const typed = process.argv.slice(2).filter(a => !a.startsWith('--')).join(' ').trim();
  return typed ? [typed] : defaults;
}

export function show(question: string, a: Answer) {
  console.log(`You:   ${question}`);
  console.log(`Agent: ${a.text}`);
  console.log(`       (tools: ${a.tools.join(', ') || 'none'} · ${(a.ms / 1000).toFixed(1)} s · tokens ${a.tokensIn} in / ${a.tokensOut} out)\n`);
}

/** Ask yes/no in the terminal: this stands in for the Confirm button in the app. --yes / --no answer it for you. */
export async function confirm(text: string): Promise<boolean> {
  if (process.argv.includes('--yes')) return console.log(`${text} (y/n): y   [--yes]`), true;
  if (process.argv.includes('--no')) return console.log(`${text} (y/n): n   [--no]`), false;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const reply = await rl.question(`${text} (y/n): `);
  rl.close();
  return reply.trim().toLowerCase().startsWith('y');
}
