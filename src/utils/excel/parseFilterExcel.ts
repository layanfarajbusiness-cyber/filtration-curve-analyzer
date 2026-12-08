import * as XLSX from "xlsx";
import type {
  FilterInputPoint,
  StartPointDetectionReport,
} from "../../lib/filter-engine/types";
import { detectFiltrationStartPoint } from "../../lib/filter-engine/startPointDetection";
import type {
  ParseFilterExcelResult,
  ParserDetectedFormat,
  ParserDiagnosticReport,
  ParserHeaderMapping,
  ParserRejectedRow,
} from "./parserDiagnostics";

type ExcelRow = Record<string, unknown>;

type ScaleRawPoint = {
  sourceIndex: number;
  mass: number;
  clockSeconds: number;
  rawRow: ExcelRow;
};

type ParseMode = "standard-filtration" | "scale-export";

type WorkbookReadResult = {
  rawRows: ExcelRow[];
  sheetName: string | null;
};

type ParsedRowsResult = {
  rows: FilterInputPoint[];
  rejectedRows: ParserRejectedRow[];
  headerMapping: ParserHeaderMapping;
  missingHeaders: string[];
  warnings: string[];
  startPointDetection?: StartPointDetectionReport;
};

const MAX_REJECTED_ROW_SAMPLES = 20;

const STANDARD_HEADERS = {
  mass: ["mass", "m", "weight", "filtrate mass", "filtratemass"],
  time: ["time", "t", "elapsed time", "elapsedtime", "seconds", "sec"],
  volume: ["volume", "v", "filtrate volume", "filtratevolume"],
  tOverV: [
    "tOverV",
    "t over v",
    "t/v",
    "timeOverVolume",
    "time over volume",
    "time/volume",
    "t_over_v",
    "T/V",
  ],
};

const SCALE_HEADERS = {
  time: ["time", "clock time", "clocktime"],
  data: ["data", "mass", "weight", "value"],
};

const SCALE_CONFIG = {
  densityGPerMl: 1,
  minimumMassThresholdG: 0.5,
  minimumCumulativeVolumeMl: 0.000001,
  maximumEarlyTOverV: 500,
  minConsecutiveIncreasingPoints: 2,
  massNoiseToleranceG: 0.02,
};

function getFileExtension(fileName: string): string {
  const parts = fileName.split(".");
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";
}

function toNumber(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : NaN;
  }

  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : NaN;
  }

  if (typeof value === "string") {
    const cleaned = value.trim().replace(",", ".");
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  return NaN;
}

function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/_/g, "")
    .replace(/-/g, "")
    .replace(/\//g, "");
}

function findHeaderKey(
  row: ExcelRow | undefined,
  acceptedHeaders: string[]
): string | undefined {
  if (!row) return undefined;

  const accepted = acceptedHeaders.map(normalizeHeader);

  return Object.keys(row).find((key) =>
    accepted.includes(normalizeHeader(key))
  );
}

function readCell(row: ExcelRow, acceptedHeaders: string[]): unknown {
  const key = findHeaderKey(row, acceptedHeaders);
  return key ? row[key] : undefined;
}

function parseClockSeconds(value: unknown): number {
  if (value instanceof Date) {
    return value.getTime() / 1000;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) return NaN;

    if (value >= 0 && value < 1) {
      return value * 24 * 60 * 60;
    }

    return value;
  }

  if (typeof value !== "string") return NaN;

  const trimmed = value.trim();
  if (!trimmed) return NaN;

  const directNumber = Number(trimmed.replace(",", "."));
  if (Number.isFinite(directNumber)) return directNumber;

  const timePart = trimmed.includes(" ")
    ? trimmed.split(" ").at(-1) ?? trimmed
    : trimmed;

  const parts = timePart.split(":").map((part) => Number(part));

  if (parts.some((part) => !Number.isFinite(part))) return NaN;

  if (parts.length === 3) {
    const [hours, minutes, seconds] = parts;
    return hours * 3600 + minutes * 60 + seconds;
  }

  if (parts.length === 2) {
    const [minutes, seconds] = parts;
    return minutes * 60 + seconds;
  }

  if (parts.length === 1) return parts[0];

  return NaN;
}

