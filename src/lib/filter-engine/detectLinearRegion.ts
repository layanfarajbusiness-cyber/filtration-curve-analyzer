import type {
  AdaptiveThresholdSummary,
  BootstrapSummary,
  CandidateWindow,
  CleanFilterPoint,
  DataQualitySummary,
  DetectionConfig,
  DetectionMeta,
  DetectionWarning,
  EarlyLinearRegionSuggestion,
  FilterInputPoint,
  IndustrialDecisionSummary,
  LinearRegionResult,
  RansacSummary,
  StartPointDetectionReport,
  WindowRejectionReport,
} from "./types";

import { DEFAULT_DETECTION_CONFIG, ENGINE_VERSION } from "./constants";

import {
  createIndustrialFilterConfig,
  type IndustrialFilterConfig,
} from "./filterConfig";

import { validateInputRows } from "./validateInput";
import { preprocessData, extractXY } from "./preprocessData";
import { prepareRealWorldFiltrationRows } from "./realWorldPreprocess";
import { smoothForDetection } from "./smoothing";
import { analyzeCurvature } from "./curvature";
import { linearRegression } from "./regression";
import { slidingWindowScan } from "./slidingWindowScan";
import { selectBestLinearRegion } from "./selectionLogic";
import { analyzeResidualsForRegion } from "./residualAnalysis";
import { calculateReliabilityScore } from "./reliabilityScore";
import { assessDataQuality, type DataQualityReport } from "./dataQuality";
import { calculateBootstrapConfidence } from "./bootstrapConfidence";

import {
  makeIndustrialDecision,
  type IndustrialDecision,
} from "./industrialDecision";

import {
  runRansacRegression,
  type RansacRegressionResult,
} from "./ransacRegression";

import {
  compareRansacWithSelectedRegion,
  type RansacAgreementResult,
} from "./ransacAgreement";

import {
  buildWindowRejectionReport,
  mergeWindowRejectionReports,
} from "./windowRejectionReport";

import {
  calculateAdaptiveThreshold,
  createDetectionConfigWithAdaptiveThreshold,
} from "./adaptiveThreshold";

type EngineStage =
  | "real-world-preprocessing"
  | "validation"
  | "basic-preprocessing"
  | "adaptive-threshold"
  | "curvature-analysis"
  | "sliding-window-scan"
  | "selection"
  | "final-regression";

type FailureResultParams = {
  reason: string;
  stage: EngineStage;
  warnings: DetectionWarning[];

  receivedRows: number;
  acceptedRows: number;
  rejectedRows: number;
  totalPoints: number;

  config: DetectionConfig;
  industrialConfig: IndustrialFilterConfig;
  dataQuality: DataQualityReport;

  totalCandidatesScanned?: number;
  totalCandidatesAccepted?: number;
  r2ThresholdUsed?: number;

  bestCandidate?: CandidateWindow;
  alternativeCandidates?: CandidateWindow[];
  earlyLinearRegionSuggestion?: EarlyLinearRegionSuggestion;

  ransac?: RansacSummary;
  windowRejectionReport?: WindowRejectionReport;
  adaptiveThreshold?: AdaptiveThresholdSummary;
  startPointDetection?: StartPointDetectionReport;
};

function buildMeta(params: {
  receivedRows: number;
  acceptedRows: number;
  rejectedRows: number;
  totalPoints: number;
  totalCandidatesScanned?: number;
  totalCandidatesAccepted?: number;
  r2ThresholdUsed?: number;
  config: DetectionConfig;
}): DetectionMeta {
  const safeTotalPoints = Math.max(0, params.totalPoints);

  const startupCutoffIndex = Math.floor(
    params.config.startupCutoffRatio * safeTotalPoints
  );

  const windowMinSize = Math.max(
    5,
    Math.floor(params.config.minWindowRatio * safeTotalPoints)
  );

  const windowMaxSize = Math.max(
    windowMinSize,
    Math.floor(params.config.maxWindowRatio * safeTotalPoints)
  );

  return {
    totalRowsReceived: params.receivedRows,
    totalRowsAccepted: params.acceptedRows,
    totalRowsRejected: params.rejectedRows,

    startupCutoffIndex,
    windowMinSize,
    windowMaxSize,

    totalCandidatesScanned: params.totalCandidatesScanned ?? 0,
    totalCandidatesAccepted: params.totalCandidatesAccepted ?? 0,

    r2ThresholdUsed: params.r2ThresholdUsed,

    detectionMethod: "physical-curvature-sliding-window-selection",
  };
}

