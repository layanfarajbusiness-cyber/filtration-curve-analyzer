"use client";

import type { CSSProperties } from "react";
import type {
  CandidateWindow,
  FilterInputPoint,
  LinearRegionResult,
} from "../../../lib/filter-engine/types";

type RansacTabProps = {
  result: LinearRegionResult | null;
  rows?: FilterInputPoint[];
};

type ChartPoint = {
  index: number;
  volume: number;
  tOverV: number;
  isCandidate: boolean;
};

type Scale = {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
};

type PositiveLineSegment = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

const CHART_WIDTH = 860;
const CHART_HEIGHT = 360;

const PADDING = {
  top: 34,
  right: 34,
  bottom: 58,
  left: 72,
};

const styles: Record<string, CSSProperties> = {
  shell: {
    display: "grid",
    gap: "34px",
  },

  topGrid: {
    display: "grid",
    gridTemplateColumns: "1.15fr 0.85fr",
    gap: "28px",
    alignItems: "stretch",
  },

  headerRow: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "12px",
  },

  title: {
    margin: "16px 0 0",
    maxWidth: "780px",
    color: "#063247",
    fontSize: "40px",
    lineHeight: 1.05,
    fontWeight: 900,
    letterSpacing: "-0.045em",
  },

  bodyText: {
    margin: "18px 0 0",
    maxWidth: "780px",
    color: "#506070",
    fontSize: "16px",
    lineHeight: 1.75,
  },

  badge: {
    display: "inline-flex",
    borderRadius: "999px",
    padding: "8px 14px",
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "0.08em",
  },

  badgeAgreed: {
    backgroundColor: "#E4EDE1",
    color: "#36523A",
  },

  badgeReview: {
    backgroundColor: "#F8EAE0",
    color: "#88241E",
  },

  badgeFailed: {
    backgroundColor: "#F6E1D9",
    color: "#88241E",
  },

  badgeMuted: {
    backgroundColor: "#F8F8F6",
    color: "#506070",
  },

  metricGrid: {
    marginTop: "30px",
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "16px",
  },

  metricCard: {
    backgroundColor: "#FFFFFF",
    padding: "22px",
    boxShadow: "0 10px 26px rgba(15, 23, 42, 0.035)",
  },

  metricLabel: {
    margin: 0,
    color: "#506070",
    fontSize: "12px",
    fontWeight: 900,
    letterSpacing: "0.14em",
  },

  metricValue: {
    margin: "12px 0 0",
    color: "#063247",
    fontSize: "32px",
    lineHeight: 1,
    fontWeight: 900,
    wordBreak: "break-word",
  },

  metricHelper: {
    margin: "10px 0 0",
    color: "#506070",
    fontSize: "12px",
    lineHeight: 1.45,
    fontWeight: 700,
  },

  aside: {
    backgroundColor: "#F8F8F6",
    padding: "30px",
  },

  asideTitle: {
    margin: "16px 0 0",
    color: "#063247",
    fontSize: "34px",
    lineHeight: 1,
    fontWeight: 900,
    letterSpacing: "-0.04em",
  },

  infoRows: {
    marginTop: "28px",
    display: "grid",
    gap: "12px",
  },

  infoRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "18px",
    paddingBottom: "10px",
    borderBottom: "1px solid #D7E3E7",
  },

  infoLabel: {
    margin: 0,
    color: "#506070",
    fontSize: "12px",
    fontWeight: 900,
    letterSpacing: "0.08em",
  },

  infoValue: {
    margin: 0,
    color: "#063247",
    fontFamily:
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: "14px",
    fontWeight: 900,
    textAlign: "right",
    wordBreak: "break-word",
  },

  section: {
    backgroundColor: "#F8F8F6",
    padding: "30px",
  },

  sectionTitle: {
    margin: "16px 0 0",
    color: "#063247",
    fontSize: "34px",
    lineHeight: 1.05,
    fontWeight: 900,
    letterSpacing: "-0.04em",
  },

  chartBox: {
    marginTop: "28px",
    backgroundColor: "#FFFFFF",
    padding: "18px",
    boxShadow: "0 10px 26px rgba(15, 23, 42, 0.035)",
  },

  svg: {
    width: "100%",
    height: "auto",
    display: "block",
  },

  legend: {
    marginTop: "14px",
    display: "flex",
    flexWrap: "wrap",
    gap: "16px",
    color: "#506070",
    fontSize: "12px",
    fontWeight: 800,
  },

  legendItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
  },

  evidenceGrid4: {
    marginTop: "28px",
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: "16px",
  },

  evidenceGrid3: {
    marginTop: "28px",
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "16px",
  },

  evidenceCard: {
    backgroundColor: "#FFFFFF",
    padding: "22px",
    boxShadow: "0 10px 26px rgba(15, 23, 42, 0.035)",
  },

  evidenceTitle: {
    margin: 0,
    color: "#063247",
    fontSize: "15px",
    fontWeight: 900,
  },

  evidenceValue: {
    margin: "12px 0 0",
    color: "#126985",
    fontSize: "30px",
    lineHeight: 1,
    fontWeight: 900,
  },

  evidenceDescription: {
    margin: "12px 0 0",
    color: "#506070",
    fontSize: "13px",
    lineHeight: 1.55,
    fontWeight: 700,
  },

  summaryBox: {
    backgroundColor: "#F8F8F6",
    padding: "30px",
    borderLeft: "6px solid #126985",
  },

  empty: {
    border: "1px dashed #D7E3E7",
    backgroundColor: "#F8F8F6",
    padding: "48px 32px",
    textAlign: "center",
  },

  emptyTitle: {
    margin: 0,
    color: "#063247",
    fontSize: "26px",
    fontWeight: 900,
  },

  emptyText: {
    margin: "14px auto 0",
    maxWidth: "680px",
    color: "#506070",
    fontSize: "14px",
    lineHeight: 1.6,
  },
};

