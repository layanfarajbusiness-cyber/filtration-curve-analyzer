import type { FilterInputPoint } from "./types";

export type StartPointConfidenceGrade =
  | "excellent"
  | "good"
  | "acceptable"
  | "weak"
  | "failed";

export type StartPointReasonCode =
  | "MIN_MASS_REACHED"
  | "MIN_VOLUME_REACHED"
  | "CONSECUTIVE_INCREASE_CONFIRMED"
  | "T_OVER_V_ACCEPTABLE"
  | "TIME_INCREASING"
  | "MASS_NOT_INCREASING"
  | "VOLUME_TOO_SMALL"
  | "MASS_TOO_SMALL"
  | "T_OVER_V_TOO_HIGH"
  | "TIME_NOT_INCREASING"
  | "NOT_ENOUGH_POINTS"
  | "NO_VALID_START_FOUND";

export type StartPointCandidate = {
  index: number;
  originalIndex?: number;

  time: number;
  mass: number;
  volume: number;
  tOverV: number;

  confidence: number;
  grade: StartPointConfidenceGrade;

  reason: string;
  reasonCodes: StartPointReasonCode[];

  rejectedBeforeThisCandidate: number;
};

export type StartPointDetectionConfig = {
  minMassG: number;
  minVolumeMl: number;
  minConsecutiveIncreasingPoints: number;
  maxEarlyTOverV: number;

  /**
   * Allows tiny negative movement caused by scale noise.
   */
  massNoiseToleranceG: number;

  /**
   * Minimum required time increase between consecutive readings.
   */
  minTimeDeltaS: number;

  /**
   * Number of alternative start candidates returned for review.
   */
  maxAlternatives: number;
};

export type StartPointDetectionReport = {
  selectedStartIndex: number | null;
  selectedOriginalIndex?: number;

  /**
   * Backward-compatible aliases for older UI/components.
   */
  originalStartIndex?: number;
  originalStartRow?: number;

  selectedStartTime?: number;
  selectedStartMass?: number;
  selectedStartVolume?: number;
  selectedStartTOverV?: number;

  /**
   * Backward-compatible aliases for older UI/components.
   */
  startTimeSeconds?: number;
  startMassG?: number;
  startVolumeMl?: number;

  confidence: number;
  confidenceGrade: StartPointConfidenceGrade;

  rejectedStartupRows: number;
  removedStartupRows?: number;

  reason: string;
  explanation?: string;
  summary?: string;

  reasonCodes: StartPointReasonCode[];
  warnings: string[];

  alternatives: StartPointCandidate[];

  thresholds: {
    minMassG: number;
    minVolumeMl: number;
    minConsecutiveIncreasingPoints: number;
    maxEarlyTOverV: number;
    massNoiseToleranceG: number;
    minTimeDeltaS: number;
  };
};

export type StartPointDetectionResult = {
  /**
   * Important:
   * By default this returns all valid rows, not trimmed rows.
   * This keeps all dots available for plotting.
   *
   * If resetFromStart=true, rows are reset from the selected start point.
   */
  rows: FilterInputPoint[];
  report: StartPointDetectionReport;
};

type IndexedRow = {
  row: FilterInputPoint;
  originalIndex: number;
};

export const DEFAULT_START_POINT_DETECTION_CONFIG: StartPointDetectionConfig = {
  minMassG: 1,
  minVolumeMl: 1,
  minConsecutiveIncreasingPoints: 3,
  maxEarlyTOverV: 500,

  massNoiseToleranceG: 0.02,
  minTimeDeltaS: 0,

  maxAlternatives: 5,
};

function isFinitePositive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getConfidenceGrade(score: number): StartPointConfidenceGrade {
  if (score >= 90) return "excellent";
  if (score >= 75) return "good";
  if (score >= 60) return "acceptable";
  if (score >= 40) return "weak";
  return "failed";
}

