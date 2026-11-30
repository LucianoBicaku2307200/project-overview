export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const { startQueue } = await import("@/lib/job-queue")
    const { syncGitActivity } = await import("@/lib/git-activity")
    startQueue()
    void syncGitActivity()
    setInterval(() => void syncGitActivity(), 30 * 60_000)
  }
}
