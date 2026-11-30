import { connection } from "next/server"

import { ScanImport } from "@/components/scan-import"
import { SettingsForm } from "@/components/settings-form"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { VAULT_DIR } from "@/lib/paths"
import { read } from "@/lib/vault"

export default async function SettingsPage() {
  await connection()
  const settings = await read("settings")

  return (
    <>
      <h1 className="text-2xl font-semibold">Settings</h1>
      <Card>
        <CardHeader>
          <CardTitle>Import projects from disk</CardTitle>
          <CardDescription>
            Folders with .git, package.json or node_modules count as projects;
            other folders are treated as groups and searched deeper (up to max
            depth).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ScanImport />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Preferences</CardTitle>
          <CardDescription className="font-mono text-xs">
            Vault: {VAULT_DIR}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SettingsForm settings={settings} />
        </CardContent>
      </Card>
    </>
  )
}
