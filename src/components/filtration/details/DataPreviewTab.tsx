"use client";

import type { CSSProperties } from "react";
import type {
  FilterInputPoint,
  LinearRegionResult,
} from "../../../lib/filter-engine/types";

type DataPreviewTabProps = {
  rows: FilterInputPoint[];
  result: LinearRegionResult | null;
};

type RowStatus = {
  label: string;
  style: CSSProperties;
  note: string;
};

type StartPointRecord = Record<string, unknown>;

const colors = {
  text: "#063247",
  muted: "#506070",
  card: "#F8F8F6",
  accent: "#126985",
  accentSoft: "#126985",
  line: "#D7E3E7",
  white: "#FFFFFF",
};

const styles: Record<string, CSSProperties> = {
  shell: {
    width: "100%",
    display: "grid",
    gap: "28px",
  },

  topGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 330px",
    gap: "26px",
    alignItems: "stretch",
  },

  intro: {
    backgroundColor: colors.card,
    padding: "30px",
    borderBottom: `6px solid ${colors.accent}`,
  },

  title: {
    margin: "14px 0 0",
    color: colors.text,
    fontSize: "30px",
    lineHeight: 1.1,
    fontWeight: 900,
    letterSpacing: "-0.035em",
  },

  bodyText: {
    margin: "14px 0 0",
    maxWidth: "760px",
    color: colors.muted,
    fontSize: "14px",
    lineHeight: 1.65,
    fontWeight: 600,
  },

  metricGrid3: {
    marginTop: "26px",
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "16px",
  },

  metricCard: {
    backgroundColor: colors.white,
    padding: "20px",
  },

  metricLabel: {
    margin: 0,
    color: colors.muted,
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "0.12em",
  },

  metricValue: {
    margin: "10px 0 0",
    color: colors.text,
    fontSize: "28px",
    lineHeight: 1,
    fontWeight: 900,
    wordBreak: "break-word",
  },

  metricHelper: {
    margin: "8px 0 0",
    color: colors.muted,
    fontSize: "12px",
    lineHeight: 1.45,
    fontWeight: 700,
  },

  aside: {
    backgroundColor: colors.card,
    padding: "30px",
    borderBottom: `6px solid ${colors.accent}`,
  },

  asideTitle: {
    margin: "14px 0 0",
    color: colors.text,
    fontSize: "28px",
    lineHeight: 1,
    fontWeight: 900,
    letterSpacing: "-0.03em",
  },

  infoRows: {
    marginTop: "24px",
    display: "grid",
    gap: "12px",
  },

  infoRow: {
    display: "grid",
    gridTemplateColumns: "auto 1fr auto",
    alignItems: "center",
    gap: "14px",
    paddingBottom: "10px",
  },

  infoLabel: {
    margin: 0,
    color: colors.text,
    fontSize: "14px",
    fontWeight: 900,
    whiteSpace: "nowrap",
  },

  infoLine: {
    height: "1px",
    borderBottom: "2px dashed #977B87",
    transform: "translateY(2px)",
  },

  infoValue: {
    margin: 0,
    color: colors.text,
    fontSize: "14px",
    fontWeight: 900,
    textAlign: "right",
    wordBreak: "break-word",
  },

  section: {
    width: "100%",
    minWidth: 0,
    backgroundColor: colors.card,
    padding: "30px",
    borderBottom: `6px solid ${colors.accent}`,
    overflow: "hidden",
  },

  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: "22px",
    alignItems: "flex-end",
  },

  sectionTitle: {
    margin: "14px 0 0",
    color: colors.text,
    fontSize: "30px",
    lineHeight: 1.08,
    fontWeight: 900,
    letterSpacing: "-0.035em",
  },

  sectionHelper: {
    margin: 0,
    maxWidth: "360px",
    color: colors.muted,
    fontSize: "13px",
    lineHeight: 1.5,
    fontWeight: 800,
    textAlign: "right",
  },

  tableShell: {
    marginTop: "26px",
    width: "100%",
    maxWidth: "100%",
    backgroundColor: colors.white,
    overflow: "hidden",
  },

  tableScroll: {
    width: "100%",
    maxWidth: "100%",
    overflowX: "auto",
    overflowY: "auto",
    maxHeight: "560px",
    WebkitOverflowScrolling: "touch",
  },

  table: {
    width: "100%",
    minWidth: "980px",
    borderCollapse: "collapse",
    textAlign: "left",
    fontSize: "13px",
    tableLayout: "fixed",
  },

  th: {
    position: "sticky",
    top: 0,
    zIndex: 2,
    backgroundColor: colors.accent,
    color: colors.white,
    padding: "14px 14px",
    fontWeight: 900,
    whiteSpace: "nowrap",
  },

  td: {
    padding: "14px",
    borderBottom: "1px solid #D7E3E7",
    color: colors.text,
    verticalAlign: "middle",
  },

  monoTd: {
    padding: "14px",
    borderBottom: "1px solid #D7E3E7",
    color: colors.text,
    fontFamily:
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: "12px",
    verticalAlign: "middle",
    whiteSpace: "nowrap",
  },

  noteTd: {
    padding: "14px",
    borderBottom: "1px solid #D7E3E7",
    color: colors.muted,
    fontSize: "12px",
    lineHeight: 1.45,
    verticalAlign: "middle",
  },

  badge: {
    display: "inline-flex",
    borderRadius: "999px",
    padding: "7px 12px",
    fontSize: "10px",
    fontWeight: 900,
    letterSpacing: "0.08em",
    whiteSpace: "nowrap",
  },

  startupBadge: {
    backgroundColor: "#F8EAE0",
    color: "#88241E",
  },

  selectedBadge: {
    backgroundColor: colors.accent,
    color: colors.white,
  },

  acceptedBadge: {
    backgroundColor: "#E3F1F4",
    color: colors.accent,
  },

  reviewBadge: {
    backgroundColor: "#F8EAE0",
    color: "#88241E",
  },

  readyBadge: {
    backgroundColor: "#F8F8F6",
    color: colors.muted,
  },

  interpretationGrid: {
    marginTop: "24px",
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: "16px",
  },

  interpretationCard: {
    backgroundColor: colors.white,
    padding: "20px",
  },

  interpretationTitle: {
    margin: 0,
    color: colors.text,
    fontSize: "15px",
    fontWeight: 900,
  },

  interpretationText: {
    margin: "10px 0 0",
    color: colors.muted,
    fontSize: "13px",
    lineHeight: 1.5,
    fontWeight: 700,
  },

  empty: {
    backgroundColor: colors.card,
    padding: "48px 32px",
    textAlign: "center",
    borderBottom: `6px solid ${colors.accent}`,
  },

  emptyTitle: {
    margin: 0,
    color: colors.text,
    fontSize: "26px",
    fontWeight: 900,
  },

  emptyText: {
    margin: "14px auto 0",
    maxWidth: "680px",
    color: colors.muted,
    fontSize: "14px",
    lineHeight: 1.6,
  },
};

