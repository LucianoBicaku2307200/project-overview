"use client"

import { toast } from "sonner"

import { saveSettings } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAction } from "@/hooks/use-action"
import type { Settings } from "@/lib/types"

export function SettingsForm({ settings }: { settings: Settings }) {
  const { pending, run } = useAction()

  return (
    <form
      className="flex flex-col gap-4"
      action={(formData) =>
        run(
          () => saveSettings(formData),
          () => toast.success("Settings saved")
        )
      }
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="scanRoots">Scan roots (one per line)</Label>
        <Textarea
          id="scanRoots"
          name="scanRoots"
          defaultValue={settings.scanRoots.join("\n")}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="maxScanDepth">Max scan depth</Label>
          <Input
            id="maxScanDepth"
            name="maxScanDepth"
            type="number"
            min={1}
            defaultValue={settings.maxScanDepth}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="wipLimit">WIP limit (active projects)</Label>
          <Input
            id="wipLimit"
            name="wipLimit"
            type="number"
            min={1}
            defaultValue={settings.wipLimit}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="staleDays">Stale after (days)</Label>
          <Input
            id="staleDays"
            name="staleDays"
            type="number"
            min={1}
            defaultValue={settings.staleDays}
          />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="model">Claude model (empty = CLI default)</Label>
        <Input
          id="model"
          name="model"
          defaultValue={settings.model}
          placeholder="e.g. sonnet, opus"
        />
      </div>
      <div>
        <Button type="submit" disabled={pending}>
          Save settings
        </Button>
      </div>
    </form>
  )
}
