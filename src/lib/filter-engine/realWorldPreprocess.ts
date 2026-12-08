import type {
  DetectionWarning,
  FilterInputPoint,
  StartPointDetectionReport,
} from "./types";

import {
  detectFiltrationStartPoint,
  type StartPointDetectionConfig,
} from "./startPointDetection";

export type RealWorldPreprocessConfig = {
  densityGPerMl: number;
  minVolumeMl: number;
  startupMassThresholdG: number;
  minConsecutiveIncreasingPoints: number;
  maxFlowSpikeMultiplier: number;
  minFlowRatioToMedian: number;
  maxTOverVMultiplier: number;

  /**
   * Optional physical filters.
   * Defaults are intentionally conservative so the backend does not remove
   * valid plotted dots before the UI can show the full curve.
   */
  removeSpikes: boolean;
  trimBeforeDetectedStart: boolean;
  resetFromDetectedStart: boolean;
  removeTinyVolumeRows: boolean;
  removeNonIncreasingRows: boolean;
  removeAbnormalTOverVRows: boolean;
};

export type RealWorldPreprocessDiagnostics = {
  inputRows: number;
  outputRows: number;

  removedInvalidRows: number;
  removedStartupRows: number;
  removedTinyVolumeRows: number;
  removedNonIncreasingRows: number;
  removedFlowSpikeRows: number;
  removedAbnormalTOverVRows: number;

  detectedStartIndex: number;
  appliedStartIndex: number | null;

  densityGPerMl: number;
  medianFlow: number | null;
  medianTOverV: number | null;

  firstOutputTime: number | null;
  lastOutputTime: number | null;
  firstOutputVolume: number | null;
  lastOutputVolume: number | null;

  startPointDetection?: StartPointDetectionReport;
};

export type RealWorldPreprocessResult = {
  rows: FilterInputPoint[];
  originalIndices: number[];
  warnings: DetectionWarning[];
  diagnostics: RealWorldPreprocessDiagnostics;
  startPointDetection?: StartPointDetectionReport;
};

type WorkingPoint = {
  originalIndex: number;
  mass: number;
  time: number;
  volume: number;
  tOverV: number;
};

type BasicCleaningResult = {
  points: WorkingPoint[];
  removedRows: number;
};

type FlowCleaningResult = BasicCleaningResult & {
  medianFlow: number | null;
};

type TOverVCleaningResult = BasicCleaningResult & {
  medianTOverV: number | null;
};

type StartApplicationResult = {
  points: WorkingPoint[];
  appliedStartIndex: number | null;
  removedStartupRows: number;
};

export const DEFAULT_REAL_WORLD_PREPROCESS_CONFIG: RealWorldPreprocessConfig = {
  densityGPerMl: 1,
  minVolumeMl: 1,
  startupMassThresholdG: 1,
  minConsecutiveIncreasingPoints: 3,

  maxFlowSpikeMultiplier: 8,
  minFlowRatioToMedian: 0.03,
  maxTOverVMultiplier: 20,

  removeSpikes: false,
  trimBeforeDetectedStart: false,
  resetFromDetectedStart: false,
  removeTinyVolumeRows: false,
  removeNonIncreasingRows: true,
  removeAbnormalTOverVRows: false,
};

function isFiniteNumber(value: number): boolean {
  return Number.isFinite(value);
}

function isFinitePositive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function normalizePositiveNumber(value: number, fallback: number): number {
  return isFinitePositive(value) ? value : fallback;
}

function normalizeAtLeast(value: number, minimum: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(minimum, value);
}

function normalizeIntegerAtLeast(
  value: number,
  minimum: number,
  fallback: number
): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(minimum, Math.floor(value));
}

function normalizeBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function median(values: number[]): number | null {
  const finiteValues = values.filter(isFiniteNumber).sort((a, b) => a - b);

  if (finiteValues.length === 0) return null;

  const middle = Math.floor(finiteValues.length / 2);

  if (finiteValues.length % 2 === 0) {
    return (finiteValues[middle - 1] + finiteValues[middle]) / 2;
  }

  return finiteValues[middle];
}

