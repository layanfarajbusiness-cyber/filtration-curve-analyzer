"use client";

import type { CSSProperties } from "react";
import type { LinearRegionResult } from "../../../lib/filter-engine/types";
import type { FiltrationAnalysisDraft } from "../analysis/AnalysisFileHeader";

type OverviewTabProps = {
  result: LinearRegionResult | null;
  draft: FiltrationAnalysisDraft | null;
  isAnalyzing: boolean;
};

type StartPointRecord = Record<string, unknown>;

const styles: Record<string, CSSProperties> = {
  shell: {
    width: "100%",
  },

  topGrid: {
    display: "grid",
    gridTemplateColumns: "1.2fr 0.8fr",
    gap: "28px",
    alignItems: "stretch",
  },

  headline: {
    margin: "16px 0 0",
    color: "#063247",
    fontSize: "34px",
    lineHeight: 1.08,
    fontWeight: 900,
    letterSpacing: "-0.035em",
  },

  explanation: {
    margin: "16px 0 0",
    maxWidth: "760px",
    color: "#506070",
    fontSize: "15px",
    lineHeight: 1.65,
  },

  metricGrid: {
    marginTop: "28px",
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "16px",
  },

  metricCard: {
    backgroundColor: "#FFFFFF",
    padding: "20px",
    boxShadow: "0 10px 24px rgba(15, 23, 42, 0.035)",
  },

  metricLabel: {
    margin: 0,
    color: "#506070",
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "0.07em",
  },

  metricValue: {
    margin: "12px 0 0",
    color: "#063247",
    fontSize: "26px",
    lineHeight: 1.05,
    fontWeight: 900,
    wordBreak: "break-word",
  },

  metricHelper: {
    margin: "8px 0 0",
    color: "#506070",
    fontSize: "12px",
    lineHeight: 1.45,
    fontWeight: 700,
  },

  aside: {
    backgroundColor: "#F8F8F6",
    padding: "26px",
  },

  asideTitle: {
    margin: "14px 0 0",
    color: "#063247",
    fontSize: "26px",
    lineHeight: 1.08,
    fontWeight: 900,
    letterSpacing: "-0.03em",
  },

  asideText: {
    margin: "16px 0 0",
    color: "#506070",
    fontSize: "14px",
    lineHeight: 1.6,
  },

  rows: {
    marginTop: "22px",
    display: "grid",
    gap: "10px",
  },

  row: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "14px",
    paddingBottom: "10px",
    borderBottom: "1px solid #D7E3E7",
  },

  rowLabel: {
    margin: 0,
    color: "#506070",
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "0.06em",
  },

  rowValue: {
    margin: 0,
    color: "#063247",
    fontFamily:
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: "13px",
    fontWeight: 900,
    textAlign: "right",
  },

  cardGrid: {
    marginTop: "30px",
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "22px",
  },

  infoCard: {
    backgroundColor: "#F8F8F6",
    padding: "26px",
  },

  warningSection: {
    marginTop: "30px",
    backgroundColor: "#F8F8F6",
    padding: "26px",
    borderLeft: "5px solid #126985",
  },

  warningGrid: {
    marginTop: "20px",
    display: "grid",
    gap: "12px",
  },

  warningCard: {
    backgroundColor: "#FFFFFF",
    padding: "16px",
    boxShadow: "0 10px 24px rgba(15, 23, 42, 0.035)",
  },

  warningTop: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "10px",
  },

  warningBadge: {
    borderRadius: "999px",
    padding: "6px 10px",
    fontSize: "10px",
    fontWeight: 900,
    letterSpacing: "0.05em",
  },

  warningCode: {
    margin: 0,
    color: "#063247",
    fontSize: "13px",
    fontWeight: 900,
    wordBreak: "break-word",
  },

  warningMessage: {
    margin: "10px 0 0",
    color: "#506070",
    fontSize: "13px",
    lineHeight: 1.55,
  },
};

function formatNumber(value: number | undefined | null, digits = 4): string {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "—";
  }

  return String(Number(value.toFixed(digits)));
}

