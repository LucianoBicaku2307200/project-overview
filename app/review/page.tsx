import Link from "next/link"
import { connection } from "next/server"

import { ReviewCard } from "@/components/review-card"
import { daysSince, isStale, projectActivity } from "@/lib/metrics"
import { readAll } from "@/lib/vault"

export default async function ReviewPage() {
  await connection()
  const { projects, tasks, settings } = await readAll()
  const stale = projects
    .filter((p) => isStale(p, tasks, settings))
    .map((p) => ({
      project: p,
      idleDays: daysSince(projectActivity(p, tasks)),
    }))
    .sort((a, b) => b.idleDays - a.idleDays)
  const active = projects.filter((p) => p.status === "active")
  const needsSetup = active.filter((p) => !p.doneDefinition || !p.nextAction)

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Review</h1>
        <p className="text-sm text-muted-foreground">
          Active projects idle for {settings.staleDays}+ days. Decide: continue,
          pause, or kill — no silent rot.
        </p>
      </div>
      {active.length > settings.wipLimit && (
        <p className="rounded-2xl border border-destructive/40 p-4 text-sm text-destructive">
          {active.length} active projects — over the WIP limit of{" "}
          {settings.wipLimit}. Pause some.
        </p>
      )}
      {needsSetup.length > 0 && (
        <div className="rounded-2xl border p-4 text-sm">
          <span className="font-medium">
            Active but missing a done definition or next action:
          </span>{" "}
          {needsSetup.map((p, i) => (
            <span key={p.id}>
              {i > 0 && ", "}
              <Link href={`/projects/${p.slug}`} className="underline">
                {p.name}
              </Link>
            </span>
          ))}
        </div>
      )}
      {stale.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nothing stale. Keep going.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {stale.map(({ project, idleDays }) => (
          <ReviewCard key={project.id} project={project} idleDays={idleDays} />
        ))}
      </div>
    </>
  )
}
