// Every demo step of both frameworks, end to end, with the pretend model (npm run offline). No key, no internet.
// This checks the framework code (tools, memory, confirm, workflow, team), not the quality of a real AI.
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const offline = (...args: string[]) => {
  const r = spawnSync(process.execPath, ['src/run.ts', 'offline', ...args], { encoding: 'utf8', timeout: 120_000 });
  return { code: r.status, out: r.stdout + r.stderr };
};

describe.each([
  ['Mastra', 'm'],
  ['Google ADK', 'g'],
])('%s', (_name, p) => {
  it('1 agent + tools: answers from the tools, asks which Ganesh', () => {
    const { code, out } = offline(`${p}1`);
    expect(code).toBe(0);
    expect(out).toContain('2 shops have not ordered today: Sai Kirana, Durga Sweets.');
    expect(out).toContain('Sai Kirana owes ₹3400.');
    expect(out).toContain('Which one do you mean: Ganesh Dairy or Ganesh Sweets?');
  });

  it('2 memory: "he" in the second question is Ganesh Dairy', () => {
    expect(offline(`${p}2`).out).toContain('Ganesh Dairy owes ₹1250.');
  });

  it('3 streaming: shows both tool calls, then the answer', () => {
    const { out } = offline(`${p}3`);
    expect(out).toMatch(/\[calling get_order\][\s\S]*\[calling get_due\][\s\S]*Balaji Stores owes ₹560\./);
  });

  it('4 structured output: a typed draft that the code checks', () => {
    const { out } = offline(`${p}4`);
    expect(out).toContain('"deliveryDay":"tomorrow"');
    expect(out).toContain('curd → Curd 400g');
  });

  it('5 confirm: saves only after yes', () => {
    const yes = offline(`${p}5`, '--yes').out;
    expect(yes).toContain('Ganesh Dairy · Curd 400g: 10 → 15');
    expect(yes).toContain("Done. Ganesh Dairy's order is now 20 × Toned Milk 500ml, 15 × Curd 400g (₹1160).");
    const no = offline(`${p}5`, '--no').out;
    expect(no).toContain('OK, I did not change the order.');
    expect(no).not.toContain('Done.');
  });

  it('6 workflow: code collects the numbers, the AI writes the message', () => {
    expect(offline(`${p}6`).out).toContain('Message: Good morning! 2 shops have not ordered yet');
  });

  it('7 agent of agents: both specialists answer', () => {
    const { out } = offline(`${p}7`);
    expect(out).toContain('Sai Kirana owes ₹3400.');
    expect(out).toContain('2 shops have not ordered today');
  });
});