function isValidFilterInputPoint(point: FilterInputPoint): boolean {
  return (
    Number.isFinite(point.mass) &&
    Number.isFinite(point.time) &&
    Number.isFinite(point.volume) &&
    Number.isFinite(point.tOverV) &&
    point.mass > 0 &&
    point.time > 0 &&
    point.volume > 0 &&
    point.tOverV > 0
  );
}

function buildStandardHeaderMapping(rawRows: ExcelRow[]): ParserHeaderMapping {
  const sampleRow = rawRows[0];

  return {
    mass: findHeaderKey(sampleRow, STANDARD_HEADERS.mass),
    time: findHeaderKey(sampleRow, STANDARD_HEADERS.time),
    volume: findHeaderKey(sampleRow, STANDARD_HEADERS.volume),
    tOverV: findHeaderKey(sampleRow, STANDARD_HEADERS.tOverV),
  };
}

function buildScaleHeaderMapping(rawRows: ExcelRow[]): ParserHeaderMapping {
  const sampleRow = rawRows[0];

  return {
    time: findHeaderKey(sampleRow, SCALE_HEADERS.time),
    data: findHeaderKey(sampleRow, SCALE_HEADERS.data),
  };
}

function getMissingStandardHeaders(mapping: ParserHeaderMapping): string[] {
  const missing: string[] = [];

  if (!mapping.mass) missing.push("mass");
  if (!mapping.time) missing.push("time");
  if (!mapping.volume) missing.push("volume");

  return missing;
}

function getMissingScaleHeaders(mapping: ParserHeaderMapping): string[] {
  const missing: string[] = [];

  if (!mapping.time) missing.push("time");
  if (!mapping.data) missing.push("data");

  return missing;
}

function normalizeStandardRow(row: ExcelRow): {
  point: FilterInputPoint | null;
  warning?: string;
  reason?: string;
} {
  const mass = toNumber(readCell(row, STANDARD_HEADERS.mass));
  const time = toNumber(readCell(row, STANDARD_HEADERS.time));
  const volume = toNumber(readCell(row, STANDARD_HEADERS.volume));

  let tOverV = toNumber(readCell(row, STANDARD_HEADERS.tOverV));
  let warning: string | undefined;

  if (!Number.isFinite(tOverV) && Number.isFinite(time) && volume > 0) {
    tOverV = time / volume;
    warning = "t/V was calculated automatically for at least one row.";
  }

  const point: FilterInputPoint = {
    mass,
    time,
    volume,
    tOverV,
  };

  if (!isValidFilterInputPoint(point)) {
    return {
      point: null,
      reason:
        "Missing, non-numeric, zero, or negative mass/time/volume/tOverV value.",
    };
  }

  return {
    point,
    warning,
  };
}

function parseStandardRows(rawRows: ExcelRow[]): ParsedRowsResult {
  const rows: FilterInputPoint[] = [];
  const rejectedRows: ParserRejectedRow[] = [];
  const warnings = new Set<string>();

  const headerMapping = buildStandardHeaderMapping(rawRows);
  const missingHeaders = getMissingStandardHeaders(headerMapping);

  if (missingHeaders.length > 0) {
    return {
      rows: [],
      rejectedRows: [],
      headerMapping,
      missingHeaders,
      warnings: [
        `Standard filtration format is missing required header(s): ${missingHeaders.join(
          ", "
        )}.`,
      ],
    };
  }

  rawRows.forEach((row, index) => {
    const result = normalizeStandardRow(row);

    if (result.point) {
      rows.push(result.point);
    } else {
      rejectedRows.push({
        rowIndex: index,
        reason: result.reason ?? "Invalid standard filtration row.",
        rawRow: row,
      });
    }

    if (result.warning) {
      warnings.add(result.warning);
    }
  });

  if (!headerMapping.tOverV) {
    warnings.add(
      "t/V header was not found. The parser calculated t/V as time / volume."
    );
  }

  return {
    rows,
    rejectedRows,
    headerMapping,
    missingHeaders,
    warnings: Array.from(warnings),
  };
}

