"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"

import { importProjects, scanForProjects } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { useAction } from "@/hooks/use-action"
import type { ScannedProject } from "@/lib/scan"

export function ScanImport() {
  const [found, setFound] = useState<ScannedProject[] | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [scanning, startScan] = useTransition()
  const { pending, run } = useAction()

  function scan() {
    startScan(async () => {
      const result = await scanForProjects()
      setFound(result)
      setSelected(new Set(result.map((p) => p.path)))
    })
  }

  function toggle(path: string, checked: boolean) {
    setSelected((s) => {
      const next = new Set(s)
      if (checked) next.add(path)
      else next.delete(path)
      return next
    })
  }

  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex gap-2">
        <Button variant="outline" onClick={scan} disabled={scanning}>
          {scanning ? "Scanning…" : "Scan for projects"}
        </Button>
        {found && found.length > 0 && (
          <Button
            disabled={pending || selected.size === 0}
            onClick={() =>
              run(
                () => importProjects(found.filter((p) => selected.has(p.path))),
                () => {
                  toast.success(`Imported ${selected.size} projects`)
                  setFound(null)
                }
              )
            }
          >
            Import {selected.size}
          </Button>
        )}
      </div>
      {found?.length === 0 && (
        <p className="text-muted-foreground">No new projects found.</p>
      )}
      {found && found.length > 0 && (
        <ul className="flex max-h-96 flex-col gap-1 overflow-y-auto rounded-2xl border p-3">
          {found.map((p) => (
            <li key={p.path}>
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={selected.has(p.path)}
                  onCheckedChange={(checked) => toggle(p.path, checked)}
                />
                <span className="font-medium">{p.name}</span>
                <span className="truncate font-mono text-xs text-muted-foreground">
                  {p.path}
                </span>
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                  {new Date(p.lastActivity).toLocaleDateString()}
                  {!p.hasGit && " · no git"}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