function formatNumber(value: number | undefined | null, digits = 4): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return String(Number(value.toFixed(digits)));
}

function getStartPoint(
  result: LinearRegionResult | null
): StartPointRecord | null {
  return (result?.startPointDetection as StartPointRecord | undefined) ?? null;
}

function getNumberField(
  record: StartPointRecord | null,
  keys: string[]
): number | undefined {
  if (!record) return undefined;

  for (const key of keys) {
    const value = record[key];

    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
  }

  return undefined;
}

function getSelectedStartIndex(
  result: LinearRegionResult | null
): number | undefined {
  const startPoint = getStartPoint(result);

  return (
    getNumberField(startPoint, [
      "selectedOriginalIndex",
      "selectedStartIndex",
      "selectedStartRow",
      "detectedStartIndex",
      "startIndex",
      "startRow",
    ]) ?? result?.meta?.startupCutoffIndex
  );
}

function getRowStatus(params: {
  index: number;
  result: LinearRegionResult | null;
  isSelected: boolean;
}): RowStatus {
  const { index, result, isSelected } = params;
  const startIndex = getSelectedStartIndex(result);

  if (isSelected) {
    return {
      label: "Selected",
      style: { ...styles.badge, ...styles.selectedBadge },
      note: "Used in final regression",
    };
  }

  if (typeof startIndex === "number" && index < startIndex) {
    return {
      label: "Startup",
      style: { ...styles.badge, ...styles.startupBadge },
      note: "Before trusted analysis zone",
    };
  }

  if (result?.success) {

    return {
      label: "Accepted",
      style: { ...styles.badge, ...styles.acceptedBadge },
      note: "Available but not selected",
    };
  }

  if (result && !result.success) {
    return {
      label: "Review",
      style: { ...styles.badge, ...styles.reviewBadge },
      note: "Detection failed or needs review",
    };
  }

  return {
    label: "Ready",
    style: { ...styles.badge, ...styles.readyBadge },
    note: "Waiting for analysis",
  };
}

function getPredictedValue(params: {
  row: FilterInputPoint;
  result: LinearRegionResult | null;
}): number | null {
  const result = params.result;

  if (!result?.success) return null;

  return result.slope * params.row.volume + result.intercept;
}

function getResidual(params: {
  row: FilterInputPoint;
  result: LinearRegionResult | null;
}): number | null {
  const predicted = getPredictedValue(params);

  if (typeof predicted !== "number" || !Number.isFinite(predicted)) {
    return null;
  }

  return params.row.tOverV - predicted;
}

function getRange(
  rows: FilterInputPoint[],
  key: keyof Pick<FilterInputPoint, "mass" | "time" | "volume">,
  unit: string
): string {
  if (rows.length === 0) return "—";

  const values = rows
    .map((row) => row[key])
    .filter((value) => Number.isFinite(value));

  if (values.length === 0) return "—";

  return `${formatNumber(Math.min(...values), 2)} → ${formatNumber(
    Math.max(...values),
    2
  )} ${unit}`;
}

function getStartupRowsCount(params: {
  rows: FilterInputPoint[];
  result: LinearRegionResult | null;
}): number {
  const startIndex = getSelectedStartIndex(params.result);

  if (typeof startIndex !== "number" || startIndex <= 0) return 0;

  return params.rows.filter((_, index) => index < startIndex).length;
}

