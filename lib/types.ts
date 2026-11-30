export type ProjectStatus =
  "idea" | "active" | "paused" | "shipped" | "maintenance" | "killed"

export const PROJECT_STATUSES: ProjectStatus[] = [
  "idea",
  "active",
  "paused",
  "shipped",
  "maintenance",
  "killed",
]

export const NEEDS_SETUP_TAG = "needs setup"

export type Goal = {
  id: string
  title: string
  description: string
  createdAt: string
}

export type RunUsage = {
  models: string[]
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheCreationTokens: number
  costUsd: number
  durationMs: number
  apiDurationMs: number
  turns: number
  permissionDenials: string[]
  sessionId: string
}

export type ProjectAnalysis = {
  analyzedAt: string
  usage?: RunUsage
  summary: string
  progressPercent: number
  blockers: string[]
  suggestedNextAction: string
  suggestedTasks: string[]
}

export type Project = {
  id: string
  slug: string
  name: string
  path: string
  goalIds: string[]
  tags: string[]
  status: ProjectStatus
  killReason: string
  doneDefinition: string
  nextAction: string
  lastActivity: string
  createdAt: string
  analysis?: ProjectAnalysis
}

export type Task = {
  id: string
  projectId: string
  title: string
  done: boolean
  createdAt: string
  doneAt?: string
}

export type Fit = "fit" | "partial" | "no"

export type RepoFit = {
  targetType: "goal" | "project"
  targetId: string
  fit: Fit
  reason: string
}

export type RepoVerdict = {
  summary: string
  stack: string[]
  quality: string
  action: "use" | "study" | "ignore"
  fits: RepoFit[]
}

export type AnalysisStatus = "pending" | "analyzing" | "done" | "failed"

export type Repo = {
  id: string
  url: string
  slug: string
  clonePath: string
  analysisStatus: AnalysisStatus
  analyzedAt?: string
  verdict?: RepoVerdict
  usage?: RunUsage
  error?: string
  createdAt: string
}

export type JobKind = "repo" | "project"
export type JobStatus = "queued" | "running" | "done" | "failed"

export type Job = {
  id: string
  kind: JobKind
  targetId: string
  status: JobStatus
  createdAt: string
  startedAt?: string
  finishedAt?: string
  error?: string
}

export type Settings = {
  scanRoots: string[]
  maxScanDepth: number
  wipLimit: number
  staleDays: number
  model: string
}

export type VaultData = {
  goals: Goal[]
  projects: Project[]
  tasks: Task[]
  repos: Repo[]
  jobs: Job[]
  settings: Settings
}
