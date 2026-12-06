# Security

## Secrets
- Model keys (`GEMINI_API_KEY`, `GROQ_API_KEY`, `LLM_API_KEY`) are read only from environment variables. None are
  stored in the repository; `.env.example` holds placeholders, and `.env*` files are git-ignored.
- `LLM_BASE_URL` may point the client at another OpenAI-compatible endpoint, but only over `https`
  (plain `http` is allowed for `localhost` only), so a key is never sent in clear text.

## Generated tasks
- Feature tests run inside the task's Docker container with no network access needed and no credentials.
  Tasks that need network access or real credentials are out of scope for the factory.
- Model output is applied as search-and-replace edits to files inside the target package only; edits that
  target other paths are rejected (`pipeline/code_context.py`).
- Every subprocess call uses an argument list (`shell=False`), so no model output reaches a shell.

## Dashboard server (`server.ts`)
- File reads are confined to the workspace (`safeResolveWorkspaceDir`), and task folder names read from
  `tasks.jsonl` must be a single safe path segment (`isSafeFeatureId`).
- `/api/tests/run-python` runs only the offline suite unless the host sets `ALLOW_LIVE_TESTS=1`, allows one
  run at a time, and uses `execFile` with a fixed argument list.
- Responses send `X-Content-Type-Options: nosniff`, a strict referrer policy and a restrictive permissions
  policy; the `X-Powered-By` header is disabled and JSON bodies are capped at 256 KB.

## Reporting
Please open a private security advisory on the GitHub repository, or contact the team leader, rather than
filing a public issue.
