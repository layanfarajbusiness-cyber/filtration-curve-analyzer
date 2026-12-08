import type { DetectionConfig } from "./types";
import { DEFAULT_DETECTION_CONFIG } from "./constants";
import {
  DEFAULT_DATA_QUALITY_CONFIG,
  type DataQualityConfig,
} from "./dataQuality";
import {
  DEFAULT_INDUSTRIAL_DECISION_CONFIG,
  type IndustrialDecisionConfig,
} from "./industrialDecision";
import {
  DEFAULT_BOOTSTRAP_CONFIDENCE_CONFIG,
  type BootstrapConfidenceConfig,
} from "./bootstrapConfidence";
import {
  DEFAULT_REAL_WORLD_PREPROCESS_CONFIG,
  type RealWorldPreprocessConfig,
} from "./realWorldPreprocess";
import {
  DEFAULT_RANSAC_REGRESSION_CONFIG,
  type RansacRegressionConfig,
} from "./ransacRegression";
import {
  DEFAULT_RANSAC_AGREEMENT_CONFIG,
  type RansacAgreementConfig,
} from "./ransacAgreement";
import {
  DEFAULT_ADAPTIVE_THRESHOLD_CONFIG,
  type AdaptiveThresholdConfig,
} from "./adaptiveThreshold";

export type MassUnit = "g" | "kg";
export type VolumeUnit = "mL" | "L" | "m3";
export type TimeUnit = "s" | "min" | "h";

export type IndustrialFilterConfig = {
  units: {
    massUnit: MassUnit;
    volumeUnit: VolumeUnit;
    timeUnit: TimeUnit;
  };

  /**
   * Used when volume is estimated from mass.
   * For water-like filtrate: 1 g/mL.
   */
  densityGPerMl: number;

  detection: DetectionConfig;
  realWorldPreprocess: RealWorldPreprocessConfig;
  dataQuality: DataQualityConfig;
  bootstrap: BootstrapConfidenceConfig;
  industrialDecision: IndustrialDecisionConfig;

  /**
   * Adaptive threshold layer used to adjust the R² acceptance threshold
   * according to data quality and noise level.
   */
  adaptiveThreshold: AdaptiveThresholdConfig;

  /**
   * Robust regression layer used to validate the selected physical region
   * against outliers, spikes, and messy real-world data.
   */
  ransac: RansacRegressionConfig;

  /**
   * Compares the physical sliding-window region with the RANSAC robust line.
   */
  ransacAgreement: RansacAgreementConfig;
};

export const DEFAULT_INDUSTRIAL_FILTER_CONFIG: IndustrialFilterConfig = {
  units: {
    massUnit: "g",
    volumeUnit: "mL",
    timeUnit: "s",
  },

  densityGPerMl: 1,

  detection: DEFAULT_DETECTION_CONFIG,

  realWorldPreprocess: {
    ...DEFAULT_REAL_WORLD_PREPROCESS_CONFIG,
    densityGPerMl: 1,
  },

  dataQuality: DEFAULT_DATA_QUALITY_CONFIG,

  bootstrap: DEFAULT_BOOTSTRAP_CONFIDENCE_CONFIG,

  industrialDecision: DEFAULT_INDUSTRIAL_DECISION_CONFIG,

  adaptiveThreshold: DEFAULT_ADAPTIVE_THRESHOLD_CONFIG,

  ransac: DEFAULT_RANSAC_REGRESSION_CONFIG,

  ransacAgreement: DEFAULT_RANSAC_AGREEMENT_CONFIG,
};

