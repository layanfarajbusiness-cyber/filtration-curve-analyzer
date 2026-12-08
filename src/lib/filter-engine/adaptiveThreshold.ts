import type { DetectionConfig, DetectionWarningSeverity } from "./types";
import type { DataQualityReport } from "./dataQuality";

export type AdaptiveNoiseLevel =
  | "clean"
  | "low"
  | "moderate"
  | "high"
  | "severe";

export type AdaptiveThresholdMode =
  | "strict"
  | "slightly_relaxed"
  | "relaxed"
  | "review_only"
  | "blocked";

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

export type AdaptiveThresholdConfig = {
  enabled: boolean;

  /**
   * Never use a threshold higher than this when strict mode is selected.
   */
  strictR2Threshold: number;

  /**
   * Never relax below this threshold automatically.
   */
  minimumAdaptiveR2Threshold: number;

  /**
   * Used when the data is slightly noisy but still very trustworthy.
   */
  slightRelaxationR2Threshold: number;

  /**
   * Used when the data has moderate noise but enough evidence remains.
   */
  moderateRelaxationR2Threshold: number;

  /**
   * Below this data-quality score, adaptive relaxation is blocked.
   */
  minDataQualityForRelaxation: number;

  /**
   * Below this score, automatic use is blocked completely.
   */
  minDataQualityForReview: number;

  /**
   * Minimum usable rows required before any adaptive decision.
   */
  minUsablePoints: number;

  /**
   * If true, moderate/high noise can still pass detection,
   * but the industrial decision must require engineer review.
   */
  forceReviewWhenRelaxed: boolean;
};

export type AdaptiveThresholdInput = {
  totalUsablePoints: number;
  detectionConfig: DetectionConfig;
  dataQuality: DataQualityReport;
  config?: Partial<AdaptiveThresholdConfig>;
};

export type AdaptiveThresholdResult = {
  enabled: boolean;

  mode: AdaptiveThresholdMode;
  noiseLevel: AdaptiveNoiseLevel;

  /**
   * Final R² threshold that should be used by candidate selection.
   */
  r2Threshold: number;

  /**
   * Original strict threshold from detection config.
   */
  originalStrictR2Threshold: number;

  /**
   * Original relaxed threshold from detection config.
   */
  originalRelaxedR2Threshold: number;

  /**
   * True means the threshold was relaxed because the dataset had controlled noise.
   */
  thresholdWasRelaxed: boolean;

  /**
   * True means detection can continue but automatic confirmation should be blocked.
   */
  engineerReviewRequired: boolean;

  /**
   * True means the system should not use automatic detection.
   */
  automaticDetectionBlocked: boolean;

  confidenceModifier: number;

  reasons: AdaptiveThresholdReason[];

  explanation: string;
};

