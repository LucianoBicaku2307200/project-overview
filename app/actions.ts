"use server"

import fs from "node:fs/promises"
import path from "node:path"
import { randomUUID } from "node:crypto"
import { revalidatePath } from "next/cache"

import { syncGitActivity } from "@/lib/git-activity"
import { parseGithubUrl } from "@/lib/git"
import { enqueue } from "@/lib/job-queue"
import { uniqueSlug } from "@/lib/metrics"
import { CLONES_DIR, expandHome } from "@/lib/paths"
import { scanProjects, type ScannedProject } from "@/lib/scan"
import {
  NEEDS_SETUP_TAG,
  type Project,
  type ProjectStatus,
  type Settings,
} from "@/lib/types"
import { DEFAULT_SETTINGS, read, update } from "@/lib/vault"

export type ActionResult =
  | { ok: true }
  | {
      ok: false
      error: string
      code?: "WIP_LIMIT"
      activeProjects?: { id: string; name: string }[]
    }

const ok: ActionResult = { ok: true }
const fail = (error: string): ActionResult => ({ ok: false, error })

function now() {
  return new Date().toISOString()
}

function done() {
  revalidatePath("/", "layout")
  return ok
}

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim()
}

// Goals

export async function createGoal(formData: FormData) {
  const title = text(formData, "title")
  if (!title) return fail("Title is required")
  await update("goals", (goals) => [
    ...goals,
    {
      id: randomUUID(),
      title,
      description: text(formData, "description"),
      createdAt: now(),
    },
  ])
  return done()
}

export async function updateGoal(id: string, formData: FormData) {
  const title = text(formData, "title")
  if (!title) return fail("Title is required")
  await update("goals", (goals) =>
    goals.map((g) =>
      g.id === id
        ? { ...g, title, description: text(formData, "description") }
        : g
    )
  )
  return done()
}

export async function deleteGoal(id: string) {
  await update("goals", (goals) => goals.filter((g) => g.id !== id))
  await update("projects", (projects) =>
    projects.map((p) => ({ ...p, goalIds: p.goalIds.filter((g) => g !== id) }))
  )
  return done()
}

// Projects

export async function createProject(formData: FormData) {
  const name = text(formData, "name")
  if (!name) return fail("Name is required")
  const projects = await read("projects")
  const project: Project = {
    id: randomUUID(),
    slug: uniqueSlug(
      name,
      projects.map((p) => p.slug)
    ),
    name,
    path: expandHome(text(formData, "path")),
    goalIds: formData.getAll("goalIds").map(String),
    tags: [],
    status: "idea",
    killReason: "",
    doneDefinition: text(formData, "doneDefinition"),
    nextAction: text(formData, "nextAction"),
    lastActivity: now(),
    createdAt: now(),
  }
  await update("projects", (all) => [...all, project])
  return done()
}

export async function updateProject(id: string, formData: FormData) {
  const name = text(formData, "name")
  if (!name) return fail("Name is required")
  const projects = await read("projects")
  const current = projects.find((p) => p.id === id)
  if (!current) return fail("Project not found")
  const doneDefinition = text(formData, "doneDefinition")
  const nextAction = text(formData, "nextAction")
  if (current.status === "active" && (!doneDefinition || !nextAction)) {
    return fail("Active projects need a definition of done and a next action")
  }
  await update("projects", (all) =>
    all.map((p) =>
      p.id === id
        ? {
            ...p,
            name,
            path: expandHome(text(formData, "path")),
            goalIds: formData.getAll("goalIds").map(String),
            doneDefinition,
            nextAction,
            lastActivity: nextAction !== p.nextAction ? now() : p.lastActivity,
          }
        : p
    )
  )
  return done()
}

