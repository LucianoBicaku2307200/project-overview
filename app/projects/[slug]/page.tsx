import Link from "next/link"
import { notFound } from "next/navigation"
import { connection } from "next/server"

import { deleteProject } from "@/app/actions"
import { AnalysisPanel } from "@/components/analysis-panel"
import { ConfirmButton } from "@/components/confirm-button"
import { ProjectDialog } from "@/components/project-dialog"
import { ProjectStatusActions } from "@/components/project-status-actions"
import { ProjectTags } from "@/components/project-tags"
import {
  ActionBadge,
  FitBadge,
  StaleBadge,
  StatusBadge,
} from "@/components/status-badge"
import { TaskList } from "@/components/task-list"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { daysSince, isStale, progress, projectActivity } from "@/lib/metrics"
import { readAll } from "@/lib/vault"

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  await connection()
  const { slug } = await params
  const { projects, tasks, goals, repos, jobs, settings } = await readAll()
  const project = projects.find((p) => p.slug === slug)
  if (!project) notFound()

  const ownTasks = tasks.filter((t) => t.projectId === project.id)
  const prog = progress(project.id, tasks)
  const job = jobs
    .filter((j) => j.kind === "project" && j.targetId === project.id)
    .at(-1)
  const relevantRepos = repos.flatMap((r) =>
    (r.verdict?.fits ?? [])
      .filter(
        (f) =>
          f.targetType === "project" &&
          f.targetId === project.id &&
          f.fit !== "no"
      )
      .map((fit) => ({ repo: r, fit }))
  )

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold">{project.name}</h1>
            <StatusBadge status={project.status} />
            {isStale(project, tasks, settings) && <StaleBadge />}
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {project.path || "no local path"}
          </span>
          <span className="text-xs text-muted-foreground">
            Last activity {daysSince(projectActivity(project, tasks))}d ago
          </span>
          <ProjectTags projectId={project.id} tags={project.tags} />
        </div>
        <div className="flex gap-1">
          <ProjectDialog project={project} goals={goals} />
          <ConfirmButton
            action={deleteProject.bind(null, project.id)}
            confirm={`Delete ${project.name} and its tasks?`}
          >
            Delete
          </ConfirmButton>
        </div>
      </div>

      <ProjectStatusActions project={project} />
      {project.status === "killed" && project.killReason && (
        <p className="text-sm text-muted-foreground">
          Killed because: {project.killReason}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Definition of done</CardTitle>
          </CardHeader>
          <CardContent className="text-sm whitespace-pre-wrap">
            {project.doneDefinition || (
              <span className="text-muted-foreground">
                Not set — required to activate.
              </span>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Next action</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {project.nextAction || (
              <span className="text-muted-foreground">
                Not set — required to activate.
              </span>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tasks</CardTitle>
            {prog.total > 0 && (
              <div className="flex items-center gap-2 pt-2">
                <Progress value={prog.percent} className="flex-1" />
                <span className="text-xs text-muted-foreground">
                  {prog.done}/{prog.total}
                </span>
              </div>
            )}
          </CardHeader>
          <CardContent>
            <TaskList projectId={project.id} tasks={ownTasks} />
          </CardContent>
        </Card>
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Goals</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1">
              {project.goalIds.length === 0 && (
                <span className="text-sm text-muted-foreground">
                  No goals linked.
                </span>
              )}
              {goals
                .filter((g) => project.goalIds.includes(g.id))
                .map((g) => (
                  <Badge key={g.id} variant="secondary">
                    {g.title}
                  </Badge>
                ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Relevant repos</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              {relevantRepos.length === 0 && (
                <span className="text-muted-foreground">None yet.</span>
              )}
              {relevantRepos.map(({ repo, fit }) => (
                <div key={repo.id} className="flex flex-col gap-1">
                  <Link
                    href={`/repos/${repo.slug}`}
                    className="flex items-center gap-2 font-medium hover:underline"
                  >
                    {repo.slug} <FitBadge fit={fit.fit} />
                    {repo.verdict && (
                      <ActionBadge action={repo.verdict.action} />
                    )}
                  </Link>
                  <span className="text-muted-foreground">{fit.reason}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>AI analysis</CardTitle>
        </CardHeader>
        <CardContent>
          <AnalysisPanel
            key={project.analysis?.analyzedAt ?? "none"}
            project={project}
            job={job}
          />
        </CardContent>
      </Card>
    </>
  )
}