export const DEFAULT_ADAPTIVE_THRESHOLD_CONFIG: AdaptiveThresholdConfig = {
  enabled: true,

  strictR2Threshold: 0.998,
  minimumAdaptiveR2Threshold: 0.995,

  slightRelaxationR2Threshold: 0.997,
  moderateRelaxationR2Threshold: 0.995,

  minDataQualityForRelaxation: 65,
  minDataQualityForReview: 45,

  minUsablePoints: 10,

  forceReviewWhenRelaxed: true,
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function clampScore(value: number): number {
  return clamp(Math.round(value), 0, 100);
}

function mergeConfig(
  config?: Partial<AdaptiveThresholdConfig>
): AdaptiveThresholdConfig {
  const merged = {
    ...DEFAULT_ADAPTIVE_THRESHOLD_CONFIG,
    ...config,
  };

  const strictR2Threshold = clamp(
    merged.strictR2Threshold,
    0.9,
    1
  );

  const minimumAdaptiveR2Threshold = clamp(
    merged.minimumAdaptiveR2Threshold,
    0.8,
    strictR2Threshold
  );

  const slightRelaxationR2Threshold = clamp(
    merged.slightRelaxationR2Threshold,
    minimumAdaptiveR2Threshold,
    strictR2Threshold
  );

  const moderateRelaxationR2Threshold = clamp(
    merged.moderateRelaxationR2Threshold,
    minimumAdaptiveR2Threshold,
    slightRelaxationR2Threshold
  );

  return {
    enabled: typeof merged.enabled === "boolean" ? merged.enabled : true,

    strictR2Threshold,
    minimumAdaptiveR2Threshold,
    slightRelaxationR2Threshold,
    moderateRelaxationR2Threshold,

    minDataQualityForRelaxation: clamp(
      merged.minDataQualityForRelaxation,
      0,
      100
    ),

    minDataQualityForReview: clamp(
      merged.minDataQualityForReview,
      0,
      100
    ),

    minUsablePoints: Math.max(
      5,
      Math.floor(merged.minUsablePoints)
    ),

    forceReviewWhenRelaxed:
      typeof merged.forceReviewWhenRelaxed === "boolean"
        ? merged.forceReviewWhenRelaxed
        : true,
  };
}

function createReason(params: {
  code: AdaptiveThresholdReasonCode;
  severity: DetectionWarningSeverity;
  message: string;
  actualValue?: number;
  thresholdValue?: number;
}): AdaptiveThresholdReason {
  return {
    code: params.code,
    severity: params.severity,
    message: params.message,
    actualValue: params.actualValue,
    thresholdValue: params.thresholdValue,
  };
}

function hasIssueSeverity(
  dataQuality: DataQualityReport,
  severity: "critical" | "high" | "medium" | "low"
): boolean {
  return dataQuality.issues.some((issue) => issue.severity === severity);
}

function countIssueMessagesContaining(
  dataQuality: DataQualityReport,
  keywords: string[]
): number {
  const normalizedKeywords = keywords.map((keyword) =>
    keyword.toLowerCase()
  );

  return dataQuality.issues.filter((issue) => {
    const text = `${issue.code} ${issue.message}`.toLowerCase();

    return normalizedKeywords.some((keyword) => text.includes(keyword));
  }).length;
}

function estimateNoiseLevel(params: {
  dataQuality: DataQualityReport;
  totalUsablePoints: number;
  config: AdaptiveThresholdConfig;
}): {
  noiseLevel: AdaptiveNoiseLevel;
  reasons: AdaptiveThresholdReason[];
} {
  const reasons: AdaptiveThresholdReason[] = [];
  const dataQuality = params.dataQuality;

  const hasCriticalIssue = hasIssueSeverity(dataQuality, "critical");
  const hasHighIssue = hasIssueSeverity(dataQuality, "high");

  const flowSpikeIssues = countIssueMessagesContaining(dataQuality, [
    "flow",
    "spike",
    "jump",
    "drop",
  ]);

  const abnormalTOverVIssues = countIssueMessagesContaining(dataQuality, [
    "t/v",
    "toverv",
    "time over volume",
    "extreme",
    "abnormal",
  ]);

  if (params.totalUsablePoints < params.config.minUsablePoints) {
    reasons.push(
      createReason({
        code: "TOO_FEW_POINTS",
        severity: "high",
        message: `Only ${params.totalUsablePoints} usable point(s) are available. Adaptive thresholding requires at least ${params.config.minUsablePoints}.`,
        actualValue: params.totalUsablePoints,
        thresholdValue: params.config.minUsablePoints,
      })
    );

    return {
      noiseLevel: "severe",
      reasons,
    };
  }

  if (hasCriticalIssue || dataQuality.grade === "unusable") {
    reasons.push(
      createReason({
        code: "CRITICAL_DATA_QUALITY",
        severity: "high",
        message:
          "Critical data-quality issues were detected. Adaptive threshold relaxation is blocked.",
        actualValue: dataQuality.score,
        thresholdValue: params.config.minDataQualityForReview,
      })
    );

    return {
      noiseLevel: "severe",
      reasons,
    };
  }

  if (dataQuality.score < params.config.minDataQualityForReview) {
    reasons.push(
      createReason({
        code: "LOW_DATA_QUALITY",
        severity: "high",
        message:
          "Data quality is below the minimum review threshold. Automatic detection should be blocked.",
        actualValue: dataQuality.score,
        thresholdValue: params.config.minDataQualityForReview,
      })
    );

    return {
      noiseLevel: "severe",
      reasons,
    };
  }

  if (
    hasHighIssue ||
    dataQuality.grade === "weak" ||
    dataQuality.score < params.config.minDataQualityForRelaxation
  ) {
    reasons.push(
      createReason({
        code: "HIGH_NOISE_REVIEW_ONLY",
        severity: "medium",
        message:
          "The data contains high noise or weak quality. Detection may continue only for engineering review.",
        actualValue: dataQuality.score,
        thresholdValue: params.config.minDataQualityForRelaxation,
      })
    );

    return {
      noiseLevel: "high",
      reasons,
    };
  }

  if (flowSpikeIssues > 0) {
    reasons.push(
      createReason({
        code: "MANY_FLOW_SPIKES",
        severity: "medium",
        message:
          "Flow instability was detected. The threshold may be relaxed only with review protection.",
        actualValue: flowSpikeIssues,
      })
    );
  }

  if (abnormalTOverVIssues > 0) {
    reasons.push(
      createReason({
        code: "ABNORMAL_T_OVER_V",
        severity: "medium",
        message:
          "Abnormal t/V behavior was detected. The threshold may be relaxed only with review protection.",
        actualValue: abnormalTOverVIssues,
      })
    );
  }

  if (
    dataQuality.grade === "acceptable" ||
    dataQuality.score < 75 ||
    flowSpikeIssues > 0 ||
    abnormalTOverVIssues > 0
  ) {
    return {
      noiseLevel: "moderate",
      reasons,
    };
  }

  if (dataQuality.grade === "good" || dataQuality.score < 90) {
    return {
      noiseLevel: "low",
      reasons,
    };
  }

  return {
    noiseLevel: "clean",
    reasons,
  };
}

function getThresholdForNoiseLevel(params: {
  noiseLevel: AdaptiveNoiseLevel;
  detectionConfig: DetectionConfig;
  config: AdaptiveThresholdConfig;
}): {
  mode: AdaptiveThresholdMode;
  r2Threshold: number;
  thresholdWasRelaxed: boolean;
  engineerReviewRequired: boolean;
  automaticDetectionBlocked: boolean;
  confidenceModifier: number;
  reasons: AdaptiveThresholdReason[];
} {
  const reasons: AdaptiveThresholdReason[] = [];

  const strictThreshold = clamp(
    params.detectionConfig.strictR2Threshold,
    0.9,
    1
  );

  const relaxedFloor = clamp(
    Math.max(
      params.detectionConfig.relaxedR2Threshold,
      params.config.minimumAdaptiveR2Threshold
    ),
    0.8,
    strictThreshold
  );

  switch (params.noiseLevel) {
    case "clean": {
      const r2Threshold = Math.max(
        strictThreshold,
        params.config.strictR2Threshold
      );

      reasons.push(
        createReason({
          code: "CLEAN_DATA_STRICT_THRESHOLD",
          severity: "low",
          message:
            "Data quality is clean, so the strict R² threshold is used.",
          actualValue: r2Threshold,
        })
      );

      return {
        mode: "strict",
        r2Threshold,
        thresholdWasRelaxed: false,
        engineerReviewRequired: false,
        automaticDetectionBlocked: false,
        confidenceModifier: 5,
        reasons,
      };
    }

    case "low": {
      const r2Threshold = clamp(
        params.config.slightRelaxationR2Threshold,
        relaxedFloor,
        strictThreshold
      );

      reasons.push(
        createReason({
          code: "LOW_NOISE_SLIGHT_RELAXATION",
          severity: "low",
          message:
            "Low controlled noise was detected, so a slight R² relaxation is allowed.",
          actualValue: r2Threshold,
          thresholdValue: strictThreshold,
        })
      );

      return {
        mode: r2Threshold < strictThreshold ? "slightly_relaxed" : "strict",
        r2Threshold,
        thresholdWasRelaxed: r2Threshold < strictThreshold,
        engineerReviewRequired:
          params.config.forceReviewWhenRelaxed &&
          r2Threshold < strictThreshold,
        automaticDetectionBlocked: false,
        confidenceModifier: r2Threshold < strictThreshold ? -3 : 0,
        reasons,
      };
    }

    case "moderate": {
      const r2Threshold = clamp(
        params.config.moderateRelaxationR2Threshold,
        relaxedFloor,
        strictThreshold
      );

      reasons.push(
        createReason({
          code: "MODERATE_NOISE_RELAXATION",
          severity: "medium",
          message:
            "Moderate noise was detected. The R² threshold is relaxed, but engineering review is required.",
          actualValue: r2Threshold,
          thresholdValue: strictThreshold,
        })
      );

      return {
        mode: "relaxed",
        r2Threshold,
        thresholdWasRelaxed: r2Threshold < strictThreshold,
        engineerReviewRequired: true,
        automaticDetectionBlocked: false,
        confidenceModifier: -8,
        reasons,
      };
    }

    case "high": {
      const r2Threshold = clamp(
        relaxedFloor,
        params.config.minimumAdaptiveR2Threshold,
        strictThreshold
      );

      return {
        mode: "review_only",
        r2Threshold,
        thresholdWasRelaxed: r2Threshold < strictThreshold,
        engineerReviewRequired: true,
        automaticDetectionBlocked: false,
        confidenceModifier: -15,
        reasons: [
          ...reasons,
          createReason({
            code: "HIGH_NOISE_REVIEW_ONLY",
            severity: "medium",
            message:
              "High noise was detected. The engine may provide a candidate, but automatic confirmation is blocked.",
            actualValue: r2Threshold,
            thresholdValue: strictThreshold,
          }),
        ],
      };
    }

    case "severe":
    default: {
      return {
        mode: "blocked",
        r2Threshold: strictThreshold,
        thresholdWasRelaxed: false,
        engineerReviewRequired: true,
        automaticDetectionBlocked: true,
        confidenceModifier: -30,
        reasons: [
          ...reasons,
          createReason({
            code: "SEVERE_NOISE_BLOCKED",
            severity: "high",
            message:
              "Noise or data-quality problems are too severe for automatic threshold relaxation.",
            actualValue: strictThreshold,
          }),
        ],
      };
    }
  }
}

function buildExplanation(params: {
  mode: AdaptiveThresholdMode;
  noiseLevel: AdaptiveNoiseLevel;
  r2Threshold: number;
  originalStrictR2Threshold: number;
  engineerReviewRequired: boolean;
  automaticDetectionBlocked: boolean;
}): string {
  if (params.automaticDetectionBlocked) {
    return (
      `Adaptive thresholding classified the dataset as ${params.noiseLevel}. ` +
      `Automatic detection is blocked and the strict threshold ${params.originalStrictR2Threshold.toFixed(
        6
      )} is preserved.`
    );
  }

  const reviewText = params.engineerReviewRequired
    ? " Engineering review is required before accepting the result."
    : " Automatic confirmation is allowed if the remaining industrial checks pass.";

  return (
    `Adaptive thresholding classified the dataset as ${params.noiseLevel}. ` +
    `Mode: ${params.mode}. ` +
    `R² threshold used for selection: ${params.r2Threshold.toFixed(6)} ` +
    `(original strict threshold: ${params.originalStrictR2Threshold.toFixed(
      6
    )}).` +
    reviewText
  );
}

export function calculateAdaptiveThreshold(
  input: AdaptiveThresholdInput
): AdaptiveThresholdResult {
  const config = mergeConfig(input.config);

  const originalStrictR2Threshold = input.detectionConfig.strictR2Threshold;
  const originalRelaxedR2Threshold = input.detectionConfig.relaxedR2Threshold;

  if (!config.enabled) {
    return {
      enabled: false,
      mode: "strict",
      noiseLevel: "clean",
      r2Threshold: originalStrictR2Threshold,
      originalStrictR2Threshold,
      originalRelaxedR2Threshold,
      thresholdWasRelaxed: false,
      engineerReviewRequired: false,
      automaticDetectionBlocked: false,
      confidenceModifier: 0,
      reasons: [
        createReason({
          code: "CLEAN_DATA_STRICT_THRESHOLD",
          severity: "low",
          message:
            "Adaptive thresholding is disabled. The strict R² threshold is used.",
          actualValue: originalStrictR2Threshold,
        }),
      ],
      explanation:
        "Adaptive thresholding is disabled. The strict R² threshold is used.",
    };
  }

  const noiseAssessment = estimateNoiseLevel({
    dataQuality: input.dataQuality,
    totalUsablePoints: input.totalUsablePoints,
    config,
  });

  const thresholdDecision = getThresholdForNoiseLevel({
    noiseLevel: noiseAssessment.noiseLevel,
    detectionConfig: input.detectionConfig,
    config,
  });

  const r2Threshold = clamp(
    thresholdDecision.r2Threshold,
    config.minimumAdaptiveR2Threshold,
    Math.max(originalStrictR2Threshold, config.strictR2Threshold)
  );

  const reasons = [
    ...noiseAssessment.reasons,
    ...thresholdDecision.reasons,
  ];

  if (r2Threshold < config.minimumAdaptiveR2Threshold) {
    reasons.push(
      createReason({
        code: "STRICT_THRESHOLD_FLOOR",
        severity: "medium",
        message:
          "The adaptive threshold attempted to go below the allowed floor and was clamped.",
        actualValue: r2Threshold,
        thresholdValue: config.minimumAdaptiveR2Threshold,
      })
    );
  }

  const result: AdaptiveThresholdResult = {
    enabled: true,

    mode: thresholdDecision.mode,
    noiseLevel: noiseAssessment.noiseLevel,

    r2Threshold,

    originalStrictR2Threshold,
    originalRelaxedR2Threshold,

    thresholdWasRelaxed:
      r2Threshold < originalStrictR2Threshold &&
      thresholdDecision.thresholdWasRelaxed,

    engineerReviewRequired: thresholdDecision.engineerReviewRequired,
    automaticDetectionBlocked: thresholdDecision.automaticDetectionBlocked,

    confidenceModifier: clampScore(thresholdDecision.confidenceModifier),

    reasons,

    explanation: buildExplanation({
      mode: thresholdDecision.mode,
      noiseLevel: noiseAssessment.noiseLevel,
      r2Threshold,
      originalStrictR2Threshold,
      engineerReviewRequired: thresholdDecision.engineerReviewRequired,
      automaticDetectionBlocked: thresholdDecision.automaticDetectionBlocked,
    }),
  };

  return result;
}

export function createDetectionConfigWithAdaptiveThreshold(params: {
  detectionConfig: DetectionConfig;
  adaptiveThreshold: AdaptiveThresholdResult;
}): DetectionConfig {
  if (
    !params.adaptiveThreshold.enabled ||
    params.adaptiveThreshold.automaticDetectionBlocked
  ) {
    return params.detectionConfig;
  }

  return {
    ...params.detectionConfig,

    strictR2Threshold: params.adaptiveThreshold.r2Threshold,
    relaxedR2Threshold: Math.min(
      params.adaptiveThreshold.r2Threshold,
      params.detectionConfig.relaxedR2Threshold
    ),
  };
}