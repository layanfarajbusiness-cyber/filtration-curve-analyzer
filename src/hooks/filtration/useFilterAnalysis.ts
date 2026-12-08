"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  FiltrationPhysicalInputs,
  FilterInputPoint,
  LinearRegionResult,
} from "../../lib/filter-engine/types";
import type { IndustrialFilterConfig } from "../../lib/filter-engine/filterConfig";
import type { ParserDiagnosticReport } from "../../utils/excel/parserDiagnostics";
import type { ChartViewMode } from "../../components/filtration/chart/ChartToggleTabs";
import type { DetailsTabId } from "../../components/filtration/details/DetailsTabs";

export type FiltrationDraftSourceType =
  | "excel-upload"
  | "manual-entry"
  | "live-device"
  | string;

type AnalysisMode = "auto" | "manual" | "compare";

export type FiltrationAnalysisDraft = {
  sourceType: FiltrationDraftSourceType;
  fileName: string;
  rows: FilterInputPoint[];
  diagnostics?: ParserDiagnosticReport | null;
  config?: Partial<IndustrialFilterConfig> | null;
  physicalInputs?: FiltrationPhysicalInputs | null;
  createdAt?: string;
};

type AnalyzeApiResponse = {
  result?: LinearRegionResult;
  meta?: unknown;
  error?: string;
  message?: string;
  details?: unknown;
};

export const FILTRATION_ANALYSIS_DRAFT_STORAGE_KEY =
  "filtration-analysis-draft";

