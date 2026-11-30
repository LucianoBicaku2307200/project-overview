import os from "node:os"
import path from "node:path"

export const ROOT_DIR = process.cwd()
export const VAULT_DIR = path.join(ROOT_DIR, "vault")
export const DATA_DIR = path.join(VAULT_DIR, "data")
export const WIKI_DIR = path.join(VAULT_DIR, "wiki")
export const RAW_ANALYSES_DIR = path.join(VAULT_DIR, "raw", "analyses")
export const CLONES_DIR = path.join(ROOT_DIR, "github-projects")
export const HOME_DIR = os.homedir()

export function expandHome(p: string) {
  return p.startsWith("~") ? path.join(HOME_DIR, p.slice(1)) : p
}
