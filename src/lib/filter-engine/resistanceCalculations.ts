import type {
  FiltrationPhysicalInputs,
  FiltrationResistanceResult,
  FilterInputPoint,
  LinearRegionResult,
} from "./types";

type CalculateFiltrationResistanceParams = {
  result: LinearRegionResult | null;
  rows: FilterInputPoint[];
  physicalInputs?: FiltrationPhysicalInputs | null;
};

type RequiredRmInputs = {
  pressureDifferencePa: number;
  viscosityPaS: number;
  filterAreaM2: number;
};

const ML_TO_M3 = 1e-6;
const CM2_TO_M2 = 1e-4;
const CM_TO_M = 1e-2;
const MM_TO_M = 1e-3;
const BAR_TO_PA = 100_000;
const CP_TO_PA_S = 0.001;

function isPositiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function getPressureDifferencePa(
  inputs: FiltrationPhysicalInputs | null | undefined
): number | undefined {
  if (isPositiveNumber(inputs?.pressureDifferencePa)) {
    return inputs.pressureDifferencePa;
  }

  if (isPositiveNumber(inputs?.pressureDropPa)) {
    return inputs.pressureDropPa;
  }

  if (isPositiveNumber(inputs?.pressureDifferenceBar)) {
    return inputs.pressureDifferenceBar * BAR_TO_PA;
  }

  return undefined;
}

function getViscosityPaS(
  inputs: FiltrationPhysicalInputs | null | undefined
): number | undefined {
  if (isPositiveNumber(inputs?.liquidViscosityPaS)) {
    return inputs.liquidViscosityPaS;
  }

  if (isPositiveNumber(inputs?.viscosityPaS)) {
    return inputs.viscosityPaS;
  }

  if (isPositiveNumber(inputs?.liquidViscosityCp)) {
    return inputs.liquidViscosityCp * CP_TO_PA_S;
  }

  return undefined;
}

function getCakeHeightM(
  inputs: FiltrationPhysicalInputs | null | undefined
): number | undefined {
  if (isPositiveNumber(inputs?.cakeHeightM)) {
    return inputs.cakeHeightM;
  }

  if (isPositiveNumber(inputs?.cakeHeightMm)) {
    return inputs.cakeHeightMm * MM_TO_M;
  }

  return undefined;
}

function getFilterDiameterM(
  inputs: FiltrationPhysicalInputs | null | undefined
): number | undefined {
  if (isPositiveNumber(inputs?.filterDiameterM)) {
    return inputs.filterDiameterM;
  }

  if (isPositiveNumber(inputs?.filterDiameterCm)) {
    return inputs.filterDiameterCm * CM_TO_M;
  }

  return undefined;
}

function getFilterAreaM2(
  inputs: FiltrationPhysicalInputs | null | undefined
): number | undefined {
  if (isPositiveNumber(inputs?.filterAreaM2)) {
    return inputs.filterAreaM2;
  }

  if (isPositiveNumber(inputs?.filterAreaCm2)) {
    return inputs.filterAreaCm2 * CM2_TO_M2;
  }

  const diameterM = getFilterDiameterM(inputs);

  if (isPositiveNumber(diameterM)) {
    return Math.PI * Math.pow(diameterM / 2, 2);
  }

  return undefined;
}

function getFinalFiltrateVolumeM3(
  rows: FilterInputPoint[],
  inputs: FiltrationPhysicalInputs | null | undefined
): number | undefined {
  if (isPositiveNumber(inputs?.finalFiltrateVolumeM3)) {
    return inputs.finalFiltrateVolumeM3;
  }

  if (isPositiveNumber(inputs?.finalFiltrateVolumeMl)) {
    return inputs.finalFiltrateVolumeMl * ML_TO_M3;
  }

  const volumes = rows
    .map((row) => row.volume)
    .filter((volume) => Number.isFinite(volume) && volume > 0);

  if (volumes.length === 0) return undefined;

  return Math.max(...volumes) * ML_TO_M3;
}

function convertChartRegressionToSi(params: {
  slopeSPerMl2: number;
  interceptSPerMl: number;
}): {
  regressionSlopeB_SPerM6: number;
  regressionInterceptA_SPerM3: number;
} {
  return {
    regressionSlopeB_SPerM6: params.slopeSPerMl2 / (ML_TO_M3 * ML_TO_M3),
    regressionInterceptA_SPerM3: params.interceptSPerMl / ML_TO_M3,
  };
}

function getRequiredRmInputs(params: {
  pressureDifferencePa?: number;
  viscosityPaS?: number;
  filterAreaM2?: number;
}): RequiredRmInputs | null {
  if (
    !isPositiveNumber(params.pressureDifferencePa) ||
    !isPositiveNumber(params.viscosityPaS) ||
    !isPositiveNumber(params.filterAreaM2)
  ) {
    return null;
  }

  return {
    pressureDifferencePa: params.pressureDifferencePa,
    viscosityPaS: params.viscosityPaS,
    filterAreaM2: params.filterAreaM2,
  };
}

