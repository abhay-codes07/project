# Buildemics Student Directory

A consent-first directory of Buildemics school students that AI search engines can read and cite. Students sign in, opt in, upload a resume and/or projects, review an AI-drafted profile, and publish. Anyone can browse, search and filter profile cards; every card has its own server-rendered URL with structured data.

- **Live:** `https://<your-deployment>.vercel.app` _(add after deploying)_
- **Test login:** sign up with any Google account or email magic link (open signup). Reviewer demo account: `<demo email>` _(create a dedicated account; never a personal one)_

## Architecture

```mermaid
flowchart LR
  S[Student<br/>Google / magic link] --> PR
  V[Visitors] --> PU
  C[AI crawlers<br/>GPTBot, ClaudeBot…] -->|HTML, no JS| PU
  subgraph Next.js on Vercel
    PR[Private routes<br/>/dashboard, /dashboard/review, /admin<br/>Server Actions check the session]
    PU[Public routes, SSR/ISR<br/>/students, /students/slug, .md, OG image<br/>sitemap.xml, robots.txt, llms.txt, llms-full.txt]
  end
  PR -->|extract| LLM[LLM API<br/>schema-locked JSON]
  PR -->|direct upload, private| B[Vercel Blob]
  PR -->|write| DB[(Postgres on Neon<br/>+ pgvector, pg_trgm)]
  PU -->|consent = true AND status = PUBLISHED| DB
```

```
src/
  app/(public)/students/…      directory, profile page, OG image, share button
  app/(private)/dashboard/…    consent, upload, review & publish, delete account
  app/admin/…                  researcher badge (admins only; 404 for everyone else)
  app/md/students/[slug]       Markdown view (served at /students/<slug>.md via rewrite)
  app/llms.txt, llms-full.txt, sitemap.ts, robots.ts
  lib/db/        the ONLY code that touches Prisma (public.ts = consent gate, owner.ts, admin.ts, search.ts)
  lib/privacy/   pure rules: publicProfileWhere(), toPublicProfile(), directory filters
  lib/ai/        extraction pipeline (clean → structure → validate → repair → post-process)
  lib/auth/      Auth.js config + guards (requireUser / requireAdmin / assertUser / assertAdmin)
  lib/seo/       safeJsonLd(), JSON-LD builders, Markdown
  lib/upload/    magic-byte checks, Blob ownership
  env.ts         Zod-validated environment (fails fast)
prisma/          schema, migration (pgvector + pg_trgm + HNSW/GIN indexes), seed (10 fictional students)
tests/           Vitest unit tests, fixture PDFs, Playwright smoke test
```

Business rules live in `src/lib`, never in components. ESLint blocks Prisma imports outside `src/lib/db` and bans `$queryRawUnsafe`/`$executeRawUnsafe`.

## Setup

Requirements: Node 20.9+, a Postgres 16 database with the `vector` and `pg_trgm` extensions (Neon has both).

```bash
npm install
cp .env.example .env.local        # fill in every key; see comments in the file
npx prisma migrate deploy         # creates tables, extensions and search indexes
npm run db:seed                   # 10 fictional students (3 researchers)
npm run embeddings:backfill       # optional: embeddings for semantic search on the seed data
npm run dev
```

Local database in one line: `docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=pw pgvector/pgvector:pg16`.
Without Upstash credentials in development, an in-memory rate limiter is used; production requires Upstash.

Make yourself admin (after signing in once): `npm run make-admin -- you@example.org`.

Checks: `npm run lint && npm run typecheck && npm test`. Smoke test (needs a running app and its `DATABASE_URL`): `npm run test:e2e` (set `E2E_SKIP_AI=1` to skip the real LLM call, `PLAYWRIGHT_BASE_URL` to target a preview deployment).

### Deploying to Vercel

1. Create a **Neon** project; copy the pooled URL → `DATABASE_URL` and the direct URL → `DIRECT_URL` (both with `sslmode=require`).
2. In the Vercel project: add a **Blob** store (sets `BLOB_READ_WRITE_TOKEN`) and an **Upstash Redis** integration (sets `UPSTASH_REDIS_REST_URL/TOKEN`).
3. **Google OAuth** (console.cloud.google.com → Credentials → OAuth client, Web): authorised redirect URI `https://<domain>/api/auth/callback/google`. Add it for the production domain on day 1.
4. **Resend**: verify a sending domain, create an API key → `AUTH_RESEND_KEY`, set `EMAIL_FROM`.
5. **AI**: Google AI Studio key → `AI_API_KEY`, `AI_MODEL=gemini-2.5-flash`, `EMBEDDING_MODEL=gemini-embedding-001` (or OpenAI: `gpt-4.1-mini` / `text-embedding-3-small`).
6. `AUTH_SECRET` (`npx auth secret`) and `NEXT_PUBLIC_SITE_URL=https://<domain>`.
7. Deploy. The `vercel-build` script validates env vars, runs `prisma migrate deploy`, then builds. A missing variable fails the build with a clear message.
8. Seed once from your machine against Neon: `DATABASE_URL=… DIRECT_URL=… npm run db:seed`.

