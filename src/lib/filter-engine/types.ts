export type FilterInputPoint = {
  /**
   * Filtrate mass in grams.
   */
  mass: number;

  /**
   * Elapsed filtration time in seconds.
   */
  time: number;

  /**
   * Cumulative filtrate volume in mL.
   */
  volume: number;

  /**
   * Linearized filtration value in seconds per mL.
   *
   * tOverV = time / volume
   */
  tOverV: number;
};

export type CleanFilterPoint = FilterInputPoint & {
  /**
   * Row position before cleaning/sorting.
   */
  originalIndex: number;

  /**
   * X-axis value for the linearized filtration plot.
   *
   * x = volume
   */
  x: number;

  /**
   * Raw measured y-axis value.
   *
   * yRaw = t / V
   */
  yRaw: number;

  /**
   * Smoothed y value used only for detection.
   * Final reported regression must always use yRaw.
   */
  ySmooth?: number;
};

export type CurvaturePoint = {
  index: number;
  volume: number;
  curvature: number;
  isLinearCandidate: boolean;
};

export type RegressionResult = {
  slope: number;
  intercept: number;
  r2: number;

  ssResidual: number;
  ssTotal: number;
  mse: number;
  rmse: number;
};

export type DetectionWarningSeverity = "low" | "medium" | "high";

export type WindowRejectionReasonCode =
  | "STARTUP_ZONE"
  | "TOO_SHORT"
  | "TOO_LONG"
  | "CURVATURE_TOO_HIGH"
  | "REGRESSION_FAILED"
  | "NEGATIVE_OR_ZERO_SLOPE"
  | "LOW_R2"
  | "HIGH_RESIDUALS"
  | "RANSAC_DISAGREEMENT"
  | "LOW_EXPERT_SCORE"
  | "NOT_SELECTED"
  | "EARLY_REGION_SUGGESTION"
  | "UNKNOWN";

export type CandidateWindow = {
  startIndex: number;
  endIndex: number;
  size: number;

  regression: RegressionResult;

  /**
   * Example: 0.08 = 8% of points were rejected by curvature check.
   */
  curvedPointRatio: number;

  hasPositiveSlope: boolean;
  passedCurvatureCheck: boolean;
  passedR2Check: boolean;

  /**
   * Threshold used for this candidate.
   */
  acceptedR2Threshold?: number;

  /**
   * Optional industrial scoring fields.
   */
  expertScore?: number;
  rejectionReasonCodes?: WindowRejectionReasonCode[];
};

export type EarlyLinearRegionSuggestion = {
  candidate: CandidateWindow;

  reason: string;

  comparisonToMain: {
    mainStartIndex: number;
    mainEndIndex: number;
    earlyStartIndex: number;
    earlyEndIndex: number;

    /**
     * main.r2 - early.r2
     */
    r2Difference: number;

    /**
     * main.expertScore - early.expertScore
     */
    scoreDifference?: number;
  };
};

export type CandidateRole =
  | "selected"
  | "early-suggestion"
  | "best-review"
  | "alternative"
  | "returned";

export type CandidateComparisonToMain = {
  /**
   * candidate.r2 - selected.r2
   */
  r2Difference?: number;

  /**
   * candidate.expertScore - selected.expertScore
   */
  expertScoreDifference?: number;

  /**
   * candidate.startIndex - selected.startIndex
   */
  startIndexDifference?: number;

  /**
   * True when the candidate appears before the main selected region.
   */
  isEarlierThanMain: boolean;

  /**
   * True when the candidate overlaps the main selected region.
   */
  overlapsMain: boolean;
};

export type CandidateSuggestion = {
  candidate: CandidateWindow;
  role: CandidateRole;
  label: string;
  reason: string;
  comparisonToMain?: CandidateComparisonToMain;
};

export type CandidateSuggestionSummary = {
  /**
   * Main selected or best-review candidate.
   */
  mainCandidate?: CandidateWindow;

  /**
   * Best valid candidate near the beginning of the curve.
   */
  earlyLinearSuggestion?: CandidateWindow;

  /**
   * Full suggestion list for UI cards / chart overlays.
   */
  suggestions: CandidateSuggestion[];
};

export type FittedLinePoint = {
  index: number;
  originalIndex: number;

  volume: number;
  actualTOverV: number;
  predictedTOverV: number;
  residual: number;
};

