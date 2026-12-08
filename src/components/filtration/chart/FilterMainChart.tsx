import type { CSSProperties } from "react";
import type {
  CandidateWindow,
  DetectionWarning,
  EarlyLinearRegionSuggestion,
  FilterInputPoint,
  LinearRegionResult,
  LinearRegionSuccessResult,
  RegressionResult,
} from "../../../lib/filter-engine/types";
import type { ChartViewMode } from "./ChartToggleTabs";

type FilterMainChartProps = {
  rows: FilterInputPoint[];
  result: LinearRegionResult | null;
  selectedView?: ChartViewMode;
  viewMode?: ChartViewMode;
  fileName?: string;
  isAnalyzing?: boolean;
  preview?: boolean;
  showLegend?: boolean;
};

type ChartPointStatus = "raw" | "candidate" | "early" | "start" | "startup";

type ChartPoint = {
  index: number;
  volume: number;
  tOverV: number;
  status: ChartPointStatus;
};

type Scale = {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
};

type SvgPoint = {
  x: number;
  y: number;
};

type PositiveLineSegment = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

type FittedLine = {
  label: string;
  slope: number;
  intercept: number;
  r2: number;
  startIndex: number;
  endIndex: number;
  p1: SvgPoint;
  p2: SvgPoint;
};

type SimpleLine = {
  p1: SvgPoint;
  p2: SvgPoint;
};

type FiltrationMetrics = {
  slope: number;
  intercept: number;
  r2: number;
  reliabilityScore?: number;
  regionStart: number;
  regionEnd: number;
  regionSize: number;
  dataQualityGrade?: string;
  dataQualityScore?: number;
  industrialStatus?: string;
  industrialConfidence?: number;
  automaticUseAllowed?: boolean;
  bootstrapSlopeCI?: string;
  bootstrapInterceptCI?: string;
  ransacSlope?: number;
  ransacR2?: number;
  ransacAgrees?: boolean;
  earlySuggestionRows?: string;
  earlySuggestionR2?: number;
};

const CHART_WIDTH = 940;
const CHART_HEIGHT = 365;

const plotInk = {
  ground: "#ffffff",
  grid: "#DCE7EA",
  axis: "#718896",
  text: "#063247",
  reading: "#506070",
  fit: "#126985",
  fitWash: "#E3F1F4",
  startup: "#608399",
  start: "#063247",
  robust: "#4C756C",
  earlier: "#608399",
};

const PADDING = {
  top: 64,
  right: 40,
  bottom: 64,
  left: 72,
};

function isSuccessResult(
  result: LinearRegionResult | null
): result is LinearRegionSuccessResult {
  return result?.success === true;
}

function fmt(value: number | undefined | null, digits = 4): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}

function fmtSci(value: number | undefined | null): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";

  if (Math.abs(value) >= 1000 || (Math.abs(value) < 0.001 && value !== 0)) {
    return value.toExponential(3);
  }

  return value.toFixed(4);
}

function resolveActiveView(
  selectedView?: ChartViewMode,
  viewMode?: ChartViewMode
): ChartViewMode {
  return selectedView ?? viewMode ?? "all";
}

function getBackendCandidate(
  result: LinearRegionResult | null
): CandidateWindow | null {
  if (!result) return null;
  if (result.success) return result.selectedCandidate;
  return result.bestCandidate ?? null;
}

function getEarlySuggestion(
  result: LinearRegionResult | null
): EarlyLinearRegionSuggestion | undefined {
  return result?.earlyLinearRegionSuggestion;
}

function isInsideCandidate(
  index: number,
  candidate: CandidateWindow | null | undefined
): boolean {
  if (!candidate) return false;
  return index >= candidate.startIndex && index <= candidate.endIndex;
}

function getStartupCutoff(result: LinearRegionResult | null): number {
  if (!result) return 0;

  const detectedStartIndex = result.startPointDetection?.selectedOriginalIndex ?? result.startPointDetection?.selectedStartIndex;

  if (
    typeof detectedStartIndex === "number" &&
    Number.isFinite(detectedStartIndex)
  ) {
    return Math.max(0, Math.floor(detectedStartIndex));
  }

  const startupCutoffIndex = result.meta?.startupCutoffIndex;

  if (
    typeof startupCutoffIndex === "number" &&
    Number.isFinite(startupCutoffIndex)
  ) {
    return Math.max(0, Math.floor(startupCutoffIndex));
  }

  return 0;
}