function extractScaleRawPoints(rawRows: ExcelRow[]): {
  points: ScaleRawPoint[];
  rejectedRows: ParserRejectedRow[];
} {
  const points: ScaleRawPoint[] = [];
  const rejectedRows: ParserRejectedRow[] = [];

  rawRows.forEach((row, index) => {
    const mass = toNumber(readCell(row, SCALE_HEADERS.data));
    const clockSeconds = parseClockSeconds(readCell(row, SCALE_HEADERS.time));

    if (!Number.isFinite(mass) || !Number.isFinite(clockSeconds)) {
      rejectedRows.push({
        rowIndex: index,
        reason:
          "Scale row rejected because Time or Data could not be parsed as usable numeric values.",
        rawRow: row,
      });
      return;
    }

    points.push({
      sourceIndex: index,
      mass,
      clockSeconds,
      rawRow: row,
    });
  });

  points.sort((a, b) => {
    if (a.clockSeconds !== b.clockSeconds) {
      return a.clockSeconds - b.clockSeconds;
    }

    return a.sourceIndex - b.sourceIndex;
  });

  return {
    points,
    rejectedRows,
  };
}

/**
 * Finds the true filtration baseline: the last row where mass was still near
 * zero/stable before the filtrate starts collecting.
 *
 * Problem this solves: scale export files often have many rows at the start
 * where the scale reads ~0g (waiting for filtration to begin). If we use
 * row[0] as the baseline and the mass jumps from 0 to 38g in 1 second,
 * t/V = 1s / 38mL = 0.026 s/mL which is fine — BUT the elapsed time is
 * still counted from row[0] many seconds earlier, so t/V becomes enormous
 * and the chart is destroyed by outlier spikes.
 *
 * Fix: find the last row whose mass is within IDLE_MASS_TOLERANCE of the
 * minimum observed mass. That row is the true "filtration just started"
 * baseline for elapsed time and cumulative mass.
 */
function findFiltrationBaseline(points: ScaleRawPoint[]): {
  baselineIndex: number;
  baseClockSeconds: number;
  baseMass: number;
} {
  // The idle mass is the minimum observed (usually ~0g, sometimes slightly negative)
  const minMass = Math.min(...points.map((p) => p.mass));

  // Allow up to 1g noise above idle
  const IDLE_MASS_TOLERANCE_G = 1.0;
  const idleThreshold = minMass + IDLE_MASS_TOLERANCE_G;

  // Find the last index where mass is still at idle level
  let lastIdleIndex = 0;
  for (let i = 0; i < points.length; i++) {
    if (points[i].mass <= idleThreshold) {
      lastIdleIndex = i;
    }
  }

  return {
    baselineIndex: lastIdleIndex,
    baseClockSeconds: points[lastIdleIndex].clockSeconds,
    baseMass: points[lastIdleIndex].mass,
  };
}

