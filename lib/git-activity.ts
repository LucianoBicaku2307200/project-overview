import "server-only"

import { existsSync } from "node:fs"

import { lastCommitDate } from "@/lib/git"
import { read, update } from "@/lib/vault"

export async function syncGitActivity() {
  const projects = await read("projects")
  const dates = new Map<string, string>()
  for (const p of projects) {
    if (!p.path || !existsSync(p.path)) continue
    const date = await lastCommitDate(p.path)
    if (date && date > p.lastActivity) dates.set(p.id, date)
  }
  if (dates.size === 0) return 0
  await update("projects", (all) =>
    all.map((p) =>
      dates.has(p.id) ? { ...p, lastActivity: dates.get(p.id)! } : p
    )
  )
  return dates.size
}
