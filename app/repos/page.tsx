import Link from "next/link"
import { connection } from "next/server"

import { RepoForm } from "@/components/repo-form"
import { ActionBadge, AnalysisBadge, FitBadge } from "@/components/status-badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { readAll } from "@/lib/vault"

export default async function ReposPage() {
  await connection()
  const { repos, goals, projects } = await readAll()
  const names = new Map([
    ...goals.map((g) => [g.id, g.title] as const),
    ...projects.map((p) => [p.id, p.name] as const),
  ])
  const sorted = [...repos].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  )

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Repos</h1>
        <p className="text-sm text-muted-foreground">
          Paste a public GitHub repo. It gets shallow-cloned into
          github-projects/ and Claude checks it against your goals and projects.
        </p>
      </div>
      <RepoForm />
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Repo</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>Fits</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((repo) => (
            <TableRow key={repo.id}>
              <TableCell>
                <Link
                  href={`/repos/${repo.slug}`}
                  className="font-medium hover:underline"
                >
                  {repo.slug}
                </Link>
              </TableCell>
              <TableCell>
                <AnalysisBadge status={repo.analysisStatus} />
              </TableCell>
              <TableCell>
                {repo.verdict ? (
                  <ActionBadge action={repo.verdict.action} />
                ) : (
                  "—"
                )}
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-2">
                  {repo.verdict?.fits
                    .filter((f) => f.fit !== "no")
                    .map((f) => (
                      <span
                        key={f.targetId}
                        className="flex items-center gap-1 text-xs"
                      >
                        {names.get(f.targetId) ?? "?"} <FitBadge fit={f.fit} />
                      </span>
                    ))}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {repos.length === 0 && (
        <p className="text-sm text-muted-foreground">No repos analysed yet.</p>
      )}
    </>
  )
}
