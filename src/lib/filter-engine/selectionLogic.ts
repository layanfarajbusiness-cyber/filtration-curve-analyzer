import type {
  CandidateWindow,
  DetectionConfig,
  DetectionWarning,
  EarlyLinearRegionSuggestion,
  WindowRejectionReport,
} from "./types";

import {
  DEFAULT_DETECTION_CONFIG,
  MAX_ALTERNATIVE_CANDIDATES,
} from "./constants";

import {
  buildWindowRejectionReport,
  createLowExpertScoreReason,
  createLowR2Reason,
  createNotSelectedReason,
  createRecordFromCandidate,
} from "./windowRejectionReport";

export type SelectionResult =
  | {
      success: true;
      selectedCandidate: CandidateWindow;
      acceptedCandidates: CandidateWindow[];
      alternativeCandidates: CandidateWindow[];
      earlyLinearRegionSuggestion?: EarlyLinearRegionSuggestion;
      r2ThresholdUsed: number;
      warnings: DetectionWarning[];
      windowSelectionReport: WindowRejectionReport;
    }
  | {
      success: false;
      reason: string;
      bestCandidate?: CandidateWindow;
      acceptedCandidates: CandidateWindow[];
      alternativeCandidates: CandidateWindow[];
      earlyLinearRegionSuggestion?: EarlyLinearRegionSuggestion;
      r2ThresholdUsed: number;
      warnings: DetectionWarning[];
      windowSelectionReport: WindowRejectionReport;
    };

const EARLY_REGION_MAX_START_RATIO = 0.35;
const EARLY_REGION_MAX_END_RATIO = 0.65;
const EARLY_REGION_MIN_R2_FLOOR = 0.92;
const EARLY_REGION_MIN_SCORE_FLOOR = 55;
const EARLY_REGION_MIN_DISTANCE = 3;

function getCandidateKey(candidate: CandidateWindow): string {
  return `${candidate.startIndex}-${candidate.endIndex}-${candidate.size}`;
}

function sameCandidate(a: CandidateWindow, b: CandidateWindow): boolean {
  return getCandidateKey(a) === getCandidateKey(b);
}

