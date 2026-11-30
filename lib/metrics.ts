import type { Project, Settings, Task } from "@/lib/types"

const DAY_MS = 86_400_000

export function slugify(input: string) {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "project"
  )
}

export function uniqueSlug(base: string, taken: Iterable<string>) {
  const used = new Set(taken)
  let slug = slugify(base)
  for (let i = 2; used.has(slug); i++) slug = `${slugify(base)}-${i}`
  return slug
}

export function projectActivity(project: Project, tasks: Task[]) {
  const taskDates = tasks
    .filter((t) => t.projectId === project.id)
    .flatMap((t) => [t.createdAt, t.doneAt].filter(Boolean) as string[])
  return [project.lastActivity, ...taskDates].sort().at(-1) ?? project.createdAt
}

export function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS)
}

export function isStale(project: Project, tasks: Task[], settings: Settings) {
  return (
    project.status === "active" &&
    daysSince(projectActivity(project, tasks)) >= settings.staleDays
  )
}

export function progress(projectId: string, tasks: Task[]) {
  const own = tasks.filter((t) => t.projectId === projectId)
  if (own.length === 0) return { done: 0, total: 0, percent: 0 }
  const done = own.filter((t) => t.done).length
  return {
    done,
    total: own.length,
    percent: Math.round((done / own.length) * 100),
  }
}
