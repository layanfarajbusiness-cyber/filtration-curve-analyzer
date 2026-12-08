"use client";

import type { CSSProperties } from "react";
import type { LinearRegionResult } from "../../../lib/filter-engine/types";

type StartPointDetectionTabProps = {
  result: LinearRegionResult | null;
};

type BackendRecord = Record<string, unknown>;

const colors = {
  text: "#063247",
  muted: "#506070",
  card: "#F8F8F6",
  accent: "#126985",
  line: "#D7E3E7",
  white: "#FFFFFF",
};

const styles: Record<string, CSSProperties> = {
  shell: {
    display: "grid",
    gap: "28px",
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
    maxWidth: "760px",
    color: colors.text,
    fontSize: "34px",
    lineHeight: 1.08,
    fontWeight: 900,
    letterSpacing: "-0.035em",
  },

  bodyText: {
    margin: "16px 0 0",
    maxWidth: "760px",
    color: colors.muted,
    fontSize: "15px",
    lineHeight: 1.65,
  },

  badge: {
    display: "inline-flex",
    borderRadius: "999px",
    padding: "8px 14px",
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "0.08em",
  },

  badgeStrong: {
    backgroundColor: "#E4EDE1",
    color: "#36523A",
  },

  badgeReview: {
    backgroundColor: "#F8EAE0",
    color: "#88241E",
  },

  badgeWeak: {
    backgroundColor: "#F6E1D9",
    color: "#88241E",
  },

  badgeMuted: {
    backgroundColor: "#F8F8F6",
    color: "#506070",
  },

  metricGrid: {
    marginTop: "28px",
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "16px",
  },

  metricCard: {
    backgroundColor: colors.card,
    padding: "24px",
    borderBottom: `6px solid ${colors.accent}`,
  },

  metricLabel: {
    margin: 0,
    color: colors.muted,
    fontSize: "12px",
    fontWeight: 900,
    letterSpacing: "0.1em",
  },

  metricValue: {
    margin: "12px 0 0",
    color: colors.text,
    fontSize: "30px",
    lineHeight: 1,
    fontWeight: 900,
    wordBreak: "break-word",
  },

  metricHelper: {
    margin: "10px 0 0",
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
    margin: "16px 0 0",
    color: colors.text,
    fontSize: "30px",
    lineHeight: 1,
    fontWeight: 900,
    letterSpacing: "-0.035em",
  },

  infoRows: {
    marginTop: "28px",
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
    fontSize: "15px",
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
    fontSize: "15px",
    fontWeight: 900,
    textAlign: "right",
    wordBreak: "break-word",
  },

  section: {
    backgroundColor: colors.card,
    padding: "30px",
    borderBottom: `6px solid ${colors.accent}`,
  },

  sectionTitle: {
    margin: "16px 0 0",
    color: colors.text,
    fontSize: "30px",
    lineHeight: 1.08,
    fontWeight: 900,
    letterSpacing: "-0.035em",
  },

  evidenceGrid: {
    marginTop: "28px",
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "16px",
  },

  evidenceCard: {
    backgroundColor: colors.white,
    padding: "22px",
  },

  evidenceTitle: {
    margin: 0,
    color: colors.text,
    fontSize: "15px",
    fontWeight: 900,
  },

  evidenceValue: {
    margin: "12px 0 0",
    color: colors.accent,
    fontSize: "30px",
    lineHeight: 1,
    fontWeight: 900,
  },

  evidenceDescription: {
    margin: "12px 0 0",
    color: colors.muted,
    fontSize: "13px",
    lineHeight: 1.55,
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

function formatNumber(value: unknown, digits = 4): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return String(Number(value.toFixed(digits)));
}

function asRecord(value: unknown): BackendRecord | null {
  if (!value || typeof value !== "object") return null;
  return value as BackendRecord;
}

function getResultMeta(result: LinearRegionResult | null): BackendRecord | null {
  return asRecord(result?.meta);
}

function getStartPoint(result: LinearRegionResult | null): BackendRecord | null {
  return asRecord(result?.startPointDetection);
}

function getNumberField(
  record: BackendRecord | null,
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
  record: BackendRecord | null,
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
  const meta = getResultMeta(result);

  return (
    getNumberField(startPoint, [
      "selectedStartIndex",
      "selectedStartRow",
      "detectedStartIndex",
      "startIndex",
      "startRow",
    ]) ?? getNumberField(meta, ["startupCutoffIndex", "startIndex", "startRow"])
  );
}

function getOriginalStartIndex(
  result: LinearRegionResult | null
): number | undefined {
  const startPoint = getStartPoint(result);

  return getNumberField(startPoint, [
    "originalStartIndex",
    "originalStartRow",
    "originalIndex",
    "sourceStartIndex",
    "sourceRow",
  ]);
}

function getRejectedStartupRows(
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

function getConfidence(result: LinearRegionResult | null): number | undefined {
  const startPoint = getStartPoint(result);

  return getNumberField(startPoint, ["confidence", "confidenceScore", "score"]);
}

function getDetectionMethod(result: LinearRegionResult | null): string {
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

function getBackendExplanation(result: LinearRegionResult | null): string {
  const startPoint = getStartPoint(result);

  return (
    getStringField(startPoint, [
      "explanation",
      "summary",
      "reason",
      "message",
    ]) ?? "The backend returned start-point values for the selected filtration start."
  );
}

function getStartTime(result: LinearRegionResult | null): number | undefined {
  const startPoint = getStartPoint(result);

  return getNumberField(startPoint, [
    "startTimeSeconds",
    "startTimeS",
    "startTime",
    "time",
  ]);
}

function getStartMass(result: LinearRegionResult | null): number | undefined {
  const startPoint = getStartPoint(result);

  return getNumberField(startPoint, ["startMassG", "startMass", "mass"]);
}

function getStartVolume(result: LinearRegionResult | null): number | undefined {
  const startPoint = getStartPoint(result);

  return getNumberField(startPoint, [
    "startVolumeMl",
    "startVolumeML",
    "startVolume",
    "volume",
  ]);
}

function getMetaNumber(
  result: LinearRegionResult | null,
  keys: string[]
): number | undefined {
  return getNumberField(getResultMeta(result), keys);
}

function getConfidenceState(confidence: number | undefined): {
  label: string;
  style: CSSProperties;
} {
  if (typeof confidence !== "number" || !Number.isFinite(confidence)) {
    return {
      label: "Not returned",
      style: {
        ...styles.badge,
        ...styles.badgeMuted,
      },
    };
  }

  if (confidence >= 80) {
    return {
      label: "Strong",
      style: {
        ...styles.badge,
        ...styles.badgeStrong,
      },
    };
  }

  if (confidence >= 50) {
    return {
      label: "Review",
      style: {
        ...styles.badge,
        ...styles.badgeReview,
      },
    };
  }

  return {
    label: "Weak",
    style: {
      ...styles.badge,
      ...styles.badgeWeak,
    },
  };
}

export default function StartPointDetectionTab({
  result,
}: StartPointDetectionTabProps) {
  const startPoint = getStartPoint(result);

  if (!result) {
    return (
      <EmptyState
        title="No backend result returned"
        description="The analysis API has not returned a LinearRegionResult yet."
      />
    );
  }

  const selectedStartIndex = getSelectedStartIndex(result);
  const originalStartIndex = getOriginalStartIndex(result);
  const rejectedStartupRows = getRejectedStartupRows(result);
  const confidence = getConfidence(result);
  const confidenceState = getConfidenceState(confidence);
  const detectionMethod = getDetectionMethod(result);
  const explanation = getBackendExplanation(result);
  const startVolume = getStartVolume(result);
  const startTime = getStartTime(result);
  const startMass = getStartMass(result);

  if (!startPoint) {
    const startupCutoffIndex = getMetaNumber(result, ["startupCutoffIndex"]);
    const windowMinSize = getMetaNumber(result, ["windowMinSize"]);
    const windowMaxSize = getMetaNumber(result, ["windowMaxSize"]);

    return (
      <div style={styles.shell}>
        <section style={styles.section}>
          <h3 style={styles.sectionTitle}>Returned metadata</h3>

          <p style={styles.bodyText}>
            The backend result did not include a dedicated startPointDetection
            object. Only returned metadata is displayed below.
          </p>

          <div style={styles.evidenceGrid}>
            <EvidenceCard
              title="Startup cutoff index"
              value={
                typeof startupCutoffIndex === "number"
                  ? String(startupCutoffIndex)
                  : "—"
              }
              description="result.meta.startupCutoffIndex"
            />

            <EvidenceCard
              title="Window min size"
              value={
                typeof windowMinSize === "number" ? String(windowMinSize) : "—"
              }
              description="result.meta.windowMinSize"
            />

            <EvidenceCard
              title="Window max size"
              value={
                typeof windowMaxSize === "number" ? String(windowMaxSize) : "—"
              }
              description="result.meta.windowMaxSize"
            />
          </div>
        </section>
      </div>
    );
  }

  return (
    <div style={styles.shell}>
      <section style={styles.topGrid}>
        <div>
          <div style={styles.headerRow}>
            <h4 className="diagnostic-subheading">Start-point detection</h4>
            <span style={confidenceState.style}>{confidenceState.label}</span>
          </div>

          <h3 style={styles.title}>
            {typeof selectedStartIndex === "number"
              ? `Real filtration starts at index ${selectedStartIndex}`
              : "Start index was not returned"}
          </h3>

          <p style={styles.bodyText}>{explanation}</p>

          <div style={styles.metricGrid}>
            <MetricCard
              label="Selected start"
              value={selectedStartIndex ?? "—"}
              helper="Backend start-point index"
            />

            <MetricCard
              label="Original row"
              value={originalStartIndex ?? "—"}
              helper="Backend source row"
            />

            <MetricCard
              label="Confidence"
              value={
                typeof confidence === "number"
                  ? `${formatNumber(confidence, 0)}/100`
                  : "—"
              }
              helper="Backend confidence"
            />
          </div>
        </div>

        <aside style={styles.aside}>
          <h4 style={styles.asideTitle}>
            {typeof rejectedStartupRows === "number"
              ? `${rejectedStartupRows} row(s)`
              : "—"}
          </h4>

          <div style={styles.infoRows}>
            <InfoRow label="Method" value={detectionMethod} />

            <InfoRow
              label="Rows removed"
              value={
                typeof rejectedStartupRows === "number"
                  ? String(rejectedStartupRows)
                  : "—"
              }
            />

            <InfoRow
              label="Start volume"
              value={
                typeof startVolume === "number"
                  ? `${formatNumber(startVolume, 4)} mL`
                  : "—"
              }
            />

            <InfoRow
              label="Start time"
              value={
                typeof startTime === "number"
                  ? `${formatNumber(startTime, 4)} s`
                  : "—"
              }
            />

            <InfoRow
              label="Start mass"
              value={
                typeof startMass === "number"
                  ? `${formatNumber(startMass, 4)} g`
                  : "—"
              }
            />
          </div>
        </aside>
      </section>

      <section style={styles.section}>
        <h4 style={styles.sectionTitle}>Returned start-point fields</h4>

        <div style={styles.evidenceGrid}>
          <EvidenceCard
            title="Rows removed"
            value={
              typeof rejectedStartupRows === "number"
                ? `${rejectedStartupRows}`
                : "—"
            }
            description="rejectedStartupRows / removedStartupRows"
          />

          <EvidenceCard
            title="Selected index"
            value={
              typeof selectedStartIndex === "number"
                ? `${selectedStartIndex}`
                : "—"
            }
            description="selectedStartIndex / selectedStartRow"
          />

          <EvidenceCard
            title="Confidence"
            value={
              typeof confidence === "number"
                ? `${formatNumber(confidence, 0)}/100`
                : "—"
            }
            description="confidence / confidenceScore / score"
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

function EvidenceCard({
  title,
  value,
  description,
}: {
  title: string;
  value: string;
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