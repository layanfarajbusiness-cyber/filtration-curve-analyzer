import type {
  CandidateWindow,
  DetectionWarning,
  LinearRegionResult,
} from "./types";
import type { DataQualityReport } from "./dataQuality";

export type IndustrialDecisionStatus =
  | "confirmed"
  | "review_required"
  | "rejected";

export type IndustrialDecisionReasonCode =
  | "HIGH_CONFIDENCE_REGION"
  | "ACCEPTABLE_REGION_WITH_WARNINGS"
  | "LOW_DATA_QUALITY"
  | "CRITICAL_DATA_QUALITY"
  | "LOW_RELIABILITY_SCORE"
  | "LOW_R2"
  | "SHORT_REGION"
  | "MULTIPLE_REGIONS"
  | "HIGH_RESIDUALS"
  | "BEST_CANDIDATE_AVAILABLE"
  | "NO_VALID_REGION"
  | "RANSAC_CONFIRMED"
  | "RANSAC_REVIEW_REQUIRED"
  | "RANSAC_FAILED"
  | "ADAPTIVE_THRESHOLD_STRICT"
  | "ADAPTIVE_THRESHOLD_REVIEW_REQUIRED"
  | "ADAPTIVE_THRESHOLD_BLOCKED"
  | "ENGINE_FAILURE";

export type IndustrialDecisionReason = {
  code: IndustrialDecisionReasonCode;
  severity: "info" | "low" | "medium" | "high" | "critical";
  message: string;
};

export type IndustrialDecision = {
  status: IndustrialDecisionStatus;

  /**
   * 0–100 business/engineering confidence.
   * This is not the same as R².
   */
  confidence: number;

  /**
   * Whether the result can be used automatically.
   */
  automaticUseAllowed: boolean;

  /**
   * Whether an engineer should review the result before accepting it.
   */
  engineerReviewRequired: boolean;

  /**
   * Short headline for UI/report.
   */
  headline: string;

  /**
   * Clear explanation for UI/report.
   */
  explanation: string;

  reasons: IndustrialDecisionReason[];

  selectedRegion?: {
    startIndex: number;
    endIndex: number;
    pointsUsed: number;
    r2: number;
    slope: number;
    intercept: number;
    reliabilityScore: number;
  };

  bestCandidate?: {
    startIndex: number;
    endIndex: number;
    pointsUsed: number;
    r2: number;
    slope: number;
    intercept: number;
  };
};

export type IndustrialDecisionConfig = {
  minConfirmedReliabilityScore: number;
  minReviewReliabilityScore: number;

  minConfirmedR2: number;
  minReviewR2: number;

  minConfirmedDataQualityScore: number;
  minReviewDataQualityScore: number;

  minRegionPointRatio: number;

  /**
   * RANSAC agreement is not mandatory for every old dataset,
   * but when RANSAC is available and disagrees, automatic confirmation
   * should be blocked.
   */
  requireRansacAgreementForConfirmation: boolean;

  minConfirmedRansacAgreementScore: number;
  minReviewRansacAgreementScore: number;
};

export const DEFAULT_INDUSTRIAL_DECISION_CONFIG: IndustrialDecisionConfig = {
  minConfirmedReliabilityScore: 85,
  minReviewReliabilityScore: 60,

  minConfirmedR2: 0.995,
  minReviewR2: 0.98,

  minConfirmedDataQualityScore: 75,
  minReviewDataQualityScore: 45,

  /**
   * If selected region is less than 15% of total usable data,
   * require review.
   */
  minRegionPointRatio: 0.15,

  requireRansacAgreementForConfirmation: true,
  minConfirmedRansacAgreementScore: 70,
  minReviewRansacAgreementScore: 45,
};

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function hasWarningCode(
  warnings: DetectionWarning[],
  code: DetectionWarning["code"]
): boolean {
  return warnings.some((warning) => warning.code === code);
}

function getCandidateSummary(candidate: CandidateWindow) {
  return {
    startIndex: candidate.startIndex,
    endIndex: candidate.endIndex,
    pointsUsed: candidate.size,
    r2: candidate.regression.r2,
    slope: candidate.regression.slope,
    intercept: candidate.regression.intercept,
  };
}

