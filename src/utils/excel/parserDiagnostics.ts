import type {
  FilterInputPoint,
  StartPointDetectionReport,
} from "../../lib/filter-engine/types";

export type ParserDetectedFormat =
  | "standard-filtration"
  | "scale-export"
  | "manual-entry"
  | "live-device"
  | "unknown";

export type ParserHeaderMapping = {
  mass?: string;
  time?: string;
  volume?: string;
  tOverV?: string;
  data?: string;
};

export type ParserRejectedRow = {
  rowIndex: number;
  reason: string;
  rawRow?: Record<string, unknown>;
};

export type ParserDiagnosticReport = {
  fileName: string;
  fileExtension: string;
  sheetName: string | null;

  detectedFormat: ParserDetectedFormat;

  totalRawRows: number;
  parsedRows: number;

  /**
   * Rows rejected because they could not be converted into numeric parser rows.
   * This does not mean the whole file is bad.
   */
  rejectedRows: number;

  /**
   * Rows that were preserved for plotting, even if they are not suitable for
   * engineering calculations.
   */
  plottedRows?: number;

  /**
   * Rows that are positive and can be sent to the backend calculation engine.
   */
  engineReadyRows?: number;

  headerMapping: ParserHeaderMapping;
  missingHeaders: string[];

  warnings: string[];
  rejectedRowSamples: ParserRejectedRow[];

  startPointDetection?: StartPointDetectionReport;

  fileSizeKb?: number;
};

export type ParseFilterExcelResult = {
  rows: FilterInputPoint[];
  diagnostics: ParserDiagnosticReport;
};

export type ParserQualityLabel =
  | "not_available"
  | "clean"
  | "warnings"
  | "problematic";

function isFailedStartPoint(
  report: StartPointDetectionReport | undefined
): boolean {
  return report?.confidenceGrade === "failed";
}

function hasStartPointWarnings(
  report: StartPointDetectionReport | undefined
): boolean {
  return (report?.warnings?.length ?? 0) > 0;
}

function hasMissingRequiredHeaders(
  diagnostics: ParserDiagnosticReport
): boolean {
  return diagnostics.missingHeaders.length > 0;
}

function getPlottedRows(diagnostics: ParserDiagnosticReport): number {
  return diagnostics.plottedRows ?? diagnostics.parsedRows;
}

function getEngineReadyRows(diagnostics: ParserDiagnosticReport): number {
  return diagnostics.engineReadyRows ?? diagnostics.parsedRows;
}

export function createEmptyParserDiagnosticReport(params: {
  fileName: string;
  fileExtension: string;
  sheetName?: string | null;
  detectedFormat?: ParserDetectedFormat;
  warning?: string;
  fileSizeKb?: number;
}): ParserDiagnosticReport {
  return {
    fileName: params.fileName,
    fileExtension: params.fileExtension,
    sheetName: params.sheetName ?? null,

    detectedFormat: params.detectedFormat ?? "unknown",

    totalRawRows: 0,
    parsedRows: 0,
    rejectedRows: 0,

    plottedRows: 0,
    engineReadyRows: 0,

    headerMapping: {},
    missingHeaders: [],

    warnings: params.warning ? [params.warning] : [],
    rejectedRowSamples: [],

    fileSizeKb: params.fileSizeKb,
  };
}

export function hasParserWarnings(
  diagnostics: ParserDiagnosticReport | null | undefined
): boolean {
  if (!diagnostics) return false;

  return (
    diagnostics.warnings.length > 0 ||
    diagnostics.missingHeaders.length > 0 ||
    diagnostics.rejectedRows > 0 ||
    hasStartPointWarnings(diagnostics.startPointDetection)
  );
}

export function getParserQualityLabel(
  diagnostics: ParserDiagnosticReport | null | undefined
): ParserQualityLabel {
  if (!diagnostics) return "not_available";

  const plottedRows = getPlottedRows(diagnostics);
  const engineReadyRows = getEngineReadyRows(diagnostics);

  if (diagnostics.totalRawRows <= 0) return "problematic";

  if (plottedRows <= 0) return "problematic";

  if (hasMissingRequiredHeaders(diagnostics)) return "problematic";

  /**
   * Failed start-point detection should not block plotting.
   * It is problematic only when the engine has fewer than 3 usable rows.
   */
  if (isFailedStartPoint(diagnostics.startPointDetection) && engineReadyRows < 3) {
    return "problematic";
  }

  /**
   * Rejected rows are normal for scale exports.
   * Mark problematic only when more rows are rejected than preserved.
   */
  if (diagnostics.rejectedRows > plottedRows) {
    return "problematic";
  }

  if (hasParserWarnings(diagnostics)) return "warnings";

  return "clean";
}

export function formatParserDetectedFormat(
  detectedFormat: ParserDetectedFormat
): string {
  switch (detectedFormat) {
    case "standard-filtration":
      return "standard filtration sheet";
    case "scale-export":
      return "scale export";
    case "manual-entry":
      return "manual entry";
    case "live-device":
      return "live device";
    case "unknown":
      return "unknown format";
    default:
      return "unknown format";
  }
}

export function explainParserDiagnostics(
  diagnostics: ParserDiagnosticReport
): string {
  const plottedRows = getPlottedRows(diagnostics);
  const engineReadyRows = getEngineReadyRows(diagnostics);

  const parts: string[] = [
    `The parser detected ${formatParserDetectedFormat(
      diagnostics.detectedFormat
    )}.`,
    `${plottedRows} row(s) were preserved for plotting from ${diagnostics.totalRawRows} raw row(s).`,
  ];

  if (engineReadyRows !== plottedRows) {
    parts.push(
      `${engineReadyRows} row(s) are positive engine-ready rows for calculation.`
    );
  }

  if (diagnostics.rejectedRows > 0) {
    parts.push(
      `${diagnostics.rejectedRows} row(s) were rejected because they could not be converted into numeric filtration rows.`
    );
  } else {
    parts.push("No rows were rejected before analysis.");
  }

  if (diagnostics.missingHeaders.length > 0) {
    parts.push(`Missing header(s): ${diagnostics.missingHeaders.join(", ")}.`);
  }

  if (diagnostics.detectedFormat === "scale-export") {
    parts.push(
      "Scale-export rows were converted into elapsed time, cumulative mass, cumulative volume, and t/V."
    );
  }

  if (diagnostics.startPointDetection) {
    parts.push(
      `Start-point detection confidence: ${diagnostics.startPointDetection.confidence}/100 (${diagnostics.startPointDetection.confidenceGrade}).`
    );

    if (diagnostics.startPointDetection.selectedStartIndex !== null) {
      parts.push(
        `Detected start index: ${diagnostics.startPointDetection.selectedStartIndex}.`
      );
    }

    if (
      typeof diagnostics.startPointDetection.selectedOriginalIndex === "number"
    ) {
      parts.push(
        `Original source row: ${diagnostics.startPointDetection.selectedOriginalIndex}.`
      );
    }
  }

  return parts.join(" ");
}