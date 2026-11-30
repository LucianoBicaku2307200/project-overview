import "server-only"

import { existsSync } from "node:fs"
import path from "node:path"
import { randomUUID } from "node:crypto"

import { runClaude } from "@/lib/claude-runner"
import { shallowClone } from "@/lib/git"
import { CLONES_DIR } from "@/lib/paths"
import {
  projectAnalysisSchema,
  projectPrompt,
  repoPrompt,
  repoVerdictSchema,
} from "@/lib/prompts"
import type { Job, JobKind, ProjectAnalysis, RepoVerdict } from "@/lib/types"
import { read, readAll, saveRawAnalysis, update } from "@/lib/vault"

const globalForQueue = globalThis as unknown as {
  queueRunning?: boolean
  queueRecovered?: Promise<void>
}

function now() {
  return new Date().toISOString()
}

function patchJob(id: string, patch: Partial<Job>) {
  return update("jobs", (jobs) =>
    jobs.map((j) => (j.id === id ? { ...j, ...patch } : j))
  )
}

async function recover() {
  await update("jobs", (jobs) =>
    jobs.map((j) =>
      j.status === "running"
        ? {
            ...j,
            status: "failed",
            error: "interrupted by server restart",
            finishedAt: now(),
          }
        : j
    )
  )
  await update("repos", (repos) =>
    repos.map((r) =>
      r.analysisStatus === "analyzing"
        ? {
            ...r,
            analysisStatus: "failed",
            error: "interrupted by server restart",
          }
        : r
    )
  )
}

export function startQueue() {
  globalForQueue.queueRecovered ??= recover()
  void globalForQueue.queueRecovered.then(drain)
}

export async function enqueue(kind: JobKind, targetId: string) {
  const jobs = await read("jobs")
  const existing = jobs.find(
    (j) =>
      j.kind === kind &&
      j.targetId === targetId &&
      (j.status === "queued" || j.status === "running")
  )
  if (existing) return existing
  const job: Job = {
    id: randomUUID(),
    kind,
    targetId,
    status: "queued",
    createdAt: now(),
  }
  await update("jobs", (all) => [...all, job])
  startQueue()
  return job
}

async function drain() {
  if (globalForQueue.queueRunning) return
  globalForQueue.queueRunning = true
  try {
    for (;;) {
      const next = (await read("jobs")).find((j) => j.status === "queued")
      if (!next) break
      await patchJob(next.id, { status: "running", startedAt: now() })
      try {
        if (next.kind === "repo") await processRepo(next.targetId)
        else await processProject(next.targetId)
        await patchJob(next.id, { status: "done", finishedAt: now() })
      } catch (e) {
        const error = e instanceof Error ? e.message : String(e)
        await patchJob(next.id, { status: "failed", error, finishedAt: now() })
        if (next.kind === "repo") {
          await update("repos", (repos) =>
            repos.map((r) =>
              r.id === next.targetId
                ? { ...r, analysisStatus: "failed", error }
                : r
            )
          )
        }
      }
    }
  } finally {
    globalForQueue.queueRunning = false
  }
}

async function processRepo(repoId: string) {
  const { repos, goals, projects, settings } = await readAll()
  const repo = repos.find((r) => r.id === repoId)
  if (!repo) throw new Error("repo not found")

  await update("repos", (all) =>
    all.map((r) =>
      r.id === repoId
        ? { ...r, analysisStatus: "analyzing", error: undefined }
        : r
    )
  )
  const clonePath = path.join(CLONES_DIR, repo.slug)
  if (!existsSync(clonePath)) await shallowClone(repo.url, clonePath)

  const { output, usage, raw } = await runClaude<RepoVerdict>({
    prompt: repoPrompt(repo, goals, projects),
    cwd: clonePath,
    schema: repoVerdictSchema,
    model: settings.model,
  })
  await saveRawAnalysis(`repo-${repo.slug}`, raw)
  await update("repos", (all) =>
    all.map((r) =>
      r.id === repoId
        ? {
            ...r,
            clonePath,
            verdict: output,
            usage,
            analysisStatus: "done",
            analyzedAt: now(),
          }
        : r
    )
  )
}

async function processProject(projectId: string) {
  const { projects, tasks, goals, settings } = await readAll()
  const project = projects.find((p) => p.id === projectId)
  if (!project) throw new Error("project not found")
  if (!existsSync(project.path))
    throw new Error(`project path missing: ${project.path}`)

  const { output, usage, raw } = await runClaude<
    Omit<ProjectAnalysis, "analyzedAt" | "usage">
  >({
    prompt: projectPrompt(
      project,
      tasks.filter((t) => t.projectId === projectId),
      goals,
      projects
    ),
    cwd: project.path,
    schema: projectAnalysisSchema,
    model: settings.model,
  })
  await saveRawAnalysis(`project-${project.slug}`, raw)
  await update("projects", (all) =>
    all.map((p) =>
      p.id === projectId
        ? { ...p, analysis: { ...output, usage, analyzedAt: now() } }
        : p
    )
  )
}
