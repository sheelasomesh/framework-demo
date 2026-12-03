// Google ADK step 1: create an agent = name + instruction + model + tools. A Runner runs it inside a session.
import { InMemoryRunner, LlmAgent, getFunctionCalls, isFinalResponse, type Event, type Runner, type RunConfig } from '@google/adk';
import type { Content } from '@google/genai';
import { INSTRUCTIONS } from '../shared/prompt.ts';
import type { Answer } from '../shared/show.ts';
import { model } from './model.ts';
import { getDueTool, getOrderTool, noOrderTool } from './tools.ts';

export const milkAgent = new LlmAgent({
  name: 'milk_agent',
  description: 'Milk Order Assistant',
  model: model(),
  instruction: INSTRUCTIONS,
  tools: [getOrderTool, getDueTool, noOrderTool],
});

const runner = new InMemoryRunner({ agent: milkAgent, appName: 'milk' });

/** Ask one question in a new session (a new chat). */
export async function ask(question: string): Promise<Answer> {
  const session = await runner.sessionService.createSession({ appName: 'milk', userId: 'officer-1' });
  return (await turn(runner, session.id, question)).answer;
}

/** ADK reports a failed model call (no key, rate limit…) as an event, not an exception: make it visible. */
export function failOn(e: Event) {
  if (e.errorMessage || e.errorCode) throw new Error(`ADK ${e.errorCode ?? 'error'}: ${e.errorMessage ?? ''}`);
}

/**
 * One turn of a chat: send a message, collect ADK's events (model replies, tool calls, tool results).
 * Returns the answer, plus the events so a step can look for a pause (confirmation request).
 */
export async function turn(runner: Runner, sessionId: string, message: string | Content, runConfig?: RunConfig) {
  const start = Date.now();
  const newMessage: Content = typeof message === 'string' ? { role: 'user', parts: [{ text: message }] } : message;
  const events: Event[] = [];
  for await (const e of runner.runAsync({ userId: 'officer-1', sessionId, newMessage, runConfig })) {
    failOn(e);
    if (!e.partial) events.push(e);
  }
  const calls = events.flatMap(e => getFunctionCalls(e));
  const answer: Answer = {
    text: events.filter(e => isFinalResponse(e)).flatMap(e => e.content?.parts ?? []).map(p => p.text ?? '').join('').trim(),
    tools: calls.map(c => c.name ?? '').filter(n => n !== 'adk_request_confirmation'),
    ms: Date.now() - start,
    tokensIn: events.reduce((s, e) => s + (e.usageMetadata?.promptTokenCount ?? 0), 0),
    tokensOut: events.reduce((s, e) => s + (e.usageMetadata?.candidatesTokenCount ?? 0), 0),
  };
  return { answer, events, calls };
}