export default function DataPreviewTab({ rows, result }: DataPreviewTabProps) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No engine rows available"
        description="No filtration rows were passed to the analysis page. Go back to upload, manual entry, or device capture and provide valid data first."
      />
    );
  }

  const selectedIndexes = new Set(result?.success ? result.fittedLine.map((point) => point.originalIndex) : []);
  const selectedRowsCount = selectedIndexes.size;
  const startupRowsCount = getStartupRowsCount({ rows, result });

  return (
    <div style={styles.shell}>
      <section style={styles.topGrid}>
        <div style={styles.intro}>
          <h3 style={styles.title}>Backend-ready filtration rows</h3>

          <p style={styles.bodyText}>
            This table shows the real rows passed into the detection engine.
            Prediction and residual values appear when the backend returns a
            successful linear-region result.
          </p>

          <div style={styles.metricGrid3}>
            <MetricCard
              label="Total rows"
              value={rows.length}
              helper="Rows available for analysis"
            />

            <MetricCard
              label="Selected rows"
              value={selectedRowsCount}
              helper="Rows used in final regression"
            />

            <MetricCard
              label="Startup rows"
              value={startupRowsCount}
              helper="Rows before trusted start zone"
            />
          </div>
        </div>

        <aside style={styles.aside}>
          <h4 style={styles.asideTitle}>{rows.length} row(s)</h4>

          <div style={styles.infoRows}>
            <InfoRow label="Mass range" value={getRange(rows, "mass", "g")} />
            <InfoRow label="Time range" value={getRange(rows, "time", "s")} />
            <InfoRow
              label="Volume range"
              value={getRange(rows, "volume", "mL")}
            />

            <InfoRow
              label="Result status"
              value={
                result ? (result.success ? "Successful" : "Failed") : "Waiting"
              }
            />

            <InfoRow
              label="Selected region"
              value={
                result?.success
                  ? `${result.regionStartIndex}–${result.regionEndIndex}`
                  : "—"
              }
            />
          </div>
        </aside>
      </section>

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h4 style={styles.sectionTitle}>Mass, time, volume and t/V</h4>
          </div>

          <p style={styles.sectionHelper}>
            Showing {rows.length} real row(s). Scroll sideways if needed.
          </p>
        </div>

        <div style={styles.tableShell}>
          <div style={styles.tableScroll}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={{ ...styles.th, width: "70px" }}>Index</th>
                  <th style={{ ...styles.th, width: "120px" }}>Status</th>
                  <th style={{ ...styles.th, width: "110px" }}>Mass g</th>
                  <th style={{ ...styles.th, width: "100px" }}>Time s</th>
                  <th style={{ ...styles.th, width: "120px" }}>Volume mL</th>
                  <th style={{ ...styles.th, width: "120px" }}>t/V s/mL</th>
                  <th style={{ ...styles.th, width: "130px" }}>Predicted</th>
                  <th style={{ ...styles.th, width: "120px" }}>Residual</th>
                  <th style={{ ...styles.th, width: "190px" }}>Note</th>
                </tr>
              </thead>

              <tbody>
                {rows.map((row, index) => {
                  const status = getRowStatus({ index, result, isSelected: selectedIndexes.has(index) });
                  const predicted = getPredictedValue({ row, result });
                  const residual = getResidual({ row, result });

                  return (
                    <tr key={`${index}-${row.time}-${row.volume}`}>
                      <td style={styles.monoTd}>{index}</td>

                      <td style={styles.td}>
                        <span style={status.style}>{status.label}</span>
                      </td>

                      <td style={styles.monoTd}>{formatNumber(row.mass, 6)}</td>
                      <td style={styles.monoTd}>{formatNumber(row.time, 6)}</td>
                      <td style={styles.monoTd}>
                        {formatNumber(row.volume, 6)}
                      </td>
                      <td style={styles.monoTd}>
                        {formatNumber(row.tOverV, 6)}
                      </td>
                      <td style={styles.monoTd}>
                        {formatNumber(predicted, 6)}
                      </td>
                      <td style={styles.monoTd}>{formatNumber(residual, 6)}</td>
                      <td style={styles.noteTd}>{status.note}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section style={styles.section}>
        <h4 className="diagnostic-subheading">Row interpretation</h4>

        <div style={styles.interpretationGrid}>
          <InterpretationCard
            title="Startup"
            description="Rows before the detected trusted start point."
          />

          <InterpretationCard
            title="Accepted"
            description="Rows available to the engine but not selected."
          />

          <InterpretationCard
            title="Selected"
            description="Rows used in the final backend regression result."
          />

          <InterpretationCard
            title="Residual"
            description="Actual t/V minus predicted t/V."
          />
        </div>
      </section>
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
      <span style={styles.infoLine} />
      <p style={styles.infoValue}>{value}</p>
    </div>
  );
}

function InterpretationCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div style={styles.interpretationCard}>
      <p style={styles.interpretationTitle}>{title}</p>
      <p style={styles.interpretationText}>{description}</p>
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