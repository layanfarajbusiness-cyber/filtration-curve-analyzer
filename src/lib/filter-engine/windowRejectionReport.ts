import type {
  CandidateWindow,
  DetectionWarningSeverity,
  RegressionResult,
  WindowRejectionReason,
  WindowRejectionReasonCode,
  WindowRejectionRecord,
  WindowRejectionReport,
  WindowRejectionSummary,
} from "./types";

const ALL_REJECTION_REASON_CODES: WindowRejectionReasonCode[] = [
  "STARTUP_ZONE",
  "TOO_SHORT",
  "TOO_LONG",
  "CURVATURE_TOO_HIGH",
  "REGRESSION_FAILED",
  "NEGATIVE_OR_ZERO_SLOPE",
  "LOW_R2",
  "HIGH_RESIDUALS",
  "RANSAC_DISAGREEMENT",
  "LOW_EXPERT_SCORE",
  "NOT_SELECTED",
  "EARLY_REGION_SUGGESTION",
  "UNKNOWN",
];

function createEmptyReasonCounts(): Record<WindowRejectionReasonCode, number> {
  return ALL_REJECTION_REASON_CODES.reduce(
    (accumulator, code) => {
      accumulator[code] = 0;
      return accumulator;
    },
    {} as Record<WindowRejectionReasonCode, number>
  );
}

function safeNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function formatNumber(value: unknown, digits = 4): string {
  const safeValue = safeNumber(value);

  if (safeValue === undefined) return "—";

  return safeValue.toFixed(digits);
}

export function createWindowRejectionReason(params: {
  code: WindowRejectionReasonCode;
  severity: DetectionWarningSeverity;
  message: string;
  actualValue?: number;
  thresholdValue?: number;
}): WindowRejectionReason {
  return {
    code: params.code,
    severity: params.severity,
    message: params.message,
    actualValue: safeNumber(params.actualValue),
    thresholdValue: safeNumber(params.thresholdValue),
  };
}

export function createStartupZoneReason(): WindowRejectionReason {
  return createWindowRejectionReason({
    code: "STARTUP_ZONE",
    severity: "low",
    message: "The window starts inside the startup/pre-filtration zone.",
  });
}

export function createTooShortReason(params: {
  size: number;
  minSize: number;
}): WindowRejectionReason {
  return createWindowRejectionReason({
    code: "TOO_SHORT",
    severity: "medium",
    message: `The window is too short. Size ${params.size}, minimum required ${params.minSize}.`,
    actualValue: params.size,
    thresholdValue: params.minSize,
  });
}

export function createTooLongReason(params: {
  size: number;
  maxSize: number;
}): WindowRejectionReason {
  return createWindowRejectionReason({
    code: "TOO_LONG",
    severity: "low",
    message: `The window is too long. Size ${params.size}, maximum allowed ${params.maxSize}.`,
    actualValue: params.size,
    thresholdValue: params.maxSize,
  });
}

export function createCurvatureTooHighReason(params: {
  curvedPointRatio: number;
  threshold: number;
}): WindowRejectionReason {
  return createWindowRejectionReason({
    code: "CURVATURE_TOO_HIGH",
    severity: "medium",
    message: `The window has too much curvature. Curved-point ratio ${formatNumber(
      params.curvedPointRatio
    )}, threshold ${formatNumber(params.threshold)}.`,
    actualValue: params.curvedPointRatio,
    thresholdValue: params.threshold,
  });
}

/**
 * Backward-compatible alias.
 * Some files import createCurvatureReason instead of createCurvatureTooHighReason.
 */
export function createCurvatureReason(params: {
  curvedPointRatio: number;
  threshold: number;
}): WindowRejectionReason {
  return createCurvatureTooHighReason(params);
}

export function createRegressionFailedReason(): WindowRejectionReason {
  return createWindowRejectionReason({
    code: "REGRESSION_FAILED",
    severity: "high",
    message: "Linear regression failed for this window.",
  });
}

export function createNegativeSlopeReason(params: {
  slope?: number;
}): WindowRejectionReason {
  return createWindowRejectionReason({
    code: "NEGATIVE_OR_ZERO_SLOPE",
    severity: "high",
    message:
      "The window was rejected because the fitted slope is zero or negative, which is not physically valid for the filtration resistance curve.",
    actualValue: params.slope,
    thresholdValue: 0,
  });
}

export function createLowR2Reason(params: {
  r2?: number;
  threshold: number;
}): WindowRejectionReason {
  return createWindowRejectionReason({
    code: "LOW_R2",
    severity: "high",
    message: `The window R² is below the required threshold. R² ${formatNumber(
      params.r2,
      6
    )}, threshold ${formatNumber(params.threshold, 6)}.`,
    actualValue: params.r2,
    thresholdValue: params.threshold,
  });
}

