"use client"

import { useState } from "react"

import { createProject, updateProject } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAction } from "@/hooks/use-action"
import type { Goal, Project } from "@/lib/types"

export function ProjectDialog({
  project,
  goals,
}: {
  project?: Project
  goals: Goal[]
}) {
  const [open, setOpen] = useState(false)
  const [goalIds, setGoalIds] = useState<string[]>(project?.goalIds ?? [])
  const { pending, run } = useAction()

  function toggleGoal(id: string, checked: boolean) {
    setGoalIds((ids) => (checked ? [...ids, id] : ids.filter((g) => g !== id)))
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant={project ? "outline" : "default"}
            size={project ? "sm" : "default"}
          />
        }
      >
        {project ? "Edit" : "New project"}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{project ? "Edit project" : "New project"}</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          action={(formData) => {
            goalIds.forEach((id) => formData.append("goalIds", id))
            run(
              () =>
                project
                  ? updateProject(project.id, formData)
                  : createProject(formData),
              () => setOpen(false)
            )
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              name="name"
              defaultValue={project?.name}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="path">Local path</Label>
            <Input
              id="path"
              name="path"
              defaultValue={project?.path}
              placeholder="~/Desktop/projects/my-app"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="doneDefinition">Definition of done</Label>
            <Textarea
              id="doneDefinition"
              name="doneDefinition"
              defaultValue={project?.doneDefinition}
              placeholder="Deployed, 1 real user, landing page live"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="nextAction">Next action</Label>
            <Input
              id="nextAction"
              name="nextAction"
              defaultValue={project?.nextAction}
              placeholder="The single next concrete step"
            />
          </div>
          {goals.length > 0 && (
            <div className="flex flex-col gap-2">
              <Label>Goals</Label>
              {goals.map((goal) => (
                <label
                  key={goal.id}
                  className="flex items-center gap-2 text-sm"
                >
                  <Checkbox
                    checked={goalIds.includes(goal.id)}
                    onCheckedChange={(checked) => toggleGoal(goal.id, checked)}
                  />
                  {goal.title}
                </label>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
