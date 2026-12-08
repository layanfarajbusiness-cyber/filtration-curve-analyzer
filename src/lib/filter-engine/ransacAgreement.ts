import type {
  CandidateWindow,
  CleanFilterPoint,
  DetectionWarning,
} from "./types";
import type {
  RansacRegressionConfig,
  RansacRegressionResult,
} from "./ransacRegression";

export type RansacAgreementConfig = {
  enabled: boolean;

  /**
   * Maximum acceptable relative difference between the selected slope
   * and the RANSAC slope.
   */
  maxSlopeDifferenceRatio: number;

  /**
   * Maximum acceptable relative difference between the selected intercept
   * and the RANSAC intercept.
   */
  maxInterceptDifferenceRatio: number;

  /**
   * Minimum percentage of selected-region points that must also be RANSAC inliers.
   */
  minSelectedRegionInlierCoverage: number;

  /**
   * Minimum total agreement score required to say both methods agree.
   */
  minAgreementScore: number;
};

export type RansacAgreementResult = {
  checked: boolean;
  agrees: boolean;

  agreementScore: number;

  slopeDifferenceRatio: number | null;
  interceptDifferenceRatio: number | null;
  selectedRegionInlierCoverage: number | null;

  selectedRegionPointCount: number;
  selectedRegionInlierCount: number;

  warnings: DetectionWarning[];

  summary: string;
};

export const DEFAULT_RANSAC_AGREEMENT_CONFIG: RansacAgreementConfig = {
  enabled: true,

  maxSlopeDifferenceRatio: 0.15,
  maxInterceptDifferenceRatio: 0.25,

  minSelectedRegionInlierCoverage: 0.65,
  minAgreementScore: 70,
};

function normalizeConfig(
  override?: Partial<RansacAgreementConfig>
): RansacAgreementConfig {
  const merged = {
    ...DEFAULT_RANSAC_AGREEMENT_CONFIG,
    ...override,
  };

  return {
    enabled:
      typeof merged.enabled === "boolean"
        ? merged.enabled
        : DEFAULT_RANSAC_AGREEMENT_CONFIG.enabled,

    maxSlopeDifferenceRatio: clamp(
      merged.maxSlopeDifferenceRatio,
      0,
      2
    ),

    maxInterceptDifferenceRatio: clamp(
      merged.maxInterceptDifferenceRatio,
      0,
      5
    ),

    minSelectedRegionInlierCoverage: clamp(
      merged.minSelectedRegionInlierCoverage,
      0,
      1
    ),

    minAgreementScore: clamp(
      merged.minAgreementScore,
      0,
      100
    ),
  };
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }

  return Math.max(min, Math.min(max, value));
}

function safeRelativeDifference(a: number, b: number): number | null {
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return null;
  }

  const denominator = Math.max(Math.abs(a), Math.abs(b), 1e-12);

  return Math.abs(a - b) / denominator;
}

function scoreFromRatio(params: {
  ratio: number | null;
  maxAllowedRatio: number;
}): number {
  if (params.ratio === null) {
    return 0;
  }

  if (params.maxAllowedRatio <= 0) {
    return params.ratio === 0 ? 100 : 0;
  }

  return Math.round(
    clamp(1 - params.ratio / params.maxAllowedRatio, 0, 1) * 100
  );
}

function scoreFromCoverage(coverage: number | null): number {
  if (coverage === null) {
    return 0;
  }

  return Math.round(clamp(coverage, 0, 1) * 100);
}

function getSelectedRegionIndexes(params: {
  selectedCandidate: CandidateWindow;
  points: CleanFilterPoint[];
}): number[] {
  const indexes: number[] = [];

  const start = Math.max(0, params.selectedCandidate.startIndex);
  const end = Math.min(
    params.points.length - 1,
    params.selectedCandidate.endIndex
  );

  for (let index = start; index <= end; index += 1) {
    indexes.push(index);
  }

  return indexes;
}