export function createHighResidualsReason(params: {
  residualRatio?: number;
  threshold?: number;
}): WindowRejectionReason {
  return createWindowRejectionReason({
    code: "HIGH_RESIDUALS",
    severity: "medium",
    message: "The window residuals are too high for reliable regression.",
    actualValue: params.residualRatio,
    thresholdValue: params.threshold,
  });
}

export function createRansacDisagreementReason(): WindowRejectionReason {
  return createWindowRejectionReason({
    code: "RANSAC_DISAGREEMENT",
    severity: "medium",
    message:
      "RANSAC did not sufficiently agree with this window as the robust linear region.",
  });
}

export function createLowExpertScoreReason(params: {
  expertScore?: number;
  selectedExpertScore?: number;
}): WindowRejectionReason {
  return createWindowRejectionReason({
    code: "LOW_EXPERT_SCORE",
    severity: "low",
    message:
      "The candidate passed technical checks but was not selected because another candidate had a stronger expert score.",
    actualValue: params.expertScore,
    thresholdValue: params.selectedExpertScore,
  });
}

export function createNotSelectedReason(): WindowRejectionReason {
  return createWindowRejectionReason({
    code: "NOT_SELECTED",
    severity: "low",
    message:
      "The candidate was returned for review but was not selected as the main linear region.",
  });
}

export function createEarlyRegionSuggestionReason(): WindowRejectionReason {
  return createWindowRejectionReason({
    code: "EARLY_REGION_SUGGESTION",
    severity: "low",
    message:
      "This candidate is shown as a secondary early-region suggestion for engineering review.",
  });
}

export function createUnknownReason(message?: string): WindowRejectionReason {
  return createWindowRejectionReason({
    code: "UNKNOWN",
    severity: "low",
    message: message ?? "The window was not selected for an unspecified reason.",
  });
}

export function createRecordFromCandidate(params: {
  candidate: CandidateWindow;
  status: WindowRejectionRecord["status"];
  reasons: WindowRejectionReason[];
}): WindowRejectionRecord {
  const regression: RegressionResult | undefined = params.candidate.regression;

  return {
    startIndex: params.candidate.startIndex,
    endIndex: params.candidate.endIndex,
    size: params.candidate.size,

    status: params.status,
    reasons: params.reasons,

    regression,

    r2: regression?.r2,
    slope: regression?.slope,
    intercept: regression?.intercept,

    curvedPointRatio: params.candidate.curvedPointRatio,
    expertScore: params.candidate.expertScore,

    passedCurvatureCheck: params.candidate.passedCurvatureCheck,
    passedR2Check: params.candidate.passedR2Check,
    hasPositiveSlope: params.candidate.hasPositiveSlope,
  };
}

/**
 * Backward-compatible helper for older sliding-window code.
 */
export function createWindowRejectionRecord(params: {
  startIndex: number;
  endIndex: number;
  size: number;
  status: WindowRejectionRecord["status"];
  reasons: WindowRejectionReason[];
  regression?: RegressionResult;
  curvedPointRatio?: number;
  expertScore?: number;
  passedCurvatureCheck?: boolean;
  passedR2Check?: boolean;
  hasPositiveSlope?: boolean;
}): WindowRejectionRecord {
  return {
    startIndex: params.startIndex,
    endIndex: params.endIndex,
    size: params.size,

    status: params.status,
    reasons: params.reasons,

    regression: params.regression,

    r2: params.regression?.r2,
    slope: params.regression?.slope,
    intercept: params.regression?.intercept,

    curvedPointRatio: params.curvedPointRatio,
    expertScore: params.expertScore,

    passedCurvatureCheck: params.passedCurvatureCheck,
    passedR2Check: params.passedR2Check,
    hasPositiveSlope: params.hasPositiveSlope,
  };
}

export function buildWindowRejectionReport(
  records: WindowRejectionRecord[]
): WindowRejectionReport {
  const rejectionCountsByReason = createEmptyReasonCounts();

  for (const record of records) {
    for (const reason of record.reasons) {
      rejectionCountsByReason[reason.code] += 1;
    }
  }

  const acceptedWindows = records.filter(
    (record) => record.status === "accepted"
  ).length;

  const rejectedWindows = records.filter(
    (record) => record.status === "rejected"
  ).length;

  const candidateWindows = records.filter(
    (record) => record.status === "candidate"
  ).length;

  const selectedWindows = records.filter(
    (record) => record.status === "selected"
  ).length;

  const topReasons = ALL_REJECTION_REASON_CODES.map((code) => ({
    code,
    count: rejectionCountsByReason[code],
  }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);

  const summary: WindowRejectionSummary = {
    totalWindows: records.length,
    acceptedWindows,
    rejectedWindows,
    candidateWindows,
    selectedWindows,
    rejectionCountsByReason,
    topReasons,
  };

  return {
    records,
    summary,
  };
}

export function mergeWindowRejectionReports(
  reports: Array<WindowRejectionReport | undefined | null>
): WindowRejectionReport {
  const records = reports.flatMap((report) => report?.records ?? []);

  return buildWindowRejectionReport(records);
}