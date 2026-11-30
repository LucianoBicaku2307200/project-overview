"use client"

import { useTransition } from "react"
import { toast } from "sonner"

import type { ActionResult } from "@/app/actions"

export function useAction() {
  const [pending, startTransition] = useTransition()

  function run(action: () => Promise<ActionResult>, onSuccess?: () => void) {
    startTransition(async () => {
      const result = await action()
      if (result.ok) onSuccess?.()
      else toast.error(result.error)
    })
  }

  return { pending, run }
}
