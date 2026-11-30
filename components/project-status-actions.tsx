"use client"

import { useState } from "react"
import { toast } from "sonner"

import { setProjectStatus, type ActionResult } from "@/app/actions"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { useAction } from "@/hooks/use-action"
import { PROJECT_STATUSES, type Project, type ProjectStatus } from "@/lib/types"

type WipConflict = { id: string; name: string }[]

const ACTION_LABEL: Record<ProjectStatus, string> = {
  idea: "Back to idea",
  active: "Activate",
  paused: "Pause",
  shipped: "Ship",
  maintenance: "Maintain",
  killed: "Kill",
}

export function ProjectStatusActions({ project }: { project: Project }) {
  const { pending, run } = useAction()
  const [killOpen, setKillOpen] = useState(false)
  const [killReason, setKillReason] = useState("")
  const [wipConflict, setWipConflict] = useState<WipConflict | null>(null)

  function change(status: ProjectStatus) {
    if (status === project.status) return
    if (status === "killed") return setKillOpen(true)
    run(async (): Promise<ActionResult> => {
      const result = await setProjectStatus(project.id, status)
      if (!result.ok && result.code === "WIP_LIMIT") {
        setWipConflict(result.activeProjects ?? [])
        return { ok: true }
      }
      return result
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      <Select
        value={project.status}
        onValueChange={(value) => value && change(value as ProjectStatus)}
        disabled={pending}
      >
        <SelectTrigger size="sm" className="mr-2 min-w-36" aria-label="Status">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PROJECT_STATUSES.map((s) => (
            <SelectItem key={s} value={s}>
              {s}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {PROJECT_STATUSES.filter((s) => s !== project.status).map((s) => (
        <Button
          key={s}
          size="sm"
          variant={s === "killed" ? "destructive" : "outline"}
          disabled={pending}
          onClick={() => change(s)}
        >
          {ACTION_LABEL[s]}
        </Button>
      ))}

      <Dialog open={killOpen} onOpenChange={setKillOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Kill {project.name}?</DialogTitle>
            <DialogDescription>
              Killing on purpose beats letting it rot. Why are you stopping?
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={killReason}
            onChange={(e) => setKillReason(e.target.value)}
            placeholder="Lost interest / scope too big / someone built it better / ..."
          />
          <DialogFooter>
            <Button
              variant="destructive"
              disabled={pending || !killReason.trim()}
              onClick={() =>
                run(
                  () => setProjectStatus(project.id, "killed", { killReason }),
                  () => {
                    setKillOpen(false)
                    toast.success("Project killed")
                  }
                )
              }
            >
              Kill project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={wipConflict !== null}
        onOpenChange={(open) => !open && setWipConflict(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>WIP limit reached</DialogTitle>
            <DialogDescription>
              Too many active projects. Pause one to activate {project.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            {wipConflict?.map((p) => (
              <Button
                key={p.id}
                variant="outline"
                disabled={pending}
                onClick={() =>
                  run(
                    () =>
                      setProjectStatus(project.id, "active", {
                        pauseProjectId: p.id,
                      }),
                    () => setWipConflict(null)
                  )
                }
              >
                Pause {p.name}
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
