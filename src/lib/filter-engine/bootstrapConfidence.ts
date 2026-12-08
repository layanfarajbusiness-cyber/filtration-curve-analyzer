import type {
  CleanFilterPoint,
  RegressionResult,
} from "./types";
import { linearRegression } from "./regression";

export type ConfidenceInterval = {
  low: number;
  high: number;
  mean: number;
  median: number;
  width: number;
};

export type BootstrapConfidenceResult = {
  iterationsRequested: number;
  iterationsSucceeded: number;
  confidenceLevel: number;

  slope: ConfidenceInterval;
  intercept: ConfidenceInterval;
  r2: ConfidenceInterval;

  /**
   * Wider intervals mean weaker confidence.
   * 0 = very stable, 100 = very unstable.
   */
  instabilityScore: number;

  /**
   * Human-friendly status.
   */
  stabilityGrade: "excellent" | "good" | "acceptable" | "weak" | "unstable";

  warnings: string[];
};

export type BootstrapConfidenceConfig = {
  iterations: number;

  /**
   * Example:
   * 0.95 means 95% confidence interval.
   */
  confidenceLevel: number;

  /**
   * Minimum successful bootstrap regressions required.
   */
  minSuccessfulIterations: number;

  /**
   * Prevents impossible bootstrap runs on very tiny regions.
   */
  minPoints: number;
};

export const DEFAULT_BOOTSTRAP_CONFIDENCE_CONFIG: BootstrapConfidenceConfig = {
  iterations: 500,
  confidenceLevel: 0.95,
  minSuccessfulIterations: 100,
  minPoints: 5,
};

type BootstrapSample = {
  slope: number;
  intercept: number;
  r2: number;
};

function isFiniteNumber(value: number): boolean {
  return Number.isFinite(value);
}

function sortAscending(values: number[]): number[] {
  return [...values].filter(isFiniteNumber).sort((a, b) => a - b);
}

function mean(values: number[]): number {
  const clean = values.filter(isFiniteNumber);

  if (clean.length === 0) return NaN;

  return clean.reduce((sum, value) => sum + value, 0) / clean.length;
}

function median(values: number[]): number {
  const sorted = sortAscending(values);

  if (sorted.length === 0) return NaN;

  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2;
  }

  return sorted[middle];
}

function percentile(values: number[], probability: number): number {
  const sorted = sortAscending(values);

  if (sorted.length === 0) return NaN;

  const clampedProbability = Math.max(0, Math.min(1, probability));
  const index = (sorted.length - 1) * clampedProbability;

  const lowerIndex = Math.floor(index);
  const upperIndex = Math.ceil(index);

  if (lowerIndex === upperIndex) {
    return sorted[lowerIndex];
  }

  const weight = index - lowerIndex;

  return sorted[lowerIndex] * (1 - weight) + sorted[upperIndex] * weight;
}

function createInterval(
  values: number[],
  confidenceLevel: number
): ConfidenceInterval {
  const alpha = 1 - confidenceLevel;
  const low = percentile(values, alpha / 2);
  const high = percentile(values, 1 - alpha / 2);
  const intervalMean = mean(values);
  const intervalMedian = median(values);

  return {
    low,
    high,
    mean: intervalMean,
    median: intervalMedian,
    width: high - low,
  };
}

function sampleWithReplacement<T>(items: T[], sampleSize: number): T[] {
  const sample: T[] = [];

  for (let i = 0; i < sampleSize; i++) {
    const randomIndex = Math.floor(Math.random() * items.length);
    sample.push(items[randomIndex]);
  }

  return sample;
}

function calculateRelativeWidth(interval: ConfidenceInterval): number {
  const scale = Math.max(
    Math.abs(interval.median),
    Math.abs(interval.mean),
    1e-12
  );

  return Math.abs(interval.width) / scale;
}

function calculateInstabilityScore(params: {
  slopeInterval: ConfidenceInterval;
  interceptInterval: ConfidenceInterval;
  r2Interval: ConfidenceInterval;
}): number {
  const slopeRelativeWidth = calculateRelativeWidth(params.slopeInterval);
  const interceptRelativeWidth = calculateRelativeWidth(
    params.interceptInterval
  );

  /**
   * R² width is already naturally 0–1, so scale it to 0–100.
   */
  const r2Width = Math.abs(params.r2Interval.width);

  const rawScore =
    45 * Math.min(1, slopeRelativeWidth) +
    35 * Math.min(1, interceptRelativeWidth) +
    20 * Math.min(1, r2Width / 0.05);

  return Math.round(Math.max(0, Math.min(100, rawScore)));
}

function getStabilityGrade(
  instabilityScore: number
): BootstrapConfidenceResult["stabilityGrade"] {
  if (instabilityScore <= 10) return "excellent";
  if (instabilityScore <= 25) return "good";
  if (instabilityScore <= 45) return "acceptable";
  if (instabilityScore <= 70) return "weak";
  return "unstable";
}