export type DetectionWarning =
  | {
      code: "NOT_ENOUGH_DATA";
      severity: "high";
      message: string;
    }
  | {
      code: "NO_CANDIDATES_FOUND";
      severity: "high";
      message: string;
    }
  | {
      code: "LOW_R2";
      severity: "high";
      message: string;
      bestR2?: number;
    }
  | {
      code: "RELAXED_THRESHOLD_USED";
      severity: "medium";
      message: string;
      thresholdUsed: number;
    }
  | {
      code: "SHORT_REGION";
      severity: "medium";
      message: string;
      pointsUsed: number;
    }
  | {
      code: "MULTIPLE_REGIONS_FOUND";
      severity: "medium";
      message: string;
      alternativeCount: number;
    }
  | {
      code: "HIGH_RESIDUALS";
      severity: "medium";
      message: string;
      maxResidual: number;
    }
  | {
      code: "MANY_ROWS_REJECTED";
      severity: "low";
      message: string;
      rejectedRows: number;
    }
  | {
      code:
        | "DATA_QUALITY_WARNING"
        | "BOOTSTRAP_WARNING"
        | "RANSAC_WARNING"
        | "WINDOW_REJECTION_WARNING"
        | "ADAPTIVE_THRESHOLD_WARNING"
        | "START_POINT_WARNING";
      severity: DetectionWarningSeverity;
      message: string;
    }
  | {
      code: "INDUSTRIAL_REVIEW_REQUIRED";
      severity: "medium" | "high";
      message: string;
    };

export type DetectionMeta = {
  totalRowsReceived: number;
  totalRowsAccepted: number;
  totalRowsRejected: number;

  startupCutoffIndex: number;

  windowMinSize: number;
  windowMaxSize: number;

  totalCandidatesScanned: number;
  totalCandidatesAccepted: number;

  r2ThresholdUsed?: number;

  detectionMethod: "physical-curvature-sliding-window-selection";
};

export type ResultConfidenceInterval = {
  low: number;
  high: number;
  mean: number;
  median: number;
  width: number;
};

export type BootstrapSummary = {
  iterationsRequested: number;
  iterationsSucceeded: number;
  confidenceLevel: number;

  slope: ResultConfidenceInterval;
  intercept: ResultConfidenceInterval;
  r2: ResultConfidenceInterval;

  instabilityScore: number;
  stabilityGrade: "excellent" | "good" | "acceptable" | "weak" | "unstable";
  warnings: string[];
};

export type RansacPoint = {
  /**
   * Index inside the cleaned engine rows.
   */
  index: number;

  /**
   * Original uploaded/source row index.
   */
  originalIndex: number;

  volume: number;
  actualTOverV: number;
  predictedTOverV: number;
  residual: number;
};

export type RansacSummary = {
  success: boolean;

  slope?: number;
  intercept?: number;
  r2?: number;

  inlierCount?: number;
  outlierCount?: number;
  inlierRatio?: number;

  /**
   * Row indexes classified as RANSAC inliers.
   */
  inlierIndexes?: number[];

  /**
   * Row indexes classified as RANSAC outliers.
   */
  outlierIndexes?: number[];

  /**
   * Full inlier points with volume, actual t/V, predicted t/V and residual.
   */
  inliers?: RansacPoint[];

  /**
   * Full outlier points with volume, actual t/V, predicted t/V and residual.
   */
  outliers?: RansacPoint[];

  residualThreshold?: number;

  agreementScore?: number;
  agreesWithSelectedRegion?: boolean;

  selectedRegionInlierCoverage?: number | null;
  selectedRegionInlierCount?: number;
  selectedRegionPointCount?: number;

  summary: string;
};

export type IndustrialDecisionSummary = {
  status: "confirmed" | "review_required" | "rejected";
  confidence: number;

  automaticUseAllowed: boolean;
  engineerReviewRequired: boolean;

  headline: string;
  explanation: string;
};

export type DataQualitySummary = {
  score: number;
  grade: "excellent" | "good" | "acceptable" | "weak" | "unusable";

  summary: string;
  recommendations: string[];
};

export type AdaptiveThresholdMode =
  | "strict"
  | "slightly_relaxed"
  | "relaxed"
  | "review_only"
  | "blocked";

export type AdaptiveNoiseLevel =
  | "clean"
  | "low"
  | "moderate"
  | "high"
  | "severe";

export type AdaptiveThresholdReasonCode =
  | "CLEAN_DATA_STRICT_THRESHOLD"
  | "LOW_NOISE_SLIGHT_RELAXATION"
  | "MODERATE_NOISE_RELAXATION"
  | "HIGH_NOISE_REVIEW_ONLY"
  | "SEVERE_NOISE_BLOCKED"
  | "LOW_DATA_QUALITY"
  | "CRITICAL_DATA_QUALITY"
  | "TOO_FEW_POINTS"
  | "SHORT_VOLUME_RANGE"
  | "SHORT_TIME_RANGE"
  | "MANY_FLOW_SPIKES"
  | "ABNORMAL_T_OVER_V"
  | "STRICT_THRESHOLD_FLOOR"
  | "RELAXED_THRESHOLD_CEILING";

export type AdaptiveThresholdReason = {
  code: AdaptiveThresholdReasonCode;
  severity: DetectionWarningSeverity;
  message: string;

  actualValue?: number;
  thresholdValue?: number;
};

