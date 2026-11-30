import Link from "next/link"
import { connection } from "next/server"

import { deleteGoal } from "@/app/actions"
import { ConfirmButton } from "@/components/confirm-button"
import { GoalDialog } from "@/components/goal-dialog"
import { FitBadge, StatusBadge } from "@/components/status-badge"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { readAll } from "@/lib/vault"

export default async function GoalsPage() {
  await connection()
  const { goals, projects, repos } = await readAll()

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Goals</h1>
        <GoalDialog />
      </div>
      {goals.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No goals yet. Goals are what projects and repos get measured against.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {goals.map((goal) => {
          const linked = projects.filter((p) => p.goalIds.includes(goal.id))
          const fittingRepos = repos.flatMap((r) =>
            (r.verdict?.fits ?? [])
              .filter(
                (f) =>
                  f.targetType === "goal" &&
                  f.targetId === goal.id &&
                  f.fit !== "no"
              )
              .map((f) => ({ repo: r, fit: f }))
          )
          return (
            <Card key={goal.id}>
              <CardHeader>
                <CardTitle>{goal.title}</CardTitle>
                {goal.description && (
                  <CardDescription>{goal.description}</CardDescription>
                )}
                <CardAction className="flex gap-1">
                  <GoalDialog goal={goal} />
                  <ConfirmButton
                    action={deleteGoal.bind(null, goal.id)}
                    confirm={`Delete goal "${goal.title}"?`}
                  >
                    Delete
                  </ConfirmButton>
                </CardAction>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                <div className="flex flex-col gap-1">
                  <span className="text-muted-foreground">Projects</span>
                  {linked.length === 0 && (
                    <span className="text-muted-foreground">—</span>
                  )}
                  {linked.map((p) => (
                    <Link
                      key={p.id}
                      href={`/projects/${p.slug}`}
                      className="flex items-center gap-2 hover:underline"
                    >
                      {p.name} <StatusBadge status={p.status} />
                    </Link>
                  ))}
                </div>
                {fittingRepos.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="text-muted-foreground">
                      Relevant repos
                    </span>
                    {fittingRepos.map(({ repo, fit }) => (
                      <Link
                        key={repo.id}
                        href={`/repos/${repo.slug}`}
                        className="flex items-center gap-2 hover:underline"
                      >
                        {repo.slug} <FitBadge fit={fit.fit} />
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </>
  )
}