function normalizeConfig(
  config?: Partial<StartPointDetectionConfig>
): StartPointDetectionConfig {
  const merged = {
    ...DEFAULT_START_POINT_DETECTION_CONFIG,
    ...config,
  };

  return {
    minMassG: isFinitePositive(merged.minMassG)
      ? merged.minMassG
      : DEFAULT_START_POINT_DETECTION_CONFIG.minMassG,

    minVolumeMl: isFinitePositive(merged.minVolumeMl)
      ? merged.minVolumeMl
      : DEFAULT_START_POINT_DETECTION_CONFIG.minVolumeMl,

    minConsecutiveIncreasingPoints: Math.max(
      2,
      Math.floor(merged.minConsecutiveIncreasingPoints)
    ),

    maxEarlyTOverV: isFinitePositive(merged.maxEarlyTOverV)
      ? merged.maxEarlyTOverV
      : DEFAULT_START_POINT_DETECTION_CONFIG.maxEarlyTOverV,

    massNoiseToleranceG: Number.isFinite(merged.massNoiseToleranceG)
      ? Math.max(0, merged.massNoiseToleranceG)
      : DEFAULT_START_POINT_DETECTION_CONFIG.massNoiseToleranceG,

    minTimeDeltaS: Number.isFinite(merged.minTimeDeltaS)
      ? Math.max(0, merged.minTimeDeltaS)
      : DEFAULT_START_POINT_DETECTION_CONFIG.minTimeDeltaS,

    maxAlternatives: Math.max(0, Math.floor(merged.maxAlternatives)),
  };
}

function isValidRow(row: FilterInputPoint): boolean {
  return (
    isFinitePositive(row.mass) &&
    isFinitePositive(row.time) &&
    isFinitePositive(row.volume) &&
    isFinitePositive(row.tOverV)
  );
}

function buildIndexedRows(params: {
  rows: FilterInputPoint[];
  originalIndices?: number[];
}): IndexedRow[] {
  const indexedRows: IndexedRow[] = [];

  params.rows.forEach((row, index) => {
    if (!isValidRow(row)) return;

    indexedRows.push({
      row,
      originalIndex: params.originalIndices?.[index] ?? index,
    });
  });

  indexedRows.sort((a, b) => {
    if (a.row.time !== b.row.time) return a.row.time - b.row.time;
    return a.row.volume - b.row.volume;
  });

  return indexedRows;
}

function createThresholds(config: StartPointDetectionConfig) {
  return {
    minMassG: config.minMassG,
    minVolumeMl: config.minVolumeMl,
    minConsecutiveIncreasingPoints: config.minConsecutiveIncreasingPoints,
    maxEarlyTOverV: config.maxEarlyTOverV,
    massNoiseToleranceG: config.massNoiseToleranceG,
    minTimeDeltaS: config.minTimeDeltaS,
  };
}

function createEmptyReport(params: {
  config: StartPointDetectionConfig;
  reason: string;
  reasonCodes: StartPointReasonCode[];
  warnings?: string[];
}): StartPointDetectionReport {
  return {
    selectedStartIndex: null,

    confidence: 0,
    confidenceGrade: "failed",

    rejectedStartupRows: 0,
    removedStartupRows: 0,

    reason: params.reason,
    explanation: params.reason,
    summary: params.reason,

    reasonCodes: params.reasonCodes,
    warnings: params.warnings ?? [],
    alternatives: [],

    thresholds: createThresholds(params.config),
  };
}

function countConsecutiveIncreasingPoints(params: {
  indexedRows: IndexedRow[];
  startIndex: number;
  config: StartPointDetectionConfig;
}): number {
  const { indexedRows, startIndex, config } = params;

  let count = 1;

  for (let index = startIndex + 1; index < indexedRows.length; index += 1) {
    const previous = indexedRows[index - 1].row;
    const current = indexedRows[index].row;

    const massIncreasing =
      current.mass + config.massNoiseToleranceG >= previous.mass;

    const volumeIncreasing =
      current.volume + config.massNoiseToleranceG >= previous.volume;

    const timeIncreasing =
      current.time - previous.time > config.minTimeDeltaS;

    if (!massIncreasing || !volumeIncreasing || !timeIncreasing) {
      break;
    }

    count += 1;
  }

  return count;
}