function calculateSelectedRegionInlierCoverage(params: {
  selectedCandidate: CandidateWindow;
  points: CleanFilterPoint[];
  ransac: RansacRegressionResult;
}): {
  selectedRegionPointCount: number;
  selectedRegionInlierCount: number;
  selectedRegionInlierCoverage: number | null;
} {
  const selectedRegionIndexes = getSelectedRegionIndexes({
    selectedCandidate: params.selectedCandidate,
    points: params.points,
  });

  if (selectedRegionIndexes.length === 0 || !params.ransac.success) {
    return {
      selectedRegionPointCount: selectedRegionIndexes.length,
      selectedRegionInlierCount: 0,
      selectedRegionInlierCoverage: null,
    };
  }

  const ransacInlierSet = new Set(params.ransac.inlierIndexes);

  const selectedRegionInlierCount = selectedRegionIndexes.filter((index) =>
    ransacInlierSet.has(index)
  ).length;

  return {
    selectedRegionPointCount: selectedRegionIndexes.length,
    selectedRegionInlierCount,
    selectedRegionInlierCoverage:
      selectedRegionInlierCount / selectedRegionIndexes.length,
  };
}

function buildWarnings(params: {
  ransac: RansacRegressionResult;
  agrees: boolean;
  slopeDifferenceRatio: number | null;
  interceptDifferenceRatio: number | null;
  selectedRegionInlierCoverage: number | null;
  config: RansacAgreementConfig;
}): DetectionWarning[] {
  const warnings: DetectionWarning[] = [];

  if (!params.ransac.success) {
    warnings.push({
      code: "RANSAC_WARNING",
      severity: "medium",
      message: params.ransac.summary,
    });

    return warnings;
  }

  if (
    params.slopeDifferenceRatio !== null &&
    params.slopeDifferenceRatio > params.config.maxSlopeDifferenceRatio
  ) {
    warnings.push({
      code: "RANSAC_WARNING",
      severity: "medium",
      message: `RANSAC slope differs from the selected region slope by ${(
        params.slopeDifferenceRatio * 100
      ).toFixed(1)}%.`,
    });
  }

  if (
    params.interceptDifferenceRatio !== null &&
    params.interceptDifferenceRatio >
      params.config.maxInterceptDifferenceRatio
  ) {
    warnings.push({
      code: "RANSAC_WARNING",
      severity: "medium",
      message: `RANSAC intercept differs from the selected region intercept by ${(
        params.interceptDifferenceRatio * 100
      ).toFixed(1)}%.`,
    });
  }

  if (
    params.selectedRegionInlierCoverage !== null &&
    params.selectedRegionInlierCoverage <
      params.config.minSelectedRegionInlierCoverage
  ) {
    warnings.push({
      code: "RANSAC_WARNING",
      severity: "medium",
      message: `Only ${(
        params.selectedRegionInlierCoverage * 100
      ).toFixed(
        1
      )}% of the selected region points are supported by the RANSAC inlier set.`,
    });
  }

  if (!params.agrees) {
    warnings.push({
      code: "RANSAC_WARNING",
      severity: "medium",
      message:
        "RANSAC does not fully agree with the selected physical region. Engineer review is recommended.",
    });
  }

  return warnings;
}

function createSummary(params: {
  ransac: RansacRegressionResult;
  agrees: boolean;
  agreementScore: number;
  selectedRegionInlierCoverage: number | null;
}): string {
  if (!params.ransac.success) {
    return `RANSAC agreement was checked, but RANSAC did not produce an accepted robust line. ${params.ransac.summary}`;
  }

  const coverageText =
    params.selectedRegionInlierCoverage === null
      ? "coverage could not be calculated"
      : `${(params.selectedRegionInlierCoverage * 100).toFixed(
          1
        )}% of the selected region points were RANSAC inliers`;

  return params.agrees
    ? `RANSAC agrees with the selected physical region. Agreement score: ${params.agreementScore}/100; ${coverageText}.`
    : `RANSAC does not fully agree with the selected physical region. Agreement score: ${params.agreementScore}/100; ${coverageText}.`;
}

/**
 * Compares the physical sliding-window result with the robust RANSAC result.
 *
 * Expert interpretation:
 * - If both agree, confidence increases.
 * - If both disagree, the result should usually require engineer review.
 * - RANSAC should not blindly override the physical region because RANSAC does
 *   not know filtration physics or continuity by itself.
 */
