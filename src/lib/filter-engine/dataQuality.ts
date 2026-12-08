import type { FilterInputPoint } from "./types";

export type DataQualitySeverity = "info" | "low" | "medium" | "high" | "critical";

export type DataQualityIssueCode =
  | "EMPTY_DATASET"
  | "NOT_ENOUGH_POINTS"
  | "NON_NUMERIC_VALUES"
  | "NON_POSITIVE_VALUES"
  | "TIME_NOT_INCREASING"
  | "VOLUME_NOT_INCREASING"
  | "MASS_NOT_INCREASING"
  | "DUPLICATE_TIME"
  | "DUPLICATE_VOLUME"
  | "T_OVER_V_MISMATCH"
  | "EXTREME_T_OVER_V"
  | "FLOW_SPIKE"
  | "FLOW_DROP"
  | "MISSING_VOLUME_LIKELY"
  | "SHORT_EXPERIMENT"
  | "LOW_DYNAMIC_RANGE"
  | "GOOD_DATA_QUALITY";

export type DataQualityIssue = {
  code: DataQualityIssueCode;
  severity: DataQualitySeverity;
  message: string;
  affectedRows: number[];
  recommendation?: string;
  details?: Record<string, number | string | boolean | null>;
};

export type DataQualityReport = {
  score: number;
  grade: "excellent" | "good" | "acceptable" | "weak" | "unusable";
  issues: DataQualityIssue[];
  summary: string;
  metrics: {
    totalRows: number;
    validNumericRows: number;
    invalidNumericRows: number;
    nonPositiveRows: number;
    duplicateTimeCount: number;
    duplicateVolumeCount: number;
    timeRegressionCount: number;
    volumeRegressionCount: number;
    massRegressionCount: number;
    tOverVMismatchCount: number;
    extremeTOverVCount: number;
    flowSpikeCount: number;
    flowDropCount: number;
    minTime: number | null;
    maxTime: number | null;
    minVolume: number | null;
    maxVolume: number | null;
    minMass: number | null;
    maxMass: number | null;
    medianFlow: number | null;
    medianTOverV: number | null;
    timeRange: number | null;
    volumeRange: number | null;
    massRange: number | null;
  };
  recommendations: string[];
};

export type DataQualityConfig = {
  minRequiredPoints: number;

  /**
   * Accepted tolerance between provided t/V and calculated time / volume.
   * Example: 0.05 means 5%.
   */
  tOverVToleranceRatio: number;

  /**
   * If t/V is much larger than the median t/V, it is suspicious.
   */
  extremeTOverVMultiplier: number;

  /**
   * Flow = ΔV / Δt.
   * If flow is higher than medianFlow * multiplier, it is a spike.
   */
  flowSpikeMultiplier: number;

  /**
   * If flow is lower than medianFlow * ratio, it is a possible drop/pause.
   */
  flowDropRatio: number;

  /**
   * Minimum useful dynamic range in volume.
   * If maxVolume - minVolume is lower than this, the experiment is too short.
   */
  minVolumeRange: number;

  /**
   * Minimum useful time range.
   */
  minTimeRange: number;
};

export const DEFAULT_DATA_QUALITY_CONFIG: DataQualityConfig = {
  minRequiredPoints: 6,
  tOverVToleranceRatio: 0.05,
  extremeTOverVMultiplier: 20,
  flowSpikeMultiplier: 8,
  flowDropRatio: 0.03,
  minVolumeRange: 1,
  minTimeRange: 5,
};

type InternalPoint = {
  index: number;
  mass: number;
  time: number;
  volume: number;
  tOverV: number;
  isNumeric: boolean;
  isPositive: boolean;
};