/**
 * This function is deliberately not used as a hard rejection rule.
 *
 * In real scale-export filtration, early t/V may decrease while flow stabilizes.
 * If we reject every negative local t/V trend, the detector often jumps too far
 * forward and the chart/line becomes visually wrong.
 */
function calculateLocalTOverVSlope(params: {
  indexedRows: IndexedRow[];
  startIndex: number;
  pointsToUse: number;
}): number {
  const windowRows = params.indexedRows
    .slice(params.startIndex, params.startIndex + params.pointsToUse)
    .map((item) => item.row)
    .filter(
      (row) => isFinitePositive(row.volume) && isFinitePositive(row.tOverV)
    );

  if (windowRows.length < 2) return NaN;

  const xMean =
    windowRows.reduce((sum, row) => sum + row.volume, 0) / windowRows.length;

  const yMean =
    windowRows.reduce((sum, row) => sum + row.tOverV, 0) / windowRows.length;

  let numerator = 0;
  let denominator = 0;

  windowRows.forEach((row) => {
    const xDelta = row.volume - xMean;
    const yDelta = row.tOverV - yMean;

    numerator += xDelta * yDelta;
    denominator += xDelta * xDelta;
  });

  if (denominator === 0) return NaN;

  return numerator / denominator;
}

function getTrendPenalty(params: {
  indexedRows: IndexedRow[];
  startIndex: number;
  config: StartPointDetectionConfig;
}): number {
  const remainingPoints = params.indexedRows.length - params.startIndex;

  if (remainingPoints < 10) {
    return 0;
  }

  const slope = calculateLocalTOverVSlope({
    indexedRows: params.indexedRows,
    startIndex: params.startIndex,
    pointsToUse: Math.max(params.config.minConsecutiveIncreasingPoints + 2, 5),
  });

  if (!Number.isFinite(slope)) {
    return 0;
  }

  /**
   * Soft penalty only.
   * Do not reject the candidate just because early t/V is falling.
   */
  return slope < 0 ? 10 : 0;
}

function scoreCandidate(params: {
  indexedRows: IndexedRow[];
  index: number;
  config: StartPointDetectionConfig;
}): StartPointCandidate | null {
  const { indexedRows, index, config } = params;
  const indexedRow = indexedRows[index];

  if (!indexedRow || !isValidRow(indexedRow.row)) {
    return null;
  }

  const row = indexedRow.row;
  const reasonCodes: StartPointReasonCode[] = [];
  const penalties: number[] = [];

  if (row.mass >= config.minMassG) {
    reasonCodes.push("MIN_MASS_REACHED");
  } else {
    reasonCodes.push("MASS_TOO_SMALL");
    penalties.push(35);
  }

  if (row.volume >= config.minVolumeMl) {
    reasonCodes.push("MIN_VOLUME_REACHED");
  } else {
    reasonCodes.push("VOLUME_TOO_SMALL");
    penalties.push(35);
  }

  if (row.tOverV <= config.maxEarlyTOverV) {
    reasonCodes.push("T_OVER_V_ACCEPTABLE");
  } else {
    reasonCodes.push("T_OVER_V_TOO_HIGH");
    penalties.push(30);
  }

  const consecutiveIncreasingPoints = countConsecutiveIncreasingPoints({
    indexedRows,
    startIndex: index,
    config,
  });

  if (consecutiveIncreasingPoints >= config.minConsecutiveIncreasingPoints) {
    reasonCodes.push("CONSECUTIVE_INCREASE_CONFIRMED");
  } else {
    reasonCodes.push("MASS_NOT_INCREASING");
    penalties.push(30);
  }

  const nextRow = indexedRows[index + 1]?.row;

  if (nextRow) {
    if (nextRow.time > row.time + config.minTimeDeltaS) {
      reasonCodes.push("TIME_INCREASING");
    } else {
      reasonCodes.push("TIME_NOT_INCREASING");
      penalties.push(20);
    }
  }

  const trendPenalty = getTrendPenalty({
    indexedRows,
    startIndex: index,
    config,
  });

  if (trendPenalty > 0) {
    penalties.push(trendPenalty);
  }

  const earlyIndexPenalty = index === 0 ? 5 : 0;

  const totalPenalty =
    penalties.reduce((sum, penalty) => sum + penalty, 0) + earlyIndexPenalty;

  const confidence = clampScore(100 - totalPenalty);

  const accepted =
    row.mass >= config.minMassG &&
    row.volume >= config.minVolumeMl &&
    row.tOverV <= config.maxEarlyTOverV &&
    consecutiveIncreasingPoints >= config.minConsecutiveIncreasingPoints;

  if (!accepted && confidence < 60) {
    return null;
  }

  const grade = getConfidenceGrade(confidence);

  const reason = accepted
    ? `Start candidate at row ${index} passed minimum mass, minimum volume, t/V limit, consecutive increasing-point checks, and time-increase checks.`
    : `Start candidate at row ${index} is possible but weak; one or more startup checks were not fully satisfied.`;

  return {
    index,
    originalIndex: indexedRow.originalIndex,

    time: row.time,
    mass: row.mass,
    volume: row.volume,
    tOverV: row.tOverV,

    confidence,
    grade,

    reason,
    reasonCodes,

    rejectedBeforeThisCandidate: index,
  };
}