function buildWarnings(params: {
  totalPoints: number;
  iterationsRequested: number;
  iterationsSucceeded: number;
  minSuccessfulIterations: number;
  instabilityScore: number;
}): string[] {
  const warnings: string[] = [];

  if (params.totalPoints < 8) {
    warnings.push(
      "The selected region contains few points, so confidence intervals may be unstable."
    );
  }

  if (params.iterationsSucceeded < params.minSuccessfulIterations) {
    warnings.push(
      "Too few bootstrap iterations succeeded. Confidence intervals should not be trusted."
    );
  }

  if (params.iterationsSucceeded < params.iterationsRequested * 0.8) {
    warnings.push(
      "Many bootstrap samples failed regression, which may indicate weak or duplicate x-values."
    );
  }

  if (params.instabilityScore > 70) {
    warnings.push(
      "Bootstrap instability is high. The fitted line is sensitive to point selection."
    );
  } else if (params.instabilityScore > 45) {
    warnings.push(
      "Bootstrap instability is moderate. Engineering review is recommended."
    );
  }

  return warnings;
}

function getRegionPoints(params: {
  points: CleanFilterPoint[];
  startIndex: number;
  endIndex: number;
}): CleanFilterPoint[] {
  return params.points.slice(params.startIndex, params.endIndex + 1);
}

/**
 * Bootstrap confidence intervals for the selected linear region.
 *
 * Important:
 * - Uses raw y values, not smoothed y.
 * - Resamples points with replacement.
 * - Re-runs regression for every bootstrap sample.
 * - Returns confidence intervals for slope, intercept, and R².
 */
export function calculateBootstrapConfidence(params: {
  points: CleanFilterPoint[];
  startIndex: number;
  endIndex: number;
  config?: Partial<BootstrapConfidenceConfig>;
}): BootstrapConfidenceResult | null {
  const config: BootstrapConfidenceConfig = {
    ...DEFAULT_BOOTSTRAP_CONFIDENCE_CONFIG,
    ...params.config,
  };

  const regionPoints = getRegionPoints({
    points: params.points,
    startIndex: params.startIndex,
    endIndex: params.endIndex,
  });

  if (regionPoints.length < config.minPoints) {
    return null;
  }

  const samples: BootstrapSample[] = [];

  for (let iteration = 0; iteration < config.iterations; iteration++) {
    const sampledPoints = sampleWithReplacement(
      regionPoints,
      regionPoints.length
    );

    const x = sampledPoints.map((point) => point.x);
    const y = sampledPoints.map((point) => point.yRaw);

    const regression = linearRegression(x, y);

    if (!regression) {
      continue;
    }

    if (
      !Number.isFinite(regression.slope) ||
      !Number.isFinite(regression.intercept) ||
      !Number.isFinite(regression.r2)
    ) {
      continue;
    }

    samples.push({
      slope: regression.slope,
      intercept: regression.intercept,
      r2: regression.r2,
    });
  }

  if (samples.length === 0) {
    return null;
  }

  const slopeValues = samples.map((sample) => sample.slope);
  const interceptValues = samples.map((sample) => sample.intercept);
  const r2Values = samples.map((sample) => sample.r2);

  const slopeInterval = createInterval(
    slopeValues,
    config.confidenceLevel
  );

  const interceptInterval = createInterval(
    interceptValues,
    config.confidenceLevel
  );

  const r2Interval = createInterval(
    r2Values,
    config.confidenceLevel
  );

  const instabilityScore = calculateInstabilityScore({
    slopeInterval,
    interceptInterval,
    r2Interval,
  });

  const warnings = buildWarnings({
    totalPoints: regionPoints.length,
    iterationsRequested: config.iterations,
    iterationsSucceeded: samples.length,
    minSuccessfulIterations: config.minSuccessfulIterations,
    instabilityScore,
  });

  return {
    iterationsRequested: config.iterations,
    iterationsSucceeded: samples.length,
    confidenceLevel: config.confidenceLevel,

    slope: slopeInterval,
    intercept: interceptInterval,
    r2: r2Interval,

    instabilityScore,
    stabilityGrade: getStabilityGrade(instabilityScore),

    warnings,
  };
}

/**
 * Convenience helper if you only have x/y arrays.
 */
export function calculateBootstrapConfidenceFromArrays(params: {
  x: number[];
  y: number[];
  config?: Partial<BootstrapConfidenceConfig>;
}): BootstrapConfidenceResult | null {
  if (params.x.length !== params.y.length) {
    throw new Error("x and y arrays must have the same length.");
  }

  if (params.x.length < DEFAULT_BOOTSTRAP_CONFIDENCE_CONFIG.minPoints) {
    return null;
  }

  const pseudoPoints: CleanFilterPoint[] = params.x.map((x, index) => ({
    mass: params.y[index],
    time: params.y[index] * x,
    volume: x,
    tOverV: params.y[index],
    originalIndex: index,
    x,
    yRaw: params.y[index],
  }));

  return calculateBootstrapConfidence({
    points: pseudoPoints,
    startIndex: 0,
    endIndex: pseudoPoints.length - 1,
    config: params.config,
  });
}

/**
 * Optional helper for dashboards/reports.
 */
export function formatConfidenceInterval(
  interval: ConfidenceInterval,
  digits = 6
): string {
  return `${interval.mean.toFixed(digits)} [${interval.low.toFixed(
    digits
  )}, ${interval.high.toFixed(digits)}]`;
}