import Link from "next/link"
import { connection } from "next/server"

import { syncActivity } from "@/app/actions"
import { ConfirmButton } from "@/components/confirm-button"
import { ActionBadge, FitBadge, StaleBadge } from "@/components/status-badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { isStale, progress } from "@/lib/metrics"
import { PROJECT_STATUSES } from "@/lib/types"
import { readAll } from "@/lib/vault"

export default async function DashboardPage() {
  await connection()
  const { projects, tasks, goals, repos, settings } = await readAll()

  const counts = Object.fromEntries(
    PROJECT_STATUSES.map((s) => [
      s,
      projects.filter((p) => p.status === s).length,
    ])
  )
  const stale = projects.filter((p) => isStale(p, tasks, settings))
  const abandonmentRate = projects.length
    ? Math.round(((counts.killed + stale.length) / projects.length) * 100)
    : 0
  // Maintenance projects already shipped; they count toward the ship rate.
  const shippedTotal = counts.shipped + counts.maintenance
  const finished = shippedTotal + counts.killed
  const shipRate = finished ? Math.round((shippedTotal / finished) * 100) : 0
  const active = projects.filter((p) => p.status === "active")
  const killed = projects.filter((p) => p.status === "killed" && p.killReason)
  const names = new Map([
    ...goals.map((g) => [g.id, g.title] as const),
    ...projects.map((p) => [p.id, p.name] as const),
  ])
  const repoHits = repos.flatMap((r) =>
    (r.verdict?.fits ?? [])
      .filter((f) => f.fit === "fit")
      .map((f) => ({ repo: r, fit: f }))
  )

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <ConfirmButton
          variant="outline"
          action={syncActivity}
          confirm="Re-read last git commit dates for all projects?"
        >
          Sync git activity
        </ConfirmButton>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat
          label="Active"
          value={`${counts.active}/${settings.wipLimit}`}
          hint="WIP limit"
        />
        <Stat
          label="Stale"
          value={stale.length}
          hint={`idle ≥ ${settings.staleDays}d`}
        />
        <Stat
          label="Abandonment rate"
          value={`${abandonmentRate}%`}
          hint="(killed + stale) / all"
        />
        <Stat
          label="Ship rate"
          value={`${shipRate}%`}
          hint="shipped + maintenance / (… + killed)"
        />
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        {PROJECT_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/projects?status=${s}`}
            className="rounded-full bg-muted px-3 py-1 hover:underline"
          >
            {s}: {counts[s]}
          </Link>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Active projects</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 text-sm">
            {active.length === 0 && (
              <span className="text-muted-foreground">Nothing active.</span>
            )}
            {active.map((p) => {
              const prog = progress(p.id, tasks)
              return (
                <div key={p.id} className="flex flex-col gap-1">
                  <Link
                    href={`/projects/${p.slug}`}
                    className="flex items-center gap-2 font-medium hover:underline"
                  >
                    {p.name} {isStale(p, tasks, settings) && <StaleBadge />}
                  </Link>
                  <span className="text-muted-foreground">
                    Next: {p.nextAction || "— set one"}
                  </span>
                  {prog.total > 0 && <Progress value={prog.percent} />}
                </div>
              )
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Repos that fit</CardTitle>
            <CardDescription>
              Verdicts marked “fit” for a goal or project
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            {repoHits.length === 0 && (
              <span className="text-muted-foreground">None yet.</span>
            )}
            {repoHits.map(({ repo, fit }) => (
              <div
                key={`${repo.id}-${fit.targetId}`}
                className="flex flex-col gap-1"
              >
                <Link
                  href={`/repos/${repo.slug}`}
                  className="flex items-center gap-2 font-medium hover:underline"
                >
                  {repo.slug} → {names.get(fit.targetId) ?? "?"}{" "}
                  <FitBadge fit={fit.fit} />
                  {repo.verdict && <ActionBadge action={repo.verdict.action} />}
                </Link>
                <span className="text-muted-foreground">{fit.reason}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Why projects die</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            {killed.length === 0 && (
              <span className="text-muted-foreground">No kills recorded.</span>
            )}
            {killed.map((p) => (
              <div key={p.id}>
                <Link
                  href={`/projects/${p.slug}`}
                  className="font-medium hover:underline"
                >
                  {p.name}
                </Link>
                <span className="text-muted-foreground"> — {p.killReason}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Needs a decision</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            {stale.length === 0 ? (
              <span className="text-muted-foreground">Nothing stale.</span>
            ) : (
              <Link href="/review" className="underline">
                {stale.length} stale project{stale.length > 1 && "s"} → review
              </Link>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string
  value: string | number
  hint: string
}) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl">{value}</CardTitle>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </CardHeader>
    </Card>
  )
}
