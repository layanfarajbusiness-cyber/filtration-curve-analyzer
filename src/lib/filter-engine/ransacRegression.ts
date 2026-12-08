import type { CleanFilterPoint, RegressionResult } from "./types";
import { linearRegression } from "./regression";

export type RansacRegressionConfig = {
  enabled: boolean;

  /**
   * Number of random trials.
   * Higher = more robust but slower.
   */
  iterations: number;

  /**
   * Minimum points needed to run RANSAC.
   */
  minPoints: number;

  /**
   * RANSAC fits a line from 2 random points.
   */
  sampleSize: 2;

  /**
   * Residual threshold as ratio of y range.
   * Example: 0.03 = points within 3% of y-range are inliers.
   */
  residualThresholdRatio: number;

  /**
   * Minimum number of inliers needed.
   */
  minInlierCount: number;

  /**
   * Minimum ratio of inliers to total points.
   */
  minInlierRatio: number;

  /**
   * Reject physically invalid negative or zero slopes.
   */
  requirePositiveSlope: boolean;

  /**
   * Optional deterministic seed for repeatable tests.
   */
  randomSeed?: number;
};

export type RansacInlierPoint = {
  /**
   * Index inside the cleaned engine points.
   */
  index: number;

  /**
   * Original uploaded row index when available.
   */
  originalIndex: number;

  volume: number;
  actualTOverV: number;
  predictedTOverV: number;
  residual: number;
};

export type RansacOutlierPoint = RansacInlierPoint;

export type RansacRegressionSuccess = {
  success: true;

  regression: RegressionResult;

  slope: number;
  intercept: number;
  r2: number;

  inlierCount: number;
  outlierCount: number;
  inlierRatio: number;

  /**
   * Indexes returned using the cleaned engine point index.
   * These align with plotted analysis points after backend preprocessing.
   */
  inlierIndexes: number[];
  outlierIndexes: number[];

  inliers: RansacInlierPoint[];
  outliers: RansacOutlierPoint[];

  residualThreshold: number;
  iterationsRequested: number;
  iterationsSucceeded: number;

  summary: string;
};

export type RansacRegressionFailure = {
  success: false;

  reason: string;

  inlierCount: number;
  outlierCount: number;
  inlierRatio: number;

  residualThreshold: number;
  iterationsRequested: number;
  iterationsSucceeded: number;

  bestRegression?: RegressionResult;
  bestInlierIndexes?: number[];

  summary: string;
};

export type RansacRegressionResult =
  | RansacRegressionSuccess
  | RansacRegressionFailure;

export const DEFAULT_RANSAC_REGRESSION_CONFIG: RansacRegressionConfig = {
  enabled: true,

  iterations: 300,
  minPoints: 8,
  sampleSize: 2,

  residualThresholdRatio: 0.03,

  minInlierCount: 8,
  minInlierRatio: 0.55,

  requirePositiveSlope: true,
};

type PointXY = {
  /**
   * Index inside the cleaned engine point array.
   */
  index: number;

  /**
   * Original source/uploaded row index when available.
   */
  originalIndex: number;

  /**
   * x = volume.
   */
  x: number;

  /**
   * y = t/V.
   */
  y: number;
};

type CandidateModel = {
  slope: number;
  intercept: number;
};

type BestCandidateState = {
  model: CandidateModel | null;
  inlierIndexes: number[];
  meanResidual: number;
};

