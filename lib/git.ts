import "server-only"

import { execFile } from "node:child_process"
import { promisify } from "node:util"

const run = promisify(execFile)

export async function lastCommitDate(dir: string): Promise<string | null> {
  try {
    const { stdout } = await run("git", [
      "-C",
      dir,
      "log",
      "-1",
      "--format=%cI",
    ])
    return stdout.trim() || null
  } catch {
    return null
  }
}

export async function shallowClone(url: string, dest: string) {
  await run("git", ["clone", "--depth", "1", url, dest], {
    timeout: 5 * 60_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  })
}

export function parseGithubUrl(input: string) {
  const match = input
    .trim()
    .match(
      /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/#?].*)?$/
    )
  if (!match) return null
  const [, owner, repo] = match
  return {
    owner,
    repo,
    url: `https://github.com/${owner}/${repo}.git`,
    slug: `${owner}-${repo}`.toLowerCase(),
  }
}
