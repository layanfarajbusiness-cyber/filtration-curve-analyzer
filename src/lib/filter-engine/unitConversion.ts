import type { FilterInputPoint } from "./types";
import type {
  MassUnit,
  TimeUnit,
  VolumeUnit,
} from "./filterConfig";

export type PressureUnit = "Pa" | "kPa" | "MPa" | "bar" | "psi";
export type ViscosityUnit = "Pa.s" | "mPa.s" | "cP";

export type UnitConversionConfig = {
  massUnit: MassUnit;
  volumeUnit: VolumeUnit;
  timeUnit: TimeUnit;

  /**
   * Used when volume is estimated from filtrate mass.
   * Default for water-like filtrate: 1 g/mL.
   */
  densityGPerMl: number;
};

export type NormalizedFilterPoint = FilterInputPoint & {
  /**
   * Normalized SI-like/internal values.
   */
  massG: number;
  timeS: number;
  volumeMl: number;
  tOverVSecondsPerMl: number;
};

export type UnitConversionIssue = {
  rowIndex: number;
  field: "mass" | "time" | "volume" | "tOverV";
  message: string;
};

export type UnitConversionResult = {
  rows: FilterInputPoint[];
  normalizedRows: NormalizedFilterPoint[];
  issues: UnitConversionIssue[];
  config: UnitConversionConfig;
};

export const DEFAULT_UNIT_CONVERSION_CONFIG: UnitConversionConfig = {
  massUnit: "g",
  volumeUnit: "mL",
  timeUnit: "s",
  densityGPerMl: 1,
};

function isFiniteNumber(value: number): boolean {
  return Number.isFinite(value);
}

