# Framework demo: Mastra vs Google ADK (TypeScript)

The **Milk Order Assistant** from `../simple-agent-poc`, built twice: once with **Mastra**, once with **Google ADK**
(Agent Development Kit, `@google/adk` 2.5). Both use the same dummy data, the same business code (`src/shared/shop.ts`),
the same instructions and the same model (**Sarvam-105B**). Only the framework code is different, so the team can
compare like for like.

## Setup

```bash
npm install
npm test                 # 19 tests, no API key: business code + every demo step of both frameworks (pretend model)
cp .env.example .env     # then add SARVAM_API_KEY
npm run all              # every step of both frameworks with Sarvam-105B (run this once before the demo)
```

No key or no internet? `npm run offline` runs every step with a **pretend model** (`src/shared/fake-llm.ts`). It follows
keyword rules and is not a real AI, so it shows the framework plumbing only. `npm run offline -- g5 --no` runs one step.

## The 7 steps (same step = same feature in both)

| Step | What it shows | Mastra | Google ADK |
|---|---|---|---|
| 1 | Create an agent: model + instructions + 3 tools | `npm run m1` | `npm run g1` |
| 2 | Memory: "and how much does **he** owe?" | `npm run m2` | `npm run g2` |
| 3 | Streaming: the answer word by word, tool calls as they happen | `npm run m3` | `npm run g3` |
| 4 | Structured output: WhatsApp message → typed order draft (zod) | `npm run m4` | `npm run g4` |
| 5 | Confirm before saving (human in the loop) | `npm run m5` | `npm run g5` |
| 6 | Workflow: fixed steps, code does numbers, AI writes the message | `npm run m6` | `npm run g6` |
| 7 | Agent of agents: supervisor + orders agent + payments agent | `npm run m7` | `npm run g7` |
| – | Same 3 questions to both: time, tokens, tools, answer | `npm run compare` | |
| – | Built-in web UI: chat, approve a change, see every step | `npm run studio` → http://localhost:4111 | `npm run adk-web` → http://localhost:8000 |

Every step takes your own question: `npm run g1 -- "Balaji Stores ka order?"`. Step 5 asks y/n (the Confirm button);
`-- --yes` or `-- --no` answers for you.

## Suggested demo order (about 25 minutes)

1. `src/shared/shop.ts`: the business code is plain TypeScript. The AI only picks which function to call.
2. `src/mastra/model.ts` (6 lines) next to `src/adk/model.ts` (about 120 lines): ADK speaks Gemini natively, so Sarvam needs an adapter.
3. Both `tools.ts`, then both `agent.ts`. Run `m1`, `g1`.
4. Run `m2`/`g2` (memory), `m5`/`g5` (Confirm, answer **n** once and **y** once), `m6`/`g6` (workflow), `m7`/`g7` (team).
5. `npm run compare`: same questions, both frameworks, time and tokens.
6. `npm run studio` and `npm run adk-web`: each framework's own web UI. Ask the full agent to add curd and approve it.

## Where the two are different

| | Mastra | Google ADK |
|---|---|---|
| Model | Any provider: `'groq/openai/gpt-oss-120b'` or an AI SDK adapter; list of backups | Gemini by name (`'gemini-3.5-flash'`); other models need a `BaseLlm` adapter (`src/adk/model.ts`) |
| Agent | `new Agent({ instructions, model, tools })`, call `agent.generate()` | `new LlmAgent({ instruction, model, tools })`, run it with a `Runner` and read events |
| Tool | `createTool({ id, inputSchema, execute })` | `new FunctionTool({ name, parameters, execute })` |
| Memory | `memory: new Memory({ storage })`, chat = `{ thread, resource }` | built into sessions: same `sessionId` = same chat; no change to the agent |
| Confirm | `requireApproval: true`, then `approveToolCallGenerate` / `declineToolCallGenerate` | `requireConfirmation: true`; the app answers the `adk_request_confirmation` call with `{ confirmed }` |
| Workflow | `createWorkflow().then(step).then(step).commit()`, typed steps | `new Workflow({ edges: [['START', node, agent]] })` (experimental in ADK 2), or Sequential/Parallel/Loop agents |
| Agent of agents | `agents: { orders, payments }` | `new AgentTool({ agent })`, or `subAgents` to hand over the chat |
| Web UI | Mastra Studio (`mastra dev`) | ADK Web (`adk web`) |
| Deploy | `mastra build`: a Node server for any host (Railway) | `adk deploy`: Cloud Run or Vertex AI Agent Engine |
| Other languages | TypeScript only | Python, Java, Go and TypeScript |

## Files

| Path | What it is |
|---|---|
| `src/shared/` | Same for both: `data.ts` (6 shops, prices), `shop.ts` (business code), `prompt.ts`, `llm.ts` (model settings), `show.ts` (printing), `fake-llm.ts` (pretend model) |
| `src/mastra/` | `model.ts`, `tools.ts`, `agent.ts`, `workflow.ts`, `index.ts` (Studio), steps `1-agent.ts` … `7-team.ts` |
| `src/adk/` | `model.ts` (Sarvam adapter), `tools.ts`, `agent.ts`, `workflow.ts`, `web.ts` (ADK Web), steps `1-agent.ts` … `7-team.ts` |
| `src/compare.ts`, `src/run.ts` | Side-by-side run; runner for `all` / `offline` |
| `test/` | `shop.test.ts` (business code), `demo.test.ts` (all 14 steps, pretend model) |
| `docs/compare.html` | The side-by-side comparison page |

Change models without code changes: set `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` in `.env` (for example Groq).
To run the ADK side on Gemini instead, set `ADK_GEMINI_MODEL=gemini-3.5-flash` and `GEMINI_API_KEY`.