function sortCandidates(
  candidates: StartPointCandidate[]
): StartPointCandidate[] {
  return [...candidates].sort((a, b) => {
    if (b.confidence !== a.confidence) {
      return b.confidence - a.confidence;
    }

    return a.index - b.index;
  });
}

function buildWarnings(params: {
  selected: StartPointCandidate | null;
  indexedRows: IndexedRow[];
  config: StartPointDetectionConfig;
}): string[] {
  const warnings: string[] = [];

  if (!params.selected) {
    warnings.push("No reliable filtration start point was detected.");
    return warnings;
  }

  if (params.selected.confidence < 60) {
    warnings.push(
      "The detected start point has weak confidence and should be reviewed."
    );
  }

  if (params.selected.index > 0) {
    warnings.push(
      `${params.selected.index} startup row(s) were identified before the selected start point.`
    );
  }

  const earlyRows = params.indexedRows
    .slice(0, params.selected.index)
    .map((item) => item.row);

  const highEarlyTOverVCount = earlyRows.filter(
    (row) => row.tOverV > params.config.maxEarlyTOverV
  ).length;

  if (highEarlyTOverVCount > 0) {
    warnings.push(
      `${highEarlyTOverVCount} early row(s) had abnormal t/V values and were treated as startup instability.`
    );
  }

  return warnings;
}

function resetRowsFromStart(params: {
  indexedRows: IndexedRow[];
  startIndex: number;
}): FilterInputPoint[] {
  const startRow = params.indexedRows[params.startIndex]?.row;

  if (!startRow) return [];

  return params.indexedRows
    .slice(params.startIndex)
    .map((item) => {
      const row = item.row;

      const mass = row.mass - startRow.mass;
      const time = row.time - startRow.time;
      const volume = row.volume - startRow.volume;

      if (
        !isFinitePositive(mass) ||
        !isFinitePositive(time) ||
        !isFinitePositive(volume)
      ) {
        return null;
      }

      const resetRow: FilterInputPoint = {
        mass,
        time,
        volume,
        tOverV: time / volume,
      };

      return isValidRow(resetRow) ? resetRow : null;
    })
    .filter((row): row is FilterInputPoint => row !== null);
}