function dedupeCandidates(candidates: CandidateWindow[]): CandidateWindow[] {
  const map = new Map<string, CandidateWindow>();

  for (const candidate of candidates) {
    map.set(getCandidateKey(candidate), candidate);
  }

  return Array.from(map.values());
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function addReasonCode(
  candidate: CandidateWindow,
  code: NonNullable<CandidateWindow["rejectionReasonCodes"]>[number]
): CandidateWindow {
  const existing = candidate.rejectionReasonCodes ?? [];

  if (existing.includes(code)) {
    return candidate;
  }

  return {
    ...candidate,
    rejectionReasonCodes: [...existing, code],
  };
}

function scoreCandidates(candidates: CandidateWindow[]): CandidateWindow[] {
  const unique = dedupeCandidates(candidates);
  const maxSize = Math.max(...unique.map((candidate) => candidate.size), 1);

  return unique.map((candidate) => {
    const r2Score = clamp01(candidate.regression.r2);
    const sizeScore = clamp01(candidate.size / maxSize);
    const curvatureScore = clamp01(1 - candidate.curvedPointRatio);
    const slopeScore =
      candidate.hasPositiveSlope && candidate.regression.slope > 0 ? 1 : 0;

    const total =
      0.45 * r2Score +
      0.3 * sizeScore +
      0.15 * curvatureScore +
      0.1 * slopeScore;

    return {
      ...candidate,
      expertScore: Math.round(total * 100),
    };
  });
}

function markR2(
  candidates: CandidateWindow[],
  threshold: number
): CandidateWindow[] {
  return candidates.map((candidate) => {
    const passedR2Check = candidate.regression.r2 >= threshold;

    const updated = passedR2Check
      ? candidate
      : addReasonCode(candidate, "LOW_R2");

    return {
      ...updated,
      passedR2Check,
      acceptedR2Threshold: passedR2Check ? threshold : undefined,
    };
  });
}

function sortCandidates(candidates: CandidateWindow[]): CandidateWindow[] {
  return [...candidates].sort((a, b) => {
    const scoreDifference = (b.expertScore ?? 0) - (a.expertScore ?? 0);
    if (scoreDifference !== 0) return scoreDifference;

    const sizeDifference = b.size - a.size;
    if (sizeDifference !== 0) return sizeDifference;

    const r2Difference = b.regression.r2 - a.regression.r2;
    if (r2Difference !== 0) return r2Difference;

    const curvatureDifference = a.curvedPointRatio - b.curvedPointRatio;
    if (curvatureDifference !== 0) return curvatureDifference;

    return a.startIndex - b.startIndex;
  });
}

function sortEarlyCandidates(candidates: CandidateWindow[]): CandidateWindow[] {
  return [...candidates].sort((a, b) => {
    const startDifference = a.startIndex - b.startIndex;
    if (startDifference !== 0) return startDifference;

    const scoreDifference = (b.expertScore ?? 0) - (a.expertScore ?? 0);
    if (scoreDifference !== 0) return scoreDifference;

    const r2Difference = b.regression.r2 - a.regression.r2;
    if (r2Difference !== 0) return r2Difference;

    const sizeDifference = b.size - a.size;
    if (sizeDifference !== 0) return sizeDifference;

    return a.endIndex - b.endIndex;
  });
}

function getAlternatives(
  candidates: CandidateWindow[],
  selected?: CandidateWindow
): CandidateWindow[] {
  return sortCandidates(candidates)
    .filter((candidate) => {
      if (!selected) return true;
      return !sameCandidate(candidate, selected);
    })
    .slice(0, MAX_ALTERNATIVE_CANDIDATES);
}

function getBestR2(candidates: CandidateWindow[]): number | undefined {
  return [...candidates].sort(
    (a, b) => b.regression.r2 - a.regression.r2
  )[0]?.regression.r2;
}

function getMaxEndIndex(candidates: CandidateWindow[]): number {
  if (candidates.length === 0) return 0;
  return Math.max(...candidates.map((candidate) => candidate.endIndex), 0);
}

function isMeaningfullyEarlier(params: {
  mainCandidate: CandidateWindow;
  earlyCandidate: CandidateWindow;
}): boolean {
  return (
    params.mainCandidate.startIndex - params.earlyCandidate.startIndex >=
      EARLY_REGION_MIN_DISTANCE &&
    !sameCandidate(params.mainCandidate, params.earlyCandidate)
  );
}

function isStrongEarlyCandidate(params: {
  candidate: CandidateWindow;
  referenceCandidate: CandidateWindow;
  earlyStartLimit: number;
  earlyEndLimit: number;
  minR2: number;
}): boolean {
  const { candidate, referenceCandidate, earlyStartLimit, earlyEndLimit, minR2 } =
    params;

  return (
    candidate.startIndex <= earlyStartLimit &&
    candidate.endIndex <= earlyEndLimit &&
    candidate.regression.r2 >= minR2 &&
    (candidate.expertScore ?? 0) >= EARLY_REGION_MIN_SCORE_FLOOR &&
    candidate.hasPositiveSlope === true &&
    candidate.regression.slope > 0 &&
    isMeaningfullyEarlier({
      mainCandidate: referenceCandidate,
      earlyCandidate: candidate,
    })
  );
}

function createEarlyLinearRegionSuggestion(params: {
  allCandidates: CandidateWindow[];
  acceptedCandidates: CandidateWindow[];
  selectedCandidate?: CandidateWindow;
  bestCandidate?: CandidateWindow;
  thresholdUsed: number;
}): EarlyLinearRegionSuggestion | undefined {
  const referenceCandidate = params.selectedCandidate ?? params.bestCandidate;

  if (!referenceCandidate || params.allCandidates.length === 0) {
    return undefined;
  }

  const maxEndIndex = getMaxEndIndex(params.allCandidates);
  const earlyStartLimit = Math.floor(maxEndIndex * EARLY_REGION_MAX_START_RATIO);
  const earlyEndLimit = Math.floor(maxEndIndex * EARLY_REGION_MAX_END_RATIO);

  const acceptedEarlyCandidates = params.acceptedCandidates.filter((candidate) =>
    isStrongEarlyCandidate({
      candidate,
      referenceCandidate,
      earlyStartLimit,
      earlyEndLimit,
      minR2: params.thresholdUsed,
    })
  );

  const reviewOnlyEarlyCandidates =
    acceptedEarlyCandidates.length > 0
      ? []
      : params.allCandidates.filter((candidate) =>
          isStrongEarlyCandidate({
            candidate,
            referenceCandidate,
            earlyStartLimit,
            earlyEndLimit,
            minR2: EARLY_REGION_MIN_R2_FLOOR,
          })
        );

  const earlyCandidate = sortEarlyCandidates(
    acceptedEarlyCandidates.length > 0
      ? acceptedEarlyCandidates
      : reviewOnlyEarlyCandidates
  )[0];

  if (!earlyCandidate) return undefined;

  return {
    candidate: earlyCandidate,
    reason:
      acceptedEarlyCandidates.length > 0
        ? "A valid early linear region was found near the beginning of the curve. It is shown as a secondary engineering suggestion because the main selected region occurs later."
        : "A review-only early linear region was found near the beginning of the curve. It did not beat the main selection, but it may be useful for engineering comparison.",
    comparisonToMain: {
      mainStartIndex: referenceCandidate.startIndex,
      mainEndIndex: referenceCandidate.endIndex,
      earlyStartIndex: earlyCandidate.startIndex,
      earlyEndIndex: earlyCandidate.endIndex,
      r2Difference:
        referenceCandidate.regression.r2 - earlyCandidate.regression.r2,
      scoreDifference:
        typeof referenceCandidate.expertScore === "number" &&
        typeof earlyCandidate.expertScore === "number"
          ? referenceCandidate.expertScore - earlyCandidate.expertScore
          : undefined,
    },
  };
}

function createSelectionReport(params: {
  candidates: CandidateWindow[];
  acceptedCandidates: CandidateWindow[];
  selectedCandidate?: CandidateWindow;
  bestCandidate?: CandidateWindow;
  earlySuggestion?: EarlyLinearRegionSuggestion;
  thresholdUsed: number;
}): WindowRejectionReport {
  const acceptedKeys = new Set(
    params.acceptedCandidates.map((candidate) => getCandidateKey(candidate))
  );

  const selected = params.selectedCandidate;
  const best = params.bestCandidate;
  const early = params.earlySuggestion?.candidate;
  const selectedExpertScore = selected?.expertScore;

  const records = params.candidates.map((candidate) => {
    const isAccepted = acceptedKeys.has(getCandidateKey(candidate));

    const isSelected =
      selected !== undefined && sameCandidate(candidate, selected);

    const isBestReviewOnly =
      !selected && best !== undefined && sameCandidate(candidate, best);

    const isEarlySuggestion =
      early !== undefined && sameCandidate(candidate, early);

    if (isSelected) {
      return createRecordFromCandidate({
        candidate,
        status: "selected",
        reasons: [],
      });
    }

    if (isEarlySuggestion) {
      return createRecordFromCandidate({
        candidate,
        status: "candidate",
        reasons: [createNotSelectedReason()],
      });
    }

    if (!candidate.passedR2Check) {
      return createRecordFromCandidate({
        candidate,
        status: isBestReviewOnly ? "candidate" : "rejected",
        reasons: [
          createLowR2Reason({
            r2: candidate.regression.r2,
            threshold: params.thresholdUsed,
          }),
        ],
      });
    }

    if (isAccepted) {
      return createRecordFromCandidate({
        candidate,
        status: selected ? "accepted" : "candidate",
        reasons: selected
          ? [
              createLowExpertScoreReason({
                expertScore: candidate.expertScore,
                selectedExpertScore,
              }),
            ]
          : [createNotSelectedReason()],
      });
    }

    return createRecordFromCandidate({
      candidate,
      status: "candidate",
      reasons: [createNotSelectedReason()],
    });
  });

  return buildWindowRejectionReport(records);
}

export function selectBestLinearRegion(
  candidates: CandidateWindow[],
  config: DetectionConfig = DEFAULT_DETECTION_CONFIG
): SelectionResult {
  if (candidates.length === 0) {
    return {
      success: false,
      reason: "No candidate windows were available for selection.",
      bestCandidate: undefined,
      acceptedCandidates: [],
      alternativeCandidates: [],
      earlyLinearRegionSuggestion: undefined,
      r2ThresholdUsed: config.strictR2Threshold,
      warnings: [
        {
          code: "NO_CANDIDATES_FOUND",
          severity: "high",
          message:
            "No candidate windows passed the physical, curvature, regression, and slope checks.",
        },
      ],
      windowSelectionReport: buildWindowRejectionReport([]),
    };
  }

  const warnings: DetectionWarning[] = [];
  const scoredCandidates = scoreCandidates(candidates);

  let thresholdUsed = config.strictR2Threshold;
  let markedCandidates = markR2(scoredCandidates, thresholdUsed);

  let acceptedCandidates = markedCandidates.filter(
    (candidate) => candidate.passedR2Check
  );

  if (acceptedCandidates.length === 0) {
    thresholdUsed = config.relaxedR2Threshold;
    markedCandidates = markR2(scoredCandidates, thresholdUsed);

    acceptedCandidates = markedCandidates.filter(
      (candidate) => candidate.passedR2Check
    );

    if (acceptedCandidates.length > 0) {
      warnings.push({
        code: "RELAXED_THRESHOLD_USED",
        severity: "medium",
        message:
          `No region passed the primary R² threshold. ` +
          `A fallback threshold of ${thresholdUsed} was used.`,
        thresholdUsed,
      });
    }
  }

  if (acceptedCandidates.length === 0) {
    const bestCandidate = sortCandidates(markedCandidates)[0];

    const earlyLinearRegionSuggestion = createEarlyLinearRegionSuggestion({
      allCandidates: markedCandidates,
      acceptedCandidates: [],
      bestCandidate,
      thresholdUsed,
    });

    return {
      success: false,
      reason: "No linear region passed the required R² threshold.",
      bestCandidate,
      acceptedCandidates: [],
      alternativeCandidates: getAlternatives(markedCandidates, bestCandidate),
      earlyLinearRegionSuggestion,
      r2ThresholdUsed: thresholdUsed,
      warnings: [
        ...warnings,
        {
          code: "LOW_R2",
          severity: "high",
          message:
            "The curve did not contain a region linear enough to be accepted automatically. The strongest candidate was returned for engineering review only.",
          bestR2: getBestR2(markedCandidates),
        },
      ],
      windowSelectionReport: createSelectionReport({
        candidates: markedCandidates,
        acceptedCandidates: [],
        bestCandidate,
        earlySuggestion: earlyLinearRegionSuggestion,
        thresholdUsed,
      }),
    };
  }

  const sortedAcceptedCandidates = sortCandidates(acceptedCandidates);
  const selectedCandidate = sortedAcceptedCandidates[0];

  const alternativeCandidates = getAlternatives(
    sortedAcceptedCandidates,
    selectedCandidate
  );

  const earlyLinearRegionSuggestion = createEarlyLinearRegionSuggestion({
    allCandidates: markedCandidates,
    acceptedCandidates: sortedAcceptedCandidates,
    selectedCandidate,
    thresholdUsed,
  });

  if (
    sortedAcceptedCandidates.some(
      (candidate) => candidate.regression.r2 < config.strictR2Threshold
    )
  ) {
    warnings.push({
      code: "RELAXED_THRESHOLD_USED",
      severity: "medium",
      message:
        "At least one accepted candidate passed only the fallback R² threshold. Engineering review is recommended.",
      thresholdUsed,
    });
  }

  if (alternativeCandidates.length > 0) {
    warnings.push({
      code: "MULTIPLE_REGIONS_FOUND",
      severity: "medium",
      message:
        "Multiple valid linear regions were found. The strongest candidate was selected and alternatives were preserved for review.",
      alternativeCount: alternativeCandidates.length,
    });
  }

  if (earlyLinearRegionSuggestion) {
    warnings.push({
      code: "WINDOW_REJECTION_WARNING",
      severity: "low",
      message:
        "A secondary early linear-region suggestion was found. It is shown only for engineering review and does not replace the main selected region.",
    });
  }

  return {
    success: true,
    selectedCandidate,
    acceptedCandidates: sortedAcceptedCandidates,
    alternativeCandidates,
    earlyLinearRegionSuggestion,
    r2ThresholdUsed: thresholdUsed,
    warnings,
    windowSelectionReport: createSelectionReport({
      candidates: markedCandidates,
      acceptedCandidates: sortedAcceptedCandidates,
      selectedCandidate,
      earlySuggestion: earlyLinearRegionSuggestion,
      thresholdUsed,
    }),
  };
}

export function getBestCandidateByR2(
  candidates: CandidateWindow[]
): CandidateWindow | undefined {
  return [...candidates].sort(
    (a, b) => b.regression.r2 - a.regression.r2
  )[0];
}

export function getTopCandidatesByR2(
  candidates: CandidateWindow[],
  limit = 5
): CandidateWindow[] {
  return [...candidates]
    .sort((a, b) => {
      const r2Difference = b.regression.r2 - a.regression.r2;
      if (r2Difference !== 0) return r2Difference;

      const sizeDifference = b.size - a.size;
      if (sizeDifference !== 0) return sizeDifference;

      return a.startIndex - b.startIndex;
    })
    .slice(0, limit);
}