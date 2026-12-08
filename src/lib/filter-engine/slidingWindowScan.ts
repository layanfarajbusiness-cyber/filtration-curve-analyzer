import type {
  CandidateWindow,
  CleanFilterPoint,
  DetectionConfig,
  RegressionResult,
  WindowRejectionReport,
  WindowRejectionRecord,
} from "./types";

import { linearRegression } from "./regression";

import {
  buildWindowRejectionReport,
  createCurvatureTooHighReason,
  createNegativeSlopeReason,
  createRecordFromCandidate,
  createRegressionFailedReason,
  createStartupZoneReason,
  createTooLongReason,
  createTooShortReason,
} from "./windowRejectionReport";

export type SlidingWindowScanResult = {
  candidates: CandidateWindow[];
  totalWindowsScanned: number;
  windowRejectionReport: WindowRejectionReport;
};

function getWindowSizes(totalPoints: number, config: DetectionConfig): {
  minSize: number;
  maxSize: number;
} {
  const minSize = Math.max(5, Math.floor(totalPoints * config.minWindowRatio));

  const maxSize = Math.max(
    minSize,
    Math.floor(totalPoints * config.maxWindowRatio)
  );

  return {
    minSize,
    maxSize,
  };
}

function countCurvedPoints(params: {
  startIndex: number;
  endIndex: number;
  linearCandidateMask: boolean[];
}): number {
  let curvedPoints = 0;

  for (let index = params.startIndex; index <= params.endIndex; index += 1) {
    if (params.linearCandidateMask[index] === false) {
      curvedPoints += 1;
    }
  }

  return curvedPoints;
}

function createCandidate(params: {
  startIndex: number;
  endIndex: number;
  regression: RegressionResult;
  curvedPointRatio: number;
  config: DetectionConfig;
}): CandidateWindow {
  const size = params.endIndex - params.startIndex + 1;

  const hasPositiveSlope =
    Number.isFinite(params.regression.slope) && params.regression.slope > 0;

  const passedCurvatureCheck =
    params.curvedPointRatio <= params.config.maxCurvedPointRatio;

  return {
    startIndex: params.startIndex,
    endIndex: params.endIndex,
    size,

    regression: params.regression,

    curvedPointRatio: params.curvedPointRatio,

    hasPositiveSlope,
    passedCurvatureCheck,
    passedR2Check: false,

    rejectionReasonCodes: [],
  };
}

export function slidingWindowScan(
  points: CleanFilterPoint[],
  linearCandidateMask: boolean[],
  config: DetectionConfig
): SlidingWindowScanResult {
  const candidates: CandidateWindow[] = [];
  const records: WindowRejectionRecord[] = [];

  const totalPoints = points.length;

  const { minSize, maxSize } = getWindowSizes(totalPoints, config);

  const startupCutoffIndex = Math.floor(config.startupCutoffRatio * totalPoints);

  let totalWindowsScanned = 0;

  for (let startIndex = 0; startIndex < totalPoints; startIndex += 1) {
    for (
      let endIndex = startIndex + minSize - 1;
      endIndex < totalPoints && endIndex - startIndex + 1 <= maxSize;
      endIndex += 1
    ) {
      totalWindowsScanned += 1;

      const size = endIndex - startIndex + 1;

      if (startIndex < startupCutoffIndex) {
        records.push({
          startIndex,
          endIndex,
          size,
          status: "rejected",
          reasons: [createStartupZoneReason()],
        });

        continue;
      }

      if (size < minSize) {
        records.push({
          startIndex,
          endIndex,
          size,
          status: "rejected",
          reasons: [
            createTooShortReason({
              size,
              minSize,
            }),
          ],
        });

        continue;
      }

      if (size > maxSize) {
        records.push({
          startIndex,
          endIndex,
          size,
          status: "rejected",
          reasons: [
            createTooLongReason({
              size,
              maxSize,
            }),
          ],
        });

        continue;
      }

      const curvedPointCount = countCurvedPoints({
        startIndex,
        endIndex,
        linearCandidateMask,
      });

      const curvedPointRatio = curvedPointCount / size;

      if (curvedPointRatio > config.maxCurvedPointRatio) {
        records.push({
          startIndex,
          endIndex,
          size,
          status: "rejected",
          reasons: [
            createCurvatureTooHighReason({
              curvedPointRatio,
              threshold: config.maxCurvedPointRatio,
            }),
          ],
        });

        continue;
      }

      const windowPoints = points.slice(startIndex, endIndex + 1);

      const x = windowPoints.map((point) => point.x);
      const y = windowPoints.map((point) => point.yRaw);

      const regression = linearRegression(x, y);

      if (!regression) {
        records.push({
          startIndex,
          endIndex,
          size,
          status: "rejected",
          reasons: [createRegressionFailedReason()],
        });

        continue;
      }

      const candidate = createCandidate({
        startIndex,
        endIndex,
        regression,
        curvedPointRatio,
        config,
      });

      if (!candidate.hasPositiveSlope) {
        records.push(
          createRecordFromCandidate({
            candidate,
            status: "rejected",
            reasons: [
              createNegativeSlopeReason({
                slope: regression.slope,
              }),
            ],
          })
        );

        continue;
      }

      candidates.push(candidate);

      records.push(
        createRecordFromCandidate({
          candidate,
          status: "candidate",
          reasons: [],
        })
      );
    }
  }

  return {
    candidates,
    totalWindowsScanned,
    windowRejectionReport: buildWindowRejectionReport(records),
  };
}