function scaleRawPointsToNormalizedRows(points: ScaleRawPoint[]): {
  rows: FilterInputPoint[];
  originalIndices: number[];
  rejectedRows: ParserRejectedRow[];
} {
  if (points.length === 0) {
    return {
      rows: [],
      originalIndices: [],
      rejectedRows: [],
    };
  }

  // Use the true filtration start as baseline, not row[0]
  const baseline = findFiltrationBaseline(points);
  const firstClockSeconds = baseline.baseClockSeconds;
  const firstMass = baseline.baseMass;

  const rows: FilterInputPoint[] = [];
  const originalIndices: number[] = [];
  const rejectedRows: ParserRejectedRow[] = [];

  // To detect transient "mid-jump" scale readings, we track the previous
  // accepted point's volume. When the scale first starts reading mass, it
  // sometimes catches the load cell mid-settling: e.g. the scale reads 1.9g
  // one moment, then 22g the very next second. The 1.9g reading is a
  // transient — the real first reading is 22g.
  //
  // Detection rule: if the NEXT valid point has a volume more than
  // MAX_JUMP_RATIO × current volume, the current point is a transient.
  // We do a two-pass approach: first collect all candidates, then filter.

  const candidates: Array<{
    point: FilterInputPoint;
    sourceIndex: number;
  }> = [];

  points.forEach((point) => {
    const elapsedTime = point.clockSeconds - firstClockSeconds;
    const cumulativeMass = point.mass - firstMass;
    const cumulativeVolume = cumulativeMass / SCALE_CONFIG.densityGPerMl;

    const tOverV =
      elapsedTime > 0 && cumulativeVolume > 0
        ? elapsedTime / cumulativeVolume
        : NaN;

    const candidate: FilterInputPoint = {
      mass: cumulativeMass,
      time: elapsedTime,
      volume: cumulativeVolume,
      tOverV,
    };

    if (isValidFilterInputPoint(candidate)) {
      candidates.push({ point: candidate, sourceIndex: point.sourceIndex });
      return;
    }

    rejectedRows.push({
      rowIndex: point.sourceIndex,
      reason:
        "Scale row could not become a positive normalized filtration point. This is expected for the first zero-time/zero-volume row after baseline reset.",
      rawRow: point.rawRow,
    });
  });

  // Remove transient readings: any point where the next point's volume is
  // more than 5× larger is a partial/settling read from the scale mid-jump.
  // This is only relevant at the very beginning (first 1–3 points).
  const MAX_JUMP_RATIO = 5;
  candidates.forEach((c, i) => {
    const next = candidates[i + 1];
    if (next && next.point.volume > c.point.volume * MAX_JUMP_RATIO) {
      rejectedRows.push({
        rowIndex: c.sourceIndex,
        reason:
          "Transient scale reading rejected: the next point's volume was more than 5× larger, " +
          "indicating the scale load cell was still settling. This is normal for the first reading after filtration begins.",
        rawRow: {},
      });
      return; // skip this point
    }
    rows.push(c.point);
    originalIndices.push(c.sourceIndex);
  });

  return {
    rows,
    originalIndices,
    rejectedRows,
  };
}

