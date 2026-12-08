import { DEFAULT_DETECTION_CONFIG } from "./constants";

/**
 * Ensures the smoothing window is:
 * - odd
 * - at least 3
 * - not larger than the data length
 */
function normalizeWindowSize(
  requestedWindowSize: number,
  dataLength: number
): number {
  if (dataLength < 3) return dataLength;

  let windowSize = Math.floor(requestedWindowSize);

  if (windowSize < 3) windowSize = 3;

  if (windowSize > dataLength) {
    windowSize = dataLength;
  }

  if (windowSize % 2 === 0) {
    windowSize -= 1;
  }

  if (windowSize < 3) {
    windowSize = 3;
  }

  return windowSize;
}

/**
 * Moving average smoother.
 *
 * This is used as a robust fallback when the data is too short
 * for Savitzky-Golay-style smoothing.
 */
export function movingAverageSmooth(
  values: number[],
  requestedWindowSize = DEFAULT_DETECTION_CONFIG.smoothingWindowSize
): number[] {
  if (values.length <= 2) return [...values];

  const windowSize = normalizeWindowSize(
    requestedWindowSize,
    values.length
  );

  const halfWindow = Math.floor(windowSize / 2);

  return values.map((_, index) => {
    const start = Math.max(0, index - halfWindow);
    const end = Math.min(values.length, index + halfWindow + 1);

    const windowValues = values.slice(start, end);
    const average =
      windowValues.reduce((sum, value) => sum + value, 0) /
      windowValues.length;

    return average;
  });
}

/**
 * Local quadratic smoother.
 *
 * This behaves like a simple Savitzky-Golay approach:
 * for every point, it fits a small quadratic curve around the point
 * and uses the fitted center value.
 *
 * Why this matters:
 * - it reduces noise
 * - it preserves the shape better than a normal moving average
 * - it is used ONLY for detecting the linear region
 *
 * Final regression must still use raw y values.
 */
export function quadraticLocalSmooth(
  x: number[],
  y: number[],
  requestedWindowSize = DEFAULT_DETECTION_CONFIG.smoothingWindowSize
): number[] {
  if (x.length !== y.length) {
    throw new Error("x and y arrays must have the same length.");
  }

  if (y.length < 5) {
    return movingAverageSmooth(y, requestedWindowSize);
  }

  const windowSize = normalizeWindowSize(
    requestedWindowSize,
    y.length
  );

  if (windowSize < 5) {
    return movingAverageSmooth(y, windowSize);
  }

  const halfWindow = Math.floor(windowSize / 2);

  return y.map((currentY, index) => {
    const start = Math.max(0, index - halfWindow);
    const end = Math.min(y.length, index + halfWindow + 1);

    const xWindow = x.slice(start, end);
    const yWindow = y.slice(start, end);

    if (xWindow.length < 5) {
      return currentY;
    }

    /**
     * Center x values around the current point for numerical stability.
     */
    const xCenter = x[index];
    const centeredX = xWindow.map((value) => value - xCenter);

    const fittedValue = fitQuadraticAtZero(centeredX, yWindow);

    return Number.isFinite(fittedValue) ? fittedValue : currentY;
  });
}

/**
 * Fits:
 * y = c0 + c1*x + c2*x²
 *
 * Because x is centered around the target point,
 * the smoothed value at the target point is c0.
 */
function fitQuadraticAtZero(
  x: number[],
  y: number[]
): number {
  const n = x.length;

  let s0 = n;
  let s1 = 0;
  let s2 = 0;
  let s3 = 0;
  let s4 = 0;

  let t0 = 0;
  let t1 = 0;
  let t2 = 0;

  for (let i = 0; i < n; i++) {
    const xi = x[i];
    const yi = y[i];

    const xi2 = xi * xi;
    const xi3 = xi2 * xi;
    const xi4 = xi2 * xi2;

    s1 += xi;
    s2 += xi2;
    s3 += xi3;
    s4 += xi4;

    t0 += yi;
    t1 += xi * yi;
    t2 += xi2 * yi;
  }

  const matrix = [
    [s0, s1, s2],
    [s1, s2, s3],
    [s2, s3, s4],
  ];

  const vector = [t0, t1, t2];

  const solution = solve3x3(matrix, vector);

  if (!solution) {
    return NaN;
  }

  const [c0] = solution;

  return c0;
}

/**
 * Small 3x3 linear solver using Gaussian elimination.
 * No external package needed.
 */
function solve3x3(
  matrix: number[][],
  vector: number[]
): [number, number, number] | null {
  const a = matrix.map((row, i) => [...row, vector[i]]);

  for (let col = 0; col < 3; col++) {
    let pivotRow = col;

    for (let row = col + 1; row < 3; row++) {
      if (Math.abs(a[row][col]) > Math.abs(a[pivotRow][col])) {
        pivotRow = row;
      }
    }

    if (Math.abs(a[pivotRow][col]) < 1e-12) {
      return null;
    }

    if (pivotRow !== col) {
      [a[col], a[pivotRow]] = [a[pivotRow], a[col]];
    }

    const pivot = a[col][col];

    for (let j = col; j < 4; j++) {
      a[col][j] /= pivot;
    }

    for (let row = 0; row < 3; row++) {
      if (row === col) continue;

      const factor = a[row][col];

      for (let j = col; j < 4; j++) {
        a[row][j] -= factor * a[col][j];
      }
    }
  }

  return [a[0][3], a[1][3], a[2][3]];
}

/**
 * Main smoothing function used by the engine.
 */
export function smoothForDetection(
  x: number[],
  yRaw: number[],
  requestedWindowSize = DEFAULT_DETECTION_CONFIG.smoothingWindowSize
): number[] {
  return quadraticLocalSmooth(x, yRaw, requestedWindowSize);
}