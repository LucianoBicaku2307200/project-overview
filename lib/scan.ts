import "server-only"

import fs from "node:fs/promises"
import path from "node:path"

import { lastCommitDate } from "@/lib/git"
import { CLONES_DIR, ROOT_DIR, VAULT_DIR, expandHome } from "@/lib/paths"

export type ScannedProject = {
  name: string
  path: string
  lastActivity: string
  hasGit: boolean
}

const SKIP = new Set(["node_modules", ".git", ".next", "dist", "build", "out"])
const PROJECT_MARKERS = [".git", "package.json", "node_modules"]
const EXCLUDED = new Set([ROOT_DIR, VAULT_DIR, CLONES_DIR])

async function lastActivity(dir: string) {
  const commit = await lastCommitDate(dir)
  if (commit) return commit
  const stat = await fs.stat(dir)
  return stat.mtime.toISOString()
}

async function walk(
  dir: string,
  depth: number,
  maxDepth: number,
  out: ScannedProject[]
) {
  let entries
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  const names = new Set(entries.map((e) => e.name))

  if (depth > 0 && PROJECT_MARKERS.some((m) => names.has(m))) {
    out.push({
      name: path.basename(dir),
      path: dir,
      lastActivity: await lastActivity(dir),
      hasGit: names.has(".git"),
    })
    return
  }
  if (depth >= maxDepth) return

  for (const entry of entries) {
    if (
      !entry.isDirectory() ||
      entry.name.startsWith(".") ||
      SKIP.has(entry.name)
    )
      continue
    const child = path.join(dir, entry.name)
    if (EXCLUDED.has(child)) continue
    await walk(child, depth + 1, maxDepth, out)
  }
}

export async function scanProjects(roots: string[], maxDepth: number) {
  const out: ScannedProject[] = []
  for (const root of roots)
    await walk(path.resolve(expandHome(root)), 0, maxDepth, out)
  const unique = new Map(out.map((p) => [p.path, p]))
  return [...unique.values()].sort((a, b) =>
    b.lastActivity.localeCompare(a.lastActivity)
  )
}