const LEGACY_DRAFT_STORAGE_KEYS = ["filtration-upload-draft", "filtration_draft"];

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;

  if (typeof value === "string") {
    const parsed = Number(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function numberOrUndefined(value: unknown): number | undefined {
  const parsed = toFiniteNumber(value);
  return parsed === null ? undefined : parsed;
}

/**
 * Keep every numeric row.
 *
 * Do NOT require positive values here.
 * The parser/chart must be able to preserve all uploaded numeric data, while
 * the backend engine decides which rows are physically usable for calculations.
 */
function normalizeFilterInputPoint(value: unknown): FilterInputPoint | null {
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

function normalizeRows(value: unknown): FilterInputPoint[] {
  if (!Array.isArray(value)) return [];

  return value
    .map(normalizeFilterInputPoint)
    .filter((row): row is FilterInputPoint => row !== null);
}

function normalizePhysicalInputs(value: unknown): FiltrationPhysicalInputs | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const raw = value as Partial<Record<keyof FiltrationPhysicalInputs, unknown>>;

  return {
    pressureDifferenceBar: numberOrUndefined(raw.pressureDifferenceBar),
    liquidViscosityCp: numberOrUndefined(raw.liquidViscosityCp),
    cakeHeightMm: numberOrUndefined(raw.cakeHeightMm),
    filterDiameterCm: numberOrUndefined(raw.filterDiameterCm),
    filterAreaCm2: numberOrUndefined(raw.filterAreaCm2),
    finalFiltrateVolumeMl: numberOrUndefined(raw.finalFiltrateVolumeMl),
  };
}

function normalizeDraft(value: unknown): FiltrationAnalysisDraft | null {
  if (!value || typeof value !== "object") return null;

  const raw = value as Partial<FiltrationAnalysisDraft>;
  const rows = normalizeRows(raw.rows);

  if (rows.length === 0) return null;

  return {
    sourceType: raw.sourceType ?? "unknown",
    fileName: raw.fileName ?? "Filtration data",
    rows,
    diagnostics: raw.diagnostics ?? null,
    config: raw.config ?? null,
    physicalInputs: normalizePhysicalInputs(raw.physicalInputs),
    createdAt: raw.createdAt,
  };
}

function parseStoredDraft(raw: string | null): FiltrationAnalysisDraft | null {
  if (!raw) return null;

  try {
    return normalizeDraft(JSON.parse(raw));
  } catch {
    return null;
  }
}

function readDraftFromStorage(): FiltrationAnalysisDraft | null {
  if (typeof window === "undefined") return null;

  const keys = [
    FILTRATION_ANALYSIS_DRAFT_STORAGE_KEY,
    ...LEGACY_DRAFT_STORAGE_KEYS,
  ];

  for (const key of keys) {
    const sessionDraft = parseStoredDraft(window.sessionStorage.getItem(key));

    if (sessionDraft) {
      window.sessionStorage.setItem(
        FILTRATION_ANALYSIS_DRAFT_STORAGE_KEY,
        JSON.stringify(sessionDraft)
      );
      window.localStorage.setItem(
        FILTRATION_ANALYSIS_DRAFT_STORAGE_KEY,
        JSON.stringify(sessionDraft)
      );

      return sessionDraft;
    }

    const localDraft = parseStoredDraft(window.localStorage.getItem(key));

    if (localDraft) {
      window.sessionStorage.setItem(
        FILTRATION_ANALYSIS_DRAFT_STORAGE_KEY,
        JSON.stringify(localDraft)
      );
      window.localStorage.setItem(
        FILTRATION_ANALYSIS_DRAFT_STORAGE_KEY,
        JSON.stringify(localDraft)
      );

      return localDraft;
    }
  }

  return null;
}

function stringifyDetails(details: unknown): string {
  if (details === undefined || details === null) return "";

  try {
    return ` Details: ${JSON.stringify(details)}`;
  } catch {
    return " Details: [unserializable details]";
  }
}

function extractApiError(params: {
  response: Response;
  responseText: string;
  payload: AnalyzeApiResponse | LinearRegionResult | null;
}): string {
  const { response, responseText, payload } = params;

  if (payload && "error" in payload && payload.error) {
    return `${payload.error}${stringifyDetails(payload.details)}`;
  }

  if (payload && "message" in payload && payload.message) {
    return `${payload.message}${stringifyDetails(payload.details)}`;
  }

  return `Backend analysis failed with HTTP ${response.status}. Raw response: ${
    responseText || "—"
  }`;
}

function extractLinearRegionResult(
  payload: AnalyzeApiResponse | LinearRegionResult | null,
  responseText: string
): LinearRegionResult {
  if (!payload) {
    throw new Error(
      `Backend returned an empty analysis response. Raw response: ${
        responseText || "—"
      }`
    );
  }

  if ("success" in payload && typeof payload.success === "boolean") {
    return payload as LinearRegionResult;
  }

  if ("result" in payload && payload.result) {
    return payload.result;
  }

  throw new Error(
    `Backend response did not include a valid LinearRegionResult. Raw response: ${
      responseText || "—"
    }`
  );
}

async function analyzeRows(params: {
  rows: FilterInputPoint[];
  config?: Partial<IndustrialFilterConfig> | null;
  mode: AnalysisMode;
  signal?: AbortSignal;
}): Promise<LinearRegionResult> {
  if (params.rows.length < 3) {
    throw new Error(
      `Cannot run analysis because only ${params.rows.length} numeric row(s) are available. At least 3 are required.`
    );
  }

  const response = await fetch("/api/filter/analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    signal: params.signal,
    body: JSON.stringify({
      rows: params.rows,
      config: params.config ?? null,
      mode: params.mode,
    }),
  });

  const responseText = await response.text();

  let payload: AnalyzeApiResponse | LinearRegionResult | null = null;

  try {
    payload = responseText
      ? (JSON.parse(responseText) as AnalyzeApiResponse | LinearRegionResult)
      : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(
      extractApiError({
        response,
        responseText,
        payload,
      })
    );
  }

  return extractLinearRegionResult(payload, responseText);
}

function getInitialDetailsTab(result: LinearRegionResult): DetailsTabId {
  if (!result.success) return "window-rejection";
  return "overview";
}

export function useFilterAnalysis() {
  const abortRef = useRef<AbortController | null>(null);

  const [draft, setDraft] = useState<FiltrationAnalysisDraft | null>();
  const [result, setResult] = useState<LinearRegionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [selectedMode, setSelectedModeState] = useState<AnalysisMode>("auto");
  const [selectedChartView, setSelectedChartView] =
    useState<ChartViewMode>("all");
  const [selectedDetailsTab, setSelectedDetailsTab] =
    useState<DetailsTabId>("overview");

  const runAnalysis = useCallback(
    async (draftToAnalyze: FiltrationAnalysisDraft, mode: AnalysisMode) => {
      abortRef.current?.abort();

      const controller = new AbortController();
      abortRef.current = controller;

      setIsAnalyzing(true);
      setError(null);
      setResult(null);

      try {
        const backendResult = await analyzeRows({
          rows: draftToAnalyze.rows,
          config: draftToAnalyze.config,
          mode,
          signal: controller.signal,
        });

        setResult(backendResult);
        setSelectedDetailsTab(getInitialDetailsTab(backendResult));
      } catch (analysisError) {
        if (
          analysisError instanceof DOMException &&
          analysisError.name === "AbortError"
        ) {
          return;
        }

        setResult(null);
        setError(
          analysisError instanceof Error
            ? analysisError.message
            : "Could not analyze filtration rows."
        );
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setIsAnalyzing(false);
        }
      }
    },
    []
  );

  const rerunAnalysis = useCallback(() => {
    if (!draft) return;
    void runAnalysis(draft, selectedMode);
  }, [draft, runAnalysis, selectedMode]);

  const setSelectedMode = useCallback(
    (mode: AnalysisMode) => {
      setSelectedModeState(mode);

      if (draft) {
        void runAnalysis(draft, mode);
      }
    },
    [draft, runAnalysis]
  );

  useEffect(() => {
    const loadedDraft = readDraftFromStorage();

    setDraft(loadedDraft);

    if (loadedDraft) {
      void runAnalysis(loadedDraft, "auto");
    }

    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [runAnalysis]);

  return {
    draft,
    result,
    error,
    isAnalyzing,

    selectedMode,
    setSelectedMode,

    selectedChartView,
    setSelectedChartView,

    selectedDetailsTab,
    setSelectedDetailsTab,

    rerunAnalysis,
  };
}