import { existsSync } from "node:fs"
import fs from "node:fs/promises"
import path from "node:path"
import Link from "next/link"
import { notFound } from "next/navigation"
import { connection } from "next/server"

import { deleteClone, deleteRepo, reanalyzeRepo } from "@/app/actions"
import { ConfirmButton } from "@/components/confirm-button"
import { TokenUsageDialog } from "@/components/token-usage-dialog"
import { ActionBadge, AnalysisBadge, FitBadge } from "@/components/status-badge"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CLONES_DIR, WIKI_DIR } from "@/lib/paths"
import { readAll } from "@/lib/vault"

export default async function RepoPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  await connection()
  const { slug } = await params
  const { repos, goals, projects } = await readAll()
  const repo = repos.find((r) => r.slug === slug)
  if (!repo) notFound()

  const wikiFile = path.join(WIKI_DIR, "repos", `${repo.slug}.md`)
  const wiki = existsSync(wikiFile) ? await fs.readFile(wikiFile, "utf8") : null
  const cloned = existsSync(path.join(CLONES_DIR, repo.slug))
  const busy =
    repo.analysisStatus === "pending" || repo.analysisStatus === "analyzing"

  function target(type: "goal" | "project", id: string) {
    if (type === "goal")
      return {
        name: goals.find((g) => g.id === id)?.title ?? "unknown goal",
        href: "/goals",
      }
    const p = projects.find((x) => x.id === id)
    return {
      name: p?.name ?? "unknown project",
      href: p ? `/projects/${p.slug}` : "/projects",
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold">{repo.slug}</h1>
            <AnalysisBadge status={repo.analysisStatus} />
            {repo.verdict && <ActionBadge action={repo.verdict.action} />}
            {repo.usage && (
              <TokenUsageDialog usage={repo.usage} cwd={repo.clonePath} />
            )}
          </div>
          <a
            href={repo.url.replace(/\.git$/, "")}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-muted-foreground hover:underline"
          >
            {repo.url.replace(/\.git$/, "")}
          </a>
          <span className="font-mono text-xs text-muted-foreground">
            {cloned ? `github-projects/${repo.slug}` : "clone deleted"}
          </span>
        </div>
        <div className="flex gap-1">
          {!busy && (
            <ConfirmButton
              variant="outline"
              action={reanalyzeRepo.bind(null, repo.id)}
              confirm="Re-run analysis?"
            >
              Re-analyse
            </ConfirmButton>
          )}
          {cloned && !busy && (
            <ConfirmButton
              variant="outline"
              action={deleteClone.bind(null, repo.id)}
              confirm="Delete the local clone? Verdict is kept."
            >
              Delete clone
            </ConfirmButton>
          )}
          <ConfirmButton
            action={deleteRepo.bind(null, repo.id)}
            confirm="Remove repo and its clone?"
          >
            Remove
          </ConfirmButton>
        </div>
      </div>

      {repo.error && <p className="text-sm text-destructive">{repo.error}</p>}

      {repo.verdict && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Verdict</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <p>{repo.verdict.summary}</p>
              <div className="flex flex-wrap gap-1">
                {repo.verdict.stack.map((s) => (
                  <Badge key={s} variant="outline">
                    {s}
                  </Badge>
                ))}
              </div>
              <p className="text-muted-foreground">
                Quality: {repo.verdict.quality}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Fit</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              {repo.verdict.fits.map((f) => {
                const t = target(f.targetType, f.targetId)
                return (
                  <div
                    key={`${f.targetType}-${f.targetId}`}
                    className="flex flex-col gap-1"
                  >
                    <Link
                      href={t.href}
                      className="flex items-center gap-2 font-medium hover:underline"
                    >
                      <span className="text-xs text-muted-foreground">
                        {f.targetType}
                      </span>{" "}
                      {t.name} <FitBadge fit={f.fit} />
                    </Link>
                    <span className="text-muted-foreground">{f.reason}</span>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {wiki && (
        <Card>
          <CardHeader>
            <CardTitle>Wiki page · vault/wiki/repos/{repo.slug}.md</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="font-mono text-xs whitespace-pre-wrap">{wiki}</pre>
          </CardContent>
        </Card>
      )}
    </>
  )
}