function getStartPoint(result: LinearRegionResult | null): StartPointRecord | null {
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

function getStringField(
  record: StartPointRecord | null,
  keys: string[]
): string | undefined {
  if (!record) return undefined;

  for (const key of keys) {
    const value = record[key];

    if (typeof value === "string" && value.trim().length > 0) {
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
      "selectedStartIndex",
      "selectedStartRow",
      "detectedStartIndex",
      "startIndex",
      "startRow",
    ]) ?? result?.meta?.startupCutoffIndex
  );
}

function getStartPointConfidence(
  result: LinearRegionResult | null
): number | undefined {
  const startPoint = getStartPoint(result);

  return getNumberField(startPoint, ["confidence", "confidenceScore", "score"]);
}

function getStartPointMethod(result: LinearRegionResult | null): string {
  const startPoint = getStartPoint(result);

  return (
    getStringField(startPoint, [
      "detectionMethod",
      "method",
      "source",
      "reportSource",
    ]) ?? "—"
  );
}

function getRemovedStartupRows(
  result: LinearRegionResult | null
): number | undefined {
  const startPoint = getStartPoint(result);

  return getNumberField(startPoint, [
    "rejectedStartupRows",
    "removedStartupRows",
    "startupRowsRemoved",
    "removedRows",
  ]);
}

function formatStatus(result: LinearRegionResult | null): string {
  if (!result) return "Waiting";
  if (!result.success) return "Failed";
  return result.industrialDecision?.status ?? "Detected";
}

function formatDecision(status: string | undefined): string {
  if (!status) return "—";

  switch (status) {
    case "confirmed":
      return "Confirmed";
    case "review_required":
      return "Review required";
    case "rejected":
      return "Rejected";
    default:
      return status;
  }
}

function getHeadline(params: {
  result: LinearRegionResult | null;
  isAnalyzing: boolean;
}): string {
  if (params.isAnalyzing) {
    return "The backend engine is analyzing the filtration data.";
  }

  if (!params.result) {
    return "No analysis result is available yet.";
  }

  if (!params.result.success) {
    return "The engine could not confirm a reliable linear region.";
  }

  return `The engine selected region ${params.result.regionStartIndex}–${params.result.regionEndIndex}.`;
}

function getExplanation(result: LinearRegionResult | null): string {
  if (!result) {
    return "Run the analysis to generate the detection result, industrial decision, warnings, candidate windows, and chart overlays.";
  }

  if (!result.success) {
    return result.reason;
  }

  return (
    result.explanation ||
    "A valid linear region was selected using the configured detection pipeline."
  );
}

function getWarningBadgeStyle(severity: "low" | "medium" | "high"): CSSProperties {
  if (severity === "high") {
    return {
      backgroundColor: "#F6E1D9",
      color: "#88241E",
    };
  }

  if (severity === "medium") {
    return {
      backgroundColor: "#F8EAE0",
      color: "#88241E",
    };
  }

  return {
    backgroundColor: "#E3F1F4",
    color: "#126985",
  };
}

