import type {
  CleanFilterPoint,
  FilterInputPoint,
} from "./types";

export type PreprocessResult = {
  points: CleanFilterPoint[];
  removedDuplicateCount: number;
  removedInvalidTrendCount: number;
};

/**
 * Converts valid input rows into sorted engine points.
 *
 * Important:
 * - x = volume
 * - yRaw = t / V
 * - final regression later uses yRaw
 * - smoothing is NOT done here
 */
export function preprocessData(
  rows: FilterInputPoint[],
  originalIndices: readonly number[] = []
): PreprocessResult {
  const mapped: CleanFilterPoint[] = rows.map((row, index) => ({
    ...row,
    originalIndex: originalIndices[index] ?? index,
    x: row.volume,
    yRaw: row.tOverV,
  }));

  /**
   * Sort by cumulative volume.
   * The filtration curve must move from low volume to high volume.
   */
  const sorted = [...mapped].sort((a, b) => {
    if (a.volume !== b.volume) return a.volume - b.volume;
    return a.time - b.time;
  });

  /**
   * Remove duplicate volume points.
   * Regression can fail or become unstable when x values repeat too much.
   *
   * If duplicate volume exists, keep the later/larger time value because
   * it usually represents the accumulated filtration state more accurately.
   */
  const byVolume = new Map<number, CleanFilterPoint>();

  for (const point of sorted) {
    const existing = byVolume.get(point.volume);

    if (!existing || point.time >= existing.time) {
      byVolume.set(point.volume, point);
    }
  }

  const deduplicated = Array.from(byVolume.values()).sort(
    (a, b) => a.volume - b.volume
  );

  const removedDuplicateCount = sorted.length - deduplicated.length;

  /**
   * Remove physically impossible trend breaks.
   *
   * In cumulative filtration data:
   * - volume should increase
   * - time should generally increase
   *
   * Because we sorted by volume, we now reject points where time goes
   * backwards compared with the previous accepted point.
   */
  const trendCleaned: CleanFilterPoint[] = [];
  let removedInvalidTrendCount = 0;

  for (const point of deduplicated) {
    const previous = trendCleaned[trendCleaned.length - 1];

    if (previous && point.time < previous.time) {
      removedInvalidTrendCount += 1;
      continue;
    }

    trendCleaned.push(point);
  }

  return {
    points: trendCleaned,
    removedDuplicateCount,
    removedInvalidTrendCount,
  };
}

/**
 * Extracts x and y arrays used by the engine.
 */
export function extractXY(points: CleanFilterPoint[]): {
  x: number[];
  yRaw: number[];
} {
  return {
    x: points.map((p) => p.x),
    yRaw: points.map((p) => p.yRaw),
  };
}