function attachSmoothedValues(
  points: CleanFilterPoint[],
  ySmooth: number[]
): CleanFilterPoint[] {
  return points.map((point, index) => ({
    ...point,
    ySmooth: ySmooth[index],
  }));
}

function getOriginalIndex(points: CleanFilterPoint[], index: number): number {
  return points[index]?.originalIndex ?? index;
}

function mapCandidateToOriginalIndexes(
  candidate: CandidateWindow | undefined,
  points: CleanFilterPoint[]
): CandidateWindow | undefined {
  if (!candidate) return undefined;

  return {
    ...candidate,
    startIndex: getOriginalIndex(points, candidate.startIndex),
    endIndex: getOriginalIndex(points, candidate.endIndex),
  };
}

function mapCandidatesToOriginalIndexes(
  candidates: CandidateWindow[] | undefined,
  points: CleanFilterPoint[]
): CandidateWindow[] {
  return (candidates ?? []).map((candidate) => ({
    ...candidate,
    startIndex: getOriginalIndex(points, candidate.startIndex),
    endIndex: getOriginalIndex(points, candidate.endIndex),
  }));
}

function mapEarlySuggestionToOriginalIndexes(
  suggestion: EarlyLinearRegionSuggestion | undefined,
  points: CleanFilterPoint[]
): EarlyLinearRegionSuggestion | undefined {
  if (!suggestion) return undefined;

  const mappedCandidate = mapCandidateToOriginalIndexes(
    suggestion.candidate,
    points
  );

  if (!mappedCandidate) return undefined;

  return {
    ...suggestion,
    candidate: mappedCandidate,
    comparisonToMain: {
      ...suggestion.comparisonToMain,
      mainStartIndex: getOriginalIndex(
        points,
        suggestion.comparisonToMain.mainStartIndex
      ),
      mainEndIndex: getOriginalIndex(
        points,
        suggestion.comparisonToMain.mainEndIndex
      ),
      earlyStartIndex: getOriginalIndex(
        points,
        suggestion.comparisonToMain.earlyStartIndex
      ),
      earlyEndIndex: getOriginalIndex(
        points,
        suggestion.comparisonToMain.earlyEndIndex
      ),
    },
  };
}

function sortAlternativeCandidates(
  candidates: CandidateWindow[] | undefined
): CandidateWindow[] {
  return [...(candidates ?? [])].sort((a, b) => {
    const scoreDifference = (b.expertScore ?? 0) - (a.expertScore ?? 0);
    if (scoreDifference !== 0) return scoreDifference;

    const r2Difference = b.regression.r2 - a.regression.r2;
    if (r2Difference !== 0) return r2Difference;

    const sizeDifference = b.size - a.size;
    if (sizeDifference !== 0) return sizeDifference;

    return a.startIndex - b.startIndex;
  });
}

function toDataQualitySummary(report: DataQualityReport): DataQualitySummary {
  return {
    score: report.score,
    grade: report.grade,
    summary: report.summary,
    recommendations: report.recommendations,
  };
}

function toIndustrialDecisionSummary(
  decision: IndustrialDecision
): IndustrialDecisionSummary {
  return {
    status: decision.status,
    confidence: decision.confidence,
    automaticUseAllowed: decision.automaticUseAllowed,
    engineerReviewRequired: decision.engineerReviewRequired,
    headline: decision.headline,
    explanation: decision.explanation,
  };
}

