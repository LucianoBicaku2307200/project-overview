import { Badge } from "@/components/ui/badge"
import type {
  AnalysisStatus,
  Fit,
  ProjectStatus,
  RepoVerdict,
} from "@/lib/types"

const STATUS_VARIANT = {
  idea: "outline",
  active: "default",
  paused: "secondary",
  shipped: "default",
  maintenance: "secondary",
  killed: "destructive",
} as const

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return <Badge variant={STATUS_VARIANT[status]}>{status}</Badge>
}

export function StaleBadge() {
  return <Badge variant="destructive">stale</Badge>
}

const FIT_VARIANT = {
  fit: "default",
  partial: "secondary",
  no: "outline",
} as const

export function FitBadge({ fit }: { fit: Fit }) {
  return <Badge variant={FIT_VARIANT[fit]}>{fit}</Badge>
}

const ACTION_VARIANT = {
  use: "default",
  study: "secondary",
  ignore: "outline",
} as const

export function ActionBadge({ action }: { action: RepoVerdict["action"] }) {
  return <Badge variant={ACTION_VARIANT[action]}>{action}</Badge>
}

const ANALYSIS_VARIANT = {
  pending: "outline",
  analyzing: "secondary",
  done: "default",
  failed: "destructive",
} as const

export function AnalysisBadge({ status }: { status: AnalysisStatus }) {
  return <Badge variant={ANALYSIS_VARIANT[status]}>{status}</Badge>
}
