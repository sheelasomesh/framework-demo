// Google ADK: the AI model.
// ADK speaks Gemini natively: model: 'gemini-3.5-flash' is enough (key in GOOGLE_GENAI_API_KEY or GEMINI_API_KEY).
// Sarvam is not Gemini and ADK has no OpenAI-compatible model, so this small adapter turns ADK's Gemini-style
// request into an OpenAI-style one and back. (Mastra needed no adapter: it uses the standard AI SDK one.)
import { BaseLlm, type BaseLlmConnection, type LlmRequest, type LlmResponse } from '@google/adk';
import type { Content, FunctionDeclaration, GenerateContentResponseUsageMetadata, Part } from '@google/genai';
import { llmConfig } from '../shared/llm.ts';

/** Set ADK_GEMINI_MODEL (e.g. gemini-3.5-flash) to use Gemini directly; otherwise Sarvam / LLM_BASE_URL. */
export function model(): BaseLlm | string {
  return process.env.ADK_GEMINI_MODEL || new OpenAICompatibleLlm();
}

type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } };
type Message = { role: 'system' | 'user' | 'assistant' | 'tool'; content: string | null; tool_calls?: ToolCall[]; tool_call_id?: string };

/** Gemini schemas use upper-case types ('OBJECT'); JSON Schema wants lower case ('object'). */
function jsonSchema(s: unknown): any {
  if (Array.isArray(s)) return s.map(jsonSchema);
  if (!s || typeof s !== 'object') return s;
  return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, k === 'type' && typeof v === 'string' ? v.toLowerCase() : jsonSchema(v)]));
}

const partsText = (x: unknown): string =>
  typeof x === 'string' ? x
    : Array.isArray(x) ? x.map(partsText).join('\n')
    : x && typeof x === 'object' ? ('parts' in x ? partsText((x as Content).parts) : ((x as Part).text ?? '')) : '';

const parseArgs = (s: string) => { try { return JSON.parse(s || '{}'); } catch { return {}; } };

/** ADK request (Gemini format) → OpenAI chat messages and tools. */
function toOpenAi(req: LlmRequest) {
  const messages: Message[] = [];
  const schema = req.config?.responseJsonSchema ?? req.config?.responseSchema;
  const system = [partsText(req.config?.systemInstruction),
    schema ? `Reply with JSON only, no code fences, matching this JSON schema:\n${JSON.stringify(jsonSchema(schema))}` : '']
    .filter(Boolean).join('\n\n');
  if (system) messages.push({ role: 'system', content: system });

  const waiting: Record<string, string[]> = {}; // call ids still waiting for their result, by tool name
  let n = 0;
  for (const c of req.contents) {
    const parts = c.parts ?? [];
    const text = parts.filter(p => p.text && !p.thought).map(p => p.text).join('');
    if (c.role === 'model') {
      const calls: ToolCall[] = parts.flatMap(p => (p.functionCall ? [p.functionCall] : [])).map(f => {
        const id = f.id ?? `call_${n++}`; // ADK removes its own ids before calling a model
        (waiting[f.name!] ??= []).push(id);
        return { id, type: 'function', function: { name: f.name!, arguments: JSON.stringify(f.args ?? {}) } };
      });
      if (text || calls.length) messages.push({ role: 'assistant', content: text || null, ...(calls.length ? { tool_calls: calls } : {}) });
    } else {
      for (const r of parts.flatMap(p => (p.functionResponse ? [p.functionResponse] : []))) {
        const queue = waiting[r.name!] ?? [];
        const id = r.id && queue.includes(r.id) ? r.id : (queue[0] ?? `call_${n++}`);
        waiting[r.name!] = queue.filter(x => x !== id);
        messages.push({ role: 'tool', tool_call_id: id, content: JSON.stringify(r.response ?? {}) });
      }
      if (text) messages.push({ role: 'user', content: text });
    }
  }
  const tools = (req.config?.tools ?? []).flatMap(t => ('functionDeclarations' in t ? (t.functionDeclarations ?? []) : []))
    .map((d: FunctionDeclaration) => ({
      type: 'function',
      function: { name: d.name, description: d.description ?? '', parameters: d.parametersJsonSchema ?? jsonSchema(d.parameters) ?? { type: 'object', properties: {} } },
    }));
  return { messages, tools, wantsJson: !!schema };
}

/** OpenAI reply → ADK response (Gemini format). */
function toAdk(text: string, calls: ToolCall[], usage: any, wantsJson: boolean): LlmResponse {
  let clean = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim(); // some models write their thinking in the reply
  if (wantsJson) clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const parts: Part[] = [
    ...(clean ? [{ text: clean }] : []),
    ...calls.map(t => ({ functionCall: { id: t.id, name: t.function.name, args: parseArgs(t.function.arguments) } })),
  ];
  const usageMetadata: GenerateContentResponseUsageMetadata | undefined = usage
    ? { promptTokenCount: usage.prompt_tokens, candidatesTokenCount: usage.completion_tokens, totalTokenCount: usage.total_tokens }
    : undefined;
  return { content: { role: 'model', parts }, usageMetadata, turnComplete: true };
}

export class OpenAICompatibleLlm extends BaseLlm {
  constructor() {
    super({ model: process.env.LLM_MODEL ?? 'sarvam-105b' });
  }

  async *generateContentAsync(req: LlmRequest, stream = false, abortSignal?: AbortSignal): AsyncGenerator<LlmResponse, void> {
    this.maybeAppendUserContent(req);
    const c = llmConfig();
    const { messages, tools, wantsJson } = toOpenAi(req);
    const res = await fetch(`${c.baseURL}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${c.apiKey}`, ...c.headers },
      body: JSON.stringify({ model: c.model, messages, ...(tools.length ? { tools } : {}), stream, ...(stream ? { stream_options: { include_usage: true } } : {}) }),
      signal: abortSignal,
    });
    if (!res.ok) throw new Error(`Model error ${res.status}: ${(await res.text()).slice(0, 300)}`);

    if (!stream) {
      const j: any = await res.json();
      const m = j.choices?.[0]?.message ?? {};
      yield toAdk(m.content ?? '', m.tool_calls ?? [], j.usage, wantsJson);
      return;
    }
    // Streaming: pass each piece of text on at once (partial), then one complete response at the end.
    let text = '', usage: unknown, buffer = '';
    const calls: ToolCall[] = [];
    const decoder = new TextDecoder();
    for await (const bytes of res.body as unknown as AsyncIterable<Uint8Array>) {
      buffer += decoder.decode(bytes, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.startsWith('data:') || line.includes('[DONE]')) continue;
        const chunk = JSON.parse(line.slice(5));
        usage = chunk.usage ?? usage;
        const delta = chunk.choices?.[0]?.delta ?? {};
        if (delta.content) {
          text += delta.content;
          yield { content: { role: 'model', parts: [{ text: delta.content }] }, partial: true };
        }
        for (const t of delta.tool_calls ?? []) {
          const i = t.index ?? calls.length;
          calls[i] ??= { id: t.id ?? `call_${i}`, type: 'function', function: { name: '', arguments: '' } };
          if (t.function?.name) calls[i].function.name += t.function.name;
          if (t.function?.arguments) calls[i].function.arguments += t.function.arguments;
        }
      }
    }
    yield toAdk(text, calls.filter(Boolean), usage, wantsJson);
  }

  async connect(): Promise<BaseLlmConnection> {
    throw new Error('Live (voice) mode needs a Gemini model in ADK.');
  }
}