function buildPoints(
  rows: FilterInputPoint[],
  result: LinearRegionResult | null
): ChartPoint[] {
  const candidate = getBackendCandidate(result);
  const earlyCandidate = getEarlySuggestion(result)?.candidate;
  const startupCutoff = getStartupCutoff(result);
  const fittedIndexes = result?.success ? new Set(result.fittedLine.map((point) => point.originalIndex)) : null;

  return rows
    .map((row, index): ChartPoint | null => {
      if (
        !Number.isFinite(row.volume) ||
        !Number.isFinite(row.tOverV) ||
        row.volume < 0 ||
        row.tOverV < 0
      ) {
        return null;
      }

      if (fittedIndexes ? fittedIndexes.has(index) : isInsideCandidate(index, candidate)) {
        return {
          index,
          volume: row.volume,
          tOverV: row.tOverV,
          status: "candidate",
        };
      }

      if (index === startupCutoff && startupCutoff > 0) {
        return {
          index,
          volume: row.volume,
          tOverV: row.tOverV,
          status: "start",
        };
      }

      if (index < startupCutoff) {
        return {
          index,
          volume: row.volume,
          tOverV: row.tOverV,
          status: "startup",
        };
      }

      if (isInsideCandidate(index, earlyCandidate)) {
        return {
          index,
          volume: row.volume,
          tOverV: row.tOverV,
          status: "early",
        };
      }

      return {
        index,
        volume: row.volume,
        tOverV: row.tOverV,
        status: "raw",
      };
    })
    .filter((point): point is ChartPoint => point !== null);
}

function getRegressionForResult(
  result: LinearRegionResult | null,
  candidate: CandidateWindow
): RegressionResult {
  if (isSuccessResult(result)) {
    return {
      ...candidate.regression,
      slope: result.slope,
      intercept: result.intercept,
      r2: result.r2,
    };
  }

  return candidate.regression;
}

function getScale(
  points: ChartPoint[],
  result?: LinearRegionResult | null
): Scale {
  const xs = points.map((point) => point.volume).filter(Number.isFinite);
  const ys = points.map((point) => point.tOverV).filter(Number.isFinite);

  const xMaxRaw = xs.length > 0 ? Math.max(...xs) : 1;
  const candidate = getBackendCandidate(result ?? null);
  const earlySuggestion = getEarlySuggestion(result ?? null);

  if (candidate) {
    const regression = getRegressionForResult(result ?? null, candidate);

    if (
      Number.isFinite(regression.slope) &&
      Number.isFinite(regression.intercept)
    ) {
      ys.push(Math.max(0, regression.intercept));
      ys.push(Math.max(0, regression.slope * xMaxRaw + regression.intercept));
    }
  }

  if (earlySuggestion?.candidate) {
    const regression = earlySuggestion.candidate.regression;

    if (
      Number.isFinite(regression.slope) &&
      Number.isFinite(regression.intercept)
    ) {
      ys.push(Math.max(0, regression.intercept));
      ys.push(Math.max(0, regression.slope * xMaxRaw + regression.intercept));
    }
  }

  if (result?.ransac?.success) {
    const slope = result.ransac.slope;
    const intercept = result.ransac.intercept;

    if (
      typeof slope === "number" &&
      typeof intercept === "number" &&
      Number.isFinite(slope) &&
      Number.isFinite(intercept)
    ) {
      ys.push(Math.max(0, intercept));
      ys.push(Math.max(0, slope * xMaxRaw + intercept));
    }
  }

  const yMaxRaw = ys.length > 0 ? Math.max(...ys) : 1;

  const xRange = Math.max(xMaxRaw, 1e-9);
  const yRange = Math.max(yMaxRaw, 1e-9);

  return {
    xMin: 0,
    xMax: xMaxRaw + xRange * 0.05,
    yMin: 0,
    yMax: yMaxRaw + yRange * 0.12,
  };
}

function toSvgX(value: number, scale: Scale): number {
  const width = CHART_WIDTH - PADDING.left - PADDING.right;

  return (
    PADDING.left +
    ((value - scale.xMin) / Math.max(1e-9, scale.xMax - scale.xMin)) * width
  );
}

function toSvgY(value: number, scale: Scale): number {
  const height = CHART_HEIGHT - PADDING.top - PADDING.bottom;

  return (
    PADDING.top +
    (1 - (value - scale.yMin) / Math.max(1e-9, scale.yMax - scale.yMin)) *
      height
  );
}

function getTicks(min: number, max: number, count = 6): number[] {
  const target = (max - min) / Math.max(1, count - 1);
  if (!Number.isFinite(target) || target <= 0) return [];

  const magnitude = 10 ** Math.floor(Math.log10(target));
  const ratio = target / magnitude;
  const step = [1, 2, 2.5, 5, 10].reduce((closest, candidate) =>
    Math.abs(candidate - ratio) < Math.abs(closest - ratio) ? candidate : closest
  ) * magnitude;
  const first = Math.ceil(min / step);
  const last = Math.floor(max / step);
  return Array.from({ length: last - first + 1 }, (_, index) =>
    Number(((first + index) * step).toPrecision(8))
  );
}

