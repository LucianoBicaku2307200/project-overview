import { read } from "@/lib/vault"

export async function GET() {
  const jobs = await read("jobs")
  const active = jobs.filter(
    (j) => j.status === "queued" || j.status === "running"
  )
  const lastFinished = jobs
    .map((j) => j.finishedAt ?? "")
    .sort()
    .at(-1)
  return Response.json({ active, lastFinished: lastFinished ?? null })
}