function parseScaleRows(rawRows: ExcelRow[]): ParsedRowsResult {
  const headerMapping = buildScaleHeaderMapping(rawRows);
  const missingHeaders = getMissingScaleHeaders(headerMapping);

  if (missingHeaders.length > 0) {
    return {
      rows: [],
      rejectedRows: [],
      headerMapping,
      missingHeaders,
      warnings: [
        `Scale-export format is missing required header(s): ${missingHeaders.join(
          ", "
        )}.`,
      ],
    };
  }

  const extracted = extractScaleRawPoints(rawRows);

  if (extracted.points.length < 3) {
    return {
      rows: [],
      rejectedRows: extracted.rejectedRows,
      headerMapping,
      missingHeaders,
      warnings: [
        "Scale-export format was detected, but fewer than 3 usable Time/Data rows were found.",
      ],
    };
  }

  const normalized = scaleRawPointsToNormalizedRows(extracted.points);

  if (normalized.rows.length < 3) {
    return {
      rows: [],
      rejectedRows: [...extracted.rejectedRows, ...normalized.rejectedRows],
      headerMapping,
      missingHeaders,
      warnings: [
        "Scale-export rows were found, but fewer than 3 positive normalized filtration rows remained.",
      ],
    };
  }

  const startPointResult = detectFiltrationStartPoint({
    rows: normalized.rows,
    originalIndices: normalized.originalIndices,
    resetFromStart: false,
    config: {
      minMassG: SCALE_CONFIG.minimumMassThresholdG,
      minVolumeMl: SCALE_CONFIG.minimumCumulativeVolumeMl,
      minConsecutiveIncreasingPoints:
        SCALE_CONFIG.minConsecutiveIncreasingPoints,
      maxEarlyTOverV: SCALE_CONFIG.maximumEarlyTOverV,
      massNoiseToleranceG: SCALE_CONFIG.massNoiseToleranceG,
      minTimeDeltaS: 0,
      maxAlternatives: 5,
    },
  });

  return {
    rows: normalized.rows,
    rejectedRows: [...extracted.rejectedRows, ...normalized.rejectedRows],
    headerMapping,
    missingHeaders,
    warnings: [
      "Scale-export format was used. The Data column was treated as cumulative filtrate mass from the scale.",
      "All usable positive normalized scale rows were preserved for plotting.",
      "The parser calculated elapsed time, cumulative mass, cumulative volume, and t/V from the first valid scale reading.",
      "Start-point detection is reported for diagnostics only; parser rows were not trimmed to the detected start.",
      `Volume was estimated from mass using density ${SCALE_CONFIG.densityGPerMl} g/mL.`,
      ...startPointResult.report.warnings,
    ],
    startPointDetection: startPointResult.report,
  };
}

async function getRawRowsFromWorkbook(file: File): Promise<WorkbookReadResult> {
  const buffer = await file.arrayBuffer();

  const workbook = XLSX.read(buffer, {
    type: "array",
    cellDates: true,
  });

  const firstSheetName = workbook.SheetNames[0];

  if (!firstSheetName) {
    throw new Error("The file does not contain any readable sheet.");
  }

  const sheet = workbook.Sheets[firstSheetName];

  if (!sheet) {
    throw new Error("Could not read the first sheet.");
  }

  const rawRows = XLSX.utils.sheet_to_json<ExcelRow>(sheet, {
    defval: "",
    raw: true,
  });

  return {
    rawRows,
    sheetName: firstSheetName,
  };
}

function createDiagnostics(params: {
  file: File;
  sheetName: string | null;
  detectedFormat: ParserDetectedFormat;
  totalRawRows: number;
  parsedRows: number;
  rejectedRows: ParserRejectedRow[];
  headerMapping: ParserHeaderMapping;
  missingHeaders: string[];
  warnings: string[];
  startPointDetection?: StartPointDetectionReport;
}): ParserDiagnosticReport {
  return {
    fileName: params.file.name,
    fileExtension: getFileExtension(params.file.name),
    sheetName: params.sheetName,

    detectedFormat: params.detectedFormat,

    totalRawRows: params.totalRawRows,
    parsedRows: params.parsedRows,
    rejectedRows: params.rejectedRows.length,

    headerMapping: params.headerMapping,
    missingHeaders: params.missingHeaders,

    warnings: params.warnings,
    rejectedRowSamples: params.rejectedRows.slice(0, MAX_REJECTED_ROW_SAMPLES),

    startPointDetection: params.startPointDetection,
  };
}

function buildResult(params: {
  file: File;
  sheetName: string | null;
  detectedFormat: ParserDetectedFormat;
  rawRows: ExcelRow[];
  rows: FilterInputPoint[];
  rejectedRows: ParserRejectedRow[];
  headerMapping: ParserHeaderMapping;
  missingHeaders: string[];
  warnings: string[];
  startPointDetection?: StartPointDetectionReport;
}): ParseFilterExcelResult {
  return {
    rows: params.rows,
    diagnostics: createDiagnostics({
      file: params.file,
      sheetName: params.sheetName,
      detectedFormat: params.detectedFormat,
      totalRawRows: params.rawRows.length,
      parsedRows: params.rows.length,
      rejectedRows: params.rejectedRows,
      headerMapping: params.headerMapping,
      missingHeaders: params.missingHeaders,
      warnings: params.warnings,
      startPointDetection: params.startPointDetection,
    }),
  };
}

