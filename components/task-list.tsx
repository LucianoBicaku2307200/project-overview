"use client"

import { useState } from "react"
import { XIcon } from "lucide-react"

import { addTask, deleteTask, toggleTask } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { useAction } from "@/hooks/use-action"
import type { Task } from "@/lib/types"
import { cn } from "@/lib/utils"

export function TaskList({
  projectId,
  tasks,
}: {
  projectId: string
  tasks: Task[]
}) {
  const [title, setTitle] = useState("")
  const { pending, run } = useAction()
  const sorted = [...tasks].sort(
    (a, b) =>
      Number(a.done) - Number(b.done) || a.createdAt.localeCompare(b.createdAt)
  )

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          run(
            () => addTask(projectId, title),
            () => setTitle("")
          )
        }}
      >
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task"
        />
        <Button type="submit" disabled={pending || !title.trim()}>
          Add
        </Button>
      </form>
      <ul className="flex flex-col gap-1">
        {sorted.map((task) => (
          <li
            key={task.id}
            className="group flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-muted/50"
          >
            <Checkbox
              checked={task.done}
              onCheckedChange={(checked) =>
                run(() => toggleTask(task.id, checked))
              }
            />
            <span
              className={cn(
                "flex-1 text-sm",
                task.done && "text-muted-foreground line-through"
              )}
            >
              {task.title}
            </span>
            <Button
              size="icon-xs"
              variant="ghost"
              className="opacity-0 group-hover:opacity-100"
              onClick={() => run(() => deleteTask(task.id))}
            >
              <XIcon />
              <span className="sr-only">Delete task</span>
            </Button>
          </li>
        ))}
        {tasks.length === 0 && (
          <li className="text-sm text-muted-foreground">No tasks yet.</li>
        )}
      </ul>
    </div>
  )
}
