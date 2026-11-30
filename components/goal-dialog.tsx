"use client"

import { useState } from "react"

import { createGoal, updateGoal } from "@/app/actions"
import { Button } from "@/components/ui/button"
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
import type { Goal } from "@/lib/types"

export function GoalDialog({ goal }: { goal?: Goal }) {
  const [open, setOpen] = useState(false)
  const { pending, run } = useAction()

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant={goal ? "ghost" : "default"}
            size={goal ? "sm" : "default"}
          />
        }
      >
        {goal ? "Edit" : "New goal"}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{goal ? "Edit goal" : "New goal"}</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          action={(formData) =>
            run(
              () =>
                goal ? updateGoal(goal.id, formData) : createGoal(formData),
              () => setOpen(false)
            )
          }
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              name="title"
              defaultValue={goal?.title}
              placeholder="Earn $500 MRR"
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              name="description"
              defaultValue={goal?.description}
              placeholder="Why it matters, what success looks like"
            />
          </div>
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
