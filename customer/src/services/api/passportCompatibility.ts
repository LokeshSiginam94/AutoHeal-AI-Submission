
import type {
  RecoveryIncident,
  RecoveryPassport,
} from "../../types/recovery";

import {
  livePassportSchema,
  type LiveRecoveryPassport,
} from "./passportService";

export function adaptVerifiedPassport(
  payload: LiveRecoveryPassport,
  incident: RecoveryIncident
): RecoveryPassport {

  const passport = livePassportSchema.parse(payload);

  if (
    passport.recoveryId !== incident.id ||
    passport.orderId !== incident.orderId ||
    incident.status !== "recovered"
  ) {
    throw new Error(
      "Recovery Passport identity mismatch."
    );
  }

  const financial = passport.financialIntegrity;
  const checks = passport.verification.checks;

  return {
    id: passport.id,

    incidentId: passport.recoveryId,

    passportNumber: passport.passportNumber,

    workflow: incident.workflow,

    status: "recovered",

    issueSummary:
      "A transaction issue required recovery.",

    resolutionSummary:
      passport.customerSummary,

    actions: [],

    verification: {
      passed: true,

      checks: Object.entries(checks).map(
        ([name, passed]) => ({
          name,
          passed,
          message: "Check passed",
        })
      ),

      verifiedAt:
        passport.verification.verifiedAt,
    },

    recoveryDurationMs:
      passport.recoveryDurationMs,

    paymentVerified:
      checks.paymentVerified,

    duplicateChargePrevented:
      financial.paymentCount === 1 &&
      financial.captureCount === 1 &&
      financial.originalPaymentPreserved &&
      !financial.additionalPaymentCreated,

    orderIntegrityVerified:
      checks.singleOrder &&
      checks.orderConfirmed &&
      checks.paymentOrderLinked &&
      checks.orderItemsVerified &&
      checks.financialConsistency,

    issuedAt: passport.createdAt,
  };
}
