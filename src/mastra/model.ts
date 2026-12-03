// Mastra: the AI model. Sarvam's API is OpenAI-compatible, so the standard AI SDK adapter works.
// (For Groq, OpenAI, Gemini or Claude, Mastra also takes a plain string such as 'groq/openai/gpt-oss-120b'.)
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { llmConfig } from '../shared/llm.ts';

export function model() {
  const c = llmConfig();
  return createOpenAICompatible({ name: c.name, baseURL: c.baseURL, apiKey: c.apiKey, headers: c.headers }).chatModel(c.model);
}