function toNumber(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : NaN;
  }

  if (typeof value === "string") {
    const parsed = Number(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  return NaN;
}

function median(values: number[]): number | null {
  const clean = values
    .filter(Number.isFinite)
    .sort((a, b) => a - b);

  if (clean.length === 0) return null;

  const middle = Math.floor(clean.length / 2);

  if (clean.length % 2 === 0) {
    return (clean[middle - 1] + clean[middle]) / 2;
  }

  return clean[middle];
}

function uniqueSorted(values: number[]): number[] {
  return Array.from(new Set(values)).sort((a, b) => a - b);
}

function createIssue(params: {
  code: DataQualityIssueCode;
  severity: DataQualitySeverity;
  message: string;
  affectedRows?: number[];
  recommendation?: string;
  details?: Record<string, number | string | boolean | null>;
}): DataQualityIssue {
  return {
    code: params.code,
    severity: params.severity,
    message: params.message,
    affectedRows: uniqueSorted(params.affectedRows ?? []),
    recommendation: params.recommendation,
    details: params.details,
  };
}

function normalizeRows(rows: FilterInputPoint[]): InternalPoint[] {
  return rows.map((row, index) => {
    const mass = toNumber(row.mass);
    const time = toNumber(row.time);
    const volume = toNumber(row.volume);
    const tOverV = toNumber(row.tOverV);

    const isNumeric =
      Number.isFinite(mass) &&
      Number.isFinite(time) &&
      Number.isFinite(volume) &&
      Number.isFinite(tOverV);

    const isPositive =
      isNumeric &&
      mass > 0 &&
      time > 0 &&
      volume > 0 &&
      tOverV > 0;

    return {
      index,
      mass,
      time,
      volume,
      tOverV,
      isNumeric,
      isPositive,
    };
  });
}

function getPositiveNumericPoints(points: InternalPoint[]): InternalPoint[] {
  return points
    .filter((point) => point.isNumeric && point.isPositive)
    .sort((a, b) => {
      if (a.time !== b.time) return a.time - b.time;
      return a.volume - b.volume;
    });
}

function calculateFlows(points: InternalPoint[]): {
  index: number;
  flow: number;
}[] {
  const flows: { index: number; flow: number }[] = [];

  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1];
    const current = points[i];

    const deltaTime = current.time - previous.time;
    const deltaVolume = current.volume - previous.volume;

    if (deltaTime <= 0 || deltaVolume <= 0) {
      continue;
    }

    flows.push({
      index: current.index,
      flow: deltaVolume / deltaTime,
    });
  }

  return flows;
}

function countDuplicates(values: number[]): number {
  const seen = new Set<number>();
  let duplicates = 0;

  for (const value of values) {
    if (seen.has(value)) {
      duplicates += 1;
    } else {
      seen.add(value);
    }
  }

  return duplicates;
}

function getRegressionRows(
  points: InternalPoint[],
  selector: (point: InternalPoint) => number
): number[] {
  const affectedRows: number[] = [];

  for (let i = 1; i < points.length; i++) {
    if (selector(points[i]) < selector(points[i - 1])) {
      affectedRows.push(points[i].index);
    }
  }

  return affectedRows;
}

function getDuplicateRows(
  points: InternalPoint[],
  selector: (point: InternalPoint) => number
): number[] {
  const seen = new Map<number, number>();
  const duplicates: number[] = [];

  for (const point of points) {
    const value = selector(point);

    if (seen.has(value)) {
      duplicates.push(point.index);
    } else {
      seen.set(value, point.index);
    }
  }

  return duplicates;
}

function calculateScore(issues: DataQualityIssue[], totalRows: number): number {
  if (totalRows === 0) return 0;

  let penalty = 0;

  for (const issue of issues) {
    const affectedRatio =
      issue.affectedRows.length > 0
        ? Math.min(1, issue.affectedRows.length / totalRows)
        : 0.05;

    if (issue.severity === "critical") {
      penalty += 45 + 25 * affectedRatio;
    } else if (issue.severity === "high") {
      penalty += 25 + 20 * affectedRatio;
    } else if (issue.severity === "medium") {
      penalty += 12 + 12 * affectedRatio;
    } else if (issue.severity === "low") {
      penalty += 5 + 8 * affectedRatio;
    } else {
      penalty += 0;
    }
  }

  return Math.max(0, Math.min(100, Math.round(100 - penalty)));
}

function getGrade(score: number): DataQualityReport["grade"] {
  if (score >= 90) return "excellent";
  if (score >= 75) return "good";
  if (score >= 60) return "acceptable";
  if (score >= 35) return "weak";
  return "unusable";
}

function buildSummary(score: number, issues: DataQualityIssue[]): string {
  const grade = getGrade(score);

  if (issues.length === 0) {
    return "Data quality is excellent. No major structural issues were detected.";
  }

  const critical = issues.filter((issue) => issue.severity === "critical").length;
  const high = issues.filter((issue) => issue.severity === "high").length;
  const medium = issues.filter((issue) => issue.severity === "medium").length;

  return `Data quality is ${grade}. Detected ${issues.length} issue(s): ${critical} critical, ${high} high, and ${medium} medium.`;
}