export function compareRansacWithSelectedRegion(params: {
  selectedCandidate: CandidateWindow;
  points: CleanFilterPoint[];
  ransac: RansacRegressionResult;
  config?: Partial<RansacAgreementConfig>;
}): RansacAgreementResult {
  const config = normalizeConfig(params.config);

  if (!config.enabled) {
    return {
      checked: false,
      agrees: false,
      agreementScore: 0,

      slopeDifferenceRatio: null,
      interceptDifferenceRatio: null,
      selectedRegionInlierCoverage: null,

      selectedRegionPointCount: 0,
      selectedRegionInlierCount: 0,

      warnings: [],
      summary: "RANSAC agreement check is disabled.",
    };
  }

  if (!params.ransac.success) {
    const warnings = buildWarnings({
      ransac: params.ransac,
      agrees: false,
      slopeDifferenceRatio: null,
      interceptDifferenceRatio: null,
      selectedRegionInlierCoverage: null,
      config,
    });

    return {
      checked: true,
      agrees: false,
      agreementScore: 0,

      slopeDifferenceRatio: null,
      interceptDifferenceRatio: null,
      selectedRegionInlierCoverage: null,

      selectedRegionPointCount: 0,
      selectedRegionInlierCount: 0,

      warnings,
      summary: createSummary({
        ransac: params.ransac,
        agrees: false,
        agreementScore: 0,
        selectedRegionInlierCoverage: null,
      }),
    };
  }

  const selectedRegression = params.selectedCandidate.regression;

  const slopeDifferenceRatio = safeRelativeDifference(
    selectedRegression.slope,
    params.ransac.slope
  );

  const interceptDifferenceRatio = safeRelativeDifference(
    selectedRegression.intercept,
    params.ransac.intercept
  );

  const coverage = calculateSelectedRegionInlierCoverage({
    selectedCandidate: params.selectedCandidate,
    points: params.points,
    ransac: params.ransac,
  });

  const slopeScore = scoreFromRatio({
    ratio: slopeDifferenceRatio,
    maxAllowedRatio: config.maxSlopeDifferenceRatio,
  });

  const interceptScore = scoreFromRatio({
    ratio: interceptDifferenceRatio,
    maxAllowedRatio: config.maxInterceptDifferenceRatio,
  });

  const coverageScore = scoreFromCoverage(
    coverage.selectedRegionInlierCoverage
  );

  const agreementScore = Math.round(
    0.4 * slopeScore +
      0.25 * interceptScore +
      0.35 * coverageScore
  );

  const slopeAgrees =
    slopeDifferenceRatio !== null &&
    slopeDifferenceRatio <= config.maxSlopeDifferenceRatio;

  const interceptAgrees =
    interceptDifferenceRatio !== null &&
    interceptDifferenceRatio <= config.maxInterceptDifferenceRatio;

  const coverageAgrees =
    coverage.selectedRegionInlierCoverage !== null &&
    coverage.selectedRegionInlierCoverage >=
      config.minSelectedRegionInlierCoverage;

  const agrees =
    slopeAgrees &&
    interceptAgrees &&
    coverageAgrees &&
    agreementScore >= config.minAgreementScore;

  const warnings = buildWarnings({
    ransac: params.ransac,
    agrees,
    slopeDifferenceRatio,
    interceptDifferenceRatio,
    selectedRegionInlierCoverage: coverage.selectedRegionInlierCoverage,
    config,
  });

  return {
    checked: true,
    agrees,
    agreementScore,

    slopeDifferenceRatio,
    interceptDifferenceRatio,
    selectedRegionInlierCoverage:
      coverage.selectedRegionInlierCoverage,

    selectedRegionPointCount: coverage.selectedRegionPointCount,
    selectedRegionInlierCount: coverage.selectedRegionInlierCount,

    warnings,
    summary: createSummary({
      ransac: params.ransac,
      agrees,
      agreementScore,
      selectedRegionInlierCoverage:
        coverage.selectedRegionInlierCoverage,
    }),
  };
}