function normalizeConfig(
  config?: Partial<RealWorldPreprocessConfig>
): RealWorldPreprocessConfig {
  const merged = {
    ...DEFAULT_REAL_WORLD_PREPROCESS_CONFIG,
    ...config,
  };

  return {
    densityGPerMl: normalizePositiveNumber(
      merged.densityGPerMl,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.densityGPerMl
    ),

    minVolumeMl: normalizePositiveNumber(
      merged.minVolumeMl,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.minVolumeMl
    ),

    startupMassThresholdG: normalizePositiveNumber(
      merged.startupMassThresholdG,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.startupMassThresholdG
    ),

    minConsecutiveIncreasingPoints: normalizeIntegerAtLeast(
      merged.minConsecutiveIncreasingPoints,
      2,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.minConsecutiveIncreasingPoints
    ),

    maxFlowSpikeMultiplier: normalizeAtLeast(
      merged.maxFlowSpikeMultiplier,
      2,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.maxFlowSpikeMultiplier
    ),

    minFlowRatioToMedian: normalizeAtLeast(
      merged.minFlowRatioToMedian,
      0,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.minFlowRatioToMedian
    ),

    maxTOverVMultiplier: normalizeAtLeast(
      merged.maxTOverVMultiplier,
      2,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.maxTOverVMultiplier
    ),

    removeSpikes: normalizeBoolean(
      merged.removeSpikes,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.removeSpikes
    ),

    trimBeforeDetectedStart: normalizeBoolean(
      merged.trimBeforeDetectedStart,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.trimBeforeDetectedStart
    ),

    resetFromDetectedStart: normalizeBoolean(
      merged.resetFromDetectedStart,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.resetFromDetectedStart
    ),

    removeTinyVolumeRows: normalizeBoolean(
      merged.removeTinyVolumeRows,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.removeTinyVolumeRows
    ),

    removeNonIncreasingRows: normalizeBoolean(
      merged.removeNonIncreasingRows,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.removeNonIncreasingRows
    ),

    removeAbnormalTOverVRows: normalizeBoolean(
      merged.removeAbnormalTOverVRows,
      DEFAULT_REAL_WORLD_PREPROCESS_CONFIG.removeAbnormalTOverVRows
    ),
  };
}

function createEmptyDiagnostics(params: {
  inputRows: number;
  removedInvalidRows?: number;
  detectedStartIndex?: number;
  appliedStartIndex?: number | null;
  densityGPerMl: number;
  startPointDetection?: StartPointDetectionReport;
}): RealWorldPreprocessDiagnostics {
  return {
    inputRows: params.inputRows,
    outputRows: 0,

    removedInvalidRows: params.removedInvalidRows ?? 0,
    removedStartupRows: 0,
    removedTinyVolumeRows: 0,
    removedNonIncreasingRows: 0,
    removedFlowSpikeRows: 0,
    removedAbnormalTOverVRows: 0,

    detectedStartIndex: params.detectedStartIndex ?? -1,
    appliedStartIndex: params.appliedStartIndex ?? null,

    densityGPerMl: params.densityGPerMl,
    medianFlow: null,
    medianTOverV: null,

    firstOutputTime: null,
    lastOutputTime: null,
    firstOutputVolume: null,
    lastOutputVolume: null,

    startPointDetection: params.startPointDetection,
  };
}

function createInitialWorkingPoints(rows: FilterInputPoint[]): {
  points: WorkingPoint[];
  removedInvalidRows: number;
} {
  const points: WorkingPoint[] = [];
  let removedInvalidRows = 0;

  rows.forEach((row, index) => {
    const mass = Number(row.mass);
    const time = Number(row.time);
    const volume = Number(row.volume);

    let tOverV = Number(row.tOverV);

    if (!isFiniteNumber(tOverV) && time > 0 && volume > 0) {
      tOverV = time / volume;
    }

    if (
      !isFinitePositive(mass) ||
      !isFinitePositive(time) ||
      !isFinitePositive(volume) ||
      !isFinitePositive(tOverV)
    ) {
      removedInvalidRows += 1;
      return;
    }

    points.push({
      originalIndex: index,
      mass,
      time,
      volume,
      tOverV,
    });
  });

  points.sort((a, b) => {
    if (a.time !== b.time) return a.time - b.time;
    return a.volume - b.volume;
  });

  return {
    points,
    removedInvalidRows,
  };
}

function toFilterInputRows(points: WorkingPoint[]): FilterInputPoint[] {
  return points.map((point) => ({
    mass: point.mass,
    time: point.time,
    volume: point.volume,
    tOverV:
      isFinitePositive(point.tOverV) && Number.isFinite(point.tOverV)
        ? point.tOverV
        : point.time / point.volume,
  }));
}

