"use client"

import { CopyIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import type { RunUsage } from "@/lib/types"

const nf = new Intl.NumberFormat("en-US")

function seconds(ms: number) {
  return `${(ms / 1000).toFixed(1)}s`
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-mono">{value}</span>
    </div>
  )
}

function resumeCommand(cwd: string, sessionId: string) {
  return `cd ${JSON.stringify(cwd)} && claude --resume ${sessionId}`
}

export function TokenUsageDialog({
  usage,
  cwd,
}: {
  usage: RunUsage
  cwd: string
}) {
  async function copyResume() {
    await navigator.clipboard.writeText(resumeCommand(cwd, usage.sessionId))
    toast.success("Resume command copied")
  }

  const total =
    usage.inputTokens +
    usage.outputTokens +
    usage.cacheReadTokens +
    usage.cacheCreationTokens
  const cacheHit = total
    ? Math.round(
        (usage.cacheReadTokens /
          (usage.inputTokens +
            usage.cacheReadTokens +
            usage.cacheCreationTokens || 1)) *
          100
      )
    : 0

  return (
    <Dialog>
      <DialogTrigger render={<Button size="xs" variant="outline" />}>
        Token usage
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Token usage</DialogTitle>
          <DialogDescription>What this Claude run consumed.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 text-sm">
          <Row label="Total tokens" value={nf.format(total)} />
          <Row label="Input" value={nf.format(usage.inputTokens)} />
          <Row label="Output" value={nf.format(usage.outputTokens)} />
          <Row label="Cache read" value={nf.format(usage.cacheReadTokens)} />
          <Row
            label="Cache write"
            value={nf.format(usage.cacheCreationTokens)}
          />
          <Row label="Cache hit rate" value={`${cacheHit}%`} />
          <Separator />
          <Row
            label="Cost (API list price)"
            value={`$${usage.costUsd.toFixed(4)}`}
          />
          <Row label="Model" value={usage.models.join(", ") || "—"} />
          <Row label="Turns" value={usage.turns} />
          <Row label="Wall time" value={seconds(usage.durationMs)} />
          <Row label="API time" value={seconds(usage.apiDurationMs)} />
          <Row
            label="Blocked tool calls"
            value={
              usage.permissionDenials.length
                ? usage.permissionDenials.join(", ")
                : "none"
            }
          />
          <Separator />
          <Row
            label="Session"
            value={
              usage.sessionId ? (
                <button
                  type="button"
                  onClick={copyResume}
                  title={resumeCommand(cwd, usage.sessionId)}
                  className="inline-flex items-center gap-1 text-xs hover:underline"
                >
                  {usage.sessionId}
                  <CopyIcon className="size-3" />
                </button>
              ) : (
                "—"
              )
            }
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
