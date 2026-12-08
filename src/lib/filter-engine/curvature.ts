import type { CurvaturePoint } from "./types";
import { CURVATURE_THRESHOLD_RATIO } from "./constants";

export type CurvatureResult = {
  curvaturePoints: CurvaturePoint[];
  curvatureValues: number[];
  threshold: number;
  linearCandidateMask: boolean[];
  excludedCount: number;
};

export function calculateCurvatureValues(
  x: number[],
  ySmooth: number[]
): number[] {
  if (x.length !== ySmooth.length) {
    throw new Error("x and ySmooth arrays must have the same length.");
  }

  const n = x.length;
  const curvature = new Array<number>(n).fill(0);

  if (n < 3) {
    return curvature;
  }

  curvature[0] = 0;
  curvature[n - 1] = 0;

  for (let i = 1; i < n - 1; i++) {
    const dxLeft = x[i] - x[i - 1];
    const dxRight = x[i + 1] - x[i];

    if (dxLeft <= 0 || dxRight <= 0) {
      curvature[i] = Infinity;
      continue;
    }

    const leftSlope = (ySmooth[i] - ySmooth[i - 1]) / dxLeft;
    const rightSlope = (ySmooth[i + 1] - ySmooth[i]) / dxRight;
    const avgDx = (dxLeft + dxRight) / 2;

    curvature[i] = (rightSlope - leftSlope) / avgDx;
  }

  return curvature;
}

export function calculateCurvatureThreshold(
  curvatureValues: number[],
  thresholdRatio = CURVATURE_THRESHOLD_RATIO
): number {
  const finiteAbsValues = curvatureValues
    .filter(Number.isFinite)
    .map((value) => Math.abs(value));

  if (finiteAbsValues.length === 0) {
    return 0;
  }

  const maxAbs = Math.max(...finiteAbsValues);

  if (maxAbs < 1e-9) {
    return 1e-9;
  }

  const meanAbs =
    finiteAbsValues.reduce((sum, value) => sum + value, 0) /
    finiteAbsValues.length;

  return Math.max(meanAbs * 3, maxAbs * thresholdRatio, 1e-9);
}

export function createLinearCandidateMask(
  curvatureValues: number[],
  threshold: number
): boolean[] {
  return curvatureValues.map((value) => {
    if (!Number.isFinite(value)) {
      return false;
    }

    return Math.abs(value) <= threshold;
  });
}

export function analyzeCurvature(
  x: number[],
  ySmooth: number[]
): CurvatureResult {
  const curvatureValues = calculateCurvatureValues(x, ySmooth);
  const threshold = calculateCurvatureThreshold(curvatureValues);

  const linearCandidateMask = createLinearCandidateMask(
    curvatureValues,
    threshold
  );

  const curvaturePoints: CurvaturePoint[] = curvatureValues.map(
    (curvature, index) => ({
      index,
      volume: x[index],
      curvature,
      isLinearCandidate: linearCandidateMask[index],
    })
  );

  const excludedCount = linearCandidateMask.filter((value) => !value).length;

  return {
    curvaturePoints,
    curvatureValues,
    threshold,
    linearCandidateMask,
    excludedCount,
  };
}

export function calculateCurvedPointRatio(
  linearCandidateMask: boolean[],
  startIndex: number,
  endIndexInclusive: number
): number {
  const windowMask = linearCandidateMask.slice(
    startIndex,
    endIndexInclusive + 1
  );

  if (windowMask.length === 0) {
    return 1;
  }

  const excludedPoints = windowMask.filter((value) => !value).length;

  return excludedPoints / windowMask.length;
}