function toStartPointConfig(
  config: RealWorldPreprocessConfig
): Partial<StartPointDetectionConfig> {
  return {
    minMassG: config.startupMassThresholdG,
    minVolumeMl: config.minVolumeMl,
    minConsecutiveIncreasingPoints: config.minConsecutiveIncreasingPoints,
    maxEarlyTOverV: 500,
    massNoiseToleranceG: 0.02,
    minTimeDeltaS: 0,
    maxAlternatives: 5,
  };
}

function resetWorkingPointsFromStart(params: {
  points: WorkingPoint[];
  startIndex: number;
}): WorkingPoint[] {
  const startPoint = params.points[params.startIndex];

  if (!startPoint) return [];

  return params.points
    .slice(params.startIndex)
    .map((point): WorkingPoint | null => {
      const mass = point.mass - startPoint.mass;
      const time = point.time - startPoint.time;
      const volume = point.volume - startPoint.volume;

      if (
        !isFinitePositive(mass) ||
        !isFinitePositive(time) ||
        !isFinitePositive(volume)
      ) {
        return null;
      }

      return {
        originalIndex: point.originalIndex,
        mass,
        time,
        volume,
        tOverV: time / volume,
      };
    })
    .filter((point): point is WorkingPoint => point !== null);
}

function applyDetectedStartIfEnabled(params: {
  points: WorkingPoint[];
  startIndex: number;
  trimBeforeDetectedStart: boolean;
  resetFromDetectedStart: boolean;
}): StartApplicationResult {
  const canApply =
    params.startIndex > 0 && params.startIndex < params.points.length;

  if (!canApply) {
    return {
      points: params.points,
      appliedStartIndex: null,
      removedStartupRows: 0,
    };
  }

  if (params.resetFromDetectedStart) {
    return {
      points: resetWorkingPointsFromStart({
        points: params.points,
        startIndex: params.startIndex,
      }),
      appliedStartIndex: params.startIndex,
      removedStartupRows: params.startIndex,
    };
  }

  if (params.trimBeforeDetectedStart) {
    return {
      points: params.points.slice(params.startIndex),
      appliedStartIndex: params.startIndex,
      removedStartupRows: params.startIndex,
    };
  }

  return {
    points: params.points,
    appliedStartIndex: null,
    removedStartupRows: 0,
  };
}

function removeTinyVolumeRowsIfEnabled(
  points: WorkingPoint[],
  config: RealWorldPreprocessConfig
): BasicCleaningResult {
  if (!config.removeTinyVolumeRows || points.length === 0) {
    return {
      points,
      removedRows: 0,
    };
  }

  const maxVolume = Math.max(...points.map((point) => point.volume));
  const adaptiveMinVolume = Math.max(config.minVolumeMl, maxVolume * 0.005);

  const filtered = points.filter((point) => point.volume >= adaptiveMinVolume);

  return {
    points: filtered,
    removedRows: points.length - filtered.length,
  };
}

function removeNonIncreasingRowsIfEnabled(
  points: WorkingPoint[],
  config: RealWorldPreprocessConfig
): BasicCleaningResult {
  if (!config.removeNonIncreasingRows) {
    return {
      points,
      removedRows: 0,
    };
  }

  const filtered: WorkingPoint[] = [];
  let removedRows = 0;

  for (const point of points) {
    const previous = filtered[filtered.length - 1];

    if (!previous) {
      filtered.push(point);
      continue;
    }

    if (point.time <= previous.time || point.volume <= previous.volume) {
      removedRows += 1;
      continue;
    }

    filtered.push(point);
  }

  return {
    points: filtered,
    removedRows,
  };
}

function calculateFlows(points: WorkingPoint[]): number[] {
  const flows: number[] = [];

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];

    const deltaVolume = current.volume - previous.volume;
    const deltaTime = current.time - previous.time;

    if (deltaTime <= 0 || deltaVolume <= 0) {
      flows.push(NaN);
      continue;
    }

    flows.push(deltaVolume / deltaTime);
  }

  return flows;
}

