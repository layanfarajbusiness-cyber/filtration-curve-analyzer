import type {
  DetectionWarning,
  FilterInputPoint,
} from "./types";
import { DEFAULT_DETECTION_CONFIG } from "./constants";

export type InputValidationResult = {
  validRows: FilterInputPoint[];
  rejectedRows: {
    index: number;
    row: unknown;
    reason: string;
  }[];
  warnings: DetectionWarning[];
};

function toNumber(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : NaN;
  }

  if (typeof value === "string") {
    const cleaned = value.trim().replace(",", ".");
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  return NaN;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readValue(
  row: Record<string, unknown>,
  possibleKeys: string[]
): unknown {
  for (const key of possibleKeys) {
    if (key in row) return row[key];
  }

  return undefined;
}

export function validateInputRows(
  rows: unknown[],
  minValidPoints = DEFAULT_DETECTION_CONFIG.minValidPoints
): InputValidationResult {
  const validRows: FilterInputPoint[] = [];
  const rejectedRows: InputValidationResult["rejectedRows"] = [];

  rows.forEach((row, index) => {
    if (!isObject(row)) {
      rejectedRows.push({
        index,
        row,
        reason: "Row is not an object.",
      });
      return;
    }

    const mass = toNumber(
      readValue(row, ["mass", "Mass", "MASS"])
    );

    const time = toNumber(
      readValue(row, ["time", "Time", "TIME"])
    );

    const volume = toNumber(
      readValue(row, ["volume", "Volume", "VOLUME", "v", "V"])
    );

    let tOverV = toNumber(
      readValue(row, [
        "tOverV",
        "TOverV",
        "t_over_v",
        "T_OVER_V",
        "t/v",
        "T/V",
        "timeOverVolume",
        "TimeOverVolume",
      ])
    );

    if (!Number.isFinite(tOverV) && Number.isFinite(time) && volume > 0) {
      tOverV = time / volume;
    }

    if (!Number.isFinite(mass)) {
      rejectedRows.push({
        index,
        row,
        reason: "Mass is missing or not numeric.",
      });
      return;
    }

    if (!Number.isFinite(time) || time <= 0) {
      rejectedRows.push({
        index,
        row,
        reason: "Time is missing, not numeric, or less than/equal to zero.",
      });
      return;
    }

    if (!Number.isFinite(volume) || volume <= 0) {
      rejectedRows.push({
        index,
        row,
        reason: "Volume is missing, not numeric, or less than/equal to zero.",
      });
      return;
    }

    if (!Number.isFinite(tOverV) || tOverV <= 0) {
      rejectedRows.push({
        index,
        row,
        reason: "t/V is missing, not numeric, or less than/equal to zero.",
      });
      return;
    }

    validRows.push({
      mass,
      time,
      volume,
      tOverV,
    });
  });

  const warnings: DetectionWarning[] = [];

  if (validRows.length < minValidPoints) {
    warnings.push({
      code: "NOT_ENOUGH_DATA",
      severity: "high",
      message: `Only ${validRows.length} valid rows were found. At least ${minValidPoints} valid points are required.`,
    });
  }

  if (rejectedRows.length > 0) {
    warnings.push({
      code: "MANY_ROWS_REJECTED",
      severity: "low",
      message: `${rejectedRows.length} row(s) were rejected during input validation.`,
      rejectedRows: rejectedRows.length,
    });
  }

  return {
    validRows,
    rejectedRows,
    warnings,
  };
}