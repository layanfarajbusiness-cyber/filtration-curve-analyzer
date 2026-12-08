"use client";

import { useMemo, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import type { FilterInputPoint } from "../../../lib/filter-engine/types";

export type ManualFit = { slope: number; intercept: number };

type ManualLineChartProps = {
  rows: FilterInputPoint[];
  fileName?: string;
  onFitChange: (fit: ManualFit | null) => void;
};

type ChartPoint = {
  index: number;
  volume: number;
  tOverV: number;
  mass: number;
  time: number;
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

type ManualLine = {
  start: SvgPoint;
  end: SvgPoint;
};

type ManualEquation = {
  slope: number;
  intercept: number;
  startVolume: number;
  endVolume: number;
};

type CoveredRow = {
  index: number;
  mass: number;
  time: number;
  volume: number;
  tOverV: number;
  predictedTOverV: number;
  residual: number;
};

const CHART_WIDTH = 940;
const CHART_HEIGHT = 480;

const PADDING = {
  top: 44,
  right: 40,
  bottom: 68,
  left: 80,
};

const colors = {
  text: "#063247",
  muted: "#506070",
  panel: "#F8F8F6",
  accent: "#126985",
  accentSoft: "#126985",
  line: "#D7E3E7",
  white: "#FFFFFF",
};

const styles: Record<string, CSSProperties> = {
  wrapper: {
    width: "100%",
    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
  },

  chartCard: {
    backgroundColor: colors.white,
    padding: "0",
  },

  svg: {
    width: "100%",
    height: "auto",
    display: "block",
    backgroundColor: colors.white,
    cursor: "crosshair",
    touchAction: "none",
  },

  helper: {
    margin: "18px auto 0",
    maxWidth: "720px",
    color: colors.muted,
    fontSize: "14px",
    lineHeight: 1.6,
    fontWeight: 700,
    textAlign: "center",
  },

  empty: {
    minHeight: "420px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.panel,
    padding: "32px",
    textAlign: "center",
  },

  toolbar: {
    marginTop: "24px",
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gap: "18px",
    alignItems: "stretch",
  },

  equationBox: {
    backgroundColor: colors.white,
    border: `1px solid ${colors.line}`,
    padding: "20px 22px",
  },

  equationLabel: {
    margin: 0,
    color: colors.accent,
    fontSize: "12px",
    fontWeight: 900,
    letterSpacing: "0.18em",
  },

  equationText: {
    margin: "12px 0 0",
    color: colors.text,
    fontSize: "18px",
    lineHeight: 1.35,
    fontWeight: 900,
    fontFamily:
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },

  actionGroup: {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
  },

  tableSection: {
    marginTop: "28px",
    backgroundColor: colors.panel,
    padding: "28px",
  },

  tableHeader: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: "16px",
    alignItems: "flex-start",
    marginBottom: "22px",
  },

  tableTitle: {
    margin: 0,
    color: colors.text,
    fontSize: "26px",
    lineHeight: 1.1,
    fontWeight: 900,
    letterSpacing: "-0.03em",
  },

  tableSubtitle: {
    margin: "10px 0 0",
    maxWidth: "720px",
    color: colors.muted,
    fontSize: "14px",
    lineHeight: 1.55,
    fontWeight: 700,
  },

  countBadge: {
    borderRadius: "999px",
    backgroundColor: "#E3F1F4",
    color: colors.accent,
    padding: "10px 16px",
    fontSize: "13px",
    fontWeight: 900,
    whiteSpace: "nowrap",
  },

  tableWrap: {
    width: "100%",
    maxWidth: "100%",
    overflowX: "auto",
    backgroundColor: colors.white,
  },

  table: {
    width: "100%",
    minWidth: "980px",
    borderCollapse: "collapse",
    fontSize: "13px",
  },

  th: {
    padding: "14px 16px",
    backgroundColor: colors.accent,
    color: colors.white,
    borderBottom: "1px solid rgba(255,255,255,0.2)",
    textAlign: "left",
    fontWeight: 900,
    whiteSpace: "nowrap",
  },

  td: {
    padding: "14px 16px",
    borderBottom: "1px solid #D7E3E7",
    color: colors.text,
    fontWeight: 750,
    whiteSpace: "nowrap",
    fontVariantNumeric: "tabular-nums",
  },

  noRows: {
    backgroundColor: colors.white,
    padding: "34px 22px",
    color: colors.muted,
    fontSize: "15px",
    fontWeight: 800,
    textAlign: "center",
  },
};

function fmt(value: number | undefined | null, digits = 4): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";

  if (Math.abs(value) >= 10000 || (Math.abs(value) < 0.001 && value !== 0)) {
    return value.toExponential(4);
  }

  return Number(value.toFixed(digits)).toString();
}