function buildRecommendations(issues: DataQualityIssue[]): string[] {
  const recommendations = issues
    .map((issue) => issue.recommendation)
    .filter((value): value is string => typeof value === "string" && value.length > 0);

  return Array.from(new Set(recommendations));
}

export function assessDataQuality(
  rows: FilterInputPoint[],
  config: DataQualityConfig = DEFAULT_DATA_QUALITY_CONFIG
): DataQualityReport {
  const points = normalizeRows(rows);
  const issues: DataQualityIssue[] = [];

  if (points.length === 0) {
    issues.push(
      createIssue({
        code: "EMPTY_DATASET",
        severity: "critical",
        message: "No rows were provided for analysis.",
        recommendation: "Upload a valid filtration file containing mass, time, and volume data.",
      })
    );

    return {
      score: 0,
      grade: "unusable",
      issues,
      summary: "Data quality is unusable. The dataset is empty.",
      recommendations: buildRecommendations(issues),
      metrics: {
        totalRows: 0,
        validNumericRows: 0,
        invalidNumericRows: 0,
        nonPositiveRows: 0,
        duplicateTimeCount: 0,
        duplicateVolumeCount: 0,
        timeRegressionCount: 0,
        volumeRegressionCount: 0,
        massRegressionCount: 0,
        tOverVMismatchCount: 0,
        extremeTOverVCount: 0,
        flowSpikeCount: 0,
        flowDropCount: 0,
        minTime: null,
        maxTime: null,
        minVolume: null,
        maxVolume: null,
        minMass: null,
        maxMass: null,
        medianFlow: null,
        medianTOverV: null,
        timeRange: null,
        volumeRange: null,
        massRange: null,
      },
    };
  }

  const invalidNumericRows = points
    .filter((point) => !point.isNumeric)
    .map((point) => point.index);

  if (invalidNumericRows.length > 0) {
    issues.push(
      createIssue({
        code: "NON_NUMERIC_VALUES",
        severity: "critical",
        message: `${invalidNumericRows.length} row(s) contain non-numeric values.`,
        affectedRows: invalidNumericRows,
        recommendation: "Check the uploaded file for empty cells, text values, or invalid decimal separators.",
      })
    );
  }

  const nonPositiveRows = points
    .filter((point) => point.isNumeric && !point.isPositive)
    .map((point) => point.index);

  if (nonPositiveRows.length > 0) {
    issues.push(
      createIssue({
        code: "NON_POSITIVE_VALUES",
        severity: "high",
        message: `${nonPositiveRows.length} row(s) contain zero or negative mass, time, volume, or t/V.`,
        affectedRows: nonPositiveRows,
        recommendation: "Remove rows before the real filtration start or correct zero/negative measurements.",
      })
    );
  }

  const cleanPoints = getPositiveNumericPoints(points);

  if (cleanPoints.length < config.minRequiredPoints) {
    issues.push(
      createIssue({
        code: "NOT_ENOUGH_POINTS",
        severity: "critical",
        message: `Only ${cleanPoints.length} valid positive numeric point(s) are available. At least ${config.minRequiredPoints} are required.`,
        recommendation: "Use a longer experiment file or reduce preprocessing strictness only if justified.",
        details: {
          validPoints: cleanPoints.length,
          requiredPoints: config.minRequiredPoints,
        },
      })
    );
  }

  const times = cleanPoints.map((point) => point.time);
  const volumes = cleanPoints.map((point) => point.volume);
  const masses = cleanPoints.map((point) => point.mass);
  const tOverVValues = cleanPoints.map((point) => point.tOverV);

  const minTime = times.length > 0 ? Math.min(...times) : null;
  const maxTime = times.length > 0 ? Math.max(...times) : null;
  const minVolume = volumes.length > 0 ? Math.min(...volumes) : null;
  const maxVolume = volumes.length > 0 ? Math.max(...volumes) : null;
  const minMass = masses.length > 0 ? Math.min(...masses) : null;
  const maxMass = masses.length > 0 ? Math.max(...masses) : null;

  const timeRange = minTime !== null && maxTime !== null ? maxTime - minTime : null;
  const volumeRange =
    minVolume !== null && maxVolume !== null ? maxVolume - minVolume : null;
  const massRange = minMass !== null && maxMass !== null ? maxMass - minMass : null;

  const duplicateTimeRows = getDuplicateRows(cleanPoints, (point) => point.time);
  const duplicateVolumeRows = getDuplicateRows(cleanPoints, (point) => point.volume);

  if (duplicateTimeRows.length > 0) {
    issues.push(
      createIssue({
        code: "DUPLICATE_TIME",
        severity: "medium",
        message: `${duplicateTimeRows.length} row(s) have duplicate time values.`,
        affectedRows: duplicateTimeRows,
        recommendation: "Aggregate duplicate time samples or keep the most reliable measurement per timestamp.",
      })
    );
  }

  if (duplicateVolumeRows.length > 0) {
    issues.push(
      createIssue({
        code: "DUPLICATE_VOLUME",
        severity: "medium",
        message: `${duplicateVolumeRows.length} row(s) have duplicate volume values.`,
        affectedRows: duplicateVolumeRows,
        recommendation: "Remove repeated volume points before regression.",
      })
    );
  }

  const timeRegressionRows = getRegressionRows(cleanPoints, (point) => point.time);
  const volumeRegressionRows = getRegressionRows(cleanPoints, (point) => point.volume);
  const massRegressionRows = getRegressionRows(cleanPoints, (point) => point.mass);

  if (timeRegressionRows.length > 0) {
    issues.push(
      createIssue({
        code: "TIME_NOT_INCREASING",
        severity: "high",
        message: `${timeRegressionRows.length} row(s) show time moving backwards.`,
        affectedRows: timeRegressionRows,
        recommendation: "Sort the file by time or correct clock-time parsing before detection.",
      })
    );
  }

  if (volumeRegressionRows.length > 0) {
    issues.push(
      createIssue({
        code: "VOLUME_NOT_INCREASING",
        severity: "high",
        message: `${volumeRegressionRows.length} row(s) show cumulative volume decreasing.`,
        affectedRows: volumeRegressionRows,
        recommendation: "Use cumulative filtrate volume. If volume is estimated from mass, reset the scale at the real filtration start.",
      })
    );
  }

  if (massRegressionRows.length > 0) {
    issues.push(
      createIssue({
        code: "MASS_NOT_INCREASING",
        severity: "medium",
        message: `${massRegressionRows.length} row(s) show cumulative mass decreasing.`,
        affectedRows: massRegressionRows,
        recommendation: "Check scale stability, vibration, tare behavior, or negative jumps in the exported file.",
      })
    );
  }

  const tOverVMismatchRows: number[] = [];

  for (const point of cleanPoints) {
    const calculated = point.time / point.volume;
    const difference = Math.abs(point.tOverV - calculated);
    const tolerance = Math.abs(calculated) * config.tOverVToleranceRatio;

    if (difference > tolerance) {
      tOverVMismatchRows.push(point.index);
    }
  }

  if (tOverVMismatchRows.length > 0) {
    issues.push(
      createIssue({
        code: "T_OVER_V_MISMATCH",
        severity: "medium",
        message: `${tOverVMismatchRows.length} row(s) have t/V values that do not match time / volume within tolerance.`,
        affectedRows: tOverVMismatchRows,
        recommendation: "Recalculate t/V from the cleaned time and volume columns before regression.",
        details: {
          toleranceRatio: config.tOverVToleranceRatio,
        },
      })
    );
  }

  const medianTOverV = median(tOverVValues);
  const extremeTOverVRows =
    medianTOverV && medianTOverV > 0
      ? cleanPoints
          .filter((point) => point.tOverV > medianTOverV * config.extremeTOverVMultiplier)
          .map((point) => point.index)
      : [];

  if (extremeTOverVRows.length > 0) {
    issues.push(
      createIssue({
        code: "EXTREME_T_OVER_V",
        severity: "high",
        message: `${extremeTOverVRows.length} row(s) have extreme t/V values compared with the median.`,
        affectedRows: extremeTOverVRows,
        recommendation: "Remove startup rows with tiny volume or reset time and volume at the true filtration start.",
        details: {
          medianTOverV,
          multiplier: config.extremeTOverVMultiplier,
        },
      })
    );
  }

  const flows = calculateFlows(cleanPoints);
  const medianFlow = median(flows.map((item) => item.flow));

  const flowSpikeRows =
    medianFlow && medianFlow > 0
      ? flows
          .filter((item) => item.flow > medianFlow * config.flowSpikeMultiplier)
          .map((item) => item.index)
      : [];

  const flowDropRows =
    medianFlow && medianFlow > 0
      ? flows
          .filter((item) => item.flow < medianFlow * config.flowDropRatio)
          .map((item) => item.index)
      : [];

  if (flowSpikeRows.length > 0) {
    issues.push(
      createIssue({
        code: "FLOW_SPIKE",
        severity: "medium",
        message: `${flowSpikeRows.length} row(s) show abnormal flow spikes.`,
        affectedRows: flowSpikeRows,
        recommendation: "Inspect these points for scale jumps, manual disturbance, or export artifacts.",
        details: {
          medianFlow,
          spikeMultiplier: config.flowSpikeMultiplier,
        },
      })
    );
  }

  if (flowDropRows.length > 0) {
    issues.push(
      createIssue({
        code: "FLOW_DROP",
        severity: "medium",
        message: `${flowDropRows.length} row(s) show abnormal flow drops or pauses.`,
        affectedRows: flowDropRows,
        recommendation: "Check for pauses, clogging, sensor delay, or pump/pressure instability.",
        details: {
          medianFlow,
          dropRatio: config.flowDropRatio,
        },
      })
    );
  }

  if (volumeRange !== null && volumeRange < config.minVolumeRange) {
    issues.push(
      createIssue({
        code: "LOW_DYNAMIC_RANGE",
        severity: "high",
        message: "The volume range is too small for reliable linear-region detection.",
        recommendation: "Use a longer experiment or verify that volume was converted correctly from mass.",
        details: {
          volumeRange,
          minimumRequiredVolumeRange: config.minVolumeRange,
        },
      })
    );
  }

  if (timeRange !== null && timeRange < config.minTimeRange) {
    issues.push(
      createIssue({
        code: "SHORT_EXPERIMENT",
        severity: "high",
        message: "The time range is too short for reliable linear-region detection.",
        recommendation: "Use a longer filtration run with enough points after startup.",
        details: {
          timeRange,
          minimumRequiredTimeRange: config.minTimeRange,
        },
      })
    );
  }

  if (issues.length === 0) {
    issues.push(
      createIssue({
        code: "GOOD_DATA_QUALITY",
        severity: "info",
        message: "No major data-quality issues were detected.",
        recommendation: "Proceed with automatic linear-region detection.",
      })
    );
  }

  const effectiveIssues = issues.filter(
    (issue) => issue.code !== "GOOD_DATA_QUALITY"
  );

  const score = calculateScore(effectiveIssues, points.length);
  const grade = getGrade(score);

  const metrics: DataQualityReport["metrics"] = {
    totalRows: points.length,
    validNumericRows: cleanPoints.length,
    invalidNumericRows: invalidNumericRows.length,
    nonPositiveRows: nonPositiveRows.length,
    duplicateTimeCount: countDuplicates(times),
    duplicateVolumeCount: countDuplicates(volumes),
    timeRegressionCount: timeRegressionRows.length,
    volumeRegressionCount: volumeRegressionRows.length,
    massRegressionCount: massRegressionRows.length,
    tOverVMismatchCount: tOverVMismatchRows.length,
    extremeTOverVCount: extremeTOverVRows.length,
    flowSpikeCount: flowSpikeRows.length,
    flowDropCount: flowDropRows.length,
    minTime,
    maxTime,
    minVolume,
    maxVolume,
    minMass,
    maxMass,
    medianFlow,
    medianTOverV,
    timeRange,
    volumeRange,
    massRange,
  };

  return {
    score,
    grade,
    issues,
    summary: buildSummary(score, effectiveIssues),
    metrics,
    recommendations: buildRecommendations(effectiveIssues),
  };
}

export function isDataQualityUsable(report: DataQualityReport): boolean {
  return report.grade !== "unusable";
}

export function hasCriticalDataQualityIssues(report: DataQualityReport): boolean {
  return report.issues.some((issue) => issue.severity === "critical");
}

export function getDataQualityBlockingIssues(
  report: DataQualityReport
): DataQualityIssue[] {
  return report.issues.filter(
    (issue) => issue.severity === "critical" || issue.severity === "high"
  );
}