"use client"

import { useState } from "react"
import { Loader2Icon } from "lucide-react"

import { acceptSuggestions, analyzeProject } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
import { TokenUsageDialog } from "@/components/token-usage-dialog"
import { useAction } from "@/hooks/use-action"
import type { Job, Project } from "@/lib/types"

export function AnalysisPanel({
  project,
  job,
}: {
  project: Project
  job?: Job
}) {
  const { pending, run } = useAction()
  const analysis = project.analysis
  const [selectedTasks, setSelectedTasks] = useState<string[]>(
    analysis?.suggestedTasks ?? []
  )
  const [takeNextAction, setTakeNextAction] = useState(
    Boolean(analysis?.suggestedNextAction)
  )
  const busy = job?.status === "queued" || job?.status === "running"
  const hasSuggestions = Boolean(
    analysis?.suggestedNextAction || analysis?.suggestedTasks.length
  )

  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="flex items-center gap-3">
        <Button
          disabled={pending || busy || !project.path}
          onClick={() => run(() => analyzeProject(project.id))}
        >
          {busy && <Loader2Icon className="animate-spin" />}
          {busy
            ? job?.status === "running"
              ? "Analysing…"
              : "Queued…"
            : "Analyse with Claude"}
        </Button>
        {!project.path && (
          <span className="text-muted-foreground">
            Set a local path to analyse.
          </span>
        )}
        {job?.status === "failed" && (
          <span className="text-destructive">Last run failed: {job.error}</span>
        )}
      </div>

      {analysis && (
        <>
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">
                Estimated progress toward done
              </span>
              <span className="font-medium">{analysis.progressPercent}%</span>
            </div>
            <Progress value={analysis.progressPercent} />
          </div>
          <p>{analysis.summary}</p>
          {analysis.blockers.length > 0 && (
            <div>
              <span className="text-muted-foreground">Blockers</span>
              <ul className="list-disc pl-5">
                {analysis.blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-muted-foreground">
              Analysed {new Date(analysis.analyzedAt).toLocaleString()} ·
              vault/wiki/projects/{project.slug}.md
            </span>
            {analysis.usage && (
              <TokenUsageDialog usage={analysis.usage} cwd={project.path} />
            )}
          </div>
        </>
      )}

      {analysis && hasSuggestions && (
        <div className="flex flex-col gap-2 rounded-2xl border p-4">
          <span className="font-medium">Suggestions — pick what to keep</span>
          {analysis.suggestedNextAction && (
            <label className="flex items-start gap-2">
              <Checkbox
                checked={takeNextAction}
                onCheckedChange={setTakeNextAction}
                className="mt-0.5"
              />
              <span>
                <span className="text-muted-foreground">Next action: </span>
                {analysis.suggestedNextAction}
              </span>
            </label>
          )}
          {analysis.suggestedTasks.map((task) => (
            <label key={task} className="flex items-start gap-2">
              <Checkbox
                checked={selectedTasks.includes(task)}
                onCheckedChange={(checked) =>
                  setSelectedTasks((s) =>
                    checked ? [...s, task] : s.filter((t) => t !== task)
                  )
                }
                className="mt-0.5"
              />
              {task}
            </label>
          ))}
          <div className="flex gap-2 pt-2">
            <Button
              size="sm"
              disabled={pending}
              onClick={() =>
                run(() =>
                  acceptSuggestions(project.id, {
                    tasks: selectedTasks,
                    nextAction: takeNextAction,
                  })
                )
              }
            >
              Accept selected
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() =>
                run(() =>
                  acceptSuggestions(project.id, {
                    tasks: [],
                    nextAction: false,
                  })
                )
              }
            >
              Dismiss all
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