function normalizeConfig(
  override?: Partial<RansacRegressionConfig>
): RansacRegressionConfig {
  const merged = {
    ...DEFAULT_RANSAC_REGRESSION_CONFIG,
    ...override,
  };

  return {
    enabled: typeof merged.enabled === "boolean" ? merged.enabled : true,

    iterations: Number.isFinite(merged.iterations)
      ? Math.max(50, Math.floor(merged.iterations))
      : DEFAULT_RANSAC_REGRESSION_CONFIG.iterations,

    minPoints: Number.isFinite(merged.minPoints)
      ? Math.max(3, Math.floor(merged.minPoints))
      : DEFAULT_RANSAC_REGRESSION_CONFIG.minPoints,

    sampleSize: 2,

    residualThresholdRatio: Number.isFinite(merged.residualThresholdRatio)
      ? Math.max(0.001, Math.min(0.5, merged.residualThresholdRatio))
      : DEFAULT_RANSAC_REGRESSION_CONFIG.residualThresholdRatio,

    minInlierCount: Number.isFinite(merged.minInlierCount)
      ? Math.max(3, Math.floor(merged.minInlierCount))
      : DEFAULT_RANSAC_REGRESSION_CONFIG.minInlierCount,

    minInlierRatio: Number.isFinite(merged.minInlierRatio)
      ? Math.max(0.05, Math.min(1, merged.minInlierRatio))
      : DEFAULT_RANSAC_REGRESSION_CONFIG.minInlierRatio,

    requirePositiveSlope:
      typeof merged.requirePositiveSlope === "boolean"
        ? merged.requirePositiveSlope
        : true,

    randomSeed:
      typeof merged.randomSeed === "number" && Number.isFinite(merged.randomSeed)
        ? merged.randomSeed
        : undefined,
  };
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state += 0x6d2b79f5;

    let value = state;

    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function getRandomGenerator(config: RansacRegressionConfig): () => number {
  if (typeof config.randomSeed === "number") {
    return createSeededRandom(config.randomSeed);
  }

  return Math.random;
}

function isUsablePoint(point: CleanFilterPoint): boolean {
  return (
    Number.isFinite(point.x) &&
    Number.isFinite(point.yRaw) &&
    point.x > 0 &&
    point.yRaw > 0
  );
}

function toPointXY(points: CleanFilterPoint[]): PointXY[] {
  return points
    .map((point, index): PointXY | null => {
      if (!isUsablePoint(point)) return null;

      return {
        index,
        originalIndex:
          typeof point.originalIndex === "number" &&
          Number.isFinite(point.originalIndex)
            ? point.originalIndex
            : index,
        x: point.x,
        y: point.yRaw,
      };
    })
    .filter((point): point is PointXY => point !== null);
}

function median(values: number[]): number | null {
  const finiteValues = values
    .filter((value) => Number.isFinite(value))
    .sort((a, b) => a - b);

  if (finiteValues.length === 0) return null;

  const middle = Math.floor(finiteValues.length / 2);

  if (finiteValues.length % 2 === 0) {
    return (finiteValues[middle - 1] + finiteValues[middle]) / 2;
  }

  return finiteValues[middle];
}

function getRange(values: number[]): number {
  const finiteValues = values.filter((value) => Number.isFinite(value));

  if (finiteValues.length === 0) return 0;

  return Math.max(...finiteValues) - Math.min(...finiteValues);
}

function calculateResidualThreshold(
  points: PointXY[],
  config: RansacRegressionConfig
): number {
  const yValues = points.map((point) => point.y);
  const yRange = getRange(yValues);

  if (yRange > 0) {
    return Math.max(1e-9, yRange * config.residualThresholdRatio);
  }

  const medianY = median(yValues) ?? 1;

  return Math.max(1e-9, Math.abs(medianY) * config.residualThresholdRatio);
}

function buildModelFromTwoPoints(
  pointA: PointXY,
  pointB: PointXY
): CandidateModel | null {
  const deltaX = pointB.x - pointA.x;

  if (!Number.isFinite(deltaX) || Math.abs(deltaX) < 1e-12) {
    return null;
  }

  const slope = (pointB.y - pointA.y) / deltaX;
  const intercept = pointA.y - slope * pointA.x;

  if (!Number.isFinite(slope) || !Number.isFinite(intercept)) {
    return null;
  }

  return {
    slope,
    intercept,
  };
}

function predict(model: CandidateModel, x: number): number {
  return model.slope * x + model.intercept;
}

function calculateResidual(model: CandidateModel, point: PointXY): number {
  return point.y - predict(model, point.x);
}

function getInlierIndexes(params: {
  points: PointXY[];
  model: CandidateModel;
  residualThreshold: number;
}): number[] {
  const indexes: number[] = [];

  params.points.forEach((point, index) => {
    const residual = calculateResidual(params.model, point);

    if (
      Number.isFinite(residual) &&
      Math.abs(residual) <= params.residualThreshold
    ) {
      indexes.push(index);
    }
  });

  return indexes;
}

function chooseTwoDifferentIndexes(
  pointCount: number,
  random: () => number
): [number, number] | null {
  if (pointCount < 2) return null;

  const first = Math.floor(random() * pointCount);
  let second = Math.floor(random() * pointCount);

  for (let guard = 0; second === first && guard < 20; guard += 1) {
    second = Math.floor(random() * pointCount);
  }

  if (first === second) return null;

  return [first, second];
}

function calculateMeanAbsoluteResidual(params: {
  points: PointXY[];
  model: CandidateModel;
  indexes: number[];
}): number {
  if (params.indexes.length === 0) return Number.POSITIVE_INFINITY;

  const total = params.indexes.reduce((sum, index) => {
    const point = params.points[index];

    if (!point) return sum;

    return sum + Math.abs(calculateResidual(params.model, point));
  }, 0);

  return total / params.indexes.length;
}

function isBetterCandidate(params: {
  currentInlierIndexes: number[];
  currentMeanResidual: number;
  bestInlierIndexes: number[];
  bestMeanResidual: number;
}): boolean {
  if (params.currentInlierIndexes.length !== params.bestInlierIndexes.length) {
    return params.currentInlierIndexes.length > params.bestInlierIndexes.length;
  }

  return params.currentMeanResidual < params.bestMeanResidual;
}

function updateBestCandidate(params: {
  currentBest: BestCandidateState;
  model: CandidateModel;
  inlierIndexes: number[];
  meanResidual: number;
}): BestCandidateState {
  if (
    isBetterCandidate({
      currentInlierIndexes: params.inlierIndexes,
      currentMeanResidual: params.meanResidual,
      bestInlierIndexes: params.currentBest.inlierIndexes,
      bestMeanResidual: params.currentBest.meanResidual,
    })
  ) {
    return {
      model: params.model,
      inlierIndexes: params.inlierIndexes,
      meanResidual: params.meanResidual,
    };
  }

  return params.currentBest;
}

function fitRegressionFromIndexes(params: {
  points: PointXY[];
  indexes: number[];
}): RegressionResult | null {
  const selectedPoints = params.indexes
    .map((index) => params.points[index])
    .filter((point): point is PointXY => Boolean(point));

  if (selectedPoints.length < 2) return null;

  const x = selectedPoints.map((point) => point.x);
  const y = selectedPoints.map((point) => point.y);

  return linearRegression(x, y);
}

function getOutlierIndexes(params: {
  totalPointCount: number;
  inlierIndexes: number[];
}): number[] {
  const inlierSet = new Set(params.inlierIndexes);
  const outlierIndexes: number[] = [];

  for (let index = 0; index < params.totalPointCount; index += 1) {
    if (!inlierSet.has(index)) {
      outlierIndexes.push(index);
    }
  }

  return outlierIndexes;
}

function buildRansacPoints(params: {
  points: PointXY[];
  indexes: number[];
  regression: RegressionResult;
}): RansacInlierPoint[] {
  return params.indexes
    .map((index) => params.points[index])
    .filter((point): point is PointXY => Boolean(point))
    .map((point) => {
      const predictedTOverV =
        params.regression.slope * point.x + params.regression.intercept;

      return {
        index: point.index,
        originalIndex: point.originalIndex,
        volume: point.x,
        actualTOverV: point.y,
        predictedTOverV,
        residual: point.y - predictedTOverV,
      };
    });
}

function toSourceIndexes(params: {
  points: PointXY[];
  internalIndexes: number[];
}): number[] {
  return params.internalIndexes
    .map((index) => params.points[index]?.index)
    .filter(
      (index): index is number =>
        typeof index === "number" && Number.isFinite(index)
    );
}

function evaluateModel(params: {
  points: PointXY[];
  model: CandidateModel;
  residualThreshold: number;
  config: RansacRegressionConfig;
}): {
  accepted: boolean;
  inlierIndexes: number[];
  meanResidual: number;
} {
  if (params.config.requirePositiveSlope && params.model.slope <= 0) {
    return {
      accepted: false,
      inlierIndexes: [],
      meanResidual: Number.POSITIVE_INFINITY,
    };
  }

  const inlierIndexes = getInlierIndexes({
    points: params.points,
    model: params.model,
    residualThreshold: params.residualThreshold,
  });

  if (inlierIndexes.length < 2) {
    return {
      accepted: false,
      inlierIndexes,
      meanResidual: Number.POSITIVE_INFINITY,
    };
  }

  const meanResidual = calculateMeanAbsoluteResidual({
    points: params.points,
    model: params.model,
    indexes: inlierIndexes,
  });

  return {
    accepted: true,
    inlierIndexes,
    meanResidual,
  };
}

function runRandomTrials(params: {
  points: PointXY[];
  config: RansacRegressionConfig;
  residualThreshold: number;
}): {
  best: BestCandidateState;
  iterationsSucceeded: number;
} {
  const random = getRandomGenerator(params.config);

  let iterationsSucceeded = 0;

  let best: BestCandidateState = {
    model: null,
    inlierIndexes: [],
    meanResidual: Number.POSITIVE_INFINITY,
  };

  for (
    let iteration = 0;
    iteration < params.config.iterations;
    iteration += 1
  ) {
    const indexes = chooseTwoDifferentIndexes(params.points.length, random);

    if (!indexes) continue;

    const [firstIndex, secondIndex] = indexes;

    const model = buildModelFromTwoPoints(
      params.points[firstIndex],
      params.points[secondIndex]
    );

    if (!model) continue;

    const evaluated = evaluateModel({
      points: params.points,
      model,
      residualThreshold: params.residualThreshold,
      config: params.config,
    });

    if (!evaluated.accepted) continue;

    iterationsSucceeded += 1;

    best = updateBestCandidate({
      currentBest: best,
      model,
      inlierIndexes: evaluated.inlierIndexes,
      meanResidual: evaluated.meanResidual,
    });
  }

  return {
    best,
    iterationsSucceeded,
  };
}

/**
 * Deterministic fallback.
 *
 * Random RANSAC can miss a usable line in small or messy datasets.
 * This pair scan makes the result stable and prevents the RANSAC UI from
 * randomly having no line when a usable robust line exists.
 */
function runPairFallback(params: {
  points: PointXY[];
  config: RansacRegressionConfig;
  residualThreshold: number;
  initialBest: BestCandidateState;
}): BestCandidateState {
  let best = params.initialBest;

  for (
    let firstIndex = 0;
    firstIndex < params.points.length - 1;
    firstIndex += 1
  ) {
    for (
      let secondIndex = firstIndex + 1;
      secondIndex < params.points.length;
      secondIndex += 1
    ) {
      const model = buildModelFromTwoPoints(
        params.points[firstIndex],
        params.points[secondIndex]
      );

      if (!model) continue;

      const evaluated = evaluateModel({
        points: params.points,
        model,
        residualThreshold: params.residualThreshold,
        config: params.config,
      });

      if (!evaluated.accepted) continue;

      best = updateBestCandidate({
        currentBest: best,
        model,
        inlierIndexes: evaluated.inlierIndexes,
        meanResidual: evaluated.meanResidual,
      });
    }
  }

  return best;
}

/**
 * Robust RANSAC regression for the filtration line:
 *
 * t/V = aV + b
 *
 * RANSAC does not replace the physical sliding-window engine.
 * It is used as a robustness check and fallback signal when data contains
 * spikes, outliers, unstable readings, or messy live-scale values.
 */
export function runRansacRegression(params: {
  points: CleanFilterPoint[];
  config?: Partial<RansacRegressionConfig>;
}): RansacRegressionResult {
  const config = normalizeConfig(params.config);
  const usablePoints = toPointXY(params.points);

  if (!config.enabled) {
    return {
      success: false,
      reason: "RANSAC is disabled.",
      inlierCount: 0,
      outlierCount: usablePoints.length,
      inlierRatio: 0,
      residualThreshold: 0,
      iterationsRequested: config.iterations,
      iterationsSucceeded: 0,
      summary: "RANSAC was not executed because it is disabled.",
    };
  }

  if (usablePoints.length < config.minPoints) {
    return {
      success: false,
      reason: `Not enough usable points for RANSAC. Required ${config.minPoints}, received ${usablePoints.length}.`,
      inlierCount: 0,
      outlierCount: usablePoints.length,
      inlierRatio: 0,
      residualThreshold: 0,
      iterationsRequested: config.iterations,
      iterationsSucceeded: 0,
      summary:
        "RANSAC could not run because there were not enough usable filtration points.",
    };
  }

  const residualThreshold = calculateResidualThreshold(usablePoints, config);

  const randomPass = runRandomTrials({
    points: usablePoints,
    config,
    residualThreshold,
  });

  const best = runPairFallback({
    points: usablePoints,
    config,
    residualThreshold,
    initialBest: randomPass.best,
  });

  const bestRegression =
    best.inlierIndexes.length >= 2
      ? fitRegressionFromIndexes({
          points: usablePoints,
          indexes: best.inlierIndexes,
        })
      : null;

  const inlierCount = best.inlierIndexes.length;

  const outlierInternalIndexes = getOutlierIndexes({
    totalPointCount: usablePoints.length,
    inlierIndexes: best.inlierIndexes,
  });

  const outlierCount = outlierInternalIndexes.length;

  const inlierRatio =
    usablePoints.length > 0 ? inlierCount / usablePoints.length : 0;

  const minimumInlierCount = Math.max(
    config.minInlierCount,
    Math.ceil(config.minInlierRatio * usablePoints.length)
  );

  const bestInlierSourceIndexes = toSourceIndexes({
    points: usablePoints,
    internalIndexes: best.inlierIndexes,
  });

  if (!best.model || !bestRegression) {
    return {
      success: false,
      reason: "RANSAC could not find a valid line model.",
      inlierCount,
      outlierCount,
      inlierRatio,
      residualThreshold,
      iterationsRequested: config.iterations,
      iterationsSucceeded: randomPass.iterationsSucceeded,
      bestInlierIndexes: bestInlierSourceIndexes,
      summary:
        "RANSAC did not find a valid robust filtration line from the available points.",
    };
  }

  if (config.requirePositiveSlope && bestRegression.slope <= 0) {
    return {
      success: false,
      reason: "RANSAC found a line, but its slope is not physically positive.",
      inlierCount,
      outlierCount,
      inlierRatio,
      residualThreshold,
      iterationsRequested: config.iterations,
      iterationsSucceeded: randomPass.iterationsSucceeded,
      bestRegression,
      bestInlierIndexes: bestInlierSourceIndexes,
      summary:
        "RANSAC rejected the best line because filtration resistance should produce a positive slope.",
    };
  }

  if (inlierCount < minimumInlierCount) {
    return {
      success: false,
      reason: `RANSAC found only ${inlierCount} inliers, but at least ${minimumInlierCount} were required.`,
      inlierCount,
      outlierCount,
      inlierRatio,
      residualThreshold,
      iterationsRequested: config.iterations,
      iterationsSucceeded: randomPass.iterationsSucceeded,
      bestRegression,
      bestInlierIndexes: bestInlierSourceIndexes,
      summary:
        "RANSAC found a possible line, but too few points supported it strongly enough.",
    };
  }

  const inliers = buildRansacPoints({
    points: usablePoints,
    indexes: best.inlierIndexes,
    regression: bestRegression,
  });

  const outliers = buildRansacPoints({
    points: usablePoints,
    indexes: outlierInternalIndexes,
    regression: bestRegression,
  });

  return {
    success: true,

    regression: bestRegression,

    slope: bestRegression.slope,
    intercept: bestRegression.intercept,
    r2: bestRegression.r2,

    inlierCount,
    outlierCount,
    inlierRatio,

    inlierIndexes: inliers.map((point) => point.index),
    outlierIndexes: outliers.map((point) => point.index),

    inliers,
    outliers,

    residualThreshold,
    iterationsRequested: config.iterations,
    iterationsSucceeded: randomPass.iterationsSucceeded,

    summary: `RANSAC found a robust line with ${inlierCount}/${usablePoints.length} inliers (${(
      inlierRatio * 100
    ).toFixed(1)}%).`,
  };
}