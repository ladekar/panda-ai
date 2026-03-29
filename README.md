# Panda AI

Panda AI provides:

- An Agent Planner that generates task plans.
- A BABT AI Companion chat experience.
- A web UI served by an Express server.

## Features

- Web UI at `http://localhost:3000`
- Unified `Panda AI` chat mode with automatic model routing and failover
- Streaming responses in Panda AI mode
- Session memory for multi-turn context in Panda AI mode
- Explicit ChatGPT model support (configurable)
- GitHub Models support via `GITHUB_TOKEN`
- Agent planning endpoint: `POST /api/agent/plan`
- Companion chat endpoint: `POST /api/companion/chat`
- Universal chat endpoint: `POST /api/panda/chat`
- Streaming chat endpoint: `POST /api/panda/chat/stream`
- Reset context endpoint: `POST /api/panda/session/reset`
- AI fallback chain in `AIService`:
	- OpenAI
	- Anthropic Claude
	- DeepSeek
	- Hugging Face
	- Local deterministic fallback

## Project Structure

```text
panda-ai/
├── public/
│   └── index.html
├── src/
│   ├── agents/
│   │   └── pandaAgent.ts
│   ├── companion/
│   │   └── pandaCompanion.ts
│   ├── services/
│   │   ├── aiInterface.ts
│   │   └── aiService.ts
│   ├── __tests__/
│   │   ├── aiService.test.ts
│   │   └── panda.test.ts
│   ├── app.ts
│   └── server.ts
├── package.json
├── tsconfig.json
└── README.md
```

## Prerequisites

- Node.js 18+
- npm

## Installation

```bash
npm install
```

## Quick Health Check

Run these commands from the project root to verify everything quickly:

```bash
npm run build
npm start
curl -X POST http://localhost:3000/api/companion/chat \
	-H "Content-Type: application/json" \
	-d '{"message":"hello"}'
curl -X POST http://localhost:3000/api/agent/plan \
	-H "Content-Type: application/json" \
	-d '{"task":"build a job finder prototype"}'
```

Expected results:

- Build completes without TypeScript errors.
- Server starts and prints that Panda AI Web UI is running on localhost:3000.
- Companion curl returns JSON with a `reply` field.
- Planner curl returns JSON with a `plan` field.

## CLI Health Check

Run:

```bash
npm run cli
```

Expected behavior:

- CLI prints an "Agent plan" block.
- CLI prints a "Companion reply" block.
- If provider keys are unavailable, output may include fallback messages, which is expected.

Example output:

```text
> panda-ai@1.0.0 cli
> node dist/app.js

Agent plan:
 Local fallback response — echo: Agentic planner: create a 3-step plan for "build a job finder prototype"

Companion reply:
 Local fallback response — echo: BABT AI Companion: answer conversationally to "How can I automate job alerts?"
```

## Environment Setup

Create `.env` in the project root:

```env
OPENAI_API_KEY=your_openai_key_here
CHATGPT_MODEL=gpt-4o
OPENAI_MODEL=gpt-4o-mini
CODEX_MODEL=gpt-5-codex

ANTHROPIC_API_KEY=your_anthropic_key_here
ANTHROPIC_MODEL=claude-3-5-sonnet-latest

DEEPSEEK_API_KEY=your_deepseek_key_here
DEEPSEEK_MODEL=deepseek-chat

GITHUB_TOKEN=your_github_token_here
GITHUB_MODEL=openai/gpt-4.1-mini
GITHUB_MODELS_BASE_URL=https://models.inference.ai.azure.com

HUGGINGFACE_API_KEY=your_huggingface_key_here
HUGGINGFACE_MODEL=mistralai/Mistral-7B-Instruct-v0.1
PORT=3000
```

Notes:

- Keep each value on a single line.
- Do not append inline comments to environment variable lines.
- If API keys are missing or invalid, the app still works via local fallback responses.
- For GitHub Models, use a token with access to GitHub Models.
- GitHub Copilot chat subscriptions are not a direct public API; use GitHub Models token access for Panda AI provider routing.

## Run the Web UI

```bash
npm start
```

Open `http://localhost:3000`.

## Available Scripts

- `npm start`: Build and run the web server (`dist/server.js`).
- `npm run dev`: Run server directly from TypeScript (`src/server.ts`).
- `npm run build`: Compile TypeScript to `dist/`.
- `npm test`: Run test suite with Vitest.
- `npm run cli`: Run CLI demo flow (`dist/app.js`).

## API Examples

Generate an agent plan:

```bash
curl -X POST http://localhost:3000/api/agent/plan \
	-H "Content-Type: application/json" \
	-d '{"task":"build a job finder prototype"}'
```

Chat with companion:

```bash
curl -X POST http://localhost:3000/api/companion/chat \
	-H "Content-Type: application/json" \
	-d '{"message":"How can I automate job alerts?"}'
```

Unified Panda AI chat:

```bash
curl -X POST http://localhost:3000/api/panda/chat \
  -H "Content-Type: application/json" \
	-d '{"message":"Write a TypeScript function to validate email addresses", "sessionId":"demo-session"}'
```

Unified Panda AI streaming chat:

```bash
curl -N -X POST http://localhost:3000/api/panda/chat/stream \
	-H "Content-Type: application/json" \
	-d '{"message":"Explain retries with exponential backoff", "sessionId":"demo-session"}'
```

Reset Panda AI session memory:

```bash
curl -X POST http://localhost:3000/api/panda/session/reset \
	-H "Content-Type: application/json" \
	-d '{"sessionId":"demo-session"}'
```

## Testing

```bash
npm test
```

Current status: all tests pass.

## Troubleshooting

### Port 3000 already in use

If startup fails because the port is busy:

```bash
lsof -ti:3000 | xargs kill -9
```

Then restart:

```bash
npm start
```

### `Cannot find module .../dist/server.js`

Build output is missing or stale. Rebuild first:

```bash
npm run build
npm start
```

### API key warnings at startup

If you see warnings like OpenAI/Hugging Face key not set:

- Verify `.env` exists in the project root.
- Ensure each variable is on a single line.
- Do not add inline comments on variable lines.

Example:

```env
OPENAI_API_KEY=your_openai_key_here
HUGGINGFACE_API_KEY=your_huggingface_key_here
HUGGINGFACE_MODEL=mistralai/Mistral-7B-Instruct-v0.1
```

### Web UI loads but replies look like fallback echoes

This means remote model providers are unavailable (missing, invalid, or quota-limited keys). The app is still working through local fallback.

To validate backend health quickly:

```bash
curl -X POST http://localhost:3000/api/companion/chat \
	-H "Content-Type: application/json" \
	-d '{"message":"hello"}'
```

### `npm start` behavior

`npm start` runs the web server (`dist/server.js`).

For CLI demo flow, use:

```bash
npm run cli
```

## License

MIT