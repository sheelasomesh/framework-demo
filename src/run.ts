// Run demo steps by short name. Each step runs in its own process, so every step starts from the same dummy data.
//   npm run all                      every step of both frameworks, with the real model (.env)
//   npm run offline                  every step, with the pretend model (no key, no internet)
//   npm run offline -- g5 --no       one step offline; extra words are passed on (a question, --yes / --no)
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startFakeLlm } from './shared/fake-llm.ts';

const STEPS: Record<string, string> = {
  m1: 'mastra/1-agent.ts', m2: 'mastra/2-memory.ts', m3: 'mastra/3-stream.ts', m4: 'mastra/4-structured.ts',
  m5: 'mastra/5-confirm.ts', m6: 'mastra/6-workflow.ts', m7: 'mastra/7-team.ts',
  g1: 'adk/1-agent.ts', g2: 'adk/2-memory.ts', g3: 'adk/3-stream.ts', g4: 'adk/4-structured.ts',
  g5: 'adk/5-confirm.ts', g6: 'adk/6-workflow.ts', g7: 'adk/7-team.ts',
  compare: 'compare.ts',
};

const offline = process.argv[2] === 'offline';
const [name, ...rest] = process.argv.slice(3);
if (name && !STEPS[name]) throw new Error(`Unknown step "${name}". Steps: ${Object.keys(STEPS).join(', ')}`);

// The pretend model runs in this process; each step talks to it over HTTP.
const fake = offline ? await startFakeLlm() : null;
const env = fake ? { ...process.env, LLM_BASE_URL: fake.url, LLM_API_KEY: 'offline', LLM_MODEL: 'pretend-model' } : process.env;
if (fake) console.log(`OFFLINE: pretend model at ${fake.url} (follows keyword rules, it is not a real AI)`);

const run = (file: string, args: string[]) =>
  new Promise<number>(resolve => spawn(process.execPath, [file, ...args], { env, stdio: 'inherit' }).on('exit', c => resolve(c ?? 1)));

let failed = 0;
for (const n of name ? [name] : Object.keys(STEPS)) {
  const code = await run(fileURLToPath(new URL(STEPS[n], import.meta.url)), name ? rest : ['--yes']);
  if (code !== 0) failed++, console.log(`!! step ${n} failed (exit ${code})`);
}
await fake?.close();
process.exitCode = failed ? 1 : 0;