export type AdaptiveThresholdSummary = {
  enabled: boolean;

  mode: AdaptiveThresholdMode;
  noiseLevel: AdaptiveNoiseLevel;

  r2Threshold: number;
  originalStrictR2Threshold: number;
  originalRelaxedR2Threshold: number;

  thresholdWasRelaxed: boolean;
  engineerReviewRequired: boolean;
  automaticDetectionBlocked: boolean;

  confidenceModifier: number;

  reasons: AdaptiveThresholdReason[];
  explanation: string;
};

export type StartPointConfidenceGrade =
  | "excellent"
  | "good"
  | "acceptable"
  | "weak"
  | "failed";

export type StartPointReasonCode =
  | "MIN_MASS_REACHED"
  | "MIN_VOLUME_REACHED"
  | "CONSECUTIVE_INCREASE_CONFIRMED"
  | "T_OVER_V_ACCEPTABLE"
  | "TIME_INCREASING"
  | "MASS_NOT_INCREASING"
  | "VOLUME_TOO_SMALL"
  | "MASS_TOO_SMALL"
  | "T_OVER_V_TOO_HIGH"
  | "TIME_NOT_INCREASING"
  | "NOT_ENOUGH_POINTS"
  | "NO_VALID_START_FOUND";

export type StartPointCandidateSummary = {
  index: number;
  originalIndex?: number;

  time: number;
  mass: number;
  volume: number;
  tOverV: number;

  confidence: number;
  grade: StartPointConfidenceGrade;

  reason: string;
  reasonCodes: StartPointReasonCode[];

  rejectedBeforeThisCandidate: number;
};

export type StartPointDetectionReport = {
  /**
   * Index inside the cleaned/normalized rows used for start-point detection.
   */
  selectedStartIndex: number | null;

  /**
   * Original source row index from the uploaded file or scale export.
   */
  selectedOriginalIndex?: number;

  /**
   * Backward-compatible aliases used by UI fallback helpers.
   */
  originalStartIndex?: number;
  originalStartRow?: number;

  selectedStartTime?: number;
  selectedStartMass?: number;
  selectedStartVolume?: number;
  selectedStartTOverV?: number;

  /**
   * Backward-compatible aliases used by older UI components.
   */
  startTimeSeconds?: number;
  startMassG?: number;
  startVolumeMl?: number;

  confidence: number;
  confidenceGrade: StartPointConfidenceGrade;

  rejectedStartupRows: number;
  removedStartupRows?: number;

  reason: string;
  explanation?: string;
  summary?: string;

  reasonCodes: StartPointReasonCode[];
  warnings: string[];

  alternatives: StartPointCandidateSummary[];

  thresholds: {
    minMassG: number;
    minVolumeMl: number;
    minConsecutiveIncreasingPoints: number;
    maxEarlyTOverV: number;
    massNoiseToleranceG: number;
    minTimeDeltaS: number;
  };
};

export type WindowRejectionReason = {
  code: WindowRejectionReasonCode;
  severity: DetectionWarningSeverity;
  message: string;

  actualValue?: number;
  thresholdValue?: number;
};

export type WindowRejectionRecord = {
  startIndex: number;
  endIndex: number;
  size: number;

  status: "accepted" | "rejected" | "candidate" | "selected";

  reasons: WindowRejectionReason[];

  regression?: RegressionResult;

  r2?: number;
  slope?: number;
  intercept?: number;

  curvedPointRatio?: number;
  expertScore?: number;

  passedCurvatureCheck?: boolean;
  passedR2Check?: boolean;
  hasPositiveSlope?: boolean;
};

export type WindowRejectionSummary = {
  totalWindows: number;
  acceptedWindows: number;
  rejectedWindows: number;
  candidateWindows: number;
  selectedWindows: number;

  rejectionCountsByReason: Record<WindowRejectionReasonCode, number>;

  topReasons: Array<{
    code: WindowRejectionReasonCode;
    count: number;
  }>;
};

export type WindowRejectionReport = {
  records: WindowRejectionRecord[];
  summary: WindowRejectionSummary;
};

