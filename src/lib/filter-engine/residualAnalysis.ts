import type {
  CleanFilterPoint,
  FittedLinePoint,
  RegressionResult,
} from "./types";
import {
  calculateResidualRatio,
  calculateResiduals,
  getMaxAbsoluteResidual,
  getMeanAbsoluteResidual,
} from "./regression";
import { RESIDUAL_WARNING_RATIO } from "./constants";

export type ResidualPatternType =
  | "none"
  | "mostly-positive"
  | "mostly-negative"
  | "increasing"
  | "decreasing"
  | "alternating"
  | "u-shaped"
  | "inverted-u-shaped";

export type ResidualPatternResult = {
  hasPattern: boolean;
  patternType: ResidualPatternType;
  severity: "none" | "low" | "medium" | "high";
  explanation: string;
};

export type ResidualAnalysisResult = {
  fittedLine: FittedLinePoint[];

  residualRatio: number;
  maxAbsoluteResidual: number;
  meanAbsoluteResidual: number;

  residualMean: number;
  residualStandardDeviation: number;

  positiveResidualRatio: number;
  negativeResidualRatio: number;

  hasHighResiduals: boolean;

  pattern: ResidualPatternResult;
};

function mean(values: number[]): number {
  const finiteValues = values.filter(Number.isFinite);

  if (finiteValues.length === 0) {
    return 0;
  }

  return (
    finiteValues.reduce((sum, value) => sum + value, 0) /
    finiteValues.length
  );
}

function standardDeviation(values: number[]): number {
  const finiteValues = values.filter(Number.isFinite);

  if (finiteValues.length < 2) {
    return 0;
  }

  const average = mean(finiteValues);

  const variance =
    finiteValues.reduce((sum, value) => {
      const difference = value - average;
      return sum + difference * difference;
    }, 0) /
    (finiteValues.length - 1);

  return Math.sqrt(variance);
}

function countSignChanges(values: number[]): number {
  let signChanges = 0;
  let previousSign = 0;

  for (const value of values) {
    const currentSign = Math.sign(value);

    if (currentSign === 0) {
      continue;
    }

    if (previousSign !== 0 && currentSign !== previousSign) {
      signChanges += 1;
    }

    previousSign = currentSign;
  }

  return signChanges;
}

function detectTrendPattern(residuals: number[]): {
  increasingRatio: number;
  decreasingRatio: number;
} {
  if (residuals.length < 2) {
    return {
      increasingRatio: 0,
      decreasingRatio: 0,
    };
  }

  let increasingSteps = 0;
  let decreasingSteps = 0;

  for (let index = 1; index < residuals.length; index += 1) {
    if (residuals[index] > residuals[index - 1]) {
      increasingSteps += 1;
    } else if (residuals[index] < residuals[index - 1]) {
      decreasingSteps += 1;
    }
  }

  const comparisons = residuals.length - 1;

  return {
    increasingRatio: increasingSteps / comparisons,
    decreasingRatio: decreasingSteps / comparisons,
  };
}

function detectCurvaturePattern(residuals: number[]): ResidualPatternType {
  if (residuals.length < 7) {
    return "none";
  }

  const third = Math.floor(residuals.length / 3);

  if (third < 2) {
    return "none";
  }

  const first = residuals.slice(0, third);
  const middle = residuals.slice(third, residuals.length - third);
  const last = residuals.slice(residuals.length - third);

  const firstMean = mean(first);
  const middleMean = mean(middle);
  const lastMean = mean(last);

  const firstMagnitude = Math.max(Math.abs(firstMean), 1e-12);
  const lastMagnitude = Math.max(Math.abs(lastMean), 1e-12);

  const middleIsMeaningful =
    Math.abs(middleMean) > Math.min(firstMagnitude, lastMagnitude) * 0.3;

  if (
    firstMean > 0 &&
    lastMean > 0 &&
    middleMean < 0 &&
    middleIsMeaningful
  ) {
    return "u-shaped";
  }

  if (
    firstMean < 0 &&
    lastMean < 0 &&
    middleMean > 0 &&
    middleIsMeaningful
  ) {
    return "inverted-u-shaped";
  }

  return "none";
}

function explainResidualPattern(
  patternType: ResidualPatternType
): string {
  switch (patternType) {
    case "none":
      return "Residuals look reasonably random around zero.";

    case "mostly-positive":
      return "Most residuals are positive, which suggests the fitted line is systematically below the measured data.";

    case "mostly-negative":
      return "Most residuals are negative, which suggests the fitted line is systematically above the measured data.";

    case "increasing":
      return "Residuals increase across the selected region, suggesting drift, compression effects, or a partially curved window.";

    case "decreasing":
      return "Residuals decrease across the selected region, suggesting drift, compression effects, or a partially curved window.";

    case "alternating":
      return "Residuals alternate frequently, which may indicate measurement noise, oscillation, or over-filtered sampling.";

    case "u-shaped":
      return "Residuals form a U-shaped pattern, suggesting the selected region still contains curvature.";

    case "inverted-u-shaped":
      return "Residuals form an inverted U-shaped pattern, suggesting the selected region still contains curvature.";

    default:
      return "Residual pattern could not be classified.";
  }
}

