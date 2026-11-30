"use client"

import { Button } from "@/components/ui/button"
import { useAction } from "@/hooks/use-action"
import type { ActionResult } from "@/app/actions"

export function ConfirmButton({
  action,
  confirm,
  children,
  variant = "destructive",
}: {
  action: () => Promise<ActionResult>
  confirm: string
  children: React.ReactNode
  variant?: "destructive" | "outline" | "ghost" | "secondary" | "default"
}) {
  const { pending, run } = useAction()
  return (
    <Button
      size="sm"
      variant={variant}
      disabled={pending}
      onClick={() => {
        if (window.confirm(confirm)) run(action)
      }}
    >
      {children}
    </Button>
  )
}