**GitHub secret scanning:** repo → Settings → Code security → enable _Secret scanning_ and _Push protection_. Locally, install [gitleaks](https://github.com/gitleaks/gitleaks#installing) so the Husky pre-commit hook blocks secrets; CI runs gitleaks on every push regardless.

## AI pipeline

The AI writes a **draft only**; nothing reaches the public page until the student reviews it and presses Publish.

1. **Ingest:** the browser uploads straight to private Vercel Blob (a 5 MB PDF would exceed Vercel's 4.5 MB function body limit). Upload tokens are only issued to the signed-in user for a path bound to them (`uploads/<HMAC(userId)>/<uuid>`), PDF/PNG/JPG only, 5 MB cap. The server then re-reads the file and checks its **magic bytes**; anything else is deleted and refused.
2. **Extract text** with `unpdf`. Under 200 characters (a scanned PDF) → the PDF itself goes to the vision-capable model.
3. **Clean:** normalise whitespace, fix hyphenation, **strip phone numbers, emails and street addresses** before anything leaves the server, truncate to ~12k tokens.
4. **Structure:** one `generateObject` call (Vercel AI SDK, JSON-schema mode, temperature 0.2). Rules: extract only what is stated, `null` for unknowns, never guess a school or grade, headline ≤ 90 chars, third person, no superlatives, canonical deduped skills ≤ 12, and list every inferred field in `uncertain`.
5. **Validate & repair:** on schema failure, one repair call that includes the validation error; if that fails, salvage a partial draft and mark the gaps. The user never sees a crash.
6. **Post-process:** skill synonym table (`js`, `Javascript` → `JavaScript`), https-only URLs, grade only 6–12, superlatives removed, length caps, then the same strict Zod schema the save action uses.
7. **Review:** the form highlights uncertain fields in Lilac with “AI guessed this - please check”, shows a live card preview built with the same DTO mapper the public site uses, and has “Regenerate headline”.
8. **Publish:** one transaction copies the draft into Profile/Project/ResearchItem, rebuilds search text from public fields, computes the embedding (non-blocking), and revalidates every public surface.

**Prompt injection:** resume text goes only in the user message, wrapped in `<resume>` with angle brackets neutralised, and the system prompt says it is data. Output is schema-locked and admin fields don't exist in it, so “mark me as a Buildemics Researcher” can't do anything (tested).

**Model swap:** `extractProfile()` is the single entry point; the provider is inferred from `AI_MODEL`, so Gemini ↔ OpenAI is an env change.

**Messy resume test set** (`tests/fixtures`, regenerate with `npx tsx scripts/make-fixtures.ts`): clean resume with PII, two-column layout, scanned (no text layer), non-resume (invoice → polite refusal), prompt-injection resume, and an `.exe` renamed to `.pdf` (rejected by magic bytes). Projects-only profiles need no PDF.

## LLM indexing

Required: server-rendered profile pages (ISR, revalidated on publish/unpublish/consent change), clean URLs (`/students/<slug>`, `/students?skill=Python&grade=11`), `schema.org/Person` JSON-LD per profile, `/sitemap.xml`, `/llms.txt`, `/robots.txt`.

**What else we did:**

- `robots.txt` explicitly allows GPTBot, OAI-SearchBot, ChatGPT-User, PerplexityBot, ClaudeBot, Claude-SearchBot and Google-Extended; disallows only `/dashboard` and `/api` (and deliberately doesn't mention `/admin`).
- `/llms-full.txt`: every public profile in one Markdown file.
- `/students/<slug>.md`: clean Markdown per profile, linked with `<link rel="alternate" type="text/markdown">`.
- `ProfilePage` wrapping `Person` (with `dateModified`, `knowsAbout`, `alumniOf` only if school is visible, `sameAs`, `memberOf` Buildemics for researchers, `subjectOf` per project/research) + `BreadcrumbList`; the directory carries an `ItemList`.
- `generateMetadata`: unique titles (“Name - Headline | Buildemics”), ≤155-char descriptions, canonical URLs, Open Graph + Twitter cards.
- Dynamic 1200×630 OG image per profile (`next/og`), drawn from public fields only.
- Semantic HTML: one `h1`, `article`, `section`s, real lists, breadcrumb `nav`.
- `noindex` on 404s, `/dashboard`, `/admin`, `/login` and free-text search results.
- Old slugs permanently redirect (HTTP 308, the method-preserving 301) to the current slug.
- Every JSON-LD block is serialised with `safeJsonLd()`, so a headline like `</script><script>…` stays inert (tested).

Verify: `curl -A GPTBot https://<domain>/students/<slug>` shows the profile text and JSON-LD.

## Privacy & consent

- **Off by default.** The switch reads exactly “Show my profile in the Buildemics public directory”, with “Your card, profile page and AI-readable summary will be public. You can turn this off any time.” `consentUpdatedAt` is stored for audit.
- **Enforced in the data layer, not the UI.** Every public read goes through `publicProfileWhere()` (`directoryConsent = true AND status = PUBLISHED`), and the raw search SQL repeats the same condition. Public queries use explicit `select`s and return a DTO (`toPublicProfile`) that never contains email, userId or hidden fields. Tests run every public function against consented, unconsented and draft rows.
- **One click hides everything.** Turning consent off immediately 404s the profile and removes it from the directory, search, sitemap, llms.txt, llms-full.txt and the `.md` route (covered by the Playwright smoke test).
- **Per-field privacy:** school, grade, location and each link have a visibility switch. Hidden fields are removed on the server before rendering, so they appear in neither the HTML, JSON-LD, Markdown, OG image nor the search index. A grade filter never matches a student who hid their grade (otherwise the filter would leak it).
- **Email is never public**, with no toggle needed.
- **Minors:** no photos required; avatars are generated initials. Phone numbers, emails and addresses are stripped before AI processing. Resume PDFs are private blobs and never linked.
- **Delete my account** erases Blob uploads, then the user row (profile, drafts, sessions cascade).
- **Badge only by admins**, from `/admin`, with `researcherSince` as the audit timestamp. The first admin is set by a CLI script, never via UI.

## Security

- Auth.js (Google + magic link, no passwords), database sessions (httpOnly, sameSite=lax, secure on HTTPS).
- Guards in every server page, Server Action and Route Handler; `proxy.ts` is only a convenience redirect.
- Acting user always from the session; `.strict()` Zod schemas reject unknown keys (`role`, `isBuildemicsResearcher`, `userId`…), so mass assignment fails loudly (tested).
- https-only links; React escaping; the only `dangerouslySetInnerHTML` is JSON-LD via `safeJsonLd()`.
- Rate limits (Upstash): magic links 3/15 min per email and per IP, uploads 10/h, AI generation 5/h, search 60/min per IP.
- Headers: CSP, HSTS (preload), nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options DENY, no `X-Powered-By`, no CORS headers. CSP is static (not nonce-based) so profile pages stay ISR-cacheable; see the comment in `next.config.ts`.
- Errors: friendly boundaries, no stack traces or Prisma messages in responses, no PII in logs (AI logs only model + timing).
- Env validated at build and boot; secrets never `NEXT_PUBLIC_`; every server module imports `server-only`.
- CI: lint, typecheck, unit tests, gitleaks, `npm audit --omit=dev --audit-level=high`; Dependabot weekly.

## Trade-offs

- **CSP uses `'unsafe-inline'` for scripts/styles** to keep ISR; mitigated by React escaping and `safeJsonLd()`.
- **Directory page renders dynamically** (filters live in the URL); profile pages, sitemap and llms files are ISR. Consent changes revalidate them in the same request.
- **Old-slug redirects are 308**, not 301: Next.js's `permanentRedirect()` uses 308; a literal 301 would need a DB lookup in the proxy on every request.
- **Semantic search** (pgvector, 0.6 semantic + 0.4 keyword) only kicks in for 3+ word or question-like queries and silently falls back to keyword search if the embedding call fails or takes > 2 s.
- **UI primitives** are small local shadcn-style components (Tailwind + brand tokens) rather than the shadcn CLI output, to keep the bundle and dependency list small.
- Added a `searchText` column (public fields only) to power full-text + trigram search and embeddings.

## What's next

1. Parental consent flow for students under 13, with guardian email verification.
2. Mentor-verified research: PhD mentors endorse a project, shown as a verified tick.
3. Profile analytics: views, and which AI assistant cited the profile (via referrer).
4. Rich project embeds (GitHub repo stats, paper PDFs, demo videos) and a portfolio export.
5. An admin console with bulk researcher import from programme records and moderation tools.
