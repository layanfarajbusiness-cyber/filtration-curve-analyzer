import type { RegressionResult } from "./types";
import { VERY_SMALL_NUMBER } from "./constants";

export type RegressionPoint = {
  x: number;
  y: number;
};

export type ResidualPoint = {
  x: number;
  yActual: number;
  yPredicted: number;
  residual: number;
  absoluteResidual: number;
  squaredResidual: number;
};

/**
 * Calculates ordinary least squares regression:
 *
 * y = slope * x + intercept
 *
 * In your filtration case:
 *
 * t/V = aV + b
 *
 * where:
 * - x = V
 * - y = t/V
 * - slope = a
 * - intercept = b
 */
export function linearRegression(
  x: number[],
  y: number[]
): RegressionResult | null {
  if (x.length !== y.length) {
    throw new Error("x and y arrays must have the same length.");
  }

  const n = x.length;

  if (n < 2) {
    return null;
  }

  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(x[i]) || !Number.isFinite(y[i])) {
      return null;
    }
  }

  const sumX = x.reduce((sum, value) => sum + value, 0);
  const sumY = y.reduce((sum, value) => sum + value, 0);
  const sumXY = x.reduce((sum, value, index) => sum + value * y[index], 0);
  const sumXX = x.reduce((sum, value) => sum + value * value, 0);

  const denominator = n * sumXX - sumX * sumX;

  if (Math.abs(denominator) < VERY_SMALL_NUMBER) {
    return null;
  }

  const slope = (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;

  const meanY = sumY / n;

  let ssTotal = 0;
  let ssResidual = 0;

  for (let i = 0; i < n; i++) {
    const predicted = slope * x[i] + intercept;
    const residual = y[i] - predicted;

    ssTotal += Math.pow(y[i] - meanY, 2);
    ssResidual += Math.pow(residual, 2);
  }

  /**
   * If ssTotal is almost zero, all y values are nearly identical.
   * In that rare case, R² is not very meaningful.
   * We treat it as perfect only if the residual is also almost zero.
   */
  let r2: number;

  if (Math.abs(ssTotal) < VERY_SMALL_NUMBER) {
    r2 = ssResidual < VERY_SMALL_NUMBER ? 1 : 0;
  } else {
    r2 = 1 - ssResidual / ssTotal;
  }

  const mse = ssResidual / n;
  const rmse = Math.sqrt(mse);

  return {
    slope,
    intercept,
    r2,
    ssResidual,
    ssTotal,
    mse,
    rmse,
  };
}

/**
 * Same regression, but accepts point objects.
 */
export function linearRegressionFromPoints(
  points: RegressionPoint[]
): RegressionResult | null {
  const x = points.map((point) => point.x);
  const y = points.map((point) => point.y);

  return linearRegression(x, y);
}

/**
 * Predict y using:
 *
 * y = slope * x + intercept
 *
 * In your case:
 *
 * predictedTOverV = a * volume + b
 */
export function predictY(
  x: number,
  slope: number,
  intercept: number
): number {
  return slope * x + intercept;
}

/**
 * Calculates residuals between real points and fitted line.
 *
 * residual = actualY - predictedY
 */
export function calculateResiduals(
  x: number[],
  y: number[],
  regression: RegressionResult
): ResidualPoint[] {
  if (x.length !== y.length) {
    throw new Error("x and y arrays must have the same length.");
  }

  return x.map((xValue, index) => {
    const yActual = y[index];
    const yPredicted = predictY(
      xValue,
      regression.slope,
      regression.intercept
    );

    const residual = yActual - yPredicted;

    return {
      x: xValue,
      yActual,
      yPredicted,
      residual,
      absoluteResidual: Math.abs(residual),
      squaredResidual: residual * residual,
    };
  });
}

/**
 * Returns the largest absolute residual.
 */
export function getMaxAbsoluteResidual(
  residuals: ResidualPoint[]
): number {
  if (residuals.length === 0) return 0;

  return Math.max(
    ...residuals.map((point) => point.absoluteResidual)
  );
}

/**
 * Returns average absolute residual.
 */
export function getMeanAbsoluteResidual(
  residuals: ResidualPoint[]
): number {
  if (residuals.length === 0) return 0;

  return (
    residuals.reduce(
      (sum, point) => sum + point.absoluteResidual,
      0
    ) / residuals.length
  );
}

/**
 * Checks whether a fitted line is physically acceptable.
 *
 * For the filtration linearized equation:
 *
 * t/V = aV + b
 *
 * The slope should normally be positive because resistance increases
 * as more filtrate volume passes through the cake.
 */
export function hasPhysicallyValidSlope(
  regression: RegressionResult
): boolean {
  return Number.isFinite(regression.slope) && regression.slope > 0;
}

/**
 * Normalized residual ratio.
 *
 * This helps compare residual severity across experiments with different units.
 */
export function calculateResidualRatio(
  residuals: ResidualPoint[]
): number {
  if (residuals.length === 0) return 0;

  const maxY = Math.max(
    ...residuals.map((point) => Math.abs(point.yActual))
  );

  if (maxY < VERY_SMALL_NUMBER) return 0;

  const maxResidual = getMaxAbsoluteResidual(residuals);

  return maxResidual / maxY;
}