function getR2Score(r2: number | undefined): number {
  if (typeof r2 !== "number" || !Number.isFinite(r2)) {
    return 40;
  }

  return clampScore(r2 * 100);
}

function getRansacAgreementScore(result: LinearRegionResult): number | null {
  if (!result.ransac) {
    return null;
  }

  if (typeof result.ransac.agreementScore !== "number") {
    return null;
  }

  return clampScore(result.ransac.agreementScore);
}

function ransacBlocksConfirmation(params: {
  result: LinearRegionResult;
  config: IndustrialDecisionConfig;
}): boolean {
  if (!params.config.requireRansacAgreementForConfirmation) {
    return false;
  }

  if (!params.result.ransac) {
    return false;
  }

  if (!params.result.ransac.success) {
    return true;
  }

  if (params.result.ransac.agreesWithSelectedRegion !== true) {
    return true;
  }

  const agreementScore = getRansacAgreementScore(params.result);

  if (agreementScore === null) {
    return true;
  }

  return agreementScore < params.config.minConfirmedRansacAgreementScore;
}

function ransacAllowsReview(params: {
  result: LinearRegionResult;
  config: IndustrialDecisionConfig;
}): boolean {
  if (!params.result.ransac) {
    return true;
  }

  const agreementScore = getRansacAgreementScore(params.result);

  if (agreementScore === null) {
    return false;
  }

  return agreementScore >= params.config.minReviewRansacAgreementScore;
}

function adaptiveThresholdBlocksConfirmation(result: LinearRegionResult): boolean {
  const adaptiveThreshold = result.adaptiveThreshold;

  if (!adaptiveThreshold) {
    return false;
  }

  return (
    adaptiveThreshold.automaticDetectionBlocked ||
    adaptiveThreshold.engineerReviewRequired ||
    adaptiveThreshold.thresholdWasRelaxed ||
    adaptiveThreshold.mode === "review_only" ||
    adaptiveThreshold.mode === "blocked"
  );
}

function adaptiveThresholdAllowsReview(result: LinearRegionResult): boolean {
  const adaptiveThreshold = result.adaptiveThreshold;

  if (!adaptiveThreshold) {
    return true;
  }

  return !adaptiveThreshold.automaticDetectionBlocked;
}

function addAdaptiveThresholdReasons(params: {
  result: LinearRegionResult;
  reasons: IndustrialDecisionReason[];
}) {
  const adaptiveThreshold = params.result.adaptiveThreshold;

  if (!adaptiveThreshold) {
    return;
  }

  if (adaptiveThreshold.automaticDetectionBlocked) {
    params.reasons.push({
      code: "ADAPTIVE_THRESHOLD_BLOCKED",
      severity: "critical",
      message:
        "Adaptive thresholding blocked automatic use because the dataset was classified as too noisy or too weak for automatic acceptance.",
    });
    return;
  }

  if (
    adaptiveThreshold.engineerReviewRequired ||
    adaptiveThreshold.thresholdWasRelaxed ||
    adaptiveThreshold.mode === "review_only"
  ) {
    params.reasons.push({
      code: "ADAPTIVE_THRESHOLD_REVIEW_REQUIRED",
      severity: "medium",
      message:
        "Adaptive thresholding allowed detection to continue, but the threshold or noise level requires engineering review before acceptance.",
    });
    return;
  }

  params.reasons.push({
    code: "ADAPTIVE_THRESHOLD_STRICT",
    severity: "info",
    message:
      "Adaptive thresholding kept the strict threshold and did not require review by itself.",
  });
}

function addRansacReasons(params: {
  result: LinearRegionResult;
  config: IndustrialDecisionConfig;
  reasons: IndustrialDecisionReason[];
}) {
  const ransac = params.result.ransac;

  if (!ransac) {
    return;
  }

  if (!ransac.success) {
    params.reasons.push({
      code: "RANSAC_FAILED",
      severity: "medium",
      message:
        "RANSAC did not confirm an independent robust line. Automatic confirmation should be treated carefully.",
    });
    return;
  }

  if (
    ransac.agreesWithSelectedRegion === true &&
    (ransac.agreementScore ?? 0) >=
      params.config.minConfirmedRansacAgreementScore
  ) {
    params.reasons.push({
      code: "RANSAC_CONFIRMED",
      severity: "info",
      message:
        "RANSAC independently supports the selected physical linear region.",
    });
    return;
  }

  params.reasons.push({
    code: "RANSAC_REVIEW_REQUIRED",
    severity: "medium",
    message:
      "RANSAC does not fully agree with the selected physical region. Engineering review is recommended before accepting the result.",
  });
}