function toRansacSummary(params: {
  ransac: RansacRegressionResult;
  agreement?: RansacAgreementResult;
}): RansacSummary {
  const base: RansacSummary = {
    success: params.ransac.success,

    inlierCount: params.ransac.inlierCount,
    outlierCount: params.ransac.outlierCount,
    inlierRatio: params.ransac.inlierRatio,

    residualThreshold: params.ransac.residualThreshold,

    agreementScore: params.agreement?.agreementScore,
    agreesWithSelectedRegion: params.agreement?.agrees,

    selectedRegionInlierCoverage:
      params.agreement?.selectedRegionInlierCoverage,
    selectedRegionInlierCount: params.agreement?.selectedRegionInlierCount,
    selectedRegionPointCount: params.agreement?.selectedRegionPointCount,

    summary: params.agreement?.summary ?? params.ransac.summary,
  };

  if (!params.ransac.success) {
    return base;
  }

  return {
    ...base,
    slope: params.ransac.slope,
    intercept: params.ransac.intercept,
    r2: params.ransac.r2,
    inlierIndexes: params.ransac.inlierIndexes,
    outlierIndexes: params.ransac.outlierIndexes,
    inliers: params.ransac.inliers,
    outliers: params.ransac.outliers,
  };
}

function buildDataQualityWarnings(
  dataQuality: DataQualityReport
): DetectionWarning[] {
  if (dataQuality.grade !== "weak" && dataQuality.grade !== "unusable") {
    return [];
  }

  return [
    {
      code: "DATA_QUALITY_WARNING",
      severity: dataQuality.grade === "unusable" ? "high" : "medium",
      message: dataQuality.summary,
    },
  ];
}

function buildBootstrapWarnings(
  bootstrap: BootstrapSummary | null | undefined
): DetectionWarning[] {
  if (!bootstrap || bootstrap.warnings.length === 0) return [];

  return bootstrap.warnings.map((message) => ({
    code: "BOOTSTRAP_WARNING",
    severity:
      bootstrap.stabilityGrade === "unstable" ||
      bootstrap.stabilityGrade === "weak"
        ? "medium"
        : "low",
    message,
  }));
}

function buildAdaptiveThresholdWarnings(
  adaptiveThreshold: AdaptiveThresholdSummary
): DetectionWarning[] {
  if (adaptiveThreshold.automaticDetectionBlocked) {
    return [
      {
        code: "ADAPTIVE_THRESHOLD_WARNING",
        severity: "high",
        message:
          "Adaptive thresholding blocked automatic detection because the dataset was classified as too noisy or too weak for automatic acceptance.",
      },
    ];
  }

  if (adaptiveThreshold.engineerReviewRequired) {
    return [
      {
        code: "ADAPTIVE_THRESHOLD_WARNING",
        severity: "medium",
        message:
          "Adaptive thresholding allowed detection to continue, but engineering review is required before accepting the result.",
      },
    ];
  }

  if (adaptiveThreshold.thresholdWasRelaxed) {
    return [
      {
        code: "ADAPTIVE_THRESHOLD_WARNING",
        severity: "medium",
        message:
          "The R² threshold was adaptively relaxed because controlled noise was detected in the dataset.",
      },
    ];
  }

  return [];
}

function buildIndustrialDecisionWarnings(
  decision: IndustrialDecision
): DetectionWarning[] {
  if (!decision.engineerReviewRequired) return [];

  return [
    {
      code: "INDUSTRIAL_REVIEW_REQUIRED",
      severity: decision.status === "rejected" ? "high" : "medium",
      message: decision.explanation,
    },
  ];
}

