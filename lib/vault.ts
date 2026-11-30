import "server-only"

import { existsSync } from "node:fs"
import fs from "node:fs/promises"
import path from "node:path"

import {
  CLONES_DIR,
  DATA_DIR,
  RAW_ANALYSES_DIR,
  VAULT_DIR,
  WIKI_DIR,
} from "@/lib/paths"
import { VAULT_CLAUDE_MD, wikiSeedFiles } from "@/lib/vault-schema"
import {
  NEEDS_SETUP_TAG,
  type Project,
  type Settings,
  type VaultData,
} from "@/lib/types"

type Collection = keyof VaultData

export const DEFAULT_SETTINGS: Settings = {
  scanRoots: ["~/Desktop"],
  maxScanDepth: 3,
  wipLimit: 3,
  staleDays: 14,
  model: "",
}

const DEFAULTS: VaultData = {
  goals: [],
  projects: [],
  tasks: [],
  repos: [],
  jobs: [],
  settings: DEFAULT_SETTINGS,
}

const globalForVault = globalThis as unknown as {
  vaultLock?: Promise<unknown>
  vaultReady?: Promise<void>
}

async function writeIfMissing(file: string, content: string) {
  if (!existsSync(file)) await fs.writeFile(file, content)
}

async function bootstrap() {
  for (const dir of [
    DATA_DIR,
    RAW_ANALYSES_DIR,
    CLONES_DIR,
    path.join(WIKI_DIR, "goals"),
    path.join(WIKI_DIR, "projects"),
    path.join(WIKI_DIR, "repos"),
  ]) {
    await fs.mkdir(dir, { recursive: true })
  }
  await writeIfMissing(path.join(VAULT_DIR, "CLAUDE.md"), VAULT_CLAUDE_MD)
  for (const [name, content] of Object.entries(wikiSeedFiles())) {
    await writeIfMissing(path.join(WIKI_DIR, name), content)
  }
  for (const key of Object.keys(DEFAULTS) as Collection[]) {
    await writeIfMissing(
      path.join(DATA_DIR, `${key}.json`),
      JSON.stringify(DEFAULTS[key], null, 2)
    )
  }
}

export function ensureVault() {
  globalForVault.vaultReady ??= bootstrap()
  return globalForVault.vaultReady
}

export async function read<K extends Collection>(
  key: K
): Promise<VaultData[K]> {
  await ensureVault()
  const raw = await fs.readFile(path.join(DATA_DIR, `${key}.json`), "utf8")
  const parsed = JSON.parse(raw) as VaultData[K]
  if (key === "settings") {
    return { ...DEFAULT_SETTINGS, ...(parsed as Settings) } as VaultData[K]
  }
  if (key === "projects") {
    return (parsed as Project[]).map(withTags) as VaultData[K]
  }
  return parsed
}

// Projects saved before tags existed get "needs setup" if they were missing setup fields.
function withTags(p: Project): Project {
  if (p.tags) return p
  const unset = !p.doneDefinition || !p.nextAction
  const open =
    p.status === "idea" || p.status === "active" || p.status === "paused"
  return { ...p, tags: unset && open ? [NEEDS_SETUP_TAG] : [] }
}

async function write<K extends Collection>(key: K, value: VaultData[K]) {
  const file = path.join(DATA_DIR, `${key}.json`)
  const tmp = `${file}.${process.pid}.tmp`
  await fs.writeFile(tmp, JSON.stringify(value, null, 2))
  await fs.rename(tmp, file)
}

// Serialize read-modify-write cycles: server actions and the job queue share these files.
export function update<K extends Collection>(
  key: K,
  fn: (value: VaultData[K]) => VaultData[K]
): Promise<VaultData[K]> {
  const run = (globalForVault.vaultLock ?? Promise.resolve())
    .catch(() => undefined)
    .then(async () => {
      const next = fn(await read(key))
      await write(key, next)
      return next
    })
  globalForVault.vaultLock = run
  return run
}

export async function readAll(): Promise<VaultData> {
  const [goals, projects, tasks, repos, jobs, settings] = await Promise.all([
    read("goals"),
    read("projects"),
    read("tasks"),
    read("repos"),
    read("jobs"),
    read("settings"),
  ])
  return { goals, projects, tasks, repos, jobs, settings }
}

export async function saveRawAnalysis(name: string, content: string) {
  await ensureVault()
  const stamp = new Date().toISOString().replace(/[:.]/g, "-")
  await fs.writeFile(
    path.join(RAW_ANALYSES_DIR, `${name}-${stamp}.json`),
    content
  )
}
