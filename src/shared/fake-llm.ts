// OFFLINE MODE: a pretend AI model that follows simple keyword rules, served with the same API as OpenAI / Sarvam.
// Both frameworks can talk to it, so the whole demo (and npm test) runs with no API key and no internet.
// It shows the framework plumbing (tools, memory, confirm, workflow, team); it says nothing about AI quality.
//
//   npm run fake-llm          (keeps running on http://127.0.0.1:4010/v1)
//   then in another terminal: npm run offline -- m1     (or any step)
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { pathToFileURL } from 'node:url';
import { CUSTOMERS } from './data.ts';
import { ORDER_DRAFT_PROMPT } from './prompt.ts';

type Msg = { role: string; content?: unknown; tool_calls?: { function: { name: string; arguments: string } }[] };
type Call = { name: string; args: Record<string, unknown> };
type Reply = { text: string } | { calls: Call[] };

const text = (c: unknown): string =>
  typeof c === 'string' ? c : Array.isArray(c) ? c.map((p: any) => (typeof p === 'string' ? p : (p?.text ?? ''))).join(' ') : '';

const PRODUCT_WORDS: [RegExp, string][] = [
  [/toned/, 'toned milk'], [/full cream/, 'full cream milk'], [/curd|dahi|perugu/, 'curd'], [/butter ?milk|chaas/, 'buttermilk'], [/lassi/, 'lassi'],
];

/** A customer named in the text: a full name, or just a first word like "Ganesh" (the tool then asks which one). */
function customerIn(t: string): string | undefined {
  const low = t.toLowerCase();
  const full = CUSTOMERS.find(c => low.includes(c.name.toLowerCase()));
  if (full) return full.name;
  const word = CUSTOMERS.map(c => c.name.split(' ')[0]).find(w => new RegExp(`\\b${w.toLowerCase()}\\b`).test(low));
  return word;
}

/** "20 toned milk aur 10 dahi" -> [{ product: 'toned milk', qty: 20 }, { product: 'curd', qty: 10 }] */
function itemsIn(t: string) {
  const items: { product: string; qty: number }[] = [];
  for (const m of t.toLowerCase().matchAll(/(\d+)\s+(?:packets?\s+(?:of\s+)?)?([a-z ]{3,20})/g)) {
    const product = PRODUCT_WORDS.find(([re]) => re.test(m[2]))?.[1];
    if (product) items.push({ product, qty: Number(m[1]) });
  }
  return items;
}

const intent = (t: string) => {
  const low = t.toLowerCase();
  return {
    change: /\b(add|change|set|make|increase|reduce|remove|badha|badhao|kar do)\b/.test(low),
    noOrder: /not ordered|no order|nahi diya|without (an )?order|didn't order|not placed/.test(low),
    due: /owe|\bdue|baki|balance|bakaya|paisa/.test(low),
    order: /order/.test(low),
  };
};

/** Turn tool results into a short reply, the way a real model would. */
function summarise(results: { name: string; content: string }[]): string {
  return results.map(({ content }) => {
    let r: any;
    try { r = JSON.parse(content); } catch { /* not JSON */ }
    if (r && typeof r === 'object' && 'result' in r) r = r.result; // some frameworks wrap a tool's result
    if (typeof r === 'string') return r; // a specialist agent's answer
    if (r?.error) content = String(r.error), r = undefined; // a declined change comes back as an error
    if (!r) return /not approved|cancel|reject|declin/i.test(content) ? 'OK, I did not change the order.' : content;
    if (r.status === 'not_found') return 'I could not find that customer.';
    if (r.status === 'ask_which') return `Which one do you mean: ${r.choices.join(' or ')}?`;
    if (r.status === 'bad_input') return r.detail;
    const lines = (items: any[]) => items.map(i => `${i.qty} × ${i.product}`).join(', ');
    if (r.status === 'saved') return `Done. ${r.customer}'s order is now ${lines(r.items) || 'empty'} (₹${r.valueRupees}).`;
    if ('dueRupees' in r) return `${r.customer} owes ₹${r.dueRupees}.`;
    if ('items' in r) return r.items.length ? `${r.customer} ordered ${lines(r.items)} today (₹${r.valueRupees}).` : `${r.customer} has not ordered today.`;
    if ('customers' in r) return `${r.count} shops have not ordered today: ${r.customers.join(', ')}.`;
    return content;
  }).join(' ');
}

