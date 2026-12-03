// Which AI model to use. Both frameworks read the same settings, so the comparison is fair.
// Default: Sarvam-105B (OpenAI-compatible API). Set LLM_BASE_URL and LLM_MODEL (and LLM_API_KEY, or GROQ_API_KEY
// for Groq) to use another OpenAI-compatible model with no code change.
export function llmConfig() {
  const custom = !!process.env.LLM_BASE_URL;
  const groq = custom && process.env.LLM_BASE_URL!.includes('api.groq.com');
  const apiKey = !custom ? process.env.SARVAM_API_KEY : process.env.LLM_API_KEY || (groq ? process.env.GROQ_API_KEY : undefined);
  if (!apiKey) {
    throw new Error(!custom ? 'No API key. Copy .env.example to .env and add SARVAM_API_KEY.'
      : groq ? 'No Groq key: add GROQ_API_KEY to .env.' : 'LLM_BASE_URL is set: add LLM_API_KEY to .env.');
  }
  return {
    name: custom ? 'custom' : 'sarvam',
    baseURL: process.env.LLM_BASE_URL ?? 'https://api.sarvam.ai/v1',
    model: process.env.LLM_MODEL ?? 'sarvam-105b',
    apiKey,
    // Sarvam reads its key from this header; other providers use the normal Authorization header.
    headers: custom ? undefined : { 'api-subscription-key': apiKey },
  };
}