function createSelectedReport(params: {
  selected: StartPointCandidate;
  alternatives: StartPointCandidate[];
  config: StartPointDetectionConfig;
  warnings: string[];
}): StartPointDetectionReport {
  const { selected, config } = params;

  return {
    selectedStartIndex: selected.index,
    selectedOriginalIndex: selected.originalIndex,

    originalStartIndex: selected.originalIndex,
    originalStartRow: selected.originalIndex,

    selectedStartTime: selected.time,
    selectedStartMass: selected.mass,
    selectedStartVolume: selected.volume,
    selectedStartTOverV: selected.tOverV,

    startTimeSeconds: selected.time,
    startMassG: selected.mass,
    startVolumeMl: selected.volume,

    confidence: selected.confidence,
    confidenceGrade: selected.grade,

    rejectedStartupRows: selected.rejectedBeforeThisCandidate,
    removedStartupRows: selected.rejectedBeforeThisCandidate,

    reason: selected.reason,
    explanation: selected.reason,
    summary: selected.reason,

    reasonCodes: selected.reasonCodes,

    warnings: params.warnings,
    alternatives: params.alternatives,

    thresholds: createThresholds(config),
  };
}

/**
 * Expert start-point detection.
 *
 * Purpose:
 * - Identify the real filtration start.
 * - Avoid tiny-volume t/V explosions.
 * - Preserve mapping back to uploaded/source rows.
 *
 * Important behavior:
 * - resetFromStart=false keeps all valid rows for plotting.
 * - resetFromStart=true returns rows reset from the detected start.
 */
export function detectFiltrationStartPoint(params: {
  rows: FilterInputPoint[];
  originalIndices?: number[];
  config?: Partial<StartPointDetectionConfig>;
  resetFromStart?: boolean;
}): StartPointDetectionResult {
  const config = normalizeConfig(params.config);

  const indexedRows = buildIndexedRows({
    rows: params.rows,
    originalIndices: params.originalIndices,
  });

  if (indexedRows.length < config.minConsecutiveIncreasingPoints) {
    return {
      rows: indexedRows.map((item) => item.row),
      report: createEmptyReport({
        config,
        reason:
          "Not enough valid rows are available to detect a filtration start point.",
        reasonCodes: ["NOT_ENOUGH_POINTS"],
        warnings: [
          `At least ${config.minConsecutiveIncreasingPoints} valid rows are required for start-point detection.`,
        ],
      }),
    };
  }

  const candidates = indexedRows
    .map((_, index) =>
      scoreCandidate({
        indexedRows,
        index,
        config,
      })
    )
    .filter((candidate): candidate is StartPointCandidate => candidate !== null);

  const sortedCandidates = sortCandidates(candidates);
  const selected = sortedCandidates[0];

  if (!selected) {
    return {
      rows: indexedRows.map((item) => item.row),
      report: createEmptyReport({
        config,
        reason:
          "No valid filtration start point was found. The data did not show a reliable start with minimum mass, minimum volume, acceptable t/V, increasing readings, and stable local behavior.",
        reasonCodes: ["NO_VALID_START_FOUND"],
        warnings: [
          "The data may still be in startup behavior, may be normalized incorrectly, or may not contain a valid cake-filtration linear region.",
        ],
      }),
    };
  }

  const alternatives = sortedCandidates
    .filter((candidate) => candidate.index !== selected.index)
    .slice(0, config.maxAlternatives);

  const warnings = buildWarnings({
    selected,
    indexedRows,
    config,
  });

  const outputRows = params.resetFromStart
    ? resetRowsFromStart({
        indexedRows,
        startIndex: selected.index,
      })
    : indexedRows.map((item) => item.row);

  return {
    rows: outputRows,
    report: createSelectedReport({
      selected,
      alternatives,
      config,
      warnings,
    }),
  };
}

/**
 * Helper for cases where only the report is needed.
 */
export function analyzeFiltrationStartPoint(params: {
  rows: FilterInputPoint[];
  originalIndices?: number[];
  config?: Partial<StartPointDetectionConfig>;
}): StartPointDetectionReport {
  return detectFiltrationStartPoint({
    rows: params.rows,
    originalIndices: params.originalIndices,
    config: params.config,
    resetFromStart: false,
  }).report;
}