function decide(body: any): Reply {
  const messages: Msg[] = body.messages ?? [];
  const tools: string[] = (body.tools ?? []).map((t: any) => t.function?.name);
  const system = messages.filter(m => m.role === 'system').map(m => text(m.content)).join('\n');
  const lastUser = messages.findLastIndex(m => m.role === 'user');
  const said = text(messages[lastUser]?.content);
  const after = messages.slice(lastUser + 1);
  const called = after.flatMap(m => m.tool_calls ?? []).map(c => ({ name: c.function.name, args: JSON.parse(c.function.arguments || '{}') }));
  const results = after.filter(m => m.role === 'tool').map((m, i) => ({ name: called[i]?.name ?? '', content: text(m.content) }));

  // 1. Structured output: turn the message into an order draft.
  if (system.includes(ORDER_DRAFT_PROMPT.slice(0, 40)) || body.response_format) {
    const draft = { customer: customerIn(said) ?? '', items: itemsIn(said), deliveryDay: /kal|tomorrow|repu/i.test(said) ? 'tomorrow' : 'today' };
    const draftTool = tools.find(t => !['get_order', 'get_due', 'customers_without_order', 'change_order'].includes(t));
    return draftTool ? { calls: [{ name: draftTool, args: draft }] } : { text: JSON.stringify(draft) };
  }
  // 2. Workflow writer: a short morning message from the numbers it is given.
  if (/morning message/i.test(system)) {
    const d = JSON.parse(said.slice(said.indexOf('{')));
    return { text: `Good morning! ${d.noOrder.count} shops have not ordered yet (${d.noOrder.customers.join(', ')}). ` +
      `Total due is ₹${d.dues.totalDueRupees}; ${d.dues.owing[0].customer} owes the most (₹${d.dues.owing[0].dueRupees}).` };
  }
  // The customer this turn is about: named now, or earlier in the chat (this is what memory gives the agent).
  const userTurns = messages.filter(m => m.role === 'user').map(m => text(m.content)).reverse();
  const customer = userTurns.map(customerIn).find(Boolean);
  const want = intent(said);

  // 3. Agent of agents: send the question to the right specialist.
  const orders = tools.find(t => /orders/i.test(t)), payments = tools.find(t => /payments/i.test(t));
  if (orders && payments) {
    if (results.length) return { text: summarise(results) };
    const argName = (name: string) => Object.keys(body.tools.find((t: any) => t.function.name === name).function.parameters?.properties ?? { prompt: 0 })[0];
    const ask = (name: string) => ({ name, args: { [argName(name)]: said } });
    const calls = [...(want.order || want.noOrder ? [ask(orders)] : []), ...(want.due ? [ask(payments)] : [])];
    return calls.length ? { calls } : { text: 'I can tell you about orders and dues.' };
  }

  // 4. One agent with tools.
  if (!results.length) {
    const calls: Call[] = [];
    if (want.noOrder) calls.push({ name: 'customers_without_order', args: {} });
    else if (want.order || want.change) calls.push({ name: 'get_order', args: { customer } });
    if (want.due) calls.push({ name: 'get_due', args: { customer } });
    const mine = calls.filter(c => tools.includes(c.name)); // a specialist agent has only some of the tools
    if (mine.some(c => 'customer' in c.args) && !customer) return { text: 'Which customer do you mean?' };
    if (mine.length) return { calls: mine };
    return { text: 'I can tell you a shop\'s order, how much it owes, and who has not ordered today.' };
  }
  // A change: read the order first (done above), then ask to save the new total. The framework pauses here for Confirm.
  const order = results.map(r => { try { return JSON.parse(r.content); } catch { return null; } }).find(r => r?.items);
  const [item] = itemsIn(said);
  if (want.change && tools.includes('change_order') && !called.some(c => c.name === 'change_order') && order?.status === 'ok' && item) {
    const now = order.items.find((i: any) => i.product.toLowerCase().includes(item.product))?.qty ?? 0;
    const quantity = /\b(add|increase|badha|badhao)\b/i.test(said) ? now + item.qty : item.qty;
    return { calls: [{ name: 'change_order', args: { customer: order.customer, product: item.product, quantity } }] };
  }
  const saved = results.filter(r => r.name === 'change_order'); // after a change, report only the change
  return { text: summarise(saved.length ? saved : results) };
}

export async function startFakeLlm(port = 0): Promise<{ url: string; close: () => Promise<void> }> {
  let n = 0;
  const server: Server = createServer(async (req, res) => {
    let raw = '';
    for await (const c of req) raw += c;
    const body = JSON.parse(raw || '{}');
    const reply = decide(body);
    n++;
    const usage = { prompt_tokens: Math.ceil(raw.length / 4), completion_tokens: Math.ceil(JSON.stringify(reply).length / 4), total_tokens: 0 };
    usage.total_tokens = usage.prompt_tokens + usage.completion_tokens;
    const base = { id: `fake-${n}`, created: Math.floor(Date.now() / 1000), model: body.model };
    const toolCalls = 'calls' in reply
      ? reply.calls.map((c, i) => ({ index: i, id: `call_${n}_${i}`, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args) } }))
      : null;
    const finish = toolCalls ? 'tool_calls' : 'stop';
    if (body.stream) {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const send = (o: unknown) => res.write(`data: ${JSON.stringify(o)}\n\n`);
      const chunk = (delta: unknown, finish_reason: string | null = null) =>
        send({ ...base, object: 'chat.completion.chunk', choices: [{ index: 0, delta, finish_reason }] });
      if (toolCalls) chunk({ role: 'assistant', tool_calls: toolCalls });
      else for (const word of ('text' in reply ? reply.text : '').match(/\S+\s*/g) ?? []) chunk({ role: 'assistant', content: word });
      chunk({}, finish);
      send({ ...base, object: 'chat.completion.chunk', choices: [], usage });
      res.end('data: [DONE]\n\n');
    } else {
      const message = toolCalls
        ? { role: 'assistant', content: null, tool_calls: toolCalls.map(({ index, ...c }) => c) }
        : { role: 'assistant', content: (reply as { text: string }).text };
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ...base, object: 'chat.completion', choices: [{ index: 0, message, finish_reason: finish }], usage }));
    }
  });
  await new Promise<void>(r => server.listen(port, '127.0.0.1', r));
  const { port: p } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${p}/v1`, close: () => new Promise(r => server.close(() => r())) };
}

// Run on its own: npm run fake-llm
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { url } = await startFakeLlm(Number(process.env.FAKE_LLM_PORT ?? 4010));
  console.log(`Pretend model running at ${url} (Ctrl+C to stop). Use: npm run offline -- m1`);
}