function formatNumber(value: number | undefined | null, digits = 4): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return String(Number(value.toFixed(digits)));
}

function formatPercent(value: number | undefined | null, digits = 1): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(digits)}%`;
}

function getCandidate(result: LinearRegionResult | null): CandidateWindow | null {
  if (!result) return null;
  if (result.success) return result.selectedCandidate;
  return result.bestCandidate ?? null;
}

function isInsideCandidate(
  index: number,
  candidate: CandidateWindow | null
): boolean {
  if (!candidate) return false;
  return index >= candidate.startIndex && index <= candidate.endIndex;
}

function buildChartPoints(
  rows: FilterInputPoint[] | undefined,
  result: LinearRegionResult | null
): ChartPoint[] {
  const candidate = getCandidate(result);

  return (rows ?? [])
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
        volume: row.volume,
        tOverV: row.tOverV,
        isCandidate: isInsideCandidate(index, candidate),
      };
    })
    .filter((point): point is ChartPoint => point !== null);
}

function getScale(points: ChartPoint[]): Scale {
  const xValues = points.map((point) => point.volume);
  const yValues = points.map((point) => point.tOverV);

  const xMaxRaw = xValues.length > 0 ? Math.max(...xValues) : 1;
  const yMaxRaw = yValues.length > 0 ? Math.max(...yValues) : 1;

  const xRange = Math.max(xMaxRaw, 1e-9);
  const yRange = Math.max(yMaxRaw, 1e-9);

  return {
    xMin: 0,
    xMax: xMaxRaw + xRange * 0.06,
    yMin: 0,
    yMax: yMaxRaw + yRange * 0.12,
  };
}

function xToSvg(value: number, scale: Scale): number {
  const innerWidth = CHART_WIDTH - PADDING.left - PADDING.right;

  return (
    PADDING.left +
    ((value - scale.xMin) / Math.max(1e-9, scale.xMax - scale.xMin)) *
      innerWidth
  );
}

function yToSvg(value: number, scale: Scale): number {
  const innerHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom;

  return (
    PADDING.top +
    (1 - (value - scale.yMin) / Math.max(1e-9, scale.yMax - scale.yMin)) *
      innerHeight
  );
}

function getTicks(min: number, max: number, count = 6): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [];

  return Array.from({ length: count }, (_, index) => {
    return min + ((max - min) / Math.max(1, count - 1)) * index;
  });
}

function clampLineToPositiveQuadrant(params: {
  slope: number;
  intercept: number;
  scale: Scale;
}): PositiveLineSegment | null {
  const { slope, intercept, scale } = params;

  if (!Number.isFinite(slope) || !Number.isFinite(intercept)) {
    return null;
  }

  let x1 = Math.max(0, scale.xMin);
  const x2 = Math.max(x1, scale.xMax);

  if (x2 <= x1) return null;

  let y1 = slope * x1 + intercept;
  const y2 = slope * x2 + intercept;

  if (slope > 0 && y1 < 0) {
    x1 = Math.max(x1, -intercept / slope);
    y1 = slope * x1 + intercept;
  }

  if (y2 < 0) return null;

  return {
    x1,
    y1: Math.max(0, y1),
    x2,
    y2: Math.max(0, y2),
  };
}

function getAgreementState(result: LinearRegionResult | null): {
  label: string;
  style: CSSProperties;
  headline: string;
  description: string;
} {
  const ransac = result?.ransac;

  if (!result) {
    return {
      label: "Waiting",
      style: { ...styles.badge, ...styles.badgeMuted },
      headline: "No RANSAC result yet",
      description: "The analysis API has not returned a LinearRegionResult yet.",
    };
  }

  if (!ransac) {
    return {
      label: "Missing",
      style: { ...styles.badge, ...styles.badgeReview },
      headline: "RANSAC was not returned",
      description: "The backend result does not include a ransac object.",
    };
  }

  if (!ransac.success) {
    return {
      label: "Not confirmed",
      style: { ...styles.badge, ...styles.badgeFailed },
      headline: "RANSAC did not confirm a robust line",
      description: ransac.summary ?? "RANSAC failed without a returned summary.",
    };
  }

  if (ransac.agreesWithSelectedRegion) {
    return {
      label: "Agreed",
      style: { ...styles.badge, ...styles.badgeAgreed },
      headline: "RANSAC supports the selected region",
      description: ransac.summary ?? "RANSAC agrees with the selected region.",
    };
  }

  return {
    label: "Review",
    style: { ...styles.badge, ...styles.badgeReview },
    headline: "RANSAC does not fully agree",
    description:
      ransac.summary ?? "RANSAC returned a result but did not fully agree.",
  };
}

export default function RansacTab({ result, rows }: RansacTabProps) {
  const ransac = result?.ransac;
  const state = getAgreementState(result);

  if (!result) {
    return (
      <EmptyState
        title="No backend result returned"
        description="The analysis API has not returned a LinearRegionResult yet."
      />
    );
  }

  return (
    <div style={styles.shell}>
      <section style={styles.topGrid}>
        <div>
          <div style={styles.headerRow}>
            <h4 className="diagnostic-subheading">RANSAC robust check</h4>
            <span style={state.style}>{state.label}</span>
          </div>

          <h3 style={styles.title}>{state.headline}</h3>

          <p style={styles.bodyText}>{state.description}</p>

          <div style={styles.metricGrid}>
            <MetricCard
              label="Agreement score"
              value={
                typeof ransac?.agreementScore === "number"
                  ? `${formatNumber(ransac.agreementScore, 0)}/100`
                  : "—"
              }
              helper="Backend agreementScore"
            />

            <MetricCard
              label="Inlier ratio"
              value={formatPercent(ransac?.inlierRatio)}
              helper="Backend inlierRatio"
            />

            <MetricCard
              label="Outliers"
              value={ransac?.outlierCount ?? "—"}
              helper="Backend outlierCount"
            />
          </div>
        </div>

        <aside style={styles.aside}>
          <h4 style={styles.asideTitle}>
            {ransac ? (ransac.success ? "Successful" : "Failed") : "—"}
          </h4>

          <div style={styles.infoRows}>
            <InfoRow
              label="RANSAC status"
              value={ransac ? (ransac.success ? "Successful" : "Failed") : "—"}
            />

            <InfoRow label="Slope" value={formatNumber(ransac?.slope, 6)} />

            <InfoRow
              label="Intercept"
              value={formatNumber(ransac?.intercept, 6)}
            />

            <InfoRow label="R²" value={formatNumber(ransac?.r2, 6)} />

            <InfoRow
              label="Residual threshold"
              value={formatNumber(ransac?.residualThreshold, 6)}
            />
          </div>
        </aside>
      </section>

      <section style={styles.section}>
        <h4 style={styles.sectionTitle}>All points with robust regression line</h4>

        <RansacMiniChart rows={rows} result={result} />
      </section>

      <section style={styles.section}>
        <h4 style={styles.sectionTitle}>
          Robust line support returned by backend
        </h4>

        <div style={styles.evidenceGrid4}>
          <EvidenceCard
            title="Agreement"
            value={
              ransac
                ? ransac.agreesWithSelectedRegion
                  ? "Yes"
                  : "No / Review"
                : "—"
            }
            description="Backend agreesWithSelectedRegion."
          />

          <EvidenceCard
            title="Selected coverage"
            value={formatPercent(ransac?.selectedRegionInlierCoverage)}
            description="Backend selectedRegionInlierCoverage."
          />

          <EvidenceCard
            title="Selected inliers"
            value={
              typeof ransac?.selectedRegionInlierCount === "number" &&
              typeof ransac?.selectedRegionPointCount === "number"
                ? `${ransac.selectedRegionInlierCount}/${ransac.selectedRegionPointCount}`
                : "—"
            }
            description="Backend selected-region inlier count."
          />

          <EvidenceCard
            title="Total inliers"
            value={
              typeof ransac?.inlierCount === "number"
                ? String(ransac.inlierCount)
                : "—"
            }
            description="Backend inlierCount."
          />
        </div>
      </section>

      <section style={styles.section}>
        <h4 style={styles.sectionTitle}>Robust validation values</h4>

        <div style={styles.evidenceGrid3}>
          <EvidenceCard
            title="Line slope"
            value={formatNumber(ransac?.slope, 6)}
            description="Returned robust regression slope."
          />

          <EvidenceCard
            title="Line intercept"
            value={formatNumber(ransac?.intercept, 6)}
            description="Returned robust regression intercept."
          />

          <EvidenceCard
            title="R²"
            value={formatNumber(ransac?.r2, 6)}
            description="Returned robust regression fit value."
          />
        </div>
      </section>

      {ransac ? (
        <section style={styles.summaryBox}>
          <h4 className="diagnostic-subheading">Backend summary</h4>

          <p style={styles.bodyText}>{ransac.summary ?? "—"}</p>
        </section>
      ) : null}
    </div>
  );
}

function RansacMiniChart({
  rows,
  result,
}: {
  rows?: FilterInputPoint[];
  result: LinearRegionResult | null;
}) {
  const points = buildChartPoints(rows, result);

  if (points.length === 0) {
    return (
      <div style={styles.empty}>
        <h3 style={styles.emptyTitle}>No points available for RANSAC chart</h3>
        <p style={styles.emptyText}>
          Pass draft.rows into RansacTab so this section can plot the dots.
        </p>
      </div>
    );
  }

  const scale = getScale(points);
  const xTicks = getTicks(scale.xMin, scale.xMax, 6);
  const yTicks = getTicks(scale.yMin, scale.yMax, 5);

  const chartLeft = PADDING.left;
  const chartTop = PADDING.top;
  const chartRight = CHART_WIDTH - PADDING.right;
  const chartBottom = CHART_HEIGHT - PADDING.bottom;

  const slope = result?.ransac?.success ? result.ransac.slope : undefined;
  const intercept = result?.ransac?.success ? result.ransac.intercept : undefined;

  const line =
    typeof slope === "number" &&
    typeof intercept === "number" &&
    Number.isFinite(slope) &&
    Number.isFinite(intercept)
      ? clampLineToPositiveQuadrant({ slope, intercept, scale })
      : null;

  return (
    <div style={styles.chartBox}>
      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        style={styles.svg}
        role="img"
        aria-label="RANSAC robust regression chart"
      >
        <rect
          x="0"
          y="0"
          width={CHART_WIDTH}
          height={CHART_HEIGHT}
          rx="10"
          fill="#FFFFFF"
        />

        <rect
          x={chartLeft}
          y={chartTop}
          width={chartRight - chartLeft}
          height={chartBottom - chartTop}
          fill="#FFFFFF"
          stroke="#D7E3E7"
        />

        {xTicks.map((tick) => (
          <g key={`x-${tick}`}>
            <line
              x1={xToSvg(tick, scale)}
              x2={xToSvg(tick, scale)}
              y1={chartTop}
              y2={chartBottom}
              stroke="#F8F8F6"
            />

            <text
              x={xToSvg(tick, scale)}
              y={chartBottom + 26}
              textAnchor="middle"
              fill="#506070"
              fontSize="11"
              fontWeight="700"
            >
              {formatNumber(tick, 2)}
            </text>
          </g>
        ))}

        {yTicks.map((tick) => (
          <g key={`y-${tick}`}>
            <line
              x1={chartLeft}
              x2={chartRight}
              y1={yToSvg(tick, scale)}
              y2={yToSvg(tick, scale)}
              stroke="#F8F8F6"
            />

            <text
              x={chartLeft - 12}
              y={yToSvg(tick, scale) + 4}
              textAnchor="end"
              fill="#506070"
              fontSize="11"
              fontWeight="700"
            >
              {formatNumber(tick, 2)}
            </text>
          </g>
        ))}

        <line
          x1={chartLeft}
          y1={chartBottom}
          x2={chartRight}
          y2={chartBottom}
          stroke="#063247"
          strokeWidth="1.5"
        />

        <line
          x1={chartLeft}
          y1={chartTop}
          x2={chartLeft}
          y2={chartBottom}
          stroke="#063247"
          strokeWidth="1.5"
        />

        {line ? (
          <line
            x1={xToSvg(line.x1, scale)}
            y1={yToSvg(line.y1, scale)}
            x2={xToSvg(line.x2, scale)}
            y2={yToSvg(line.y2, scale)}
            stroke="#126985"
            strokeWidth="3"
            strokeDasharray="8 6"
            strokeLinecap="round"
          />
        ) : null}

        {points.map((point) => (
          <circle
            key={`ransac-point-${point.index}`}
            cx={xToSvg(point.volume, scale)}
            cy={yToSvg(point.tOverV, scale)}
            r={point.isCandidate ? 5 : 4}
            fill={point.isCandidate ? "#126985" : "#506070"}
            stroke="#FFFFFF"
            strokeWidth="1.5"
          >
            <title>
              {`Row ${point.index} | Volume ${formatNumber(
                point.volume,
                4
              )} | t/V ${formatNumber(point.tOverV, 4)}`}
            </title>
          </circle>
        ))}

        <text
          x={(chartLeft + chartRight) / 2}
          y={CHART_HEIGHT - 14}
          textAnchor="middle"
          fill="#063247"
          fontSize="13"
          fontWeight="900"
        >
          Volume (mL)
        </text>

        <text
          x="18"
          y={(chartTop + chartBottom) / 2}
          textAnchor="middle"
          transform={`rotate(-90 18 ${(chartTop + chartBottom) / 2})`}
          fill="#063247"
          fontSize="13"
          fontWeight="900"
        >
          t/V (s/mL)
        </text>
      </svg>

      <div style={styles.legend}>
        <LegendDot color="#506070" label="All parsed points" />
        <LegendDot color="#126985" label="Selected / best candidate points" />
        <LegendLine color="#126985" label="RANSAC line" />
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  helper,
}: {
  label: string;
  value: string | number;
  helper: string;
}) {
  return (
    <div style={styles.metricCard}>
      <p style={styles.metricLabel}>{label}</p>
      <p style={styles.metricValue}>{value}</p>
      <p style={styles.metricHelper}>{helper}</p>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.infoRow}>
      <p style={styles.infoLabel}>{label}</p>
      <p style={styles.infoValue}>{value}</p>
    </div>
  );
}

function EvidenceCard({
  title,
  value,
  description,
}: {
  title: string;
  value: string | number;
  description: string;
}) {
  return (
    <div style={styles.evidenceCard}>
      <p style={styles.evidenceTitle}>{title}</p>
      <p style={styles.evidenceValue}>{value}</p>
      <p style={styles.evidenceDescription}>{description}</p>
    </div>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div style={styles.empty}>
      <h3 style={styles.emptyTitle}>{title}</h3>
      <p style={styles.emptyText}>{description}</p>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span style={styles.legendItem}>
      <span
        style={{
          width: "11px",
          height: "11px",
          borderRadius: "999px",
          backgroundColor: color,
          display: "inline-block",
        }}
      />
      {label}
    </span>
  );
}

function LegendLine({ color, label }: { color: string; label: string }) {
  return (
    <span style={styles.legendItem}>
      <span
        style={{
          width: "34px",
          height: "0",
          borderTop: `3px dashed ${color}`,
          display: "inline-block",
        }}
      />
      {label}
    </span>
  );
}