function buildPoints(rows: FilterInputPoint[]): ChartPoint[] {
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

      return {
        index,
        mass: row.mass,
        time: row.time,
        volume: row.volume,
        tOverV: row.tOverV,
      };
    })
    .filter((point): point is ChartPoint => point !== null);
}

function getScale(points: ChartPoint[]): Scale {
  const xs = points.map((point) => point.volume);
  const ys = points.map((point) => point.tOverV);

  const xMaxRaw = xs.length > 0 ? Math.max(...xs) : 1;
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

function fromSvgX(svgX: number, scale: Scale): number {
  const width = CHART_WIDTH - PADDING.left - PADDING.right;

  return (
    scale.xMin +
    ((svgX - PADDING.left) / Math.max(1e-9, width)) *
      (scale.xMax - scale.xMin)
  );
}

function fromSvgY(svgY: number, scale: Scale): number {
  const height = CHART_HEIGHT - PADDING.top - PADDING.bottom;

  return (
    scale.yMin +
    (1 - (svgY - PADDING.top) / Math.max(1e-9, height)) *
      (scale.yMax - scale.yMin)
  );
}

function getTicks(min: number, max: number, count = 6): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [];

  return Array.from({ length: count }, (_, index) => {
    return min + ((max - min) / Math.max(1, count - 1)) * index;
  });
}

function clampToChart(point: SvgPoint): SvgPoint {
  const chartLeft = PADDING.left;
  const chartTop = PADDING.top;
  const chartRight = CHART_WIDTH - PADDING.right;
  const chartBottom = CHART_HEIGHT - PADDING.bottom;

  return {
    x: Math.max(chartLeft, Math.min(chartRight, point.x)),
    y: Math.max(chartTop, Math.min(chartBottom, point.y)),
  };
}

function getSvgPointFromPointer(event: PointerEvent<SVGSVGElement>): SvgPoint {
  const svg = event.currentTarget;
  const rect = svg.getBoundingClientRect();

  const x = ((event.clientX - rect.left) / rect.width) * CHART_WIDTH;
  const y = ((event.clientY - rect.top) / rect.height) * CHART_HEIGHT;

  return clampToChart({ x, y });
}

function calculateManualEquation(
  line: ManualLine | null,
  scale: Scale
): ManualEquation | null {
  if (!line) return null;

  const x1 = fromSvgX(line.start.x, scale);
  const y1 = fromSvgY(line.start.y, scale);
  const x2 = fromSvgX(line.end.x, scale);
  const y2 = fromSvgY(line.end.y, scale);

  const dx = x2 - x1;

  if (!Number.isFinite(dx) || Math.abs(dx) < 1e-9) return null;

  const slope = (y2 - y1) / dx;
  const intercept = y1 - slope * x1;

  if (!Number.isFinite(slope) || !Number.isFinite(intercept)) return null;

  return {
    slope,
    intercept,
    startVolume: Math.min(x1, x2),
    endVolume: Math.max(x1, x2),
  };
}

function getCoveredRows(
  points: ChartPoint[],
  equation: ManualEquation | null
): CoveredRow[] {
  if (!equation) return [];

  return points
    .filter(
      (point) =>
        point.volume >= equation.startVolume &&
        point.volume <= equation.endVolume
    )
    .map((point) => {
      const predictedTOverV =
        equation.slope * point.volume + equation.intercept;

      return {
        index: point.index,
        mass: point.mass,
        time: point.time,
        volume: point.volume,
        tOverV: point.tOverV,
        predictedTOverV,
        residual: point.tOverV - predictedTOverV,
      };
    });
}

