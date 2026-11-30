import Link from "next/link"
import { connection } from "next/server"

import { ProjectDialog } from "@/components/project-dialog"
import { StaleBadge, StatusBadge } from "@/components/status-badge"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { daysSince, isStale, progress, projectActivity } from "@/lib/metrics"
import { PROJECT_STATUSES, type ProjectStatus } from "@/lib/types"
import { cn } from "@/lib/utils"
import { readAll } from "@/lib/vault"

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  await connection()
  const { status } = await searchParams
  const { projects, tasks, goals, settings } = await readAll()
  const filter = PROJECT_STATUSES.includes(status as ProjectStatus)
    ? (status as ProjectStatus)
    : null
  const visible = projects
    .filter((p) => !filter || p.status === filter)
    .map((p) => ({ project: p, activity: projectActivity(p, tasks) }))
    .sort((a, b) => b.activity.localeCompare(a.activity))

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Projects</h1>
        <ProjectDialog goals={goals} />
      </div>
      <div className="flex flex-wrap gap-1">
        {[null, ...PROJECT_STATUSES].map((s) => (
          <Link
            key={s ?? "all"}
            href={s ? `/projects?status=${s}` : "/projects"}
            className={cn(
              "rounded-full px-3 py-1 text-sm text-muted-foreground hover:text-foreground",
              filter === s && "bg-muted text-foreground"
            )}
          >
            {s ?? "all"} (
            {s
              ? projects.filter((p) => p.status === s).length
              : projects.length}
            )
          </Link>
        ))}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-40">Tasks</TableHead>
            <TableHead>Next action</TableHead>
            <TableHead className="text-right">Last activity</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map(({ project, activity }) => {
            const prog = progress(project.id, tasks)
            return (
              <TableRow key={project.id}>
                <TableCell>
                  <Link
                    href={`/projects/${project.slug}`}
                    className="font-medium hover:underline"
                  >
                    {project.name}
                  </Link>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <StatusBadge status={project.status} />
                    {isStale(project, tasks, settings) && <StaleBadge />}
                    {project.tags.map((tag) => (
                      <Badge key={tag} variant="outline">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell>
                  {prog.total > 0 ? (
                    <div className="flex items-center gap-2">
                      <Progress value={prog.percent} className="flex-1" />
                      <span className="text-xs text-muted-foreground">
                        {prog.done}/{prog.total}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="max-w-64 truncate text-muted-foreground">
                  {project.nextAction || "—"}
                </TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {daysSince(activity)}d ago
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      {visible.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No projects. Create one or import from disk in{" "}
          <Link href="/settings" className="underline">
            Settings
          </Link>
          .
        </p>
      )}
    </>
  )
}