function formatTick(tick: number): string {
  return tick !== 0 && (Math.abs(tick) < 0.01 || Math.abs(tick) >= 1e5)
    ? tick.toExponential(1)
    : String(Number(tick.toPrecision(5)));
}

function clampLineToPositiveQuadrant(params: {
  slope: number;
  intercept: number;
  scale: Scale;
}): PositiveLineSegment | null {
  const { slope, intercept, scale } = params;

  if (!Number.isFinite(slope) || !Number.isFinite(intercept)) return null;

  let x1 = Math.max(0, scale.xMin);
  let x2 = Math.max(x1, scale.xMax);

  if (x2 <= x1) return null;

  const yAtX1 = slope * x1 + intercept;
  const yAtX2 = slope * x2 + intercept;

  if (yAtX1 < 0 && yAtX2 < 0) return null;

  if (slope !== 0) {
    const xCross = -intercept / slope;

    if (Number.isFinite(xCross)) {
      if (yAtX1 < 0 && yAtX2 >= 0) {
        x1 = Math.max(x1, xCross);
      }

      if (yAtX1 >= 0 && yAtX2 < 0) {
        x2 = Math.min(x2, xCross);
      }
    }
  }

  if (x2 <= x1) return null;

  const y1 = slope * x1 + intercept;
  const y2 = slope * x2 + intercept;

  if (y1 < 0 || y2 < 0) return null;

  return { x1, y1, x2, y2 };
}

function buildLineFromRegression(params: {
  label: string;
  candidate: CandidateWindow;
  regression: RegressionResult;
  scale: Scale;
}): FittedLine | null {
  const { candidate, regression, scale } = params;

  if (
    !Number.isFinite(regression.slope) ||
    !Number.isFinite(regression.intercept) ||
    !Number.isFinite(regression.r2)
  ) {
    return null;
  }

  const segment = clampLineToPositiveQuadrant({
    slope: regression.slope,
    intercept: regression.intercept,
    scale,
  });

  if (!segment) return null;

  return {
    label: params.label,
    slope: regression.slope,
    intercept: regression.intercept,
    r2: regression.r2,
    startIndex: candidate.startIndex,
    endIndex: candidate.endIndex,
    p1: { x: toSvgX(segment.x1, scale), y: toSvgY(segment.y1, scale) },
    p2: { x: toSvgX(segment.x2, scale), y: toSvgY(segment.y2, scale) },
  };
}

function lineYAt({ p1, p2 }: FittedLine, x: number): number {
  return p1.y + ((x - p1.x) / (p2.x - p1.x)) * (p2.y - p1.y);
}

function buildFittedLine(
  result: LinearRegionResult | null,
  points: ChartPoint[],
  scale: Scale
): FittedLine | null {
  const candidate = getBackendCandidate(result);
  if (!candidate) return null;

  const candidatePoints = points.filter((point) =>
    isInsideCandidate(point.index, candidate)
  );

  if (candidatePoints.length < 2) return null;

  return buildLineFromRegression({
    label: isSuccessResult(result) ? "Selected region" : "Best candidate",
    candidate,
    regression: getRegressionForResult(result, candidate),
    scale,
  });
}

function buildEarlySuggestionLine(
  result: LinearRegionResult | null,
  points: ChartPoint[],
  scale: Scale
): FittedLine | null {
  const candidate = getEarlySuggestion(result)?.candidate;
  if (!candidate) return null;

  const earlyPoints = points.filter((point) =>
    isInsideCandidate(point.index, candidate)
  );

  if (earlyPoints.length < 2) return null;

  return buildLineFromRegression({
    label: "Early suggestion",
    candidate,
    regression: candidate.regression,
    scale,
  });
}

function buildRansacLine(
  result: LinearRegionResult | null,
  scale: Scale
): SimpleLine | null {
  if (!result?.ransac?.success) return null;

  const slope = result.ransac.slope;
  const intercept = result.ransac.intercept;

  if (
    typeof slope !== "number" ||
    typeof intercept !== "number" ||
    !Number.isFinite(slope) ||
    !Number.isFinite(intercept)
  ) {
    return null;
  }

  const segment = clampLineToPositiveQuadrant({ slope, intercept, scale });
  if (!segment) return null;

  return {
    p1: { x: toSvgX(segment.x1, scale), y: toSvgY(segment.y1, scale) },
    p2: { x: toSvgX(segment.x2, scale), y: toSvgY(segment.y2, scale) },
  };
}