function removeFlowOutliersIfEnabled(
  points: WorkingPoint[],
  config: RealWorldPreprocessConfig
): FlowCleaningResult {
  if (!config.removeSpikes || points.length < 5) {
    return {
      points,
      removedRows: 0,
      medianFlow: null,
    };
  }

  const flows = calculateFlows(points);
  const medianFlow = median(flows.filter((flow) => flow > 0));

  if (!medianFlow || medianFlow <= 0) {
    return {
      points,
      removedRows: 0,
      medianFlow,
    };
  }

  const filtered: WorkingPoint[] = [points[0]];
  let removedRows = 0;

  for (let index = 1; index < points.length; index += 1) {
    const previous = filtered[filtered.length - 1];
    const current = points[index];

    const deltaVolume = current.volume - previous.volume;
    const deltaTime = current.time - previous.time;

    if (deltaTime <= 0 || deltaVolume <= 0) {
      removedRows += 1;
      continue;
    }

    const flow = deltaVolume / deltaTime;
    const isSpike = flow > medianFlow * config.maxFlowSpikeMultiplier;
    const isDeadFlow = flow < medianFlow * config.minFlowRatioToMedian;

    if (isSpike || isDeadFlow) {
      removedRows += 1;
      continue;
    }

    filtered.push(current);
  }

  return {
    points: filtered,
    removedRows,
    medianFlow,
  };
}

function removeAbnormalTOverVRowsIfEnabled(
  points: WorkingPoint[],
  config: RealWorldPreprocessConfig
): TOverVCleaningResult {
  if (!config.removeAbnormalTOverVRows || points.length < 5) {
    return {
      points,
      removedRows: 0,
      medianTOverV: null,
    };
  }

  const medianTOverV = median(points.map((point) => point.tOverV));

  if (!medianTOverV || medianTOverV <= 0) {
    return {
      points,
      removedRows: 0,
      medianTOverV,
    };
  }

  const maxAllowed = medianTOverV * config.maxTOverVMultiplier;

  const filtered = points.filter(
    (point) =>
      Number.isFinite(point.tOverV) &&
      point.tOverV > 0 &&
      point.tOverV <= maxAllowed
  );

  return {
    points: filtered,
    removedRows: points.length - filtered.length,
    medianTOverV,
  };
}

function buildDiagnostics(params: {
  inputRows: number;
  outputRows: number;
  removedInvalidRows: number;
  removedStartupRows: number;
  removedTinyVolumeRows: number;
  removedNonIncreasingRows: number;
  removedFlowSpikeRows: number;
  removedAbnormalTOverVRows: number;
  detectedStartIndex: number;
  appliedStartIndex: number | null;
  densityGPerMl: number;
  medianFlow: number | null;
  medianTOverV: number | null;
  outputPoints: WorkingPoint[];
  startPointDetection?: StartPointDetectionReport;
}): RealWorldPreprocessDiagnostics {
  const firstPoint = params.outputPoints[0];
  const lastPoint = params.outputPoints[params.outputPoints.length - 1];

  return {
    inputRows: params.inputRows,
    outputRows: params.outputRows,

    removedInvalidRows: params.removedInvalidRows,
    removedStartupRows: params.removedStartupRows,
    removedTinyVolumeRows: params.removedTinyVolumeRows,
    removedNonIncreasingRows: params.removedNonIncreasingRows,
    removedFlowSpikeRows: params.removedFlowSpikeRows,
    removedAbnormalTOverVRows: params.removedAbnormalTOverVRows,

    detectedStartIndex: params.detectedStartIndex,
    appliedStartIndex: params.appliedStartIndex,

    densityGPerMl: params.densityGPerMl,
    medianFlow: params.medianFlow,
    medianTOverV: params.medianTOverV,

    firstOutputTime: firstPoint?.time ?? null,
    lastOutputTime: lastPoint?.time ?? null,
    firstOutputVolume: firstPoint?.volume ?? null,
    lastOutputVolume: lastPoint?.volume ?? null,

    startPointDetection: params.startPointDetection,
  };
}

