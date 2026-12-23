# CLAUDE.md — Working rules for Deck Chess

Read this file and `DESIGN.md` at the start of every session.

## Language

- Talk to the user in **Turkish**.
- Everything in the repository is in **English**: file and folder names, identifiers, comments, commit messages, documentation, test names, UI strings.

## About the user

- Has little coding experience. Explain what you did in plain words at the end of each session, without jargon.
- Decides on rules and design; you write the code. When a decision is needed that `DESIGN.md` does not answer, ask instead of guessing.

## Source of truth

- `DESIGN.md` is the single source of truth. If a rule or design decision changes, update `DESIGN.md` first, then the code.
- Every job that touches the interface follows `VISUAL_DESIGN.md`.
- Use only the libraries named in `DESIGN.md`. If another package is needed, explain why and ask before adding it.

## How to work

- **One session, one roadmap step.** At the start, state which step of Section 7 you are working on. Do not end the session until that step's tests pass.
- **Rules engine changes come with tests.** When you find a bug, first write a test that catches it, then fix it.
- **Layers stay separate.** `packages/rules` knows nothing about the UI or the network. `apps/web` never computes rules itself; it calls the engine. The authoritative game state lives only on the server.
- **Small files.** Split any file that grows past ~300 lines. Prefer a shared function over copy-paste.
- **Readable code over comments.** Names say what things do; comments explain only "why".
- **TypeScript strict mode** everywhere; no `any` without a written reason.

## Git

- Each working step is its own commit with a one-line message saying what was done.
- Never commit with failing tests.
- If something breaks badly, go back to the last working commit instead of patching on top.

## Cleanup

- At the end of every roadmap stage, review the code: remove duplication and unnecessary complexity without changing behaviour. All tests must stay green.

## Commands

Keep this section up to date as the project grows.

- Install: `pnpm install`
- All tests: `pnpm test`
- Rules engine tests: `pnpm --filter rules test`
- Server tests: `pnpm --filter server test`
- Web app tests: `pnpm --filter web test`
- Chess engine tests: `pnpm --filter engine test` (compare its moves with the rules engine)
- Measure the computer's levels: `pnpm --filter web measure-levels` (after a change in `apps/web/src/computer/levels.ts`; takes about a quarter of an hour; put the results into Section 8.3 of `DESIGN.md`)
- Build the chess engine: `packages/engine/build.sh` (only after a change in `packages/engine/source`; downloads the compiler, takes some minutes; commit the new files in `packages/engine/built`)
- End-to-end tests: `pnpm e2e` (two browsers against the real server; once before: `pnpm --filter e2e exec playwright install chromium`)
- Run locally: `pnpm dev`, then open the address it prints; online play also needs the server below
- Run the server locally: `pnpm --filter server start` (settings: `PORT`, `HOST`, `DATABASE_PATH`, `WEB_URL`)
- Build the site: `pnpm build` (setting: `VITE_SERVER_URL`, the server's address; without it only local play is offered)
- Deployment: after a push to `main` with passing tests, GitHub Actions publishes the site (server address: repository variable `SERVER_URL`) and Render starts the new server (`render.yaml`)