function isPositiveNumber(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

export function massToGrams(value: number, unit: MassUnit): number {
  if (!isFiniteNumber(value)) return NaN;

  switch (unit) {
    case "g":
      return value;

    case "kg":
      return value * 1000;

    default: {
      const neverUnit: never = unit;
      throw new Error(`Unsupported mass unit: ${neverUnit}`);
    }
  }
}

export function gramsToMass(valueG: number, unit: MassUnit): number {
  if (!isFiniteNumber(valueG)) return NaN;

  switch (unit) {
    case "g":
      return valueG;

    case "kg":
      return valueG / 1000;

    default: {
      const neverUnit: never = unit;
      throw new Error(`Unsupported mass unit: ${neverUnit}`);
    }
  }
}

export function timeToSeconds(value: number, unit: TimeUnit): number {
  if (!isFiniteNumber(value)) return NaN;

  switch (unit) {
    case "s":
      return value;

    case "min":
      return value * 60;

    case "h":
      return value * 3600;

    default: {
      const neverUnit: never = unit;
      throw new Error(`Unsupported time unit: ${neverUnit}`);
    }
  }
}

export function secondsToTime(valueS: number, unit: TimeUnit): number {
  if (!isFiniteNumber(valueS)) return NaN;

  switch (unit) {
    case "s":
      return valueS;

    case "min":
      return valueS / 60;

    case "h":
      return valueS / 3600;

    default: {
      const neverUnit: never = unit;
      throw new Error(`Unsupported time unit: ${neverUnit}`);
    }
  }
}

export function volumeToMl(value: number, unit: VolumeUnit): number {
  if (!isFiniteNumber(value)) return NaN;

  switch (unit) {
    case "mL":
      return value;

    case "L":
      return value * 1000;

    case "m3":
      return value * 1_000_000;

    default: {
      const neverUnit: never = unit;
      throw new Error(`Unsupported volume unit: ${neverUnit}`);
    }
  }
}

export function mlToVolume(valueMl: number, unit: VolumeUnit): number {
  if (!isFiniteNumber(valueMl)) return NaN;

  switch (unit) {
    case "mL":
      return valueMl;

    case "L":
      return valueMl / 1000;

    case "m3":
      return valueMl / 1_000_000;

    default: {
      const neverUnit: never = unit;
      throw new Error(`Unsupported volume unit: ${neverUnit}`);
    }
  }
}

export function pressureToPa(value: number, unit: PressureUnit): number {
  if (!isFiniteNumber(value)) return NaN;

  switch (unit) {
    case "Pa":
      return value;

    case "kPa":
      return value * 1000;

    case "MPa":
      return value * 1_000_000;

    case "bar":
      return value * 100_000;

    case "psi":
      return value * 6894.757293168;

    default: {
      const neverUnit: never = unit;
      throw new Error(`Unsupported pressure unit: ${neverUnit}`);
    }
  }
}

export function viscosityToPas(value: number, unit: ViscosityUnit): number {
  if (!isFiniteNumber(value)) return NaN;

  switch (unit) {
    case "Pa.s":
      return value;

    case "mPa.s":
      return value / 1000;

    case "cP":
      return value / 1000;

    default: {
      const neverUnit: never = unit;
      throw new Error(`Unsupported viscosity unit: ${neverUnit}`);
    }
  }
}

/**
 * Converts filtrate mass to estimated filtrate volume.
 *
 * densityGPerMl = mass / volume
 * volumeMl = massG / densityGPerMl
 */
export function massGToVolumeMl(
  massG: number,
  densityGPerMl: number
): number {
  if (!isPositiveNumber(massG)) return NaN;
  if (!isPositiveNumber(densityGPerMl)) return NaN;

  return massG / densityGPerMl;
}

/**
 * Converts filtrate volume to estimated mass.
 */
export function volumeMlToMassG(
  volumeMlValue: number,
  densityGPerMl: number
): number {
  if (!isPositiveNumber(volumeMlValue)) return NaN;
  if (!isPositiveNumber(densityGPerMl)) return NaN;

  return volumeMlValue * densityGPerMl;
}

/**
 * Converts t/V into seconds per mL.
 *
 * Input tOverV is assumed to be in:
 * selected time unit / selected volume unit.
 */
export function tOverVToSecondsPerMl(params: {
  tOverV: number;
  timeUnit: TimeUnit;
  volumeUnit: VolumeUnit;
}): number {
  if (!isFiniteNumber(params.tOverV)) return NaN;

  const oneTimeUnitInSeconds = timeToSeconds(1, params.timeUnit);
  const oneVolumeUnitInMl = volumeToMl(1, params.volumeUnit);

  if (!isPositiveNumber(oneTimeUnitInSeconds)) return NaN;
  if (!isPositiveNumber(oneVolumeUnitInMl)) return NaN;

  return (params.tOverV * oneTimeUnitInSeconds) / oneVolumeUnitInMl;
}

/**
 * Converts seconds per mL back into selected time unit / selected volume unit.
 */
export function secondsPerMlToTOverV(params: {
  secondsPerMl: number;
  timeUnit: TimeUnit;
  volumeUnit: VolumeUnit;
}): number {
  if (!isFiniteNumber(params.secondsPerMl)) return NaN;

  const oneTimeUnitInSeconds = timeToSeconds(1, params.timeUnit);
  const oneVolumeUnitInMl = volumeToMl(1, params.volumeUnit);

  if (!isPositiveNumber(oneTimeUnitInSeconds)) return NaN;
  if (!isPositiveNumber(oneVolumeUnitInMl)) return NaN;

  return (params.secondsPerMl * oneVolumeUnitInMl) / oneTimeUnitInSeconds;
}

function normalizeConfig(
  config?: Partial<UnitConversionConfig>
): UnitConversionConfig {
  return {
    massUnit:
      config?.massUnit === "kg" || config?.massUnit === "g"
        ? config.massUnit
        : DEFAULT_UNIT_CONVERSION_CONFIG.massUnit,

    volumeUnit:
      config?.volumeUnit === "mL" ||
      config?.volumeUnit === "L" ||
      config?.volumeUnit === "m3"
        ? config.volumeUnit
        : DEFAULT_UNIT_CONVERSION_CONFIG.volumeUnit,

    timeUnit:
      config?.timeUnit === "s" ||
      config?.timeUnit === "min" ||
      config?.timeUnit === "h"
        ? config.timeUnit
        : DEFAULT_UNIT_CONVERSION_CONFIG.timeUnit,

    densityGPerMl:
      typeof config?.densityGPerMl === "number" &&
      Number.isFinite(config.densityGPerMl) &&
      config.densityGPerMl > 0
        ? config.densityGPerMl
        : DEFAULT_UNIT_CONVERSION_CONFIG.densityGPerMl,
  };
}

function createIssue(params: {
  rowIndex: number;
  field: UnitConversionIssue["field"];
  message: string;
}): UnitConversionIssue {
  return {
    rowIndex: params.rowIndex,
    field: params.field,
    message: params.message,
  };
}

/**
 * Normalize input rows into internal units:
 * - mass: grams
 * - time: seconds
 * - volume: mL
 * - t/V: seconds/mL
 *
 * The returned `rows` are also expressed in these internal units,
 * so the detection engine can work consistently.
 */
export function normalizeFilterRowsToInternalUnits(
  rows: FilterInputPoint[],
  config?: Partial<UnitConversionConfig>
): UnitConversionResult {
  const normalizedConfig = normalizeConfig(config);

  const normalizedRows: NormalizedFilterPoint[] = [];
  const issues: UnitConversionIssue[] = [];

  rows.forEach((row, index) => {
    const massG = massToGrams(Number(row.mass), normalizedConfig.massUnit);
    const timeS = timeToSeconds(Number(row.time), normalizedConfig.timeUnit);
    const volumeMlValue = volumeToMl(
      Number(row.volume),
      normalizedConfig.volumeUnit
    );

    let tOverVSecondsPerMl = tOverVToSecondsPerMl({
      tOverV: Number(row.tOverV),
      timeUnit: normalizedConfig.timeUnit,
      volumeUnit: normalizedConfig.volumeUnit,
    });

    if (!isPositiveNumber(massG)) {
      issues.push(
        createIssue({
          rowIndex: index,
          field: "mass",
          message: "Mass could not be converted to a positive gram value.",
        })
      );
    }

    if (!isPositiveNumber(timeS)) {
      issues.push(
        createIssue({
          rowIndex: index,
          field: "time",
          message: "Time could not be converted to a positive seconds value.",
        })
      );
    }

    if (!isPositiveNumber(volumeMlValue)) {
      issues.push(
        createIssue({
          rowIndex: index,
          field: "volume",
          message: "Volume could not be converted to a positive mL value.",
        })
      );
    }

    if (
      !isPositiveNumber(tOverVSecondsPerMl) &&
      isPositiveNumber(timeS) &&
      isPositiveNumber(volumeMlValue)
    ) {
      tOverVSecondsPerMl = timeS / volumeMlValue;
    }

    if (!isPositiveNumber(tOverVSecondsPerMl)) {
      issues.push(
        createIssue({
          rowIndex: index,
          field: "tOverV",
          message:
            "t/V could not be converted. It must be positive or derivable from time and volume.",
        })
      );
    }

    if (
      !isPositiveNumber(massG) ||
      !isPositiveNumber(timeS) ||
      !isPositiveNumber(volumeMlValue) ||
      !isPositiveNumber(tOverVSecondsPerMl)
    ) {
      return;
    }

    normalizedRows.push({
      mass: massG,
      time: timeS,
      volume: volumeMlValue,
      tOverV: tOverVSecondsPerMl,

      massG,
      timeS,
      volumeMl: volumeMlValue,
      tOverVSecondsPerMl,
    });
  });

  return {
    rows: normalizedRows.map((row) => ({
      mass: row.massG,
      time: row.timeS,
      volume: row.volumeMl,
      tOverV: row.tOverVSecondsPerMl,
    })),
    normalizedRows,
    issues,
    config: normalizedConfig,
  };
}

/**
 * Helper used when a file has mass but no volume.
 */
export function createRowsFromMassAndTime(params: {
  massValues: number[];
  timeValues: number[];
  massUnit?: MassUnit;
  timeUnit?: TimeUnit;
  densityGPerMl?: number;
}): FilterInputPoint[] {
  const massUnit = params.massUnit ?? "g";
  const timeUnit = params.timeUnit ?? "s";
  const densityGPerMl = params.densityGPerMl ?? 1;

  const length = Math.min(params.massValues.length, params.timeValues.length);
  const rows: FilterInputPoint[] = [];

  for (let i = 0; i < length; i++) {
    const massG = massToGrams(params.massValues[i], massUnit);
    const timeS = timeToSeconds(params.timeValues[i], timeUnit);
    const volumeMlValue = massGToVolumeMl(massG, densityGPerMl);

    if (
      !isPositiveNumber(massG) ||
      !isPositiveNumber(timeS) ||
      !isPositiveNumber(volumeMlValue)
    ) {
      continue;
    }

    rows.push({
      mass: massG,
      time: timeS,
      volume: volumeMlValue,
      tOverV: timeS / volumeMlValue,
    });
  }

  return rows;
}

/**
 * Utility for checking whether a selected unit configuration is physically usable.
 */
export function validateUnitConversionConfig(
  config: Partial<UnitConversionConfig>
): string[] {
  const issues: string[] = [];

  const normalized = normalizeConfig(config);

  if (!isPositiveNumber(normalized.densityGPerMl)) {
    issues.push("Density must be a positive number.");
  }

  if (!["g", "kg"].includes(normalized.massUnit)) {
    issues.push("Mass unit must be g or kg.");
  }

  if (!["mL", "L", "m3"].includes(normalized.volumeUnit)) {
    issues.push("Volume unit must be mL, L, or m3.");
  }

  if (!["s", "min", "h"].includes(normalized.timeUnit)) {
    issues.push("Time unit must be s, min, or h.");
  }

  return issues;
}