export default function ManualLineChart({
  rows,
  fileName,
  onFitChange,
}: ManualLineChartProps) {
  const points = useMemo(() => buildPoints(rows), [rows]);
  const scale = useMemo(() => getScale(points), [points]);

  const [manualLine, setManualLine] = useState<ManualLine | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  const xTicks = getTicks(scale.xMin, scale.xMax, 7);
  const yTicks = getTicks(scale.yMin, scale.yMax, 6);

  const chartLeft = PADDING.left;
  const chartTop = PADDING.top;
  const chartRight = CHART_WIDTH - PADDING.right;
  const chartBottom = CHART_HEIGHT - PADDING.bottom;

  const manualEquation = calculateManualEquation(manualLine, scale);
  const coveredRows = getCoveredRows(points, manualEquation);

  if (points.length === 0) {
    return (
      <div style={styles.empty}>
        <p style={{ margin: 0, color: "#506070", fontSize: "15px" }}>
          No manual chart data available.
        </p>
      </div>
    );
  }

  function handlePointerDown(event: PointerEvent<SVGSVGElement>) {
    const point = getSvgPointFromPointer(event);

    event.currentTarget.setPointerCapture(event.pointerId);

    onFitChange(null);
    setManualLine({ start: point, end: point });
    setIsDrawing(true);
  }

  function handlePointerMove(event: PointerEvent<SVGSVGElement>) {
    if (!isDrawing) return;

    const point = getSvgPointFromPointer(event);

    setManualLine((previous) => {
      if (!previous) return previous;
      return { ...previous, end: point };
    });
  }

  function handlePointerUp(event: PointerEvent<SVGSVGElement>) {
    if (!isDrawing || !manualLine) return;

    const completedLine = {
      start: manualLine.start,
      end: getSvgPointFromPointer(event),
    };
    setManualLine(completedLine);
    setIsDrawing(false);
    onFitChange(calculateManualEquation(completedLine, scale));
  }

  function clearManualLine() {
    setManualLine(null);
    setIsDrawing(false);
    onFitChange(null);
  }

  return (
    <div style={styles.wrapper}>
      <div style={styles.chartCard}>
        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          style={styles.svg}
          role="img"
          aria-label={`Manual t/V vs Volume chart${
            fileName ? ` — ${fileName}` : ""
          }`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={clearManualLine}
          onDoubleClick={clearManualLine}
        >
          <rect
            x={0}
            y={0}
            width={CHART_WIDTH}
            height={CHART_HEIGHT}
            rx="0"
            fill="#FFFFFF"
          />

          <rect
            x={chartLeft}
            y={chartTop}
            width={chartRight - chartLeft}
            height={chartBottom - chartTop}
            fill="#FBF5EC"
            stroke="#D7E3E7"
            strokeWidth="1"
          />

          {xTicks.map((tick) => (
            <line
              key={`x-grid-${tick}`}
              x1={toSvgX(tick, scale)}
              x2={toSvgX(tick, scale)}
              y1={chartTop}
              y2={chartBottom}
              stroke="#DCE7EA"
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
              stroke="#DCE7EA"
              strokeWidth="1"
            />
          ))}

          <line
            x1={chartLeft}
            y1={chartBottom}
            x2={chartRight}
            y2={chartBottom}
            stroke={colors.text}
            strokeWidth="2"
          />

          <line
            x1={chartLeft}
            y1={chartTop}
            x2={chartLeft}
            y2={chartBottom}
            stroke={colors.text}
            strokeWidth="2"
          />

          {xTicks.map((tick) => (
            <text
              key={`x-tick-${tick}`}
              x={toSvgX(tick, scale)}
              y={chartBottom + 22}
              textAnchor="middle"
              fill="#506070"
              fontSize="11"
              fontWeight="600"
            >
              {Math.abs(tick) < 0.01 ? tick.toExponential(1) : tick.toFixed(2)}
            </text>
          ))}

          {yTicks.map((tick) => (
            <text
              key={`y-tick-${tick}`}
              x={chartLeft - 10}
              y={toSvgY(tick, scale) + 4}
              textAnchor="end"
              fill="#506070"
              fontSize="11"
              fontWeight="600"
            >
              {Math.abs(tick) < 0.01 ? tick.toExponential(1) : tick.toFixed(3)}
            </text>
          ))}

          <text
            x={(chartLeft + chartRight) / 2}
            y={CHART_HEIGHT - 12}
            textAnchor="middle"
            fill={colors.text}
            fontSize="13"
            fontWeight="800"
          >
            Volume V (mL)
          </text>

          <text
            x={16}
            y={(chartTop + chartBottom) / 2}
            textAnchor="middle"
            transform={`rotate(-90 16 ${(chartTop + chartBottom) / 2})`}
            fill={colors.text}
            fontSize="13"
            fontWeight="800"
          >
            t/V (s/mL)
          </text>

          {points.map((point) => (
            <circle
              key={`manual-point-${point.index}`}
              cx={toSvgX(point.volume, scale)}
              cy={toSvgY(point.tOverV, scale)}
              r="4.3"
              fill={colors.accent}
              stroke="#FFFFFF"
              strokeWidth="1.5"
            >
              <title>
                {`#${point.index} | V=${fmt(point.volume, 3)} mL | t/V=${fmt(
                  point.tOverV,
                  4
                )} s/mL`}
              </title>
            </circle>
          ))}

          {manualLine ? (
            <>
              <line
                x1={manualLine.start.x}
                y1={manualLine.start.y}
                x2={manualLine.end.x}
                y2={manualLine.end.y}
                stroke="#063247"
                strokeWidth="8"
                strokeLinecap="round"
                opacity="0.14"
              />

              <line
                x1={manualLine.start.x}
                y1={manualLine.start.y}
                x2={manualLine.end.x}
                y2={manualLine.end.y}
                stroke="#063247"
                strokeWidth="3"
                strokeLinecap="round"
              />

              <circle
                cx={manualLine.start.x}
                cy={manualLine.start.y}
                r="6"
                fill="#063247"
                stroke="#FFFFFF"
                strokeWidth="2"
              />

              <circle
                cx={manualLine.end.x}
                cy={manualLine.end.y}
                r="6"
                fill="#063247"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </>
          ) : null}

          {manualEquation ? (
            <g>
              <rect
                x={chartRight - 318}
                y={chartTop + 10}
                width="308"
                height="104"
                rx="8"
                fill="#FFFBF6f2"
                stroke="#D7E3E7"
                strokeWidth="1"
              />

              <text
                x={chartRight - 304}
                y={chartTop + 34}
                fill={colors.text}
                fontSize="13"
                fontWeight="900"
              >
                Manual line only
              </text>

              <text
                x={chartRight - 304}
                y={chartTop + 56}
                fill={colors.accent}
                fontSize="12"
                fontWeight="800"
              >
                {`t/V = ${fmt(manualEquation.slope, 6)} · V + ${fmt(
                  manualEquation.intercept,
                  6
                )}`}
              </text>

              <text
                x={chartRight - 304}
                y={chartTop + 76}
                fill="#506070"
                fontSize="12"
              >
                {`Covered rows: ${coveredRows.length}`}
              </text>

              <text
                x={chartRight - 304}
                y={chartTop + 96}
                fill="#506070"
                fontSize="12"
              >
                Double-click chart to clear
              </text>
            </g>
          ) : null}
        </svg>

        <p style={styles.helper}>
          Manual mode is independent from automatic detection. Drag directly on
          the chart to draw one manual line.
        </p>

        <div style={styles.toolbar}>
          <div style={styles.equationBox}>
            <p style={styles.equationLabel}>Manual equation</p>

            <p style={styles.equationText}>
              {manualEquation
                ? `t/V = ${fmt(manualEquation.slope, 6)} · V + ${fmt(
                    manualEquation.intercept,
                    6
                  )}`
                : "Draw a line on the chart to create the manual equation."}
            </p>
          </div>

          <div style={styles.actionGroup}>
            <button
              type="button"
              onClick={clearManualLine}
              disabled={!manualLine}
              className="workspace-button"
            >
              Clear line
            </button>
          </div>
        </div>
      </div>

      <section style={styles.tableSection}>
        <div style={styles.tableHeader}>
          <div>
            <h3 style={styles.tableTitle}>Manual line covered data</h3>

            <p style={styles.tableSubtitle}>
              Uploaded rows whose volume values fall between the start and end
              of the manual line.
            </p>
          </div>

          <span style={styles.countBadge}>{coveredRows.length} row(s)</span>
        </div>

        {coveredRows.length > 0 ? (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Index</th>
                  <th style={styles.th}>Mass g</th>
                  <th style={styles.th}>Time s</th>
                  <th style={styles.th}>Volume mL</th>
                  <th style={styles.th}>Actual t/V</th>
                  <th style={styles.th}>Manual predicted t/V</th>
                  <th style={styles.th}>Residual</th>
                </tr>
              </thead>

              <tbody>
                {coveredRows.map((row) => (
                  <tr key={`covered-row-${row.index}`}>
                    <td style={styles.td}>{row.index}</td>
                    <td style={styles.td}>{fmt(row.mass, 4)}</td>
                    <td style={styles.td}>{fmt(row.time, 4)}</td>
                    <td style={styles.td}>{fmt(row.volume, 4)}</td>
                    <td style={styles.td}>{fmt(row.tOverV, 6)}</td>
                    <td style={styles.td}>{fmt(row.predictedTOverV, 6)}</td>
                    <td style={styles.td}>{fmt(row.residual, 6)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={styles.noRows}>
            Draw a manual line to show the covered data rows here.
          </div>
        )}
      </section>
    </div>
  );
}