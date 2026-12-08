import { NextResponse } from "next/server";
import type { FilterInputPoint } from "../../../../lib/filter-engine/types";
import type { IndustrialFilterConfig } from "../../../../lib/filter-engine/filterConfig";
import {
  detectLinearRegion,
  getFilterEngineVersion,
} from "../../../../lib/filter-engine/detectLinearRegion";

type AnalysisMode = "auto" | "manual" | "compare";

type AnalyzeRequestBody = {
  rows?: unknown;
  config?: Partial<IndustrialFilterConfig> | null;
  mode?: unknown;
};

type NormalizedRows = {
  rows: FilterInputPoint[];
  receivedRows: number;
  rejectedRowsBeforeEngine: number;
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function toFiniteNumber(value: unknown): number | null {
  if (isFiniteNumber(value)) return value;

  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

/**
 * Important:
 * The API should not aggressively reject rows because the chart must be able
 * to plot all usable parsed data. The engine/preprocessing layer is responsible
 * for rejecting physically unusable rows.
 *
 * Here we only require finite numeric fields. Strict positive checks are left
 * to the engine.
 */
function normalizeInputPoint(value: unknown): FilterInputPoint | null {
  if (!value || typeof value !== "object") return null;

  const row = value as Partial<Record<keyof FilterInputPoint, unknown>>;

  const mass = toFiniteNumber(row.mass);
  const time = toFiniteNumber(row.time);
  const volume = toFiniteNumber(row.volume);
  const tOverV = toFiniteNumber(row.tOverV);

  if (
    mass === null ||
    time === null ||
    volume === null ||
    tOverV === null
  ) {
    return null;
  }

  return {
    mass,
    time,
    volume,
    tOverV,
  };
}

function normalizeRows(value: unknown): NormalizedRows {
  if (!Array.isArray(value)) {
    return {
      rows: [],
      receivedRows: 0,
      rejectedRowsBeforeEngine: 0,
    };
  }

  const rows: FilterInputPoint[] = [];

  for (const item of value) {
    const normalized = normalizeInputPoint(item);

    if (normalized) {
      rows.push(normalized);
    }
  }

  return {
    rows,
    receivedRows: value.length,
    rejectedRowsBeforeEngine: value.length - rows.length,
  };
}

function normalizeMode(value: unknown): AnalysisMode {
  if (value === "manual" || value === "compare" || value === "auto") {
    return value;
  }

  return "auto";
}

function normalizeConfig(
  value: unknown
): Partial<IndustrialFilterConfig> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }

  return value as Partial<IndustrialFilterConfig>;
}

function buildErrorResponse(params: {
  error: string;
  status: number;
  details?: Record<string, unknown>;
}) {
  return NextResponse.json(
    {
      error: params.error,
      details: params.details,
      meta: {
        engineVersion: getFilterEngineVersion(),
      },
    },
    { status: params.status }
  );
}

export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return buildErrorResponse({ status: 400, error: "Request body must be valid JSON." });
  }

  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    return buildErrorResponse({ status: 400, error: "Request body must be a JSON object." });
  }

  const body = json as AnalyzeRequestBody;
  try {
    const normalizedRows = normalizeRows(body.rows);
    const mode = normalizeMode(body.mode);
    const config = normalizeConfig(body.config);

    if (normalizedRows.rows.length < 3) {
      return buildErrorResponse({
        status: 400,
        error: "At least 3 numeric filtration rows are required.",
        details: {
          receivedRows: normalizedRows.receivedRows,
          validRows: normalizedRows.rows.length,
          rejectedRowsBeforeEngine:
            normalizedRows.rejectedRowsBeforeEngine,
        },
      });
    }

    const result = detectLinearRegion(normalizedRows.rows, config);

    return NextResponse.json(
      {
        result,
        meta: {
          engineVersion: getFilterEngineVersion(),
          mode,
          receivedRows: normalizedRows.receivedRows,
          validRows: normalizedRows.rows.length,
          rejectedRowsBeforeEngine:
            normalizedRows.rejectedRowsBeforeEngine,
          success: result.success,
          failureReason: result.success ? null : result.reason,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return buildErrorResponse({
      status: 500,
      error:
        error instanceof Error
          ? error.message
          : "Unexpected backend analysis error.",
    });
  }
}

export async function GET() {
  return buildErrorResponse({
    status: 405,
    error: "Use POST /api/filter/analyze to run filtration analysis.",
  });
}