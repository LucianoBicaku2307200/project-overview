# Project Context — projects-overview

## Last Updated
2026-11-30

## Stack
- Next.js 16.4.6 App Router, React 19.3, TypeScript strict
- shadcn/ui (style base-maia, base color olive, preset b6sUj34d9) on @base-ui/react — components use `render` prop, not `asChild`
- Tailwind v4, lucide-react, sonner, next-themes
- npm (scaffold created package-lock.json)
- No DB: JSON + markdown in Obsidian vault `./vault/`
- AI: local `claude` CLI spawned headless (`-p --output-format json --json-schema`, read `structured_output`)

## Codebase Conventions
- Files kebab-case (`project-dialog.tsx`), components PascalCase named exports, hooks `use-*.ts` in `hooks/`
- Prettier: no semicolons, double quotes, 2-space, trailing comma es5, printWidth 80 (code written wider, run `npm run format`)
- `cn` from `@/lib/utils`; aliases `@/components`, `@/lib`, `@/hooks`
- Server Components pages call `await connection()` before reading vault (forces dynamic; no `export const dynamic`)
- Mutations: all server actions in `app/actions.ts`, return `ActionResult` `{ok}|{ok:false,error}`; client calls via `useAction()` (`hooks/use-action.ts`) → toast on error; `revalidatePath("/", "layout")`
- Vault IO only via `lib/vault.ts` `read/update/readAll` (`update` serialized via global promise lock, atomic tmp+rename)
- Server-only libs import `"server-only"`; run scripts with `npx tsx --conditions=react-server`
- Next 16 docs live in `node_modules/next/dist/docs/` — read before using unfamiliar APIs

## Active Skills
grilling, nextjs, caveman

## Plan History
### Side-project tracker v1 — 2026-11-30
Goal: Local Next.js app tracking goals/projects/tasks with anti-abandon rules, storing in Obsidian vault, Claude CLI analysing pasted GitHub repos + local projects against goals.
Deliverables:
- Pages: dashboard, goals, projects (+detail), review, repos (+detail), settings (scan/import + prefs)
- Vault `vault/` (CLAUDE.md schema, data/*.json app-owned, wiki/ AI-owned, raw/analyses)
- Job queue (one at a time, persisted jobs.json, boot recovery, 10 min timeout), git activity sync every 30 min
Decisions:
- App writes JSON data; Claude writes wiki markdown + returns structured JSON
- Claude perms: Read/Glob/Grep + Write/Edit only `//<vault>/wiki/**`, `--permission-mode dontAsk`, no Bash
- Clones → `./github-projects/` (public https, depth 1), gitignored
- Scan: roots `~/Desktop`, max depth 3; dir with .git/package.json/node_modules = project, else group → descend
- Statuses idea/active/paused/shipped/killed; active needs doneDefinition+nextAction; WIP 3; stale 14d; kill needs reason
- Imported projects: active if activity <14d else paused (flagged "needs setup")
- Project analysis suggestions require user accept before writing tasks
Files touched: app/{layout,page,actions}.tsx|ts, app/{goals,projects,projects/[slug],review,repos,repos/[slug],settings}/page.tsx, app/api/jobs/route.ts, components/*.tsx (non-ui), hooks/use-action.ts, lib/{types,paths,vault,vault-schema,git,git-activity,scan,metrics,prompts,claude-runner,job-queue}.ts, instrumentation.ts, .gitignore, README.md

### Maintenance status — 2026-11-30
Goal: Add `maintenance` status for shipped projects that still get features/content updates (e.g. portfolio, bookmarks).
Deliverables: new status in `PROJECT_STATUSES`, badge, filter, "Mark maintenance" action.
Decisions: not counted toward WIP, never stale, no "needs setup" flag, counts as shipped in ship rate.
Files touched: lib/types.ts, components/status-badge.tsx, app/page.tsx, app/projects/page.tsx

### Status controls on project page — 2026-11-30
Goal: Make status changes explicit on project detail page.
Deliverables: Status `Select` dropdown + verb buttons (Activate, Pause, Ship, Maintain, Kill, Back to idea).
Decisions: dropdown routes through same rules (kill reason dialog, WIP dialog, done-def/next-action check).
Files touched: components/project-status-actions.tsx

### Project tags — 2026-11-30
Goal: Turn computed "needs setup" badge into editable tags.
Deliverables: `Project.tags: string[]`, `setProjectTags` action, `components/project-tags.tsx` editor on project page, tags shown in projects list.
Decisions: imports get "needs setup" tag; old records without tags migrated on read (lib/vault.ts `withTags`); tags lowercased + deduped; Review page "missing done def/next action" check stays rule-based.
Files touched: lib/types.ts, lib/vault.ts, app/actions.ts, app/projects/page.tsx, app/projects/[slug]/page.tsx, components/project-tags.tsx

### Token usage popup — 2026-11-30
Goal: Show what each Claude analysis consumed.
Deliverables: `RunUsage` type captured in `runClaude` (tokens in/out/cache, cost, model, turns, wall/API time, blocked tool calls, session id); stored on `project.analysis.usage` and `repo.usage`; `components/token-usage-dialog.tsx` "Token usage" button on project analysis + repo detail.
Decisions: usage stored only for successful runs; existing analyses backfilled from vault/raw/analyses.
Files touched: lib/types.ts, lib/claude-runner.ts, lib/job-queue.ts, components/analysis-panel.tsx, components/token-usage-dialog.tsx, app/repos/[slug]/page.tsx, vault/data/projects.json (backfill)

### Copy resume command — 2026-11-30
Goal: Click session id in token usage popup → copy `cd "<cwd>" && claude --resume <sessionId>`.
Decisions: cwd = project.path (project analysis) or repo.clonePath (repo); path JSON-quoted for spaces; copies to clipboard + toast.
Files touched: components/token-usage-dialog.tsx, components/analysis-panel.tsx, app/repos/[slug]/page.tsx

### Docs, security pass, case study — 2026-11-30
Goal: Prep repo for GitHub publish.
Deliverables: README.md full docs (features, architecture mermaid, usage, data model, AI, config, structure, security model, scripts); case-study.md for portfolio; security fixes.
Decisions: Claude Read/Glob/Grep scoped to `./**` + vault (unscoped Read could read ~/.gitconfig — verified by test; symlink escape blocked); dev/start bound to 127.0.0.1 (server actions unauthenticated); npm audit clean; vault/ + github-projects/ gitignored; no LICENSE yet (user to choose).
Files touched: lib/claude-runner.ts, package.json, README.md, case-study.md