function createSuccessExplanation(params: {
  selectedCandidate: CandidateWindow;
  reliabilityScore: number;
  warnings: DetectionWarning[];
  industrialDecision?: IndustrialDecisionSummary;
  ransac?: RansacSummary;
  adaptiveThreshold?: AdaptiveThresholdSummary;
  startPointDetection?: StartPointDetectionReport;
  earlyLinearRegionSuggestion?: EarlyLinearRegionSuggestion;
}): string {
  const warningText =
    params.warnings.length > 0
      ? `${params.warnings.length} warning(s) were generated for expert review.`
      : "No major warnings were detected.";

  const decisionText = params.industrialDecision
    ? ` Industrial decision: ${params.industrialDecision.status}.`
    : "";

  const ransacText = params.ransac
    ? params.ransac.success
      ? ` RANSAC robust check: ${
          params.ransac.agreesWithSelectedRegion ? "agreed" : "review needed"
        }.`
      : " RANSAC robust check did not confirm an accepted line."
    : "";

  const adaptiveText = params.adaptiveThreshold
    ? ` Adaptive threshold mode: ${
        params.adaptiveThreshold.mode
      }, R² threshold used: ${params.adaptiveThreshold.r2Threshold.toFixed(6)}.`
    : "";

  const startText = params.startPointDetection
    ? ` Start point confidence: ${params.startPointDetection.confidence}/100 (${params.startPointDetection.confidenceGrade}).`
    : "";

  const earlySuggestionText = params.earlyLinearRegionSuggestion
    ? ` A secondary early linear-region suggestion was also found from index ${params.earlyLinearRegionSuggestion.candidate.startIndex} to ${params.earlyLinearRegionSuggestion.candidate.endIndex}.`
    : "";

  return (
    `The expert engine selected the linear region from index ` +
    `${params.selectedCandidate.startIndex} to ${params.selectedCandidate.endIndex}. ` +
    `The selected window contains ${params.selectedCandidate.size} points, ` +
    `with R² = ${params.selectedCandidate.regression.r2.toFixed(6)}. ` +
    `The reliability score is ${params.reliabilityScore}/100. ` +
    warningText +
    decisionText +
    ransacText +
    adaptiveText +
    startText +
    earlySuggestionText
  );
}

function createFailureResult(params: FailureResultParams): LinearRegionResult {
  const baseFailure: LinearRegionResult = {
    success: false,
    reason: `${params.reason} Failed stage: ${params.stage}.`,
    warnings: params.warnings,

    bestCandidate: params.bestCandidate,
    alternativeCandidates: params.alternativeCandidates,
    earlyLinearRegionSuggestion: params.earlyLinearRegionSuggestion,

    meta: buildMeta({
      receivedRows: params.receivedRows,
      acceptedRows: params.acceptedRows,
      rejectedRows: params.rejectedRows,
      totalPoints: params.totalPoints,
      totalCandidatesScanned: params.totalCandidatesScanned,
      totalCandidatesAccepted: params.totalCandidatesAccepted,
      r2ThresholdUsed: params.r2ThresholdUsed,
      config: params.config,
    }),

    dataQuality: toDataQualitySummary(params.dataQuality),

    ransac: params.ransac,
    windowRejectionReport: params.windowRejectionReport,
    adaptiveThreshold: params.adaptiveThreshold,
    startPointDetection: params.startPointDetection,
  };

  const industrialDecision = makeIndustrialDecision({
    detectionResult: baseFailure,
    dataQuality: params.dataQuality,
    totalUsablePoints: params.totalPoints,
    config: params.industrialConfig.industrialDecision,
  });

  return {
    ...baseFailure,
    warnings: [
      ...baseFailure.warnings,
      ...buildIndustrialDecisionWarnings(industrialDecision),
    ],
    industrialDecision: toIndustrialDecisionSummary(industrialDecision),
  };
}

function createBestCandidateRansacSummary(params: {
  points: CleanFilterPoint[];
  bestCandidate?: CandidateWindow;
  industrialConfig: IndustrialFilterConfig;
}): RansacSummary | undefined {
  if (!params.bestCandidate || params.points.length === 0) return undefined;

  try {
    const ransac = runRansacRegression({
      points: params.points,
      config: params.industrialConfig.ransac,
    });

    const agreement = compareRansacWithSelectedRegion({
      selectedCandidate: params.bestCandidate,
      points: params.points,
      ransac,
      config: params.industrialConfig.ransacAgreement,
    });

    return toRansacSummary({
      ransac,
      agreement,
    });
  } catch {
    return undefined;
  }
}

