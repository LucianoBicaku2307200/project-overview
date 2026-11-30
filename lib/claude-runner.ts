import "server-only"

import { spawn } from "node:child_process"

import { VAULT_DIR, WIKI_DIR } from "@/lib/paths"
import type { RunUsage } from "@/lib/types"

const TIMEOUT_MS = 10 * 60_000

type RunOptions = {
  prompt: string
  cwd: string
  schema: object
  model: string
}

type CliResult = {
  is_error?: boolean
  subtype?: string
  result?: string
  structured_output?: unknown
  session_id?: string
  total_cost_usd?: number
  duration_ms?: number
  duration_api_ms?: number
  num_turns?: number
  usage?: {
    input_tokens?: number
    output_tokens?: number
    cache_read_input_tokens?: number
    cache_creation_input_tokens?: number
  }
  modelUsage?: Record<string, unknown>
  permission_denials?: { tool_name?: string }[]
}

function toUsage(r: CliResult): RunUsage {
  return {
    models: Object.keys(r.modelUsage ?? {}),
    inputTokens: r.usage?.input_tokens ?? 0,
    outputTokens: r.usage?.output_tokens ?? 0,
    cacheReadTokens: r.usage?.cache_read_input_tokens ?? 0,
    cacheCreationTokens: r.usage?.cache_creation_input_tokens ?? 0,
    costUsd: r.total_cost_usd ?? 0,
    durationMs: r.duration_ms ?? 0,
    apiDurationMs: r.duration_api_ms ?? 0,
    turns: r.num_turns ?? 0,
    permissionDenials: (r.permission_denials ?? []).map(
      (d) => d.tool_name ?? "unknown"
    ),
    sessionId: r.session_id ?? "",
  }
}

export async function runClaude<T>({ prompt, cwd, schema, model }: RunOptions) {
  // Absolute paths in permission rules need a leading "//".
  const wikiGlob = `/${WIKI_DIR}/**`
  const vaultGlob = `/${VAULT_DIR}/**`
  // Reads are scoped to cwd + vault: an unscoped Read lets a prompt-injected repo
  // pull files like ~/.ssh into the wiki. Scoped rules also block symlink escapes.
  const readTools = ["Read", "Glob", "Grep"].flatMap((t) => [
    `${t}(./**)`,
    `${t}(${vaultGlob})`,
  ])
  const args = [
    "-p",
    prompt,
    "--output-format",
    "json",
    "--json-schema",
    JSON.stringify(schema),
    "--add-dir",
    VAULT_DIR,
    "--permission-mode",
    "dontAsk",
    "--allowedTools",
    [...readTools, `Write(${wikiGlob})`, `Edit(${wikiGlob})`].join(","),
    "--disallowedTools",
    "Bash,WebFetch,WebSearch,NotebookEdit",
  ]
  if (model) args.push("--model", model)

  const stdout = await new Promise<string>((resolve, reject) => {
    const child = spawn("claude", args, {
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
    })
    let out = ""
    let err = ""
    child.stdout.on("data", (d) => (out += d))
    child.stderr.on("data", (d) => (err += d))
    const timer = setTimeout(() => {
      child.kill("SIGTERM")
      setTimeout(() => child.kill("SIGKILL"), 5_000)
      reject(new Error("claude timed out after 10 minutes"))
    }, TIMEOUT_MS)
    child.on("error", (e) => {
      clearTimeout(timer)
      reject(e)
    })
    child.on("close", (code) => {
      clearTimeout(timer)
      if (code === 0) resolve(out)
      else
        reject(new Error(`claude exited ${code}: ${(err || out).slice(-500)}`))
    })
  })

  const parsed = JSON.parse(stdout) as CliResult
  if (parsed.is_error || parsed.structured_output == null) {
    throw new Error(
      `claude failed (${parsed.subtype}): ${parsed.result?.slice(0, 500) ?? ""}`
    )
  }
  return {
    output: parsed.structured_output as T,
    usage: toUsage(parsed),
    raw: stdout,
  }
}