function toNumber(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : NaN;
  }

  if (typeof value === "string") {
    const parsed = Number(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  return NaN;
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function positiveNumberOrDefault(value: unknown, fallback: number): number {
  const parsed = toNumber(value);
  return parsed > 0 ? parsed : fallback;
}

function nonNegativeNumberOrDefault(value: unknown, fallback: number): number {
  const parsed = toNumber(value);
  return parsed >= 0 ? parsed : fallback;
}

function integerOrDefault(value: unknown, fallback: number): number {
  const parsed = toNumber(value);
  return Number.isFinite(parsed) ? Math.floor(parsed) : fallback;
}

function booleanOrDefault(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function clamp(value: unknown, min: number, max: number): number {
  const parsed = toNumber(value);

  if (!Number.isFinite(parsed)) {
    return min;
  }

  return Math.max(min, Math.min(max, parsed));
}

function sanitizeUnits(
  units?: Partial<IndustrialFilterConfig["units"]>
): IndustrialFilterConfig["units"] {
  return {
    massUnit:
      units?.massUnit === "kg" || units?.massUnit === "g"
        ? units.massUnit
        : DEFAULT_INDUSTRIAL_FILTER_CONFIG.units.massUnit,

    volumeUnit:
      units?.volumeUnit === "mL" ||
      units?.volumeUnit === "L" ||
      units?.volumeUnit === "m3"
        ? units.volumeUnit
        : DEFAULT_INDUSTRIAL_FILTER_CONFIG.units.volumeUnit,

    timeUnit:
      units?.timeUnit === "s" ||
      units?.timeUnit === "min" ||
      units?.timeUnit === "h"
        ? units.timeUnit
        : DEFAULT_INDUSTRIAL_FILTER_CONFIG.units.timeUnit,
  };
}

function sanitizeDetectionConfig(
  config?: Partial<DetectionConfig>
): DetectionConfig {
  const base = DEFAULT_INDUSTRIAL_FILTER_CONFIG.detection;

  const strictR2Threshold = clamp(
    config?.strictR2Threshold ?? base.strictR2Threshold,
    0.9,
    1
  );

  const relaxedR2Threshold = clamp(
    config?.relaxedR2Threshold ?? base.relaxedR2Threshold,
    0.8,
    strictR2Threshold
  );

  const minWindowRatio = clamp(
    config?.minWindowRatio ?? base.minWindowRatio,
    0.05,
    0.8
  );

  const maxWindowRatio = clamp(
    config?.maxWindowRatio ?? base.maxWindowRatio,
    Math.max(0.1, minWindowRatio),
    1
  );

  return {
    startupCutoffRatio: clamp(
      config?.startupCutoffRatio ?? base.startupCutoffRatio,
      0,
      0.5
    ),

    minWindowRatio,
    maxWindowRatio,

    strictR2Threshold,
    relaxedR2Threshold,

    maxCurvedPointRatio: clamp(
      config?.maxCurvedPointRatio ?? base.maxCurvedPointRatio,
      0,
      0.8
    ),

    smoothingWindowSize: Math.max(
      3,
      integerOrDefault(config?.smoothingWindowSize, base.smoothingWindowSize)
    ),

    minValidPoints: Math.max(
      5,
      integerOrDefault(config?.minValidPoints, base.minValidPoints)
    ),
  };
}

function sanitizeRealWorldPreprocessConfig(params: {
  config?: Partial<RealWorldPreprocessConfig>;
  densityGPerMl: number;
}): RealWorldPreprocessConfig {
  const config = params.config ?? {};

  return {
    densityGPerMl: positiveNumberOrDefault(
      params.densityGPerMl,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.densityGPerMl
    ),

    minVolumeMl: positiveNumberOrDefault(
      config.minVolumeMl,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.minVolumeMl
    ),

    startupMassThresholdG: positiveNumberOrDefault(
      config.startupMassThresholdG,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.startupMassThresholdG
    ),

    minConsecutiveIncreasingPoints: Math.max(
      2,
      Math.floor(
        positiveNumberOrDefault(
          config.minConsecutiveIncreasingPoints,
          DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.minConsecutiveIncreasingPoints
        )
      )
    ),

    maxFlowSpikeMultiplier: positiveNumberOrDefault(
      config.maxFlowSpikeMultiplier,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.maxFlowSpikeMultiplier
    ),

    minFlowRatioToMedian: nonNegativeNumberOrDefault(
      config.minFlowRatioToMedian,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.minFlowRatioToMedian
    ),

    maxTOverVMultiplier: positiveNumberOrDefault(
      config.maxTOverVMultiplier,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.maxTOverVMultiplier
    ),

    removeSpikes: booleanOrDefault(
      config.removeSpikes,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.removeSpikes
    ),

    trimBeforeDetectedStart: booleanOrDefault(
      config.trimBeforeDetectedStart,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.trimBeforeDetectedStart
    ),

    resetFromDetectedStart: booleanOrDefault(
      config.resetFromDetectedStart,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.resetFromDetectedStart
    ),

    removeTinyVolumeRows: booleanOrDefault(
      config.removeTinyVolumeRows,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.removeTinyVolumeRows
    ),

    removeNonIncreasingRows: booleanOrDefault(
      config.removeNonIncreasingRows,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.removeNonIncreasingRows
    ),

    removeAbnormalTOverVRows: booleanOrDefault(
      config.removeAbnormalTOverVRows,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.removeAbnormalTOverVRows
    ),
  };
}

function sanitizeDataQualityConfig(
  config?: Partial<DataQualityConfig>
): DataQualityConfig {
  const base = DEFAULT_INDUSTRIAL_FILTER_CONFIG.dataQuality;

  return {
    minRequiredPoints: Math.max(
      5,
      integerOrDefault(config?.minRequiredPoints, base.minRequiredPoints)
    ),

    tOverVToleranceRatio: clamp(
      config?.tOverVToleranceRatio ?? base.tOverVToleranceRatio,
      0,
      1
    ),

    extremeTOverVMultiplier: Math.max(
      2,
      positiveNumberOrDefault(
        config?.extremeTOverVMultiplier,
        base.extremeTOverVMultiplier
      )
    ),

    flowSpikeMultiplier: Math.max(
      2,
      positiveNumberOrDefault(
        config?.flowSpikeMultiplier,
        base.flowSpikeMultiplier
      )
    ),

    flowDropRatio: clamp(config?.flowDropRatio ?? base.flowDropRatio, 0, 1),

    minVolumeRange: positiveNumberOrDefault(
      config?.minVolumeRange,
      base.minVolumeRange
    ),

    minTimeRange: positiveNumberOrDefault(
      config?.minTimeRange,
      base.minTimeRange
    ),
  };
}

function sanitizeBootstrapConfig(
  config?: Partial<BootstrapConfidenceConfig>
): BootstrapConfidenceConfig {
  const base = DEFAULT_INDUSTRIAL_FILTER_CONFIG.bootstrap;

  return {
    iterations: Math.max(100, integerOrDefault(config?.iterations, base.iterations)),

    confidenceLevel: clamp(
      config?.confidenceLevel ?? base.confidenceLevel,
      0.8,
      0.999
    ),

    minSuccessfulIterations: Math.max(
      30,
      integerOrDefault(
        config?.minSuccessfulIterations,
        base.minSuccessfulIterations
      )
    ),

    minPoints: Math.max(3, integerOrDefault(config?.minPoints, base.minPoints)),
  };
}

function sanitizeIndustrialDecisionConfig(
  config?: Partial<IndustrialDecisionConfig>
): IndustrialDecisionConfig {
  const base = DEFAULT_INDUSTRIAL_FILTER_CONFIG.industrialDecision;

  const minConfirmedR2 = clamp(
    config?.minConfirmedR2 ?? base.minConfirmedR2,
    0.8,
    1
  );

  const minReviewR2 = clamp(
    config?.minReviewR2 ?? base.minReviewR2,
    0.5,
    minConfirmedR2
  );

  const minConfirmedReliabilityScore = clamp(
    config?.minConfirmedReliabilityScore ??
      base.minConfirmedReliabilityScore,
    0,
    100
  );

  const minReviewReliabilityScore = clamp(
    config?.minReviewReliabilityScore ?? base.minReviewReliabilityScore,
    0,
    minConfirmedReliabilityScore
  );

  const minConfirmedDataQualityScore = clamp(
    config?.minConfirmedDataQualityScore ??
      base.minConfirmedDataQualityScore,
    0,
    100
  );

  const minReviewDataQualityScore = clamp(
    config?.minReviewDataQualityScore ?? base.minReviewDataQualityScore,
    0,
    minConfirmedDataQualityScore
  );

  return {
    minConfirmedReliabilityScore,
    minReviewReliabilityScore,

    minConfirmedR2,
    minReviewR2,

    minConfirmedDataQualityScore,
    minReviewDataQualityScore,

    minRegionPointRatio: clamp(
      config?.minRegionPointRatio ?? base.minRegionPointRatio,
      0,
      1
    ),

    requireRansacAgreementForConfirmation: booleanOrDefault(
      config?.requireRansacAgreementForConfirmation,
      base.requireRansacAgreementForConfirmation
    ),

    minConfirmedRansacAgreementScore: clamp(
      config?.minConfirmedRansacAgreementScore ??
        base.minConfirmedRansacAgreementScore,
      0,
      100
    ),

    minReviewRansacAgreementScore: clamp(
      config?.minReviewRansacAgreementScore ??
        base.minReviewRansacAgreementScore,
      0,
      100
    ),
  };
}

function sanitizeAdaptiveThresholdConfig(
  config?: Partial<AdaptiveThresholdConfig>
): AdaptiveThresholdConfig {
  const base = DEFAULT_INDUSTRIAL_FILTER_CONFIG.adaptiveThreshold;

  const strictR2Threshold = clamp(
    config?.strictR2Threshold ?? base.strictR2Threshold,
    0.9,
    1
  );

  const minimumAdaptiveR2Threshold = clamp(
    config?.minimumAdaptiveR2Threshold ?? base.minimumAdaptiveR2Threshold,
    0.8,
    strictR2Threshold
  );

  const slightRelaxationR2Threshold = clamp(
    config?.slightRelaxationR2Threshold ??
      base.slightRelaxationR2Threshold,
    minimumAdaptiveR2Threshold,
    strictR2Threshold
  );

  const moderateRelaxationR2Threshold = clamp(
    config?.moderateRelaxationR2Threshold ??
      base.moderateRelaxationR2Threshold,
    minimumAdaptiveR2Threshold,
    slightRelaxationR2Threshold
  );

  return {
    enabled: booleanOrDefault(config?.enabled, base.enabled),

    strictR2Threshold,
    minimumAdaptiveR2Threshold,
    slightRelaxationR2Threshold,
    moderateRelaxationR2Threshold,

    minDataQualityForRelaxation: clamp(
      config?.minDataQualityForRelaxation ??
        base.minDataQualityForRelaxation,
      0,
      100
    ),

    minDataQualityForReview: clamp(
      config?.minDataQualityForReview ?? base.minDataQualityForReview,
      0,
      100
    ),

    minUsablePoints: Math.max(
      5,
      integerOrDefault(config?.minUsablePoints, base.minUsablePoints)
    ),

    forceReviewWhenRelaxed: booleanOrDefault(
      config?.forceReviewWhenRelaxed,
      base.forceReviewWhenRelaxed
    ),
  };
}

function sanitizeRansacConfig(
  config?: Partial<RansacRegressionConfig>
): RansacRegressionConfig {
  const base = DEFAULT_INDUSTRIAL_FILTER_CONFIG.ransac;

  return {
    enabled: booleanOrDefault(config?.enabled, base.enabled),

    iterations: Math.max(50, integerOrDefault(config?.iterations, base.iterations)),

    minPoints: Math.max(3, integerOrDefault(config?.minPoints, base.minPoints)),

    sampleSize: 2,

    residualThresholdRatio: clamp(
      config?.residualThresholdRatio ?? base.residualThresholdRatio,
      0.001,
      0.5
    ),

    minInlierCount: Math.max(
      3,
      integerOrDefault(config?.minInlierCount, base.minInlierCount)
    ),

    minInlierRatio: clamp(
      config?.minInlierRatio ?? base.minInlierRatio,
      0.05,
      1
    ),

    requirePositiveSlope: booleanOrDefault(
      config?.requirePositiveSlope,
      base.requirePositiveSlope
    ),

    randomSeed:
      typeof config?.randomSeed === "number" &&
      Number.isFinite(config.randomSeed)
        ? config.randomSeed
        : base.randomSeed,
  };
}

function sanitizeRansacAgreementConfig(
  config?: Partial<RansacAgreementConfig>
): RansacAgreementConfig {
  const base = DEFAULT_INDUSTRIAL_FILTER_CONFIG.ransacAgreement;

  return {
    enabled: booleanOrDefault(config?.enabled, base.enabled),

    maxSlopeDifferenceRatio: clamp(
      config?.maxSlopeDifferenceRatio ?? base.maxSlopeDifferenceRatio,
      0,
      2
    ),

    maxInterceptDifferenceRatio: clamp(
      config?.maxInterceptDifferenceRatio ??
        base.maxInterceptDifferenceRatio,
      0,
      5
    ),

    minSelectedRegionInlierCoverage: clamp(
      config?.minSelectedRegionInlierCoverage ??
        base.minSelectedRegionInlierCoverage,
      0,
      1
    ),

    minAgreementScore: clamp(
      config?.minAgreementScore ?? base.minAgreementScore,
      0,
      100
    ),
  };
}

export function createIndustrialFilterConfig(
  override?: Partial<IndustrialFilterConfig>
): IndustrialFilterConfig {
  const densityGPerMl = isPositiveNumber(override?.densityGPerMl)
    ? override.densityGPerMl
    : positiveNumberOrDefault(
        override?.realWorldPreprocess?.densityGPerMl,
        DEFAULT_INDUSTRIAL_FILTER_CONFIG.densityGPerMl
      );

  return {
    units: sanitizeUnits(override?.units),

    densityGPerMl,

    detection: sanitizeDetectionConfig(override?.detection),

    realWorldPreprocess: sanitizeRealWorldPreprocessConfig({
      config: override?.realWorldPreprocess,
      densityGPerMl,
    }),

    dataQuality: sanitizeDataQualityConfig(override?.dataQuality),

    bootstrap: sanitizeBootstrapConfig(override?.bootstrap),

    industrialDecision: sanitizeIndustrialDecisionConfig(
      override?.industrialDecision
    ),

    adaptiveThreshold: sanitizeAdaptiveThresholdConfig(
      override?.adaptiveThreshold
    ),

    ransac: sanitizeRansacConfig(override?.ransac),

    ransacAgreement: sanitizeRansacAgreementConfig(
      override?.ransacAgreement
    ),
  };
}

export function mergeIndustrialFilterConfig(
  current: IndustrialFilterConfig,
  update: Partial<IndustrialFilterConfig>
): IndustrialFilterConfig {
  return createIndustrialFilterConfig({
    units: {
      ...current.units,
      ...update.units,
    },

    densityGPerMl: update.densityGPerMl ?? current.densityGPerMl,

    detection: {
      ...current.detection,
      ...update.detection,
    },

    realWorldPreprocess: {
      ...current.realWorldPreprocess,
      ...update.realWorldPreprocess,
    },

    dataQuality: {
      ...current.dataQuality,
      ...update.dataQuality,
    },

    bootstrap: {
      ...current.bootstrap,
      ...update.bootstrap,
    },

    industrialDecision: {
      ...current.industrialDecision,
      ...update.industrialDecision,
    },

    adaptiveThreshold: {
      ...current.adaptiveThreshold,
      ...update.adaptiveThreshold,
    },

    ransac: {
      ...current.ransac,
      ...update.ransac,
    },

    ransacAgreement: {
      ...current.ransacAgreement,
      ...update.ransacAgreement,
    },
  });
}

export function getDefaultIndustrialFilterConfig(): IndustrialFilterConfig {
  return createIndustrialFilterConfig();
}