function createBestCandidateBootstrap(params: {
  points: CleanFilterPoint[];
  bestCandidate?: CandidateWindow;
  industrialConfig: IndustrialFilterConfig;
}): BootstrapSummary | null {
  if (!params.bestCandidate || params.points.length === 0) return null;

  try {
    return calculateBootstrapConfidence({
      points: params.points,
      startIndex: params.bestCandidate.startIndex,
      endIndex: params.bestCandidate.endIndex,
      config: params.industrialConfig.bootstrap,
    });
  } catch {
    return null;
  }
}

function getSelectionAcceptedCandidates(selection: {
  acceptedCandidates?: CandidateWindow[];
}): CandidateWindow[] {
  return selection.acceptedCandidates ?? [];
}

function getSelectionR2ThresholdUsed(
  selection: {
    r2ThresholdUsed?: number;
  },
  fallback: number
): number {
  return typeof selection.r2ThresholdUsed === "number" &&
    Number.isFinite(selection.r2ThresholdUsed)
    ? selection.r2ThresholdUsed
    : fallback;
}

export function detectLinearRegion(
  rows: FilterInputPoint[],
  configOverride?: Partial<IndustrialFilterConfig>
): LinearRegionResult {
  const industrialConfig = createIndustrialFilterConfig(configOverride);

  const baseDetectionConfig: DetectionConfig =
    industrialConfig.detection ?? DEFAULT_DETECTION_CONFIG;

  const emptyWindowReport = buildWindowRejectionReport([]);

  const realWorldPreprocess = prepareRealWorldFiltrationRows(
    rows,
    industrialConfig.realWorldPreprocess
  );

  const startPointDetection = realWorldPreprocess.startPointDetection;
  const receivedRows = realWorldPreprocess.diagnostics.inputRows;

  const realWorldRejectedRows =
    realWorldPreprocess.diagnostics.inputRows -
    realWorldPreprocess.diagnostics.outputRows;

  const dataQuality = assessDataQuality(
    realWorldPreprocess.rows,
    industrialConfig.dataQuality
  );

  const baseWarnings: DetectionWarning[] = [
    ...realWorldPreprocess.warnings,
    ...buildDataQualityWarnings(dataQuality),
  ];

  if (realWorldPreprocess.rows.length < baseDetectionConfig.minValidPoints) {
    return createFailureResult({
      reason:
        "Not enough usable data points remained after real-world preprocessing.",
      stage: "real-world-preprocessing",
      warnings: [
        ...baseWarnings,
        {
          code: "NOT_ENOUGH_DATA",
          severity: "high",
          message: `Only ${realWorldPreprocess.rows.length} usable rows remained after real-world preprocessing. At least ${baseDetectionConfig.minValidPoints} are required.`,
        },
      ],
      receivedRows,
      acceptedRows: realWorldPreprocess.rows.length,
      rejectedRows: realWorldRejectedRows,
      totalPoints: realWorldPreprocess.rows.length,
      config: baseDetectionConfig,
      industrialConfig,
      dataQuality,
      windowRejectionReport: emptyWindowReport,
      startPointDetection,
    });
  }

  const validation = validateInputRows(
    realWorldPreprocess.rows,
    baseDetectionConfig.minValidPoints
  );

  const validationRejectedRows = validation.rejectedRows.length;

  const warningsAfterValidation: DetectionWarning[] = [
    ...baseWarnings,
    ...validation.warnings,
  ];

  const totalRejectedRows = realWorldRejectedRows + validationRejectedRows;

  if (validation.validRows.length < baseDetectionConfig.minValidPoints) {
    return createFailureResult({
      reason: "Not enough valid data points remained after validation.",
      stage: "validation",
      warnings: warningsAfterValidation,
      receivedRows,
      acceptedRows: validation.validRows.length,
      rejectedRows: totalRejectedRows,
      totalPoints: validation.validRows.length,
      config: baseDetectionConfig,
      industrialConfig,
      dataQuality,
      windowRejectionReport: emptyWindowReport,
      startPointDetection,
    });
  }

  const rejectedIndices = new Set(validation.rejectedRows.map((row) => row.index));
  const validOriginalIndices = realWorldPreprocess.originalIndices.filter(
    (_, index) => !rejectedIndices.has(index)
  );
  const preprocessResult = preprocessData(validation.validRows, validOriginalIndices);
  let points = preprocessResult.points;

  const preprocessingRejectedRows = validation.validRows.length - points.length;

  const rejectedRowsAfterPreprocessing =
    totalRejectedRows + preprocessingRejectedRows;

  if (points.length < baseDetectionConfig.minValidPoints) {
    return createFailureResult({
      reason:
        "Not enough usable points remained after duplicate and trend cleaning.",
      stage: "basic-preprocessing",
      warnings: warningsAfterValidation,
      receivedRows,
      acceptedRows: points.length,
      rejectedRows: rejectedRowsAfterPreprocessing,
      totalPoints: points.length,
      config: baseDetectionConfig,
      industrialConfig,
      dataQuality,
      windowRejectionReport: emptyWindowReport,
      startPointDetection,
    });
  }

  const adaptiveThreshold = calculateAdaptiveThreshold({
    totalUsablePoints: points.length,
    detectionConfig: baseDetectionConfig,
    dataQuality,
    config: industrialConfig.adaptiveThreshold,
  });

  const detectionConfig = createDetectionConfigWithAdaptiveThreshold({
    detectionConfig: baseDetectionConfig,
    adaptiveThreshold,
  });

  const warningsAfterAdaptiveThreshold: DetectionWarning[] = [
    ...warningsAfterValidation,
    ...buildAdaptiveThresholdWarnings(adaptiveThreshold),
  ];

  const { x, yRaw } = extractXY(points);

  const ySmooth = smoothForDetection(
    x,
    yRaw,
    detectionConfig.smoothingWindowSize
  );

  points = attachSmoothedValues(points, ySmooth);

  const curvatureResult = analyzeCurvature(x, ySmooth);

  const scanResult = slidingWindowScan(
    points,
    curvatureResult.linearCandidateMask,
    detectionConfig
  );

  if (scanResult.candidates.length === 0) {
    return createFailureResult({
      reason:
        "No candidate window survived startup exclusion, curvature filtering, regression checks, and positive-slope validation.",
      stage: "sliding-window-scan",
      warnings: [
        ...warningsAfterAdaptiveThreshold,
        {
          code: "NO_CANDIDATES_FOUND",
          severity: "high",
          message:
            "No candidate windows passed the expert pre-selection filters. The data may not contain a physically valid positive-slope linear filtration region, or preprocessing thresholds may be too strict.",
        },
      ],
      receivedRows,
      acceptedRows: points.length,
      rejectedRows: rejectedRowsAfterPreprocessing,
      totalPoints: points.length,
      totalCandidatesScanned: scanResult.totalWindowsScanned,
      totalCandidatesAccepted: 0,
      r2ThresholdUsed: adaptiveThreshold.r2Threshold,
      config: detectionConfig,
      industrialConfig,
      dataQuality,
      windowRejectionReport: scanResult.windowRejectionReport,
      adaptiveThreshold,
      startPointDetection,
    });
  }

  const selection = selectBestLinearRegion(
    scanResult.candidates,
    detectionConfig
  );

  const mergedWindowReport = mergeWindowRejectionReports([
    scanResult.windowRejectionReport,
    selection.windowSelectionReport,
  ]);

  if (!selection.success) {
    const internalBestCandidate = selection.bestCandidate;

    const displayBestCandidate = mapCandidateToOriginalIndexes(
      internalBestCandidate,
      points
    );

    const displayAlternativeCandidates = sortAlternativeCandidates(
      mapCandidatesToOriginalIndexes(selection.alternativeCandidates, points)
    );

    const displayEarlySuggestion = mapEarlySuggestionToOriginalIndexes(
      selection.earlyLinearRegionSuggestion,
      points
    );

    const ransacSummary = createBestCandidateRansacSummary({
      points,
      bestCandidate: internalBestCandidate,
      industrialConfig,
    });

    const bootstrap = createBestCandidateBootstrap({
      points,
      bestCandidate: internalBestCandidate,
      industrialConfig,
    });

    const acceptedCandidates = getSelectionAcceptedCandidates(selection);

    const r2ThresholdUsed = getSelectionR2ThresholdUsed(
      selection,
      adaptiveThreshold.r2Threshold
    );

    return createFailureResult({
      reason: selection.reason,
      stage: "selection",
      warnings: [
        ...warningsAfterAdaptiveThreshold,
        ...selection.warnings,
        ...buildBootstrapWarnings(bootstrap),
      ],
      receivedRows,
      acceptedRows: points.length,
      rejectedRows: rejectedRowsAfterPreprocessing,
      totalPoints: points.length,
      totalCandidatesScanned: scanResult.totalWindowsScanned,
      totalCandidatesAccepted: acceptedCandidates.length,
      r2ThresholdUsed,
      bestCandidate: displayBestCandidate,
      alternativeCandidates: displayAlternativeCandidates,
      earlyLinearRegionSuggestion: displayEarlySuggestion,
      config: detectionConfig,
      industrialConfig,
      dataQuality,
      ransac: ransacSummary,
      windowRejectionReport: mergedWindowReport,
      adaptiveThreshold,
      startPointDetection,
    });
  }

  const selectedCandidate = selection.selectedCandidate;

  const finalRegionPoints = points.slice(
    selectedCandidate.startIndex,
    selectedCandidate.endIndex + 1
  );

  const xFinal = finalRegionPoints.map((point) => point.x);
  const yFinalRaw = finalRegionPoints.map((point) => point.yRaw);

  const finalRegression = linearRegression(xFinal, yFinalRaw);

  if (!finalRegression) {
    const displaySelectedCandidate = mapCandidateToOriginalIndexes(
      selectedCandidate,
      points
    );

    const displayEarlySuggestion = mapEarlySuggestionToOriginalIndexes(
      selection.earlyLinearRegionSuggestion,
      points
    );

    return createFailureResult({
      reason: "Final regression failed on the selected raw-data region.",
      stage: "final-regression",
      warnings: [...warningsAfterAdaptiveThreshold, ...selection.warnings],
      receivedRows,
      acceptedRows: points.length,
      rejectedRows: rejectedRowsAfterPreprocessing,
      totalPoints: points.length,
      totalCandidatesScanned: scanResult.totalWindowsScanned,
      totalCandidatesAccepted: selection.acceptedCandidates.length,
      r2ThresholdUsed: selection.r2ThresholdUsed,
      bestCandidate: displaySelectedCandidate,
      alternativeCandidates: sortAlternativeCandidates(
        mapCandidatesToOriginalIndexes(selection.alternativeCandidates, points)
      ),
      earlyLinearRegionSuggestion: displayEarlySuggestion,
      config: detectionConfig,
      industrialConfig,
      dataQuality,
      windowRejectionReport: mergedWindowReport,
      adaptiveThreshold,
      startPointDetection,
    });
  }

  const selectedCandidateWithFinalRegression: CandidateWindow = {
    ...selectedCandidate,
    regression: finalRegression,
  };

  const residualAnalysis = analyzeResidualsForRegion({
    points,
    startIndex: selectedCandidate.startIndex,
    endIndex: selectedCandidate.endIndex,
    regression: finalRegression,
  });

  const reliability = calculateReliabilityScore({
    selectedCandidate: selectedCandidateWithFinalRegression,
    finalRegression,
    totalPoints: points.length,
    residualRatio: residualAnalysis.residualRatio,
    residualPatternType: residualAnalysis.pattern.patternType,
    config: detectionConfig,
  });

  const ransac = runRansacRegression({
    points,
    config: industrialConfig.ransac,
  });

  const ransacAgreement = compareRansacWithSelectedRegion({
    selectedCandidate: selectedCandidateWithFinalRegression,
    points,
    ransac,
    config: industrialConfig.ransacAgreement,
  });

  const ransacSummary = toRansacSummary({
    ransac,
    agreement: ransacAgreement,
  });

  const bootstrap = calculateBootstrapConfidence({
    points,
    startIndex: selectedCandidate.startIndex,
    endIndex: selectedCandidate.endIndex,
    config: industrialConfig.bootstrap,
  });

  const warningsBeforeDecision: DetectionWarning[] = [
    ...warningsAfterAdaptiveThreshold,
    ...selection.warnings,
    ...reliability.warnings,
    ...ransacAgreement.warnings,
    ...buildBootstrapWarnings(bootstrap),
  ];

  const displaySelectedCandidate = mapCandidateToOriginalIndexes(
    selectedCandidateWithFinalRegression,
    points
  ) as CandidateWindow;

  const displayAlternativeCandidates = sortAlternativeCandidates(
    mapCandidatesToOriginalIndexes(selection.alternativeCandidates, points)
  );

  const displayEarlySuggestion = mapEarlySuggestionToOriginalIndexes(
    selection.earlyLinearRegionSuggestion,
    points
  );

  const meta = buildMeta({
    receivedRows,
    acceptedRows: points.length,
    rejectedRows: rejectedRowsAfterPreprocessing,
    totalPoints: points.length,
    totalCandidatesScanned: scanResult.totalWindowsScanned,
    totalCandidatesAccepted: selection.acceptedCandidates.length,
    r2ThresholdUsed: selection.r2ThresholdUsed,
    config: detectionConfig,
  });

  const successWithoutDecision: LinearRegionResult = {
    success: true,

    regionStartIndex: displaySelectedCandidate.startIndex,
    regionEndIndex: displaySelectedCandidate.endIndex,

    originalStartIndex: displaySelectedCandidate.startIndex,
    originalEndIndex: displaySelectedCandidate.endIndex,

    slope: finalRegression.slope,
    intercept: finalRegression.intercept,
    r2: finalRegression.r2,

    pointsUsed: selectedCandidate.size,

    reliabilityScore: reliability.score,

    fittedLine: residualAnalysis.fittedLine,

    selectedCandidate: displaySelectedCandidate,
    alternativeCandidates: displayAlternativeCandidates,
    earlyLinearRegionSuggestion: displayEarlySuggestion,

    warnings: warningsBeforeDecision,

    meta,

    explanation: "",

    bootstrap: bootstrap ?? undefined,
    dataQuality: toDataQualitySummary(dataQuality),
    ransac: ransacSummary,
    windowRejectionReport: mergedWindowReport,
    adaptiveThreshold,
    startPointDetection,
  };

  const industrialDecision = makeIndustrialDecision({
    detectionResult: successWithoutDecision,
    dataQuality,
    totalUsablePoints: points.length,
    config: industrialConfig.industrialDecision,
  });

  const industrialDecisionSummary =
    toIndustrialDecisionSummary(industrialDecision);

  const allWarnings: DetectionWarning[] = [
    ...warningsBeforeDecision,
    ...buildIndustrialDecisionWarnings(industrialDecision),
  ];

  return {
    ...successWithoutDecision,
    warnings: allWarnings,
    industrialDecision: industrialDecisionSummary,
    explanation: createSuccessExplanation({
      selectedCandidate: displaySelectedCandidate,
      reliabilityScore: reliability.score,
      warnings: allWarnings,
      industrialDecision: industrialDecisionSummary,
      ransac: ransacSummary,
      adaptiveThreshold,
      startPointDetection,
      earlyLinearRegionSuggestion: displayEarlySuggestion,
    }),
  };
}

export function getFilterEngineVersion(): string {
  return ENGINE_VERSION;
}