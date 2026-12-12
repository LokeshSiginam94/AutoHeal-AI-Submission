export type RecoveryStatus =
  | "detected"
  | "diagnosing"
  | "planning"
  | "awaiting_approval"
  | "healing"
  | "verifying"
  | "recovered"
  | "failed"
  | "escalated"
  | "rolled_back";

export type WorkflowType =
  | "cart"
  | "checkout"
  | "payment"
  | "inventory"
  | "order"
  | "notification"
  | "authentication"
  | "shipping";

export type IncidentSeverity =
  | "low"
  | "medium"
  | "high"
  | "critical";

export type RecoveryActionStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "skipped"
  | "rolled_back";

export type RecoveryStage =
  | "detection"
  | "evidence_collection"
  | "diagnosis"
  | "planning"
  | "simulation"
  | "guardian"
  | "execution"
  | "verification"
  | "completed"
  | "escalation";

export interface RecoveryTimelineEvent {
  stage?: RecoveryStage;
  id: string;
  status: RecoveryStatus;
  title: string;
  description: string;
  timestamp: string;
}

export interface RecoveryAction {
  id: string;
  name: string;
  description: string;
  status: RecoveryActionStatus;

  startedAt: string | null;
  completedAt: string | null;
}

export interface RecoveryVerification {
  passed: boolean;
  checks: {
    name: string;
    passed: boolean;
    message: string;
  }[];
  verifiedAt: string;
}

export interface RecoveryIncident {
  stage?: RecoveryStage;
  id: string;
  incidentNumber: string;

  workflow: WorkflowType;
  severity: IncidentSeverity;
  status: RecoveryStatus;

  orderId: string | null;
  cartId: string | null;

  title: string;
  customerMessage: string;

  progress: number;
  customerActionRequired: boolean;

  timeline: RecoveryTimelineEvent[];

  detectedAt: string;
  resolvedAt: string | null;
  updatedAt: string;
}

export interface RecoveryPassport {
  id: string;
  incidentId: string;
  passportNumber: string;

  workflow: WorkflowType;
  status: RecoveryStatus;

  issueSummary: string;
  resolutionSummary: string;

  actions: RecoveryAction[];
  verification: RecoveryVerification | null;

  recoveryDurationMs: number | null;

  paymentVerified: boolean | null;
  duplicateChargePrevented: boolean | null;
  orderIntegrityVerified: boolean | null;

  issuedAt: string;
}

export interface RecoveryEvent {
  id: string;
  incidentId: string;
  status: RecoveryStatus;
  progress: number;
  message: string;
  timestamp: string;
}

export interface RecoveryResponse {
  success: boolean;
  incident: RecoveryIncident | null;
  passport: RecoveryPassport | null;
  message: string;
}

export interface RecoveryListResponse {
  incidents: RecoveryIncident[];
  total: number;
  page: number;
  limit: number;
  hasNextPage: boolean;
}

export interface RecoveryState {
  activeIncidents: RecoveryIncident[];
  completedIncidents: RecoveryIncident[];
  passports: RecoveryPassport[];

  isLoading: boolean;
  isConnected: boolean;

  error: string | null;
  lastUpdatedAt: string | null;
}

export const TERMINAL_RECOVERY_STATUSES:
  readonly RecoveryStatus[] = [
    "recovered",
    "failed",
    "escalated",
    "rolled_back",
  ];

export function isRecoveryTerminal(
  status: RecoveryStatus
): boolean {
  return TERMINAL_RECOVERY_STATUSES.includes(status);
}