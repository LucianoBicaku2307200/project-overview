"use client"

import { useState } from "react"
import { XIcon } from "lucide-react"

import { setProjectTags } from "@/app/actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAction } from "@/hooks/use-action"
import { NEEDS_SETUP_TAG } from "@/lib/types"

export function ProjectTags({
  projectId,
  tags,
}: {
  projectId: string
  tags: string[]
}) {
  const [draft, setDraft] = useState("")
  const { pending, run } = useAction()

  function save(next: string[]) {
    run(() => setProjectTags(projectId, next))
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      {tags.map((tag) => (
        <Badge key={tag} variant="outline" className="gap-1 pr-1">
          {tag}
          <button
            type="button"
            disabled={pending}
            onClick={() => save(tags.filter((t) => t !== tag))}
            className="rounded-full hover:text-foreground"
          >
            <XIcon className="size-3" />
            <span className="sr-only">Remove {tag}</span>
          </button>
        </Badge>
      ))}
      <form
        className="flex items-center gap-1"
        onSubmit={(e) => {
          e.preventDefault()
          if (!draft.trim()) return
          run(
            () => setProjectTags(projectId, [...tags, draft]),
            () => setDraft("")
          )
        }}
      >
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add tag"
          className="h-7 w-28 text-xs"
        />
        {!tags.includes(NEEDS_SETUP_TAG) && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={pending}
            onClick={() => save([...tags, NEEDS_SETUP_TAG])}
          >
            + {NEEDS_SETUP_TAG}
          </Button>
        )}
      </form>
    </div>
  )
}
