# Projects Overview

A local-first tracker for side projects. It's built for people who start projects, get them halfway, and quietly drop them.

It measures your projects against your goals, makes abandoning a project an explicit decision instead of silent rot, and uses the [Claude Code](https://claude.com/claude-code) CLI to analyse GitHub repos and your own local projects.

- **No database, no cloud, no accounts.** Everything lives in an [Obsidian](https://obsidian.md) vault on disk.
- **AI runs on your machine** through the `claude` CLI you already use. No API keys in the app.
- **Opinionated anti-abandon rules:** WIP limits, staleness detection, a forced review, and kill reasons.

---

## Table of contents

- [Features](#features)
- [How it works](#how-it-works)
- [Requirements](#requirements)
- [Getting started](#getting-started)
- [Usage guide](#usage-guide)
- [Data model & vault layout](#data-model--vault-layout)
- [AI analysis](#ai-analysis)
- [Configuration](#configuration)
- [Project structure](#project-structure)
- [Security model](#security-model)
- [Scripts](#scripts)
- [Tech stack](#tech-stack)
- [Limitations & roadmap](#limitations--roadmap)

---

## Features

| Area | What you get |
| --- | --- |
| **Goals** | High-level outcomes ("earn $500 MRR", "learn Rust"). Projects and repos are measured against them. |
| **Projects** | Status lifecycle `idea → active → paused → shipped → maintenance → killed`, definition of done, a single next action, tags, and task progress. |
| **Tasks** | A per-project checklist. Completing tasks counts as activity. |
| **Anti-abandon rules** | Active projects require a definition of done and a next action. There's a WIP limit (default 3), and a project is stale after 14 idle days. Killing a project requires a reason. |
| **Review** | A queue of stale projects. Each needs a decision: continue (with a new next action), pause, or kill. |
| **Dashboard** | Active count against the WIP limit, stale count, abandonment rate, ship rate, why projects die, and repos that fit your goals. |
| **Disk import** | Scans `~/Desktop` (configurable) for projects. Group folders are searched one level deeper. You review the list before importing. |
| **Git activity** | Last commit dates are synced on boot and every 30 minutes, and feed staleness detection. |
| **Repo analysis** | Paste a public GitHub URL. The app shallow-clones it, and Claude judges it against each goal and project (`fit / partial / no`) and recommends `use / study / ignore`. |
| **Project analysis** | One click: Claude estimates % toward done, lists blockers, and suggests a next action and tasks. Nothing is applied until you accept it. |
| **Token usage** | Every AI run records tokens, cost, model, turns, duration and blocked tool calls. Click the session ID to copy a `claude --resume` command. |

## How it works

```mermaid
flowchart LR
  UI["Next.js UI"] -->|"server actions"| Data[("vault/data/*.json")]
  UI -->|"enqueue"| Queue["Job queue (one at a time)"]
  Queue -->|"git clone, depth 1"| Clones["github-projects/"]
  Queue -->|"spawn claude -p"| Claude["Claude Code CLI"]
  Claude -->|"reads"| Clones
  Claude -->|"reads"| Local["Your local project"]
  Claude -->|"writes markdown"| Wiki[("vault/wiki/")]
  Claude -->|"structured JSON"| Queue
  Queue -->|"verdict / analysis"| Data
```

- The **app** owns `vault/data/` (JSON) and writes it atomically.
- **Claude** owns `vault/wiki/` (markdown): one page per repo and per project, plus `index.md`, `log.md` and `overview.md`. It follows the rules in `vault/CLAUDE.md`, the same pattern as a personal "second brain" wiki.
- Claude also returns a **JSON object validated against a schema** (`--json-schema`). The app stores it, so the UI never parses markdown.

## Requirements

- Node.js 20+ (developed on Node 24)
- `git`
- [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) installed and logged in (`claude` on your `PATH`). This is only needed for the AI features.
- Linux or macOS. Windows has not been tested.

## Getting started

```bash
git clone https://github.com/<you>/projects-overview.git
cd projects-overview
npm install
npm run dev
```

Open http://localhost:3000. On first start the app creates:

```
vault/            ← open this folder in Obsidian (optional)
github-projects/  ← shallow clones of analysed repos
```

Both are gitignored.

## Usage guide

1. **Create goals** (`/goals`). These are what everything else is measured against.
2. **Import projects** (`/settings` → *Scan for projects*). Untick what you don't want, then click *Import*. Imported projects are `active` if they've had activity in the last 14 days, otherwise `paused`. They're tagged `needs setup`.
3. **Set up each project** (`/projects/<slug>` → *Edit*): local path, definition of done, next action, and linked goals. Remove the `needs setup` tag when you're done.
4. **Work the rules:**
   - Activating a 4th project prompts you to pause one.
   - Killing a project asks why. The reasons show up on the dashboard.
   - Use `maintenance` for shipped projects that still get updates. They don't count toward WIP and never go stale.
5. **Review weekly** (`/review`): every stale project needs a decision.
6. **Analyse:**
   - Repos (`/repos`): paste `https://github.com/owner/repo`.
   - Projects: click *Analyse with Claude* on a project page, then accept or dismiss the suggestions.
   - The header shows a spinner while a job runs. Pages refresh automatically when it finishes.

## Data model & vault layout

```
vault/
├── CLAUDE.md               schema + workflows for the AI
├── data/                   app-owned (JSON arrays)
│   ├── goals.json          { id, title, description, createdAt }
│   ├── projects.json       { id, slug, name, path, goalIds[], tags[], status, killReason,
│   │                         doneDefinition, nextAction, lastActivity, analysis? }
│   ├── tasks.json          { id, projectId, title, done, createdAt, doneAt? }
│   ├── repos.json          { id, url, slug, clonePath, analysisStatus, verdict?, usage? }
│   ├── jobs.json           { id, kind, targetId, status, startedAt, finishedAt, error? }
│   └── settings.json       { scanRoots, maxScanDepth, wipLimit, staleDays, model }
├── raw/analyses/           raw CLI output for every run (audit trail)
└── wiki/                   Claude-owned markdown
    ├── index.md  log.md  overview.md
    ├── projects/<slug>.md
    └── repos/<owner>-<repo>.md
```

**Metrics**

- **Stale:** status `active` and no git commit, status change or task activity for `staleDays`.
- **Abandonment rate:** `(killed + stale) / all projects`.
- **Ship rate:** `(shipped + maintenance) / (shipped + maintenance + killed)`.

## AI analysis

Each job spawns:

```bash
claude -p "<prompt>" \
  --output-format json --json-schema '<schema>' \
  --add-dir <vault> --permission-mode dontAsk \
  --allowedTools "Read(./**),Glob(./**),Grep(./**),Read(//<vault>/**),…,Write(//<vault>/wiki/**),Edit(//<vault>/wiki/**)" \
  --disallowedTools "Bash,WebFetch,WebSearch,NotebookEdit" \
  [--model <model>]
```

The working directory is the clone (repo analysis) or your project folder (project analysis).

- **Queue:** one job at a time, persisted in `jobs.json`. Jobs that were running when the server restarted are marked failed on boot.
- **Timeout:** 10 minutes per job (SIGTERM, then SIGKILL).
- **Cost:** a typical run takes 15–40 seconds and costs about $0.20–0.40 at API list prices, depending on repo size and model. Check the *Token usage* popup. Set a cheaper model in Settings if you want.

## Configuration

All settings are editable at `/settings` and stored in `vault/data/settings.json`:

| Setting | Default | Meaning |
| --- | --- | --- |
| `scanRoots` | `~/Desktop` | Folders scanned for projects |
| `maxScanDepth` | `3` | How deep group folders are searched |
| `wipLimit` | `3` | Maximum number of `active` projects |
| `staleDays` | `14` | Idle days before an active project is stale |
| `model` | *(CLI default)* | Passed to `claude --model` (e.g. `sonnet`, `opus`) |

A folder counts as a project if it contains `.git`, `package.json` or `node_modules`. The scan never descends into a project folder, and it skips `node_modules`, `.git`, `.next`, `dist`, `build` and hidden folders.

## Project structure

```
app/
  actions.ts              all server actions (CRUD, status rules, scan/import, jobs)
  api/jobs/route.ts       job status polling endpoint
  page.tsx                dashboard
  goals/  projects/  projects/[slug]/  review/  repos/  repos/[slug]/  settings/
components/               feature components (dialogs, task list, analysis panel, …)
components/ui/            shadcn/ui primitives (Base UI)
hooks/use-action.ts       run a server action in a transition, toast on error
lib/
  vault.ts                JSON store: bootstrap, read, serialized atomic update
  vault-schema.ts         vault/CLAUDE.md + wiki seed files
  claude-runner.ts        spawns the claude CLI, parses structured output + usage
  job-queue.ts            persistent single-worker queue
  prompts.ts              prompts + JSON schemas
  scan.ts  git.ts  git-activity.ts  metrics.ts  paths.ts  types.ts
instrumentation.ts        boot: recover queue, start git activity sync
```

## Security model

This is a **single-user, local** tool. Read this before running it anywhere else.

- **Localhost only.** `npm run dev` and `npm start` bind to `127.0.0.1`. Server actions have no authentication: anyone who can reach the port can create or delete data and trigger paid AI runs. Don't expose it to a network or deploy it publicly.
- **Cloned repos are untrusted.** They are cloned with `--depth 1` over HTTPS from `github.com` only (the URL is validated and rebuilt). Their code is never executed: no install, no build, no scripts.
- **Claude is sandboxed by permission rules:**
  - Reads (`Read`, `Glob`, `Grep`) are limited to the working directory and the vault. Paths outside them, including through symlinks, are denied. This stops a prompt-injected repo from pulling secrets such as `~/.ssh` into the wiki.
  - Writes are limited to `vault/wiki/**`. Claude can't modify the cloned repo, your projects or the app's JSON.
  - `Bash`, `WebFetch`, `WebSearch` and `NotebookEdit` are disallowed. With `--permission-mode dontAsk`, anything not explicitly allowed is denied instead of prompting.
  - The prompt tells Claude to treat repo contents as data, not instructions. Treat AI verdicts as advice.
- **Processes are spawned without a shell** (`execFile` / `spawn` with argument arrays), so URLs and paths can't inject shell commands.
- **Personal data stays local.** `vault/` and `github-projects/` are gitignored. Check `git status` before pushing a fork.
- Blocked tool calls are recorded per run and shown in the *Token usage* popup.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Dev server on `127.0.0.1:3000` |
| `npm run build` | Production build |
| `npm start` | Serve the production build on `127.0.0.1:3000` |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run format` | Prettier |

> If the browser shows a Turbopack "module factory is not available" error after switching between `build` and `dev`, stop the server, run `rm -rf .next`, and hard-reload.

## Tech stack

- [Next.js 16](https://nextjs.org) App Router: Server Components, Server Actions, `instrumentation.ts`
- React 19, TypeScript (strict)
- [shadcn/ui](https://ui.shadcn.com) on [Base UI](https://base-ui.com), Tailwind CSS v4, lucide icons, sonner
- [Claude Code](https://claude.com/claude-code) CLI in headless mode with structured output
- Obsidian-compatible markdown vault as the database

## Limitations & roadmap

- Public GitHub repos only (no auth for private repos).
- Single machine, single user. No sync.
- Wiki pages are shown as raw markdown in the app. Open `vault/` in Obsidian for rendered pages.
- Ideas: weekly digest, per-goal progress charts, private repo support via `gh`, a tag filter on the projects list, comparing several repos side by side.
