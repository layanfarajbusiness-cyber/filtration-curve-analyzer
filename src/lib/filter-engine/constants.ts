import type { DetectionConfig } from "./types";

/**
 * Core linear-region detection defaults.
 *
 * These values are intentionally conservative:
 * - strict enough to avoid false automatic acceptance
 * - flexible enough to allow real-world noisy data through relaxed review paths
 */
export const DEFAULT_DETECTION_CONFIG: DetectionConfig = {
  /**
   * Exclude the early unstable part of the experiment.
   *
   * Typical startup effects:
   * - filter cloth wetting
   * - pressure stabilization
   * - pipe filling
   * - unstable initial flow
   * - cake not yet formed
   */
  startupCutoffRatio: 0.12,

  /**
   * Minimum candidate window length as a ratio of the full dataset.
   *
   * Prevents tiny windows from producing fake-perfect R² values.
   */
  minWindowRatio: 0.15,

  /**
   * Maximum candidate window length as a ratio of the full dataset.
   *
   * Prevents the algorithm from forcing one line over the entire curve,
   * including startup and late-stage distortion.
   */
  maxWindowRatio: 0.8,

  /**
   * High-confidence automatic acceptance threshold.
   *
   * A region passing this threshold can be considered strongly linear,
   * assuming other physical and residual checks also pass.
   */
  strictR2Threshold: 0.998,

  /**
   * Review-level fallback threshold.
   *
   * Used when real-world noise prevents strict acceptance but the region may
   * still be useful for engineering review.
   */
  relaxedR2Threshold: 0.995,

  /**
   * Maximum fraction of points inside a candidate window that may be marked
   * as curved by the curvature filter.
   *
   * Example:
   * 0.10 = reject windows where more than 10% of points are curved.
   */
  maxCurvedPointRatio: 0.1,

  /**
   * Smoothing window used only for detection.
   *
   * Final reported regression must always use raw measured t/V values,
   * not smoothed values.
   */
  smoothingWindowSize: 5,

  /**
   * Minimum valid points required after preprocessing.
   */
  minValidPoints: 6,
};

/**
 * Absolute minimum candidate-window size.
 *
 * Even if minWindowRatio produces a smaller value, this protects the engine
 * from fitting meaningless tiny samples.
 */
export const MIN_WINDOW_ABSOLUTE_SIZE = 4;

/**
 * Adaptive curvature threshold ratio.
 *
 * Used to determine which points are geometrically too curved to belong
 * to the linear region.
 */
export const CURVATURE_THRESHOLD_RATIO = 0.05;

/**
 * Numerical guard for divisions and near-zero comparisons.
 */
export const VERY_SMALL_NUMBER = 1e-12;

/**
 * Residual warning threshold.
 *
 * If the maximum normalized residual exceeds this value, the selected line
 * should be treated with caution.
 */
export const RESIDUAL_WARNING_RATIO = 0.08;

/**
 * Region length warning threshold.
 *
 * If the selected region uses less than this fraction of available points,
 * reliability should be reduced.
 */
export const SHORT_REGION_RATIO = 0.18;

/**
 * Maximum number of alternative candidate regions returned for review.
 */
export const MAX_ALTERNATIVE_CANDIDATES = 3;

/**
 * Industrial review thresholds.
 *
 * These are not used to detect the line directly.
 * They support final decision logic such as:
 * - confirmed
 * - review_required
 * - rejected
 */
export const INDUSTRIAL_REVIEW_THRESHOLDS = {
  confirmedReliabilityScore: 85,
  reviewReliabilityScore: 60,

  confirmedR2: 0.995,
  reviewR2: 0.98,

  confirmedDataQualityScore: 75,
  reviewDataQualityScore: 45,

  maxBootstrapInstabilityForConfirmed: 30,
  maxBootstrapInstabilityForReview: 65,
};

/**
 * Real-world preprocessing defaults.
 *
 * These protect the engine from typical lab/export issues such as scale noise,
 * tiny early volumes, and abnormal t/V values.
 */
export const REAL_WORLD_DEFAULTS = {
  densityGPerMl: 1,
  minVolumeMl: 0.5,
  startupMassThresholdG: 0.5,
  minConsecutiveIncreasingPoints: 3,
  maxFlowSpikeMultiplier: 8,
  minFlowRatioToMedian: 0.03,
  maxTOverVMultiplier: 20,
};

/**
 * Bootstrap confidence defaults.
 */
export const BOOTSTRAP_DEFAULTS = {
  iterations: 500,
  confidenceLevel: 0.95,
  minSuccessfulIterations: 100,
  minPoints: 5,
};

/**
 * Engine version for audit trail and diagnostics.
 */
export const ENGINE_VERSION = "filter-linear-region-engine-v2-industrial";