export default function OverviewTab({
  result,
  draft,
  isAnalyzing,
}: OverviewTabProps) {
  const warnings = result?.warnings ?? [];

  const highWarnings = warnings.filter(
    (warning) => warning.severity === "high"
  ).length;

  const mediumWarnings = warnings.filter(
    (warning) => warning.severity === "medium"
  ).length;

  const lowWarnings = warnings.filter(
    (warning) => warning.severity === "low"
  ).length;

  const selectedStartIndex = getSelectedStartIndex(result);
  const startPointConfidence = getStartPointConfidence(result);
  const startPointMethod = getStartPointMethod(result);
  const removedStartupRows = getRemovedStartupRows(result);

  return (
    <div style={styles.shell}>
      <div style={styles.topGrid}>
        <section>
          <h3 style={styles.headline}>
            {getHeadline({ result, isAnalyzing })}
          </h3>

          <p style={styles.explanation}>{getExplanation(result)}</p>

          <div style={styles.metricGrid}>
            <MetricCard
              label="Input rows"
              value={draft?.rows.length ?? 0}
              helper="Rows passed from upload, manual entry, or device capture"
            />

            <MetricCard
              label="Result status"
              value={formatStatus(result)}
              helper="Backend detection status"
            />

            <MetricCard
              label="Warnings"
              value={warnings.length}
              helper={`${highWarnings} high · ${mediumWarnings} medium · ${lowWarnings} low`}
            />
          </div>
        </section>

        <aside style={styles.aside}>
          <h4 style={styles.asideTitle}>
            {formatDecision(result?.industrialDecision?.status)}
          </h4>

          <p style={styles.asideText}>
            {result?.industrialDecision?.explanation ??
              "No industrial decision has been returned yet."}
          </p>

          <div style={styles.rows}>
            <DecisionRow
              label="Confidence"
              value={
                typeof result?.industrialDecision?.confidence === "number"
                  ? `${result.industrialDecision.confidence}/100`
                  : "—"
              }
            />

            <DecisionRow
              label="Automatic use"
              value={
                result?.industrialDecision
                  ? result.industrialDecision.automaticUseAllowed
                    ? "Allowed"
                    : "Blocked"
                  : "—"
              }
            />

            <DecisionRow
              label="Engineer review"
              value={
                result?.industrialDecision
                  ? result.industrialDecision.engineerReviewRequired
                    ? "Required"
                    : "Not required"
                  : "—"
              }
            />
          </div>
        </aside>
      </div>

      <div style={styles.cardGrid}>
        <section style={styles.infoCard}>
          <h4 className="diagnostic-subheading">Regression</h4>

          <div style={styles.rows}>
            <DecisionRow
              label="Equation"
              value={
                result?.success
                  ? `t/V = ${formatNumber(result.slope, 6)}V + ${formatNumber(
                      result.intercept,
                      6
                    )}`
                  : "—"
              }
            />

            <DecisionRow
              label="R²"
              value={result?.success ? formatNumber(result.r2, 6) : "—"}
            />

            <DecisionRow
              label="Points used"
              value={result?.success ? String(result.pointsUsed) : "—"}
            />

            <DecisionRow
              label="Reliability"
              value={result?.success ? `${result.reliabilityScore}/100` : "—"}
            />
          </div>
        </section>

        <section style={styles.infoCard}>
          <h4 className="diagnostic-subheading">Start point</h4>

          <div style={styles.rows}>
            <DecisionRow
              label="Selected start"
              value={
                typeof selectedStartIndex === "number"
                  ? String(selectedStartIndex)
                  : "—"
              }
            />

            <DecisionRow
              label="Confidence"
              value={
                typeof startPointConfidence === "number"
                  ? `${formatNumber(startPointConfidence, 0)}/100`
                  : "—"
              }
            />

            <DecisionRow label="Method" value={startPointMethod} />

            <DecisionRow
              label="Rows removed"
              value={
                typeof removedStartupRows === "number"
                  ? String(removedStartupRows)
                  : "—"
              }
            />
          </div>
        </section>

        <section style={styles.infoCard}>
          <h4 className="diagnostic-subheading">Robust checks</h4>

          <div style={styles.rows}>
            <DecisionRow
              label="RANSAC"
              value={
                result?.ransac
                  ? result.ransac.success
                    ? "Available"
                    : "Not confirmed"
                  : "—"
              }
            />

            <DecisionRow
              label="RANSAC agreement"
              value={
                typeof result?.ransac?.agreementScore === "number"
                  ? `${formatNumber(result.ransac.agreementScore, 0)}/100`
                  : "—"
              }
            />

            <DecisionRow
              label="Adaptive threshold"
              value={result?.adaptiveThreshold?.mode ?? "—"}
            />

            <DecisionRow
              label="Bootstrap"
              value={
                result?.success
                  ? result.bootstrap?.stabilityGrade ?? "—"
                  : "—"
              }
            />
          </div>
        </section>
      </div>

      {warnings.length > 0 ? (
        <section style={styles.warningSection}>
          <h4 className="diagnostic-subheading">Key warnings</h4>

          <div style={styles.warningGrid}>
            {warnings.slice(0, 5).map((warning, index) => (
              <div
                key={`${warning.code}-${index}`}
                style={styles.warningCard}
              >
                <div style={styles.warningTop}>
                  <span
                    style={{
                      ...styles.warningBadge,
                      ...getWarningBadgeStyle(warning.severity),
                    }}
                  >
                    {warning.severity}
                  </span>

                  <p style={styles.warningCode}>{warning.code}</p>
                </div>

                <p style={styles.warningMessage}>{warning.message}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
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

function DecisionRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.row}>
      <p style={styles.rowLabel}>{label}</p>
      <p style={styles.rowValue}>{value}</p>
    </div>
  );
}