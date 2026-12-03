// npm run m6  ·  Workflow: collect numbers (code) → write the message (AI).
import { title } from '../shared/show.ts';
import { morningReport } from './workflow.ts';

title('Mastra 6 · Workflow (morning report)');
const start = Date.now();
const run = await morningReport.createRun();
const result = await run.start({ inputData: {} });
if (result.status !== 'success') throw new Error(`Workflow ${result.status}`);
for (const [id, step] of Object.entries(result.steps)) {
  if (step.status === 'success') console.log(`Step ${id}: ${JSON.stringify(step.output)}`);
}
console.log(`\nMessage: ${result.result.message}\n       (${((Date.now() - start) / 1000).toFixed(1)} s)\n`);
