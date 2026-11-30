"use client"

import { useState } from "react"
import Link from "next/link"

import { continueProject, setProjectStatus } from "@/app/actions"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAction } from "@/hooks/use-action"
import type { Project } from "@/lib/types"

export function ReviewCard({
  project,
  idleDays,
}: {
  project: Project
  idleDays: number
}) {
  const [mode, setMode] = useState<"continue" | "kill" | null>(null)
  const [value, setValue] = useState("")
  const { pending, run } = useAction()

  function submit() {
    if (mode === "continue") run(() => continueProject(project.id, value))
    if (mode === "kill")
      run(() => setProjectStatus(project.id, "killed", { killReason: value }))
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Link href={`/projects/${project.slug}`} className="hover:underline">
            {project.name}
          </Link>
        </CardTitle>
        <CardDescription>
          Idle {idleDays} days · next action was: {project.nextAction || "—"}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={mode === "continue" ? "default" : "outline"}
            onClick={() => setMode("continue")}
          >
            Continue
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => run(() => setProjectStatus(project.id, "paused"))}
          >
            Pause
          </Button>
          <Button
            size="sm"
            variant={mode === "kill" ? "destructive" : "outline"}
            onClick={() => setMode("kill")}
          >
            Kill
          </Button>
        </div>
        {mode && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
          >
            <Input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={
                mode === "continue"
                  ? "New next action"
                  : "Why are you killing it?"
              }
            />
            <Button
              type="submit"
              disabled={pending || !value.trim()}
              variant={mode === "kill" ? "destructive" : "default"}
            >
              Confirm
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