function getPatternSeverity(
  patternType: ResidualPatternType
): ResidualPatternResult["severity"] {
  if (patternType === "none") {
    return "none";
  }

  if (
    patternType === "mostly-positive" ||
    patternType === "mostly-negative" ||
    patternType === "alternating"
  ) {
    return "medium";
  }

  return "high";
}

/**
 * Detects whether residuals show a systematic pattern.
 *
 * A good filtration linear region should usually have residuals scattered
 * randomly around zero. Systematic residuals suggest that the chosen window
 * is still curved, biased, or affected by instability.
 */
export function detectResidualPattern(
  fittedLine: FittedLinePoint[]
): ResidualPatternResult {
  if (fittedLine.length < 5) {
    return {
      hasPattern: false,
      patternType: "none",
      severity: "none",
      explanation:
        "Too few residuals are available to detect a reliable residual pattern.",
    };
  }

  const residuals = fittedLine
    .map((point) => point.residual)
    .filter(Number.isFinite);

  if (residuals.length < 5) {
    return {
      hasPattern: false,
      patternType: "none",
      severity: "none",
      explanation:
        "Too few finite residuals are available to detect a reliable residual pattern.",
    };
  }

  const positiveCount = residuals.filter((value) => value > 0).length;
  const negativeCount = residuals.filter((value) => value < 0).length;

  const positiveRatio = positiveCount / residuals.length;
  const negativeRatio = negativeCount / residuals.length;

  let patternType: ResidualPatternType = "none";

  if (positiveRatio >= 0.8) {
    patternType = "mostly-positive";
  } else if (negativeRatio >= 0.8) {
    patternType = "mostly-negative";
  } else {
    const trend = detectTrendPattern(residuals);

    if (trend.increasingRatio >= 0.75) {
      patternType = "increasing";
    } else if (trend.decreasingRatio >= 0.75) {
      patternType = "decreasing";
    } else {
      const curvaturePattern = detectCurvaturePattern(residuals);

      if (curvaturePattern !== "none") {
        patternType = curvaturePattern;
      } else {
        const signChanges = countSignChanges(residuals);
        const signChangeRatio =
          signChanges / Math.max(1, residuals.length - 1);

        if (signChangeRatio >= 0.75) {
          patternType = "alternating";
        }
      }
    }
  }

  const severity = getPatternSeverity(patternType);

  return {
    hasPattern: patternType !== "none",
    patternType,
    severity,
    explanation: explainResidualPattern(patternType),
  };
}

/**
 * Residual analysis compares:
 *
 * actual t/V
 * vs
 * predicted t/V from:
 * t/V = aV + b
 *
 * residual = actual - predicted
 */
export function analyzeResidualsForRegion(params: {
  points: CleanFilterPoint[];
  startIndex: number;
  endIndex: number;
  regression: RegressionResult;
}): ResidualAnalysisResult {
  const regionPoints = params.points.slice(
    params.startIndex,
    params.endIndex + 1
  );

  const x = regionPoints.map((point) => point.x);
  const yRaw = regionPoints.map((point) => point.yRaw);

  const residuals = calculateResiduals(
    x,
    yRaw,
    params.regression
  );

  const residualRatio = calculateResidualRatio(residuals);
  const maxAbsoluteResidual = getMaxAbsoluteResidual(residuals);
  const meanAbsoluteResidual = getMeanAbsoluteResidual(residuals);

  const fittedLine: FittedLinePoint[] = regionPoints
    .map((point, index) => {
      const residualPoint = residuals[index];

      if (!residualPoint) {
        return null;
      }

      return {
        volume: point.volume,
        actualTOverV: point.yRaw,
        predictedTOverV: residualPoint.yPredicted,
        residual: residualPoint.residual,
        index: params.startIndex + index,
        originalIndex: point.originalIndex,
      };
    })
    .filter((point): point is FittedLinePoint => point !== null);

  const residualValues = fittedLine.map((point) => point.residual);
  const finiteResidualValues = residualValues.filter(Number.isFinite);

  const positiveResidualRatio =
    finiteResidualValues.length > 0
      ? finiteResidualValues.filter((value) => value > 0).length /
        finiteResidualValues.length
      : 0;

  const negativeResidualRatio =
    finiteResidualValues.length > 0
      ? finiteResidualValues.filter((value) => value < 0).length /
        finiteResidualValues.length
      : 0;

  const pattern = detectResidualPattern(fittedLine);

  return {
    fittedLine,

    residualRatio,
    maxAbsoluteResidual,
    meanAbsoluteResidual,

    residualMean: mean(finiteResidualValues),
    residualStandardDeviation: standardDeviation(finiteResidualValues),

    positiveResidualRatio,
    negativeResidualRatio,

    hasHighResiduals: residualRatio >= RESIDUAL_WARNING_RATIO,

    pattern,
  };
}