function buildWarnings(
  diagnostics: RealWorldPreprocessDiagnostics
): DetectionWarning[] {
  const warnings: DetectionWarning[] = [];
  const startReport = diagnostics.startPointDetection;

  if (startReport) {
    if (startReport.confidenceGrade === "weak") {
      warnings.push({
        code: "START_POINT_WARNING",
        severity: "medium",
        message:
          "Start-point detection confidence is weak. Review the selected start row before accepting the result.",
      });
    }

    if (startReport.confidenceGrade === "failed") {
      warnings.push({
        code: "START_POINT_WARNING",
        severity: "high",
        message:
          "Start-point detection failed. The filtration start could not be confirmed reliably.",
      });
    }

    for (const warning of startReport.warnings) {
      warnings.push({
        code: "START_POINT_WARNING",
        severity:
          startReport.confidenceGrade === "weak" ||
          startReport.confidenceGrade === "failed"
            ? "medium"
            : "low",
        message: warning,
      });
    }
  }

  if (diagnostics.removedStartupRows > 0) {
    warnings.push({
      code: "MANY_ROWS_REJECTED",
      severity: "low",
      message: `${diagnostics.removedStartupRows} startup row(s) were removed before real filtration analysis.`,
      rejectedRows: diagnostics.removedStartupRows,
    });
  }

  const removedPhysicalRows =
    diagnostics.removedTinyVolumeRows +
    diagnostics.removedNonIncreasingRows +
    diagnostics.removedFlowSpikeRows +
    diagnostics.removedAbnormalTOverVRows;

  if (removedPhysicalRows > 0) {
    warnings.push({
      code: "MANY_ROWS_REJECTED",
      severity: "low",
      message: `${removedPhysicalRows} physically unstable or abnormal row(s) were removed during real-world preprocessing.`,
      rejectedRows: removedPhysicalRows,
    });
  }

  return warnings;
}

export function prepareRealWorldFiltrationRows(
  rows: FilterInputPoint[],
  configOverride?: Partial<RealWorldPreprocessConfig>
): RealWorldPreprocessResult {
  const config = normalizeConfig(configOverride);
  const initial = createInitialWorkingPoints(rows);

  if (initial.points.length === 0) {
    const diagnostics = createEmptyDiagnostics({
      inputRows: rows.length,
      removedInvalidRows: initial.removedInvalidRows,
      densityGPerMl: config.densityGPerMl,
    });

    return {
      rows: [],
      originalIndices: [],
      warnings: buildWarnings(diagnostics),
      diagnostics,
      startPointDetection: diagnostics.startPointDetection,
    };
  }

  const initialRows = toFilterInputRows(initial.points);
  const originalIndices = initial.points.map((point) => point.originalIndex);

  const startPointResult = detectFiltrationStartPoint({
    rows: initialRows,
    originalIndices,
    config: toStartPointConfig(config),
    resetFromStart: false,
  });

  const detectedStartIndex = startPointResult.report.selectedStartIndex ?? -1;

  const startApplied = applyDetectedStartIfEnabled({
    points: initial.points,
    startIndex: detectedStartIndex,
    trimBeforeDetectedStart: config.trimBeforeDetectedStart,
    resetFromDetectedStart: config.resetFromDetectedStart,
  });

  const tinyVolumeCleaned = removeTinyVolumeRowsIfEnabled(
    startApplied.points,
    config
  );

  const monotonicCleaned = removeNonIncreasingRowsIfEnabled(
    tinyVolumeCleaned.points,
    config
  );

  const flowCleaned = removeFlowOutliersIfEnabled(
    monotonicCleaned.points,
    config
  );

  const tOverVCleaned = removeAbnormalTOverVRowsIfEnabled(
    flowCleaned.points,
    config
  );

  const outputRows = toFilterInputRows(tOverVCleaned.points);

  const diagnostics = buildDiagnostics({
    inputRows: rows.length,
    outputRows: outputRows.length,

    removedInvalidRows: initial.removedInvalidRows,
    removedStartupRows: startApplied.removedStartupRows,
    removedTinyVolumeRows: tinyVolumeCleaned.removedRows,
    removedNonIncreasingRows: monotonicCleaned.removedRows,
    removedFlowSpikeRows: flowCleaned.removedRows,
    removedAbnormalTOverVRows: tOverVCleaned.removedRows,

    detectedStartIndex,
    appliedStartIndex: startApplied.appliedStartIndex,

    densityGPerMl: config.densityGPerMl,
    medianFlow: flowCleaned.medianFlow,
    medianTOverV: tOverVCleaned.medianTOverV,

    outputPoints: tOverVCleaned.points,
    startPointDetection: startPointResult.report,
  });

  return {
    rows: outputRows,
    originalIndices: tOverVCleaned.points.map((point) => point.originalIndex),
    warnings: buildWarnings(diagnostics),
    diagnostics,
    startPointDetection: startPointResult.report,
  };
}