# CLAUDE.md

FastAPI (Python, JSON API) + React 19 + TypeScript + Tailwind CSS v4 (Vite) web app for non-technical users.
Priority: instant, flicker-free UI. **Keep changes narrow — do only what was asked.**

## Development workflow

**Backend: always use `uv`. Frontend: always use `npm` from `frontend/`.**

1. Read the touched files before editing
2. Make changes
3. Verify (always run the relevant side):
   ```
   # backend
   uv run ruff format <changed_files> && uv run ruff check --fix <changed_files>
   uv run pytest -x

   # frontend
   npm run typecheck        # tsc --noEmit
   npm run lint             # eslint --fix
   npm run test             # vitest
   ```
4. If routes/startup/config changed, verify end-to-end:
   ```
   uv run main.py                        # API on port 8080
   npm run dev                           # UI on port 5173, proxies /api → 8080
   curl -f http://localhost:8080/health  # expect {"status":"ok"}
   ```
5. If frontend deps, Vite config, or Tailwind setup changed: `npm run build` must succeed
6. State what was run; if something was skipped, say why

Single-terminal mode (default for the user): `uv run main.py` auto-rebuilds the frontend if any file under `frontend/src`, `frontend/index.html`, or `vite.config.ts` changed since the last build, serves the built UI at http://localhost:8080, and auto-opens the browser. Keep this staleness check in `main.py` working. Two terminals (`npm run dev`) remain available for live frontend iteration.

## Layout

```text
main.py                      # dev entrypoint; must expose `app`
app/
  app.py                     # app factory, routers, CORS, GZip middleware
  routes.py                  # thin /api/* handlers — logic goes in services/
  schemas.py                 # Pydantic request/response models
  services/                  # all business logic
tests/                       # backend tests, mirrors app/
frontend/
  src/
    main.tsx                 # app entry, router, QueryClient
    api/                     # typed fetch wrappers, one file per resource
    components/              # reusable UI (buttons, skeletons, layout)
    pages/                   # one folder per screen
    hooks/                   # shared React hooks
    index.css                # Tailwind v4 entry: @import "tailwindcss" + @theme tokens
  index.html
  vite.config.ts             # dev proxy /api → 8080, Tailwind v4 Vite plugin
```

Prefer small extensions over refactors. Extend existing modules rather than creating new ones.

## No-flicker rules (the point of this app)

- **Zero layout shift:** every async region renders a skeleton with the same dimensions as the final content. Images, charts, and cards get explicit width/height. Target CLS ≈ 0.
- **Cache, don't refetch-blank:** use TanStack Query for all server data — `staleTime: 30_000`, `placeholderData: keepPreviousData`. Revisited screens paint instantly from cache and refresh in the background.
- **No spinner flashes:** loading indicators appear only after a 300 ms delay; anything faster completes silently. Mutations use optimistic updates where safe.
- **System font stack** (`-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`) — no webfont swap flash.
- **Motion:** transitions 150–200 ms ease-out via Tailwind; animate opacity/transform only (GPU-cheap), never width/height/top.
- Debounce text inputs 300 ms before querying. Prefetch a route's data on link hover.
- Keep JSON payloads small: paginate lists server-side, send only fields the UI renders, GZip on.
- Budget: interactions on cached data respond in <200 ms server-side.

## Rules Claude can't infer from the code

- Backend is API-only under `/api/*` + `GET /health` returning `{"status":"ok"}`; the React app owns all UI. In prod, FastAPI serves `frontend/dist` as static files with an SPA fallback to `index.html`.
- Validate all request bodies with Pydantic models in `app/schemas.py`; return clear 4xx with actionable messages. **Never let raw exceptions or stack traces reach the client.**
- UI copy is for non-technical users: plain words, no jargon, no error codes — say what happened and what to do next.
- TypeScript `strict: true`; no `any`. API response types live in `frontend/src/api/` and mirror `schemas.py` — update both together.
- Style with Tailwind utilities in JSX. The only CSS file is `src/index.css` (Tailwind import + `@theme` design tokens); do not add others unless a utility genuinely can't express it.
- Do not add dependencies or touch Docker/deployment files unless asked.
- Do not expose secrets in code, logs, tests, or screenshots.

## Mistakes log

After any correction from a human, add a short dated note here so the mistake is not repeated.

<!-- example: 2026-07-03 - Skeletons must match final card height exactly. -->