export type LinearRegionSuccessResult = {
  success: true;

  regionStartIndex: number;
  regionEndIndex: number;

  /**
   * Boundary indexes in the rows passed to the detection engine.
   */
  originalStartIndex: number;
  originalEndIndex: number;

  /**
   * Final raw-data regression:
   * t/V = slope * V + intercept
   */
  slope: number;
  intercept: number;
  r2: number;

  pointsUsed: number;

  /**
   * 0–100 engine confidence score.
   */
  reliabilityScore: number;

  fittedLine: FittedLinePoint[];

  selectedCandidate: CandidateWindow;
  alternativeCandidates: CandidateWindow[];

  /**
   * Secondary early-region suggestion returned by selectionLogic.
   */
  earlyLinearRegionSuggestion?: EarlyLinearRegionSuggestion;

  /**
   * Backward-compatible simple candidate for older UI code.
   */
  earlyLinearSuggestion?: CandidateWindow;

  /**
   * Structured candidate suggestions for cards / overlays.
   */
  candidateSuggestionSummary?: CandidateSuggestionSummary;

  warnings: DetectionWarning[];
  meta: DetectionMeta;

  explanation: string;

  bootstrap?: BootstrapSummary;
  industrialDecision?: IndustrialDecisionSummary;
  dataQuality?: DataQualitySummary;
  ransac?: RansacSummary;
  windowRejectionReport?: WindowRejectionReport;
  adaptiveThreshold?: AdaptiveThresholdSummary;
  startPointDetection?: StartPointDetectionReport;
};

export type LinearRegionFailureResult = {
  success: false;

  reason: string;

  warnings: DetectionWarning[];
  meta?: Partial<DetectionMeta>;

  /**
   * Best candidate found, even if it failed final acceptance.
   */
  bestCandidate?: CandidateWindow;
  alternativeCandidates?: CandidateWindow[];

  /**
   * Secondary early-region suggestion returned by selectionLogic.
   */
  earlyLinearRegionSuggestion?: EarlyLinearRegionSuggestion;

  /**
   * Backward-compatible simple candidate for older UI code.
   */
  earlyLinearSuggestion?: CandidateWindow;

  /**
   * Structured candidate suggestions for cards / overlays.
   */
  candidateSuggestionSummary?: CandidateSuggestionSummary;

  industrialDecision?: IndustrialDecisionSummary;
  dataQuality?: DataQualitySummary;
  ransac?: RansacSummary;
  windowRejectionReport?: WindowRejectionReport;
  adaptiveThreshold?: AdaptiveThresholdSummary;
  startPointDetection?: StartPointDetectionReport;
};

export type LinearRegionResult =
  | LinearRegionSuccessResult
  | LinearRegionFailureResult;

export type DetectionConfig = {
  /**
   * First percentage of data excluded by physics.
   * Example: 0.12 = first 12%.
   */
  startupCutoffRatio: number;

  /**
   * Minimum window size as percentage of total points.
   */
  minWindowRatio: number;

  /**
   * Maximum window size as percentage of total points.
   */
  maxWindowRatio: number;

  /**
   * Strict automatic acceptance threshold.
   */
  strictR2Threshold: number;

  /**
   * Fallback threshold when data is noisy but still potentially usable.
   */
  relaxedR2Threshold: number;

  /**
   * Maximum allowed curved point ratio inside a candidate window.
   */
  maxCurvedPointRatio: number;

  /**
   * Smoothing window size used only for detection.
   */
  smoothingWindowSize: number;

  /**
   * Minimum absolute number of valid points required.
   */
  minValidPoints: number;
};

/**
 * Optional physical values entered by the user.
 *
 * These inputs are not needed for plotting the curve.
 * They are used only for Rm and rc / alpha calculations.
 */
export type FiltrationPhysicalInputs = {
  pressureDifferenceBar?: number;
  pressureDifferencePa?: number;

  /**
   * Alias used by resistanceCalculations.ts.
   */
  pressureDropPa?: number;

  liquidViscosityCp?: number;
  liquidViscosityPaS?: number;

  /**
   * Alias used by resistanceCalculations.ts.
   */
  viscosityPaS?: number;

  cakeHeightMm?: number;
  cakeHeightM?: number;

  cakeWeightG?: number;
  cakeWeightKg?: number;

  cakeDensityGPerCm3?: number;
  cakeDensityKgPerM3?: number;

  /**
   * Concentration factor / cake concentration used for rc calculation.
   * Unit: kg/m³ when entered directly.
   */
  cakeConcentrationKgPerM3?: number;

  filterDiameterCm?: number;
  filterDiameterM?: number;

  filterAreaCm2?: number;
  filterAreaM2?: number;

  /**
   * Optional override for final filtrate volume.
   * If not entered, the system can use the maximum uploaded volume.
   */
  finalFiltrateVolumeMl?: number;
  finalFiltrateVolumeM3?: number;
};

export type FiltrationResistanceResult = {
  regressionSlopeB_SPerM6: number;
  regressionInterceptA_SPerM3: number;

  pressureDifferencePa?: number;

  /**
   * Alias kept so older UI code does not break.
   */
  pressureDropPa?: number;

  viscosityPaS?: number;
  filterAreaM2?: number;

  cakeHeightM?: number;
  cakeVolumeM3?: number;
  concentrationFactorK?: number;

  filterMediumResistanceRm_1PerM?: number;
  specificCakeResistanceRc_1PerM2?: number;

  warnings: string[];
};