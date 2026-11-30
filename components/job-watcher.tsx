"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2Icon } from "lucide-react"

import type { Job } from "@/lib/types"

type JobsResponse = { active: Job[]; lastFinished: string | null }

export function JobWatcher() {
  const router = useRouter()
  const [active, setActive] = useState<Job[]>([])
  const lastFinished = useRef<string | null | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    async function poll() {
      const res = await fetch("/api/jobs", { cache: "no-store" })
      if (!res.ok || cancelled) return
      const data = (await res.json()) as JobsResponse
      setActive(data.active)
      if (
        lastFinished.current !== undefined &&
        data.lastFinished !== lastFinished.current
      ) {
        router.refresh()
      }
      lastFinished.current = data.lastFinished
    }
    void poll()
    const id = setInterval(poll, 3000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [router])

  if (active.length === 0) return null
  const running = active.find((j) => j.status === "running")
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <Loader2Icon className="size-3.5 animate-spin" />
      {running ? `Analysing ${running.kind}` : "Queued"}
      {active.length > 1 && ` (+${active.length - 1} queued)`}
    </div>
  )
}