function chooseBestParseResult(params: {
  standard: ParsedRowsResult;
  scale: ParsedRowsResult;
}): {
  mode: ParseMode;
  rows: FilterInputPoint[];
  rejectedRows: ParserRejectedRow[];
  headerMapping: ParserHeaderMapping;
  missingHeaders: string[];
  warnings: string[];
  startPointDetection?: StartPointDetectionReport;
} | null {
  const scaleHasRows =
    params.scale.missingHeaders.length === 0 && params.scale.rows.length > 0;

  const standardHasRows =
    params.standard.missingHeaders.length === 0 &&
    params.standard.rows.length > 0;

  if (scaleHasRows && !standardHasRows) {
    return {
      mode: "scale-export",
      rows: params.scale.rows,
      rejectedRows: params.scale.rejectedRows,
      headerMapping: params.scale.headerMapping,
      missingHeaders: params.scale.missingHeaders,
      warnings: params.scale.warnings,
      startPointDetection: params.scale.startPointDetection,
    };
  }

  if (standardHasRows && !scaleHasRows) {
    return {
      mode: "standard-filtration",
      rows: params.standard.rows,
      rejectedRows: params.standard.rejectedRows,
      headerMapping: params.standard.headerMapping,
      missingHeaders: params.standard.missingHeaders,
      warnings: params.standard.warnings,
      startPointDetection: params.standard.startPointDetection,
    };
  }

  if (scaleHasRows && standardHasRows) {
    const useScale = params.scale.rows.length >= params.standard.rows.length;
    const selected = useScale ? params.scale : params.standard;

    return {
      mode: useScale ? "scale-export" : "standard-filtration",
      rows: selected.rows,
      rejectedRows: selected.rejectedRows,
      headerMapping: selected.headerMapping,
      missingHeaders: selected.missingHeaders,
      warnings: [
        ...selected.warnings,
        "Both standard and scale-export parsing produced valid rows. The parser selected the format with the larger usable row count.",
      ],
      startPointDetection: selected.startPointDetection,
    };
  }

  return null;
}

export async function parseFilterExcel(
  file: File
): Promise<ParseFilterExcelResult> {
  const { rawRows, sheetName } = await getRawRowsFromWorkbook(file);

  if (rawRows.length === 0) {
    throw new Error("The uploaded file is empty.");
  }

  const standard = parseStandardRows(rawRows);
  const scale = parseScaleRows(rawRows);

  const selected = chooseBestParseResult({
    standard,
    scale,
  });

  if (!selected) {
    const missingHeaders = Array.from(
      new Set([
        ...standard.missingHeaders.map((header) => `standard:${header}`),
        ...scale.missingHeaders.map((header) => `scale:${header}`),
      ])
    );

    return buildResult({
      file,
      sheetName,
      detectedFormat: "unknown",
      rawRows,
      rows: [],
      rejectedRows: [...standard.rejectedRows, ...scale.rejectedRows],
      headerMapping: {
        ...standard.headerMapping,
        ...scale.headerMapping,
      },
      missingHeaders,
      warnings: [
        "No valid filtration rows were found.",
        "The file must contain either mass/time/volume/tOverV columns or scale-export columns: Time and Data.",
        ...standard.warnings,
        ...scale.warnings,
      ],
      startPointDetection:
        standard.startPointDetection ?? scale.startPointDetection,
    });
  }

  return buildResult({
    file,
    sheetName,
    detectedFormat: selected.mode,
    rawRows,
    rows: selected.rows,
    rejectedRows: selected.rejectedRows,
    headerMapping: selected.headerMapping,
    missingHeaders: selected.missingHeaders,
    warnings: selected.warnings,
    startPointDetection: selected.startPointDetection,
  });
}