export async function setProjectStatus(
  id: string,
  status: ProjectStatus,
  options: { killReason?: string; pauseProjectId?: string } = {}
): Promise<ActionResult> {
  const [projects, settings] = await Promise.all([
    read("projects"),
    read("settings"),
  ])
  const project = projects.find((p) => p.id === id)
  if (!project) return fail("Project not found")

  if (status === "killed" && !options.killReason?.trim()) {
    return fail("Killing a project requires a reason")
  }
  if (status === "active") {
    if (!project.doneDefinition || !project.nextAction) {
      return fail(
        "Set a definition of done and a next action before activating"
      )
    }
    const active = projects.filter((p) => p.status === "active" && p.id !== id)
    const willPause =
      options.pauseProjectId &&
      active.some((p) => p.id === options.pauseProjectId)
    if (active.length >= settings.wipLimit && !willPause) {
      return {
        ok: false,
        code: "WIP_LIMIT",
        error: `WIP limit of ${settings.wipLimit} active projects reached. Pause one first.`,
        activeProjects: active.map((p) => ({ id: p.id, name: p.name })),
      }
    }
  }

  await update("projects", (all) =>
    all.map((p) => {
      if (p.id === options.pauseProjectId && status === "active")
        return { ...p, status: "paused" }
      if (p.id !== id) return p
      return {
        ...p,
        status,
        killReason:
          status === "killed" ? options.killReason!.trim() : p.killReason,
        lastActivity: now(),
      }
    })
  )
  return done()
}

export async function continueProject(id: string, nextAction: string) {
  if (!nextAction.trim()) return fail("Set a new next action")
  await update("projects", (all) =>
    all.map((p) =>
      p.id === id
        ? { ...p, nextAction: nextAction.trim(), lastActivity: now() }
        : p
    )
  )
  return done()
}

export async function setProjectTags(id: string, tags: string[]) {
  const clean = [
    ...new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean)),
  ]
  await update("projects", (all) =>
    all.map((p) => (p.id === id ? { ...p, tags: clean } : p))
  )
  return done()
}

export async function deleteProject(id: string) {
  await update("projects", (all) => all.filter((p) => p.id !== id))
  await update("tasks", (all) => all.filter((t) => t.projectId !== id))
  return done()
}

// Tasks

export async function addTask(projectId: string, title: string) {
  if (!title.trim()) return fail("Task title is required")
  await update("tasks", (all) => [
    ...all,
    {
      id: randomUUID(),
      projectId,
      title: title.trim(),
      done: false,
      createdAt: now(),
    },
  ])
  return done()
}

export async function toggleTask(id: string, isDone: boolean) {
  await update("tasks", (all) =>
    all.map((t) =>
      t.id === id
        ? { ...t, done: isDone, doneAt: isDone ? now() : undefined }
        : t
    )
  )
  return done()
}

export async function deleteTask(id: string) {
  await update("tasks", (all) => all.filter((t) => t.id !== id))
  return done()
}

// Project analysis

export async function analyzeProject(id: string) {
  const project = (await read("projects")).find((p) => p.id === id)
  if (!project?.path) return fail("Set the project's local path first")
  await enqueue("project", id)
  return done()
}

export async function acceptSuggestions(
  projectId: string,
  selection: { tasks: string[]; nextAction: boolean }
) {
  const project = (await read("projects")).find((p) => p.id === projectId)
  if (!project?.analysis) return fail("No suggestions to accept")
  const { analysis } = project
  if (selection.tasks.length > 0) {
    await update("tasks", (all) => [
      ...all,
      ...selection.tasks.map((title) => ({
        id: randomUUID(),
        projectId,
        title,
        done: false,
        createdAt: now(),
      })),
    ])
  }
  await update("projects", (all) =>
    all.map((p) =>
      p.id === projectId
        ? {
            ...p,
            nextAction: selection.nextAction
              ? analysis.suggestedNextAction
              : p.nextAction,
            analysis: {
              ...analysis,
              suggestedTasks: [],
              suggestedNextAction: "",
            },
          }
        : p
    )
  )
  return done()
}

// Repos