function calculateConfirmedConfidence(params: {
  reliabilityScore: number;
  r2: number;
  dataQualityScore: number;
  warningCount: number;
  ransacAgreementScore: number | null;
  adaptiveConfidenceModifier: number;
}): number {
  const r2Score = getR2Score(params.r2);
  const warningPenalty = Math.min(15, params.warningCount * 3);

  const baseScore =
    0.35 * params.reliabilityScore +
    0.25 * r2Score +
    0.25 * params.dataQualityScore +
    0.15 * (params.ransacAgreementScore ?? 70);

  return clampScore(
    baseScore -
      warningPenalty +
      params.adaptiveConfidenceModifier
  );
}

function calculateReviewConfidence(params: {
  reliabilityScore?: number;
  r2?: number;
  dataQualityScore: number;
  warningCount: number;
  ransacAgreementScore: number | null;
  adaptiveConfidenceModifier: number;
}): number {
  const reliabilityScore = params.reliabilityScore ?? 40;
  const r2Score = getR2Score(params.r2);
  const warningPenalty = Math.min(20, params.warningCount * 4);

  const baseScore =
    0.3 * reliabilityScore +
    0.25 * r2Score +
    0.3 * params.dataQualityScore +
    0.15 * (params.ransacAgreementScore ?? 50);

  return clampScore(
    baseScore -
      warningPenalty +
      params.adaptiveConfidenceModifier
  );
}

function buildRejectedDecision(params: {
  headline: string;
  explanation: string;
  reasons: IndustrialDecisionReason[];
  bestCandidate?: CandidateWindow;
  dataQualityScore: number;
  ransacAgreementScore: number | null;
  adaptiveConfidenceModifier: number;
}): IndustrialDecision {
  const ransacScore = params.ransacAgreementScore ?? 0;

  return {
    status: "rejected",
    confidence: clampScore(
      0.35 * params.dataQualityScore +
        0.15 * ransacScore +
        params.adaptiveConfidenceModifier
    ),
    automaticUseAllowed: false,
    engineerReviewRequired: true,
    headline: params.headline,
    explanation: params.explanation,
    reasons: params.reasons,
    bestCandidate: params.bestCandidate
      ? getCandidateSummary(params.bestCandidate)
      : undefined,
  };
}

function getAdaptiveConfidenceModifier(result: LinearRegionResult): number {
  return result.adaptiveThreshold?.confidenceModifier ?? 0;
}

/**
 * Converts a detection result + data-quality report into an industrial decision.
 *
 * Industrial rule:
 * - Do not treat every successful regression as automatically acceptable.
 * - Do not treat every failure as useless.
 * - Use confirmed / review_required / rejected.
 * - If RANSAC exists and disagrees with the selected region, block automatic confirmation.
 * - If adaptive threshold relaxed the R² threshold, block automatic confirmation and require review.
 */