function getPointFill(status: ChartPointStatus): string {
  switch (status) {
    case "start": return plotInk.start;
    case "candidate": return plotInk.fit;
    case "early": return plotInk.earlier;
    case "startup": return plotInk.startup;
    default: return plotInk.reading;
  }
}

function getPointRadius(status: ChartPointStatus): number {
  switch (status) {
    case "start":
      return 6;
    case "candidate":
      return 5;
    case "early":
      return 4.5;
    case "startup":
      return 3.5;
    case "raw":
    default:
      return 3.5;
  }
}

function getWarningText(warning: DetectionWarning | string | unknown): string {
  if (typeof warning === "string") return warning;

  if (warning && typeof warning === "object") {
    const record = warning as Record<string, unknown>;

    if (typeof record.message === "string") return record.message;
    if (typeof record.reason === "string") return record.reason;
    if (typeof record.code === "string") return record.code;

    try {
      return JSON.stringify(record);
    } catch {
      return "Warning";
    }
  }

  return "Warning";
}

export function getBackendWarnings(result: LinearRegionResult | null): string[] {
  return (result?.warnings ?? []).map(getWarningText);
}

function extractMetrics(
  result: LinearRegionResult | null
): FiltrationMetrics | null {
  const candidate = getBackendCandidate(result);
  if (!candidate) return null;

  const isSuccess = isSuccessResult(result);
  const regression = getRegressionForResult(result, candidate);
  const earlySuggestion = getEarlySuggestion(result);

  const regionSize = isSuccess
    ? result.pointsUsed
    : candidate.endIndex - candidate.startIndex + 1;

  let bootstrapSlopeCI: string | undefined;
  let bootstrapInterceptCI: string | undefined;

  if (isSuccess && result.bootstrap) {
    bootstrapSlopeCI = `[${fmtSci(result.bootstrap.slope.low)}, ${fmtSci(
      result.bootstrap.slope.high
    )}]`;

    bootstrapInterceptCI = `[${fmtSci(
      result.bootstrap.intercept.low
    )}, ${fmtSci(result.bootstrap.intercept.high)}]`;
  }

  let ransacSlope: number | undefined;
  let ransacR2: number | undefined;
  let ransacAgrees: boolean | undefined;

  if (result?.ransac?.success) {
    ransacSlope = result.ransac.slope;
    ransacR2 = result.ransac.r2;
    ransacAgrees = result.ransac.agreesWithSelectedRegion;
  }

  return {
    slope: regression.slope,
    intercept: regression.intercept,
    r2: regression.r2,
    reliabilityScore: isSuccess ? result.reliabilityScore : undefined,
    regionStart: candidate.startIndex,
    regionEnd: candidate.endIndex,
    regionSize,
    dataQualityGrade: result?.dataQuality?.grade,
    dataQualityScore: result?.dataQuality?.score,
    industrialStatus: result?.industrialDecision?.status,
    industrialConfidence: result?.industrialDecision?.confidence,
    automaticUseAllowed: result?.industrialDecision?.automaticUseAllowed,
    bootstrapSlopeCI,
    bootstrapInterceptCI,
    ransacSlope,
    ransacR2,
    ransacAgrees,
    earlySuggestionRows: earlySuggestion
      ? `${earlySuggestion.candidate.startIndex} – ${earlySuggestion.candidate.endIndex}`
      : undefined,
    earlySuggestionR2: earlySuggestion?.candidate.regression.r2,
  };
}

function shouldShowPoints(activeView: ChartViewMode): boolean {
  return (
    activeView === "all" ||
    activeView === "raw" ||
    activeView === "selected-region" ||
    activeView === "start-point" ||
    activeView === "fitted-line" ||
    activeView === "ransac"
  );
}

function shouldShowRegressionLine(activeView: ChartViewMode): boolean {
  return (
    activeView === "all" ||
    activeView === "selected-region" ||
    activeView === "fitted-line"
  );
}

function shouldShowEarlySuggestion(activeView: ChartViewMode): boolean {
  return (
    activeView === "all" ||
    activeView === "selected-region" ||
    activeView === "fitted-line"
  );
}

function shouldShowRansacLine(activeView: ChartViewMode): boolean {
  return activeView === "all" || activeView === "ransac";
}

function shouldShowStartup(activeView: ChartViewMode): boolean {
  return activeView === "all" || activeView === "start-point";
}

function shouldShowCandidateBand(activeView: ChartViewMode): boolean {
  return (
    activeView === "all" ||
    activeView === "selected-region" ||
    activeView === "fitted-line" ||
    activeView === "ransac"
  );
}

