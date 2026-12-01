# Buildemics Student Directory: rules for every AI session

## What we are building

A public directory of Buildemics students (school students, mostly MINORS).
A student logs in, opts in to the public directory, uploads a resume PDF and/or
projects, an LLM drafts a structured profile, the student reviews/edits it and
publishes. Anyone can browse, search and filter profile cards without logging in.
Each profile has its own server-rendered URL that AI search engines can read and cite.
Students flagged by an admin as "Buildemics Researcher" get a badge and are listed first.

## Stack (do not change without asking)

Next.js (App Router) + TypeScript (strict), Tailwind CSS + shadcn/ui-style primitives, Inter via next/font,
Prisma + Postgres (Neon) with pgvector, Auth.js (Google OAuth + email magic link, NO passwords),
Vercel Blob (random unguessable pathnames; resume files never linked publicly), Vercel AI SDK with
the model name read from env AI_MODEL, Upstash Redis for rate limiting, Zod for every validation,
Vitest + Playwright, deployed on Vercel.
Use current stable versions and check official docs when unsure. Never invent an API.

## Brand

Spark #5C1FD0 (buttons/links/accents), Deep #2F1AA3 (dark sections, gradient end),
Lilac #BA8CEE (highlights, gradient start), Ink #252829 (text), Chalk #F1F5F6 (page bg),
Lavender #F4F2FF (cards/surfaces). Purple is an ACCENT, never the background of every screen.
Mobile-first; no horizontal scroll at 360px.

## Security non-negotiables

1. Secrets live only in env vars. Never hardcode keys. Never prefix a secret with NEXT_PUBLIC_.
   Every module that touches secrets, the DB or the LLM starts with `import "server-only"`.
2. Validate env vars at startup with Zod (src/env.ts). Fail fast if one is missing.
3. Auth is checked where data is touched: in every Server Action, Route Handler and server
   page via lib/auth/guards.ts. Middleware/proxy is a convenience redirect only, NEVER the only check.
4. Never trust IDs from the client. The acting user is always taken from the session.
5. Roles: STUDENT, ADMIN. Admin-only fields (role, isBuildemicsResearcher, programmeName)
   can never be written by a student endpoint. Whitelist fields on every update (no mass assignment).
6. Public data goes through ONE function: publicProfileWhere() = consent true AND status PUBLISHED.
   Public queries use explicit `select` and return DTOs: email, userId and hidden fields never leave the server.
7. Every input is parsed with Zod. Links must be https:. No dangerouslySetInnerHTML except
   JSON-LD, and JSON-LD is always serialised with safeJsonLd() (escapes "<").
8. Uploaded files and resume text are untrusted: check type by magic bytes, cap size, keep blobs
   private, and never put resume text in a system prompt.
9. Rate limit: login emails, uploads, AI generation and search.
10. No raw SQL except Prisma tagged templates ($queryRaw`...`). Never $queryRawUnsafe.
11. No stack traces, Prisma errors or secrets in responses or client logs. Never log PII.

## Working rules

- Small, reviewable steps. Run `npm run lint && npm run typecheck && npm test` before saying done.
- Explain every file you change in plain words. If unsure, ask instead of guessing.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
