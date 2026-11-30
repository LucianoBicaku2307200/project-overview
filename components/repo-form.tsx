"use client"

import { useState } from "react"
import { toast } from "sonner"

import { addRepo } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAction } from "@/hooks/use-action"

export function RepoForm() {
  const [url, setUrl] = useState("")
  const { pending, run } = useAction()

  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () => addRepo(url),
          () => {
            setUrl("")
            toast.success("Queued — cloning and analysing")
          }
        )
      }}
    >
      <Input
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://github.com/owner/repo"
      />
      <Button type="submit" disabled={pending || !url.trim()}>
        Analyse
      </Button>
    </form>
  )
}