export async function addRepo(input: string) {
  const parsed = parseGithubUrl(input)
  if (!parsed) return fail("Not a GitHub repo URL")
  const repos = await read("repos")
  const existing = repos.find((r) => r.slug === parsed.slug)
  if (existing) {
    await enqueue("repo", existing.id)
    return done()
  }
  const id = randomUUID()
  await update("repos", (all) => [
    ...all,
    {
      id,
      url: parsed.url,
      slug: parsed.slug,
      clonePath: path.join(CLONES_DIR, parsed.slug),
      analysisStatus: "pending",
      createdAt: now(),
    },
  ])
  await enqueue("repo", id)
  return done()
}

export async function reanalyzeRepo(id: string) {
  await update("repos", (all) =>
    all.map((r) =>
      r.id === id ? { ...r, analysisStatus: "pending", error: undefined } : r
    )
  )
  await enqueue("repo", id)
  return done()
}

export async function deleteRepo(id: string) {
  const repo = (await read("repos")).find((r) => r.id === id)
  if (!repo) return fail("Repo not found")
  const jobs = await read("jobs")
  if (jobs.some((j) => j.targetId === id && j.status === "running")) {
    return fail("Analysis running — wait for it to finish")
  }
  await fs.rm(path.join(CLONES_DIR, repo.slug), {
    recursive: true,
    force: true,
  })
  await update("repos", (all) => all.filter((r) => r.id !== id))
  await update("jobs", (all) =>
    all.filter((j) => !(j.targetId === id && j.status === "queued"))
  )
  return done()
}

export async function deleteClone(id: string) {
  const repo = (await read("repos")).find((r) => r.id === id)
  if (!repo) return fail("Repo not found")
  await fs.rm(path.join(CLONES_DIR, repo.slug), {
    recursive: true,
    force: true,
  })
  return done()
}

// Scan + settings

export async function scanForProjects(): Promise<ScannedProject[]> {
  const [settings, projects] = await Promise.all([
    read("settings"),
    read("projects"),
  ])
  const known = new Set(projects.map((p) => p.path))
  const found = await scanProjects(settings.scanRoots, settings.maxScanDepth)
  return found.filter((p) => !known.has(p.path))
}

export async function importProjects(items: ScannedProject[]) {
  const [projects, settings] = await Promise.all([
    read("projects"),
    read("settings"),
  ])
  const known = new Set(projects.map((p) => p.path))
  const slugs = projects.map((p) => p.slug)
  const staleMs = settings.staleDays * 86_400_000
  const created: Project[] = []
  for (const item of items) {
    if (known.has(item.path)) continue
    const slug = uniqueSlug(item.name, [
      ...slugs,
      ...created.map((c) => c.slug),
    ])
    const recent = Date.now() - new Date(item.lastActivity).getTime() < staleMs
    created.push({
      id: randomUUID(),
      slug,
      name: item.name,
      path: item.path,
      goalIds: [],
      tags: [NEEDS_SETUP_TAG],
      // Imports lack doneDefinition/nextAction, so "active" here is informational until set.
      status: recent ? "active" : "paused",
      killReason: "",
      doneDefinition: "",
      nextAction: "",
      lastActivity: item.lastActivity,
      createdAt: now(),
    })
  }
  await update("projects", (all) => [...all, ...created])
  return done()
}

export async function saveSettings(formData: FormData) {
  const num = (key: keyof Settings, fallback: number) => {
    const n = Number(formData.get(key))
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback
  }
  const settings: Settings = {
    scanRoots: text(formData, "scanRoots")
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
    maxScanDepth: num("maxScanDepth", DEFAULT_SETTINGS.maxScanDepth),
    wipLimit: num("wipLimit", DEFAULT_SETTINGS.wipLimit),
    staleDays: num("staleDays", DEFAULT_SETTINGS.staleDays),
    model: text(formData, "model"),
  }
  if (settings.scanRoots.length === 0) return fail("Add at least one scan root")
  await update("settings", () => settings)
  return done()
}

export async function syncActivity() {
  await syncGitActivity()
  return done()
}
