import type {
  CandidateWindow,
  DetectionConfig,
  DetectionWarning,
  RegressionResult,
} from "./types";
import {
  DEFAULT_DETECTION_CONFIG,
  RESIDUAL_WARNING_RATIO,
  SHORT_REGION_RATIO,
} from "./constants";



  /**
   * Optional extra signal from residual pattern analysis.
   * Use this later if you connect detectResidualPattern().
   */
  export type ReliabilityScoreInput = {
  selectedCandidate: CandidateWindow;
  finalRegression: RegressionResult;
  totalPoints: number;
  residualRatio: number;

  residualPatternType?:
    | "none"
    | "mostly-positive"
    | "mostly-negative"
    | "increasing"
    | "decreasing"
    | "alternating"
    | "u-shaped"
    | "inverted-u-shaped";

  config?: DetectionConfig;
};

export type ReliabilityScoreResult = {
  score: number;
  grade: "excellent" | "good" | "acceptable" | "weak" | "unusable";
  warnings: DetectionWarning[];
  components: {
    r2Score: number;
    lengthScore: number;
    curvatureScore: number;
    residualScore: number;
    thresholdScore: number;
    physicalScore: number;
    residualPatternScore: number;
  };
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function roundScore(value: number): number {
  return Math.round(clamp01(value) * 100);
}

function getGrade(score: number): ReliabilityScoreResult["grade"] {
  if (score >= 90) return "excellent";
  if (score >= 75) return "good";
  if (score >= 60) return "acceptable";
  if (score >= 35) return "weak";
  return "unusable";
}

/**
 * R² quality score.
 *
 * Strict threshold gets full confidence.
 * Relaxed threshold gets usable but reduced confidence.
 * Below relaxed threshold is not trusted for automatic use.
 */
function calculateR2Score(
  r2: number,
  config: DetectionConfig
): number {
  if (!Number.isFinite(r2)) return 0;

  if (r2 >= config.strictR2Threshold) {
    return 1;
  }

  if (r2 >= config.relaxedR2Threshold) {
    const range =
      config.strictR2Threshold - config.relaxedR2Threshold;

    if (range <= 0) {
      return 0.85;
    }

    return 0.75 + 0.25 * ((r2 - config.relaxedR2Threshold) / range);
  }

  /**
   * Below relaxed threshold:
   * Still scale it, but cap strongly so it cannot look reliable.
   */
  return clamp01(r2 / config.relaxedR2Threshold) * 0.65;
}

/**
 * Longer regions are more reliable because they contain more evidence.
 *
 * Full score at 50% of usable points.
 */
function calculateLengthScore(
  windowSize: number,
  totalPoints: number
): number {
  if (totalPoints <= 0 || windowSize <= 0) {
    return 0;
  }

  const ratio = windowSize / totalPoints;

  return clamp01(ratio / 0.5);
}

/**
 * Curvature cleanliness score.
 *
 * If curvedPointRatio reaches the maximum allowed ratio, score becomes low.
 */
function calculateCurvatureScore(
  curvedPointRatio: number,
  config: DetectionConfig
): number {
  if (!Number.isFinite(curvedPointRatio)) return 0;
  if (curvedPointRatio <= 0) return 1;

  if (config.maxCurvedPointRatio <= 0) {
    return curvedPointRatio === 0 ? 1 : 0;
  }

  return clamp01(1 - curvedPointRatio / config.maxCurvedPointRatio);
}

/**
 * Residual score.
 *
 * Low residuals mean the final raw measured points agree with:
 * t/V = aV + b
 */
function calculateResidualScore(residualRatio: number): number {
  if (!Number.isFinite(residualRatio)) return 0;
  if (residualRatio <= 0) return 1;

  /**
   * RESIDUAL_WARNING_RATIO is where caution begins.
   * Twice that level should be strongly penalized.
   */
  const severeResidualRatio = RESIDUAL_WARNING_RATIO * 2;

  return clamp01(1 - residualRatio / severeResidualRatio);
}

/**
 * Penalizes candidates accepted only by relaxed threshold.
 */
function calculateThresholdScore(
  selectedCandidate: CandidateWindow,
  config: DetectionConfig
): number {
  const threshold =
    selectedCandidate.acceptedR2Threshold ??
    config.strictR2Threshold;

  if (threshold >= config.strictR2Threshold) {
    return 1;
  }

  if (threshold >= config.relaxedR2Threshold) {
    return 0.85;
  }

  return 0.6;
}

/**
 * Physical plausibility score.
 *
 * For normal constant-pressure cake filtration,
 * t/V versus V should have a positive slope.
 */
function calculatePhysicalScore(params: {
  selectedCandidate: CandidateWindow;
  finalRegression: RegressionResult;
}): number {
  const candidateSlopeOk =
    params.selectedCandidate.hasPositiveSlope &&
    params.selectedCandidate.regression.slope > 0;

  const finalSlopeOk = params.finalRegression.slope > 0;

  if (candidateSlopeOk && finalSlopeOk) {
    return 1;
  }

  if (candidateSlopeOk || finalSlopeOk) {
    return 0.4;
  }

  return 0;
}

/**
 * Residual pattern score.
 *
 * Random residuals around zero are best.
 * Systematic residuals suggest a curved or biased region.
 */
function calculateResidualPatternScore(
  patternType?: ReliabilityScoreInput["residualPatternType"]
): number {
  if (!patternType || patternType === "none") {
    return 1;
  }

  if (
    patternType === "mostly-positive" ||
    patternType === "mostly-negative"
  ) {
    return 0.65;
  }

  if (patternType === "increasing" || patternType === "decreasing") {
    return 0.45;
  }

  return 0.75;
}

function buildReliabilityWarnings(params: {
  selectedCandidate: CandidateWindow;
  totalPoints: number;
  residualRatio: number;
  residualPatternType?: ReliabilityScoreInput["residualPatternType"];
  finalRegression: RegressionResult;
  score: number;
}): DetectionWarning[] {
  const warnings: DetectionWarning[] = [];

  const regionRatio =
    params.totalPoints > 0
      ? params.selectedCandidate.size / params.totalPoints
      : 0;

  if (regionRatio <= SHORT_REGION_RATIO) {
    warnings.push({
      code: "SHORT_REGION",
      severity: "medium",
      message:
        "The detected linear region is short compared with the available curve. The fit may be usable, but confidence is reduced.",
      pointsUsed: params.selectedCandidate.size,
    });
  }

  if (params.residualRatio >= RESIDUAL_WARNING_RATIO) {
    warnings.push({
      code: "HIGH_RESIDUALS",
      severity: "medium",
      message:
        "The selected line has noticeable deviation between measured t/V values and the fitted aV+b line.",
      maxResidual: params.residualRatio,
    });
  }

  if (params.finalRegression.slope <= 0) {
    warnings.push({
      code: "INDUSTRIAL_REVIEW_REQUIRED",
      severity: "high",
      message:
        "The final fitted slope is not physically valid for normal cake-building filtration. Engineering review is required.",
    });
  }

  if (
    params.residualPatternType &&
    params.residualPatternType !== "none"
  ) {
    warnings.push({
      code: "INDUSTRIAL_REVIEW_REQUIRED",
      severity: "medium",
      message:
        `Residual pattern detected: ${params.residualPatternType}. ` +
        "The selected region may still contain curvature or systematic bias.",
    });
  }

  if (params.score < 60) {
    warnings.push({
      code: "INDUSTRIAL_REVIEW_REQUIRED",
      severity: "high",
      message:
        "The reliability score is below the normal automatic-use threshold. Manual review is required.",
    });
  }

  return warnings;
}

/**
 * Main reliability scoring function.
 *
 * Industrial reliability is not based on R² alone.
 * It combines:
 * - R² quality
 * - region length
 * - curvature cleanliness
 * - residual behavior
 * - strict/relaxed acceptance threshold
 * - physical plausibility
 * - residual pattern behavior
 */
export function calculateReliabilityScore(
  input: ReliabilityScoreInput
): ReliabilityScoreResult {
  const config = input.config ?? DEFAULT_DETECTION_CONFIG;

  const r2Score = calculateR2Score(
    input.finalRegression.r2,
    config
  );

  const lengthScore = calculateLengthScore(
    input.selectedCandidate.size,
    input.totalPoints
  );

  const curvatureScore = calculateCurvatureScore(
    input.selectedCandidate.curvedPointRatio,
    config
  );

  const residualScore = calculateResidualScore(
    input.residualRatio
  );

  const thresholdScore = calculateThresholdScore(
    input.selectedCandidate,
    config
  );

  const physicalScore = calculatePhysicalScore({
    selectedCandidate: input.selectedCandidate,
    finalRegression: input.finalRegression,
  });

  const residualPatternScore = calculateResidualPatternScore(
    input.residualPatternType
  );

  /**
   * Weighted industrial confidence.
   *
   * R² is important, but a short, curved, biased, or physically weak
   * region should not receive a high reliability score just because R² is high.
   */
  const weightedScore =
    0.30 * r2Score +
    0.20 * lengthScore +
    0.15 * curvatureScore +
    0.15 * residualScore +
    0.08 * thresholdScore +
    0.07 * physicalScore +
    0.05 * residualPatternScore;

  const score = roundScore(weightedScore);

  const warnings = buildReliabilityWarnings({
    selectedCandidate: input.selectedCandidate,
    totalPoints: input.totalPoints,
    residualRatio: input.residualRatio,
    residualPatternType: input.residualPatternType,
    finalRegression: input.finalRegression,
    score,
  });

  return {
    score,
    grade: getGrade(score),
    warnings,
    components: {
      r2Score: roundScore(r2Score),
      lengthScore: roundScore(lengthScore),
      curvatureScore: roundScore(curvatureScore),
      residualScore: roundScore(residualScore),
      thresholdScore: roundScore(thresholdScore),
      physicalScore: roundScore(physicalScore),
      residualPatternScore: roundScore(residualPatternScore),
    },
  };
}