export function makeIndustrialDecision(params: {
  detectionResult: LinearRegionResult;
  dataQuality: DataQualityReport;
  totalUsablePoints?: number;
  config?: Partial<IndustrialDecisionConfig>;
}): IndustrialDecision {
  const config: IndustrialDecisionConfig = {
    ...DEFAULT_INDUSTRIAL_DECISION_CONFIG,
    ...params.config,
  };

  const result = params.detectionResult;
  const dataQuality = params.dataQuality;
  const ransacAgreementScore = getRansacAgreementScore(result);
  const adaptiveConfidenceModifier = getAdaptiveConfidenceModifier(result);

  const reasons: IndustrialDecisionReason[] = [];

  const hasCriticalQualityIssue = dataQuality.issues.some(
    (issue) => issue.severity === "critical"
  );

  const hasHighQualityIssue = dataQuality.issues.some(
    (issue) => issue.severity === "high"
  );

  if (hasCriticalQualityIssue) {
    reasons.push({
      code: "CRITICAL_DATA_QUALITY",
      severity: "critical",
      message:
        "Critical data-quality issues were detected. Automatic acceptance is blocked.",
    });
  } else if (
    hasHighQualityIssue ||
    dataQuality.score < config.minConfirmedDataQualityScore
  ) {
    reasons.push({
      code: "LOW_DATA_QUALITY",
      severity: "high",
      message:
        "Data quality is below the confirmed-use threshold. Engineering review is required.",
    });
  }

  addAdaptiveThresholdReasons({
    result,
    reasons,
  });

  addRansacReasons({
    result,
    config,
    reasons,
  });

  if (!result.success) {
    const bestCandidate = result.bestCandidate;

    if (bestCandidate) {
      reasons.push({
        code: "BEST_CANDIDATE_AVAILABLE",
        severity: "medium",
        message:
          "Automatic detection failed, but a best candidate is available for manual engineering review.",
      });

      const confidence = calculateReviewConfidence({
        r2: bestCandidate.regression.r2,
        dataQualityScore: dataQuality.score,
        warningCount: result.warnings.length,
        ransacAgreementScore,
        adaptiveConfidenceModifier,
      });

      if (
        !hasCriticalQualityIssue &&
        dataQuality.score >= config.minReviewDataQualityScore &&
        bestCandidate.regression.r2 >= config.minReviewR2 &&
        ransacAllowsReview({ result, config }) &&
        adaptiveThresholdAllowsReview(result)
      ) {
        return {
          status: "review_required",
          confidence,
          automaticUseAllowed: false,
          engineerReviewRequired: true,
          headline: "Manual review required",
          explanation:
            "The engine could not confirm a high-confidence automatic region, but the best candidate may still be usable after expert review.",
          reasons,
          bestCandidate: getCandidateSummary(bestCandidate),
        };
      }
    } else {
      reasons.push({
        code: "NO_VALID_REGION",
        severity: "critical",
        message:
          "No valid linear region or reviewable candidate was found.",
      });
    }

    return buildRejectedDecision({
      headline: "Detection rejected",
      explanation:
        "The dataset did not contain a reliable automatically detectable linear region.",
      reasons,
      bestCandidate,
      dataQualityScore: dataQuality.score,
      ransacAgreementScore,
      adaptiveConfidenceModifier,
    });
  }

  const selectedCandidate = result.selectedCandidate;

  const totalUsablePoints =
    params.totalUsablePoints ?? result.meta.totalRowsAccepted;

  const regionPointRatio =
    totalUsablePoints > 0 ? result.pointsUsed / totalUsablePoints : 0;

  if (result.r2 < config.minConfirmedR2) {
    reasons.push({
      code: "LOW_R2",
      severity:
        result.r2 >= config.minReviewR2 ? "medium" : "high",
      message:
        "The selected region R² is below the confirmed-use threshold.",
    });
  }

  if (result.reliabilityScore < config.minConfirmedReliabilityScore) {
    reasons.push({
      code: "LOW_RELIABILITY_SCORE",
      severity:
        result.reliabilityScore >= config.minReviewReliabilityScore
          ? "medium"
          : "high",
      message:
        "The reliability score is below the confirmed-use threshold.",
    });
  }

  if (regionPointRatio < config.minRegionPointRatio) {
    reasons.push({
      code: "SHORT_REGION",
      severity: "medium",
      message:
        "The selected linear region is short compared with the available dataset.",
    });
  }

  if (hasWarningCode(result.warnings, "MULTIPLE_REGIONS_FOUND")) {
    reasons.push({
      code: "MULTIPLE_REGIONS",
      severity: "medium",
      message:
        "Multiple valid regions were detected. The selected region should be reviewed against the process context.",
    });
  }

  if (hasWarningCode(result.warnings, "HIGH_RESIDUALS")) {
    reasons.push({
      code: "HIGH_RESIDUALS",
      severity: "high",
      message:
        "Residuals show noticeable deviation between measured and fitted values.",
    });
  }

  if (hasWarningCode(result.warnings, "RANSAC_WARNING")) {
    reasons.push({
      code: "RANSAC_REVIEW_REQUIRED",
      severity: "medium",
      message:
        "RANSAC generated one or more warnings. Review the RANSAC panel before automatic use.",
    });
  }

  if (hasWarningCode(result.warnings, "ADAPTIVE_THRESHOLD_WARNING")) {
    reasons.push({
      code: "ADAPTIVE_THRESHOLD_REVIEW_REQUIRED",
      severity: "medium",
      message:
        "Adaptive thresholding generated a warning. Review the adaptive-threshold panel before automatic use.",
    });
  }

  const confidence = calculateConfirmedConfidence({
    reliabilityScore: result.reliabilityScore,
    r2: result.r2,
    dataQualityScore: dataQuality.score,
    warningCount: result.warnings.length,
    ransacAgreementScore,
    adaptiveConfidenceModifier,
  });

  const confirmed =
    !hasCriticalQualityIssue &&
    dataQuality.score >= config.minConfirmedDataQualityScore &&
    result.reliabilityScore >= config.minConfirmedReliabilityScore &&
    result.r2 >= config.minConfirmedR2 &&
    regionPointRatio >= config.minRegionPointRatio &&
    !hasWarningCode(result.warnings, "HIGH_RESIDUALS") &&
    !ransacBlocksConfirmation({ result, config }) &&
    !adaptiveThresholdBlocksConfirmation(result);

  if (confirmed) {
    reasons.push({
      code: "HIGH_CONFIDENCE_REGION",
      severity: "info",
      message:
        "The selected region meets industrial confirmation criteria.",
    });

    return {
      status: "confirmed",
      confidence,
      automaticUseAllowed: true,
      engineerReviewRequired: false,
      headline: "Linear region confirmed",
      explanation:
        "The detected region passed data-quality, R², reliability, residual, region-length, adaptive-threshold, and RANSAC robustness checks.",
      reasons,
      selectedRegion: {
        startIndex: result.regionStartIndex,
        endIndex: result.regionEndIndex,
        pointsUsed: result.pointsUsed,
        r2: result.r2,
        slope: result.slope,
        intercept: result.intercept,
        reliabilityScore: result.reliabilityScore,
      },
    };
  }

  const reviewEligible =
    !hasCriticalQualityIssue &&
    dataQuality.score >= config.minReviewDataQualityScore &&
    result.reliabilityScore >= config.minReviewReliabilityScore &&
    result.r2 >= config.minReviewR2 &&
    ransacAllowsReview({ result, config }) &&
    adaptiveThresholdAllowsReview(result);

  if (reviewEligible) {
    reasons.push({
      code: "ACCEPTABLE_REGION_WITH_WARNINGS",
      severity: "medium",
      message:
        "A usable region was detected, but one or more industrial confirmation criteria were not fully met.",
    });

    return {
      status: "review_required",
      confidence,
      automaticUseAllowed: false,
      engineerReviewRequired: true,
      headline: "Review required",
      explanation:
        "The selected region may be usable, but it should be reviewed before being accepted as the final industrial result.",
      reasons,
      selectedRegion: {
        startIndex: result.regionStartIndex,
        endIndex: result.regionEndIndex,
        pointsUsed: result.pointsUsed,
        r2: result.r2,
        slope: result.slope,
        intercept: result.intercept,
        reliabilityScore: result.reliabilityScore,
      },
      bestCandidate: getCandidateSummary(selectedCandidate),
    };
  }

  reasons.push({
    code: "ENGINE_FAILURE",
    severity: "high",
    message:
      "The engine produced a result, but it did not meet minimum industrial acceptance or review thresholds.",
  });

  return {
    status: "rejected",
    confidence,
    automaticUseAllowed: false,
    engineerReviewRequired: true,
    headline: "Result rejected",
    explanation:
      "The detected region is not reliable enough for industrial use without rerunning or correcting the experiment data.",
    reasons,
    selectedRegion: {
      startIndex: result.regionStartIndex,
      endIndex: result.regionEndIndex,
      pointsUsed: result.pointsUsed,
      r2: result.r2,
      slope: result.slope,
      intercept: result.intercept,
      reliabilityScore: result.reliabilityScore,
    },
    bestCandidate: getCandidateSummary(selectedCandidate),
  };
}

export function isIndustrialDecisionConfirmed(
  decision: IndustrialDecision
): boolean {
  return decision.status === "confirmed";
}

export function requiresEngineerReview(
  decision: IndustrialDecision
): boolean {
  return decision.engineerReviewRequired;
}

export function isIndustrialDecisionRejected(
  decision: IndustrialDecision
): boolean {
  return decision.status === "rejected";
}