export function calculateConcentrationFactorK(params: {
  cakeHeightM?: number;
  filterAreaM2?: number;
  finalFiltrateVolumeM3?: number;
}): number | undefined {
  if (
    !isPositiveNumber(params.cakeHeightM) ||
    !isPositiveNumber(params.filterAreaM2) ||
    !isPositiveNumber(params.finalFiltrateVolumeM3)
  ) {
    return undefined;
  }

  return (
    (params.cakeHeightM * params.filterAreaM2) /
    params.finalFiltrateVolumeM3
  );
}

export function calculateFiltrationResistance(
  params: CalculateFiltrationResistanceParams
): FiltrationResistanceResult | null {
  const { result } = params;
  if (!result?.success || result.industrialDecision?.status === "rejected") return null;

  const warnings: string[] = [];
  const physicalInputs = params.physicalInputs ?? null;

  const pressureDifferencePa = getPressureDifferencePa(physicalInputs);
  const viscosityPaS = getViscosityPaS(physicalInputs);
  const filterAreaM2 = getFilterAreaM2(physicalInputs);
  const cakeHeightM = getCakeHeightM(physicalInputs);
  const finalFiltrateVolumeM3 = getFinalFiltrateVolumeM3(
    params.rows,
    physicalInputs
  );

  if (!isPositiveNumber(pressureDifferencePa)) {
    warnings.push(
      "Pressure difference is missing. Rm and rc cannot be calculated."
    );
  }

  if (!isPositiveNumber(viscosityPaS)) {
    warnings.push(
      "Liquid viscosity is missing. Rm and rc cannot be calculated."
    );
  }

  if (!isPositiveNumber(filterAreaM2)) {
    warnings.push(
      "Filter area or filter diameter is missing. Rm and rc cannot be calculated."
    );
  }

  const { regressionSlopeB_SPerM6, regressionInterceptA_SPerM3 } =
    convertChartRegressionToSi({
      slopeSPerMl2: result.slope,
      interceptSPerMl: result.intercept,
    });

  const rmInputs = getRequiredRmInputs({
    pressureDifferencePa,
    viscosityPaS,
    filterAreaM2,
  });

  const cakeVolumeM3 =
    isPositiveNumber(cakeHeightM) && isPositiveNumber(filterAreaM2)
      ? cakeHeightM * filterAreaM2
      : undefined;

  if (!rmInputs) {
    return {
      regressionSlopeB_SPerM6,
      regressionInterceptA_SPerM3,

      pressureDifferencePa,
      pressureDropPa: pressureDifferencePa,

      viscosityPaS,
      filterAreaM2,

      cakeHeightM,
      cakeVolumeM3,
      concentrationFactorK: undefined,

      specificCakeResistanceRc_1PerM2: undefined,

      warnings,
    };
  }

  const filterMediumResistanceRm_1PerM =
    (regressionInterceptA_SPerM3 *
      rmInputs.filterAreaM2 *
      rmInputs.pressureDifferencePa) /
    rmInputs.viscosityPaS;

  if (!isPositiveNumber(cakeHeightM)) {
    warnings.push("Cake height is missing. rc cannot be calculated.");
  }

  if (!isPositiveNumber(finalFiltrateVolumeM3)) {
    warnings.push("Final filtrate volume is missing. rc cannot be calculated.");
  }

  const concentrationFactorK = calculateConcentrationFactorK({
    cakeHeightM,
    filterAreaM2: rmInputs.filterAreaM2,
    finalFiltrateVolumeM3,
  });

  if (!isPositiveNumber(concentrationFactorK)) {
    warnings.push(
      "Concentration factor K could not be calculated. rc is not available."
    );
  }

  const specificCakeResistanceRc_1PerM2 = isPositiveNumber(concentrationFactorK)
    ? (2 *
        regressionSlopeB_SPerM6 *
        Math.pow(rmInputs.filterAreaM2, 2) *
        rmInputs.pressureDifferencePa) /
      (concentrationFactorK * rmInputs.viscosityPaS)
    : undefined;

  return {
    regressionSlopeB_SPerM6,
    regressionInterceptA_SPerM3,

    pressureDifferencePa: rmInputs.pressureDifferencePa,
    pressureDropPa: rmInputs.pressureDifferencePa,

    viscosityPaS: rmInputs.viscosityPaS,
    filterAreaM2: rmInputs.filterAreaM2,

    cakeHeightM,
    cakeVolumeM3,
    concentrationFactorK,

    filterMediumResistanceRm_1PerM,
    specificCakeResistanceRc_1PerM2,

    warnings,
  };
}

export function formatEngineeringNumber(
  value: number | undefined | null,
  digits = 3
): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";

  if (value === 0) return "0";

  if (Math.abs(value) >= 10_000 || Math.abs(value) < 0.001) {
    return value.toExponential(digits);
  }

  return String(Number(value.toFixed(digits)));
}