const styles: Record<string, CSSProperties> = {
  wrapper: {
    position: "relative",
    width: "100%",
    fontFamily: "system-ui, sans-serif",
  },

  overlay: {
    position: "absolute",
    inset: 0,
    zIndex: 10,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.76)",
  },

  overlayPill: {
    backgroundColor: "#126985",
    color: "#ffffff",
    padding: "14px 28px",
    fontSize: "15px",
    fontWeight: 650,
    letterSpacing: "0.3px",
  },

  empty: {
    minHeight: "460px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px dashed #cbd5e1",
    backgroundColor: "#FBF5EC",
    padding: "32px",
    textAlign: "center",
  },

  svg: {
    width: "100%",
    height: "auto",
    display: "block",
  },

  legend: {
    margin: "8px 0 0",
    display: "flex",
    flexWrap: "wrap",
    gap: "12px",
    fontSize: "12px",
    fontWeight: 500,
    color: "#506070",
  },

  legendItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: "7px",
  },

  metricsGrid: {
    marginTop: "0",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(224px, 100%), 1fr))",
    gap: "12px",
  },

  card: {
    backgroundColor: "#ffffff",
    border: "1px solid #D7E3E7",
    padding: "18px 20px",
  },

  cardTitle: {
    margin: "0 0 14px",
    fontSize: "11px",
    fontWeight: 650,
    color: "#126985",
    borderBottom: "2px solid #E3F1F4",
    paddingBottom: "8px",
  },

  metricRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: "8px",
    gap: "8px",
  },

  metricLabel: {
    fontSize: "12px",
    color: "#666",
    fontWeight: 600,
    flexShrink: 0,
    maxWidth: "55%",
  },

  metricValue: {
    fontSize: "13px",
    fontWeight: 800,
    color: "#063247",
    textAlign: "right",
    fontVariantNumeric: "tabular-nums",
    wordBreak: "break-all",
  },


};

export default function FilterMainChart({
  rows,
  result,
  selectedView,
  viewMode,
  fileName,
  isAnalyzing = false,
  preview = false,
  showLegend = true,
}: FilterMainChartProps) {
  const activeView = resolveActiveView(selectedView, viewMode);

  const points = buildPoints(rows, result);
  const successResult = isSuccessResult(result) ? result : null;

  if (points.length === 0) {
    return (
      <div style={styles.empty}>
        <p style={{ margin: 0, color: "#506070", fontSize: "15px" }}>
          No chart data — upload a file to begin.
        </p>
      </div>
    );
  }

  const scale = getScale(points, result);
  const fittedLine = buildFittedLine(result, points, scale);
  const earlySuggestionLine = buildEarlySuggestionLine(result, points, scale);
  const ransacLine = buildRansacLine(result, scale);

  const xTicks = getTicks(scale.xMin, scale.xMax, preview ? 5 : 7);
  const yTicks = getTicks(scale.yMin, scale.yMax, preview ? 5 : 6);

  const isSuccess = successResult !== null;
  const metrics = extractMetrics(result);

  const candidatePoints = points.filter((point) => point.status === "candidate");
  const earlyPoints = points.filter((point) => point.status === "early");
  const startupPoints = points.filter((point) => point.status === "startup");

  const bandXStart =
    candidatePoints.length > 0
      ? toSvgX(Math.min(...candidatePoints.map((point) => point.volume)), scale)
      : null;

  const bandXEnd =
    candidatePoints.length > 0
      ? toSvgX(Math.max(...candidatePoints.map((point) => point.volume)), scale)
      : null;

  const fitRange = fittedLine && bandXStart !== null && bandXEnd !== null
    ? {
        start: Math.max(fittedLine.p1.x, bandXStart),
        end: Math.min(fittedLine.p2.x, bandXEnd),
      }
    : null;

  const earlyBandXStart =
    earlyPoints.length > 0
      ? toSvgX(Math.min(...earlyPoints.map((point) => point.volume)), scale)
      : null;

  const earlyBandXEnd =
    earlyPoints.length > 0
      ? toSvgX(Math.max(...earlyPoints.map((point) => point.volume)), scale)
      : null;

  const startupBandEnd =
    startupPoints.length > 0
      ? toSvgX(Math.max(...startupPoints.map((point) => point.volume)), scale)
      : null;

  const lineColor = isSuccess ? plotInk.fit : plotInk.startup;

  const showPoints = shouldShowPoints(activeView);
  const showLine = shouldShowRegressionLine(activeView);
  const showEarlySuggestion = shouldShowEarlySuggestion(activeView);
  const showRansac = shouldShowRansacLine(activeView);
  const showStartup = preview || shouldShowStartup(activeView);
  const showCandidateBand = shouldShowCandidateBand(activeView);

  const chartLeft = PADDING.left;
  const chartTop = PADDING.top;
  const chartRight = CHART_WIDTH - PADDING.right;
  const chartBottom = CHART_HEIGHT - PADDING.bottom;

  return (
    <div style={styles.wrapper}>
      {isAnalyzing ? (
        <div style={styles.overlay}>
          <div style={styles.overlayPill}>Fitting the curve…</div>
        </div>
      ) : null}

      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        style={styles.svg}
        role="img"
        className="fit-svg"
        aria-label={`t/V vs Volume filtration chart${
          fileName ? ` — ${fileName}` : ""
        }`}
      >
        <title>Filtration curve and fitted interval</title>
        <rect
          x={0}
          y={0}
          width={CHART_WIDTH}
          height={CHART_HEIGHT}
          fill={plotInk.ground}
        />

        <rect
          x={chartLeft}
          y={chartTop}
          width={chartRight - chartLeft}
          height={chartBottom - chartTop}
          fill={plotInk.ground}
          stroke={plotInk.grid}
          strokeWidth="1"
        />

        {xTicks.map((tick) => (
          <line
            key={`x-grid-${tick}`}
            x1={toSvgX(tick, scale)}
            x2={toSvgX(tick, scale)}
            y1={chartTop}
            y2={chartBottom}
            stroke={plotInk.grid}
            strokeWidth="1"
          />
        ))}

        {yTicks.map((tick) => (
          <line
            key={`y-grid-${tick}`}
            x1={chartLeft}
            x2={chartRight}
            y1={toSvgY(tick, scale)}
            y2={toSvgY(tick, scale)}
            stroke={plotInk.grid}
            strokeWidth="1"
          />
        ))}

        {showStartup && startupBandEnd !== null ? (
          <rect
            x={chartLeft}
            y={chartTop}
            width={Math.max(0, startupBandEnd - chartLeft)}
            height={chartBottom - chartTop}
            fill={plotInk.startup}
            opacity="0.10"
          />
        ) : null}

        {showCandidateBand &&
        earlyBandXStart !== null &&
        earlyBandXEnd !== null ? (
          <rect
            x={Math.min(earlyBandXStart, earlyBandXEnd)}
            y={chartTop}
            width={Math.abs(earlyBandXEnd - earlyBandXStart)}
            height={chartBottom - chartTop}
            fill={plotInk.earlier}
            opacity="0.10"
          />
        ) : null}

        {showCandidateBand && bandXStart !== null && bandXEnd !== null ? (
          <rect
            x={Math.min(bandXStart, bandXEnd)}
            y={chartTop}
            width={Math.abs(bandXEnd - bandXStart)}
            height={chartBottom - chartTop}
            fill={plotInk.fitWash}
            opacity="0.76"
          />
        ) : null}

        <line
          x1={chartLeft}
          y1={chartBottom}
          x2={chartRight}
          y2={chartBottom}
          stroke={plotInk.axis}
          strokeWidth="1"
        />

        <line
          x1={chartLeft}
          y1={chartTop}
          x2={chartLeft}
          y2={chartBottom}
          stroke={plotInk.axis}
          strokeWidth="1"
        />

        {xTicks.map((tick) => (
          <text
            key={`x-tick-${tick}`}
            x={toSvgX(tick, scale)}
            y={chartBottom + 22}
            textAnchor="middle"
            fill={plotInk.text}
            fontSize="12"
            fontWeight="500"
          >
            {formatTick(tick)}
          </text>
        ))}

        {yTicks.map((tick) => (
          <text
            key={`y-tick-${tick}`}
            x={chartLeft - 10}
            y={toSvgY(tick, scale) + 4}
            textAnchor="end"
            fill={plotInk.text}
            fontSize="12"
            fontWeight="500"
          >
            {formatTick(tick)}
          </text>
        ))}

        <text
          x={(chartLeft + chartRight) / 2}
          y={CHART_HEIGHT - 8}
          textAnchor="middle"
          fill={plotInk.text}
          fontSize="13"
          fontWeight="500"
        >
          Volume V (mL)
        </text>

        <text
          x={16}
          y={(chartTop + chartBottom) / 2}
          textAnchor="middle"
          transform={`rotate(-90 16 ${(chartTop + chartBottom) / 2})`}
          fill={plotInk.text}
          fontSize="13"
          fontWeight="500"
        >
          t/V (s/mL)
        </text>

        {showCandidateBand && isSuccess && bandXStart !== null && bandXEnd !== null && (
          <g fill="none" stroke={plotInk.fit} strokeWidth="1.5">
            <path d={`M${bandXStart},${chartTop - 8} v-8 H${bandXEnd} v8`} />
            <text
              className="fit-interval-label"
              x={(bandXStart + bandXEnd) / 2}
              y={chartTop - 27}
              textAnchor="middle"
              fill={plotInk.fit}
              stroke="none"
              fontSize="13"
              fontWeight="500"
            >
              Fitted interval · {successResult.pointsUsed} readings
            </text>
          </g>
        )}

        {showRansac && ransacLine ? (
          <line
            x1={ransacLine.p1.x}
            y1={ransacLine.p1.y}
            x2={ransacLine.p2.x}
            y2={ransacLine.p2.y}
            stroke={plotInk.robust}
            strokeWidth="2.5"
            strokeDasharray="8 6"
            strokeLinecap="round"
            opacity="0.85"
          />
        ) : null}

        {showEarlySuggestion && earlySuggestionLine ? (
          <>
            <line
              x1={earlySuggestionLine.p1.x}
              y1={earlySuggestionLine.p1.y}
              x2={earlySuggestionLine.p2.x}
              y2={earlySuggestionLine.p2.y}
              stroke={plotInk.earlier}
              strokeWidth="7"
              strokeLinecap="round"
              opacity="0.12"
            />
            <line
              x1={earlySuggestionLine.p1.x}
              y1={earlySuggestionLine.p1.y}
              x2={earlySuggestionLine.p2.x}
              y2={earlySuggestionLine.p2.y}
              stroke={plotInk.earlier}
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeDasharray="4 5"
              opacity="0.95"
            />
          </>
        ) : null}

        {showLine && fittedLine ? (
          <>
            <line
              x1={fittedLine.p1.x}
              y1={fittedLine.p1.y}
              x2={fittedLine.p2.x}
              y2={fittedLine.p2.y}
              stroke={lineColor}
              strokeWidth="1.8"
              strokeDasharray="5 5"
              opacity="0.75"
            />
            {isSuccess && fitRange && fitRange.start < fitRange.end && (
              <line
                x1={fitRange.start}
                y1={lineYAt(fittedLine, fitRange.start)}
                x2={fitRange.end}
                y2={lineYAt(fittedLine, fitRange.end)}
                stroke={lineColor}
                strokeWidth="3"
              />
            )}
          </>
        ) : null}

        {showPoints
          ? points.map((point) => (
              <circle
                key={`point-${point.index}`}
                cx={toSvgX(point.volume, scale)}
                cy={toSvgY(point.tOverV, scale)}
                r={getPointRadius(point.status)}
                fill={getPointFill(point.status)}
                stroke={plotInk.ground}
                strokeWidth="1.5"
                opacity={point.status === "startup" ? 0.6 : 1}
              >
                <title>
                  {`#${point.index} | V=${fmt(point.volume, 3)} mL | t/V=${fmt(
                    point.tOverV,
                    3
                  )} s/mL`}
                </title>
              </circle>
            ))
          : null}

        {showStartup
          ? (() => {
              const startPoint = points.find(
                (point) => point.index === getStartupCutoff(result) && getStartupCutoff(result) > 0
              );

              if (!startPoint) return null;

              const startX = toSvgX(startPoint.volume, scale);

              return (
                <g>
                  <line
                    x1={startX}
                    x2={startX}
                    y1={chartTop}
                    y2={chartBottom}
                    stroke={plotInk.axis}
                    strokeWidth="1.5"
                    strokeDasharray="6 4"
                    opacity="0.7"
                  />
                </g>
              );
            })()
          : null}

      </svg>

      {showLegend && (
        <div style={styles.legend}>
          {showPoints && <LegendDot color="#506070" label="Readings" />}
          {showStartup && startupBandEnd !== null && <LegendDot color="#608399" label="Startup" />}
          {showCandidateBand && bandXStart !== null && <LegendDot color="#126985" label={metrics ? `Selected rows ${metrics.regionStart}–${metrics.regionEnd}` : "Selected interval"} />}
          {showLine && fittedLine && (
            <LegendLine color={isSuccess ? "#126985" : "#805B7B"} dashed={!isSuccess} label={isSuccess ? "Fitted line" : "Candidate line"} />
          )}
          {showEarlySuggestion && earlySuggestionLine && <LegendLine color="#506D81" dashed label="Earlier candidate" />}
          {showRansac && ransacLine && <LegendLine color="#4C756C" dashed label="RANSAC fit" />}
          {showStartup && points.some((point) => point.index === getStartupCutoff(result) && getStartupCutoff(result) > 0) && <LegendDot color="#063247" label="Detected start" />}
        </div>
      )}
    </div>
  );
}

export function FitChecks({ result, readingCount }: { result: LinearRegionResult | null; readingCount: number }) {
  const metrics = extractMetrics(result);
  const isSuccess = isSuccessResult(result);

  if (!metrics) return <p className="workspace-muted">Checks are available once the engine finds a candidate interval.</p>;

  return (
    <div className="fit-checks">
      <div style={styles.metricsGrid}>
        <div style={styles.card}>
          <p style={styles.cardTitle}>Regression result</p>
          <MetricRow
            label="Slope (μαc / 2A²ΔP)"
            value={fmtSci(metrics.slope)}
          />
          <MetricRow
            label="Intercept (μRm / AΔP)"
            value={fmtSci(metrics.intercept)}
          />
          <MetricRow label="R²" value={fmt(metrics.r2, 6)} />
          {metrics.reliabilityScore !== undefined ? (
            <MetricRow
              label="Reliability score"
              value={`${metrics.reliabilityScore} / 100`}
            />
          ) : null}
          <MetricRow
            label="Linear region rows"
            value={`${metrics.regionStart} – ${metrics.regionEnd}`}
          />
          <MetricRow
            label="Points in region"
            value={String(metrics.regionSize)}
          />
          <MetricRow label="Total points" value={String(readingCount)} />
        </div>

        <div style={styles.card}>
          <p style={styles.cardTitle}>Alternative interval</p>
          <MetricRow
            label="Early suggestion rows"
            value={metrics.earlySuggestionRows ?? "Not found"}
          />
          <MetricRow
            label="Early suggestion R²"
            value={
              metrics.earlySuggestionR2 !== undefined
                ? fmt(metrics.earlySuggestionR2, 6)
                : "—"
            }
          />

          <p style={{ ...styles.cardTitle, marginTop: "18px" }}>
            RANSAC check
          </p>

          {metrics.ransacSlope !== undefined ? (
            <>
              <MetricRow
                label="RANSAC slope"
                value={fmtSci(metrics.ransacSlope)}
              />
              <MetricRow
                label="RANSAC R²"
                value={fmt(metrics.ransacR2, 6)}
              />
              <MetricRow
                label="Agrees with selection"
                value={
                  metrics.ransacAgrees === true
                    ? "Yes"
                    : metrics.ransacAgrees === false
                      ? "Diverges"
                      : "—"
                }
              />
            </>
          ) : (
            <MetricRow label="RANSAC" value="Not available" />
          )}
        </div>

        <div style={styles.card}>
          <p style={styles.cardTitle}>Data quality</p>
          <MetricRow
            label="Data quality grade"
            value={
              metrics.dataQualityGrade
                ? metrics.dataQualityGrade.toUpperCase()
                : "—"
            }
          />
          <MetricRow
            label="Quality score"
            value={
              metrics.dataQualityScore !== undefined
                ? `${metrics.dataQualityScore} / 100`
                : "—"
            }
          />
          <MetricRow
            label="Industrial status"
            value={
              metrics.industrialStatus
                ? metrics.industrialStatus.toUpperCase()
                : "—"
            }
          />
          <MetricRow
            label="Confidence"
            value={
              metrics.industrialConfidence !== undefined
                ? `${metrics.industrialConfidence}%`
                : "—"
            }
          />
          <MetricRow
            label="Automatic use allowed"
            value={
              metrics.automaticUseAllowed === true
                ? "Yes"
                : metrics.automaticUseAllowed === false
                  ? "Review needed"
                  : "—"
            }
          />
          <MetricRow
            label="Engine result"
            value={isSuccess ? "Fit found" : "Review needed"}
          />
        </div>
      </div>
    </div>
  );
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.metricRow}>
      <span style={styles.metricLabel}>{label}</span>
      <span style={styles.metricValue}>{value}</span>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span style={styles.legendItem}>
      <span
        style={{
          width: "10px",
          height: "10px",
          borderRadius: "50%",
          backgroundColor: color,
          display: "inline-block",
          flexShrink: 0,
        }}
      />
      {label}
    </span>
  );
}

function LegendLine({
  color,
  label,
  dashed = false,
}: {
  color: string;
  label: string;
  dashed?: boolean;
}) {
  return (
    <span style={styles.legendItem}>
      <span
        style={{
          width: "28px",
          height: "3px",
          display: "inline-block",
          flexShrink: 0,
          backgroundColor: dashed ? "transparent" : color,
          borderTop: dashed ? `2.5px dashed ${color}` : undefined,
        }}
      />
      {label}
    </span>
  );
}