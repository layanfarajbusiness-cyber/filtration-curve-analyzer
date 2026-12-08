"use client";

import type { CSSProperties } from "react";
import type { FilterInputPoint } from "../../../lib/filter-engine/types";
import type { ParserDiagnosticReport } from "../../../utils/excel/parserDiagnostics";

type ParserDiagnosticsTabProps = {
  diagnostics: ParserDiagnosticReport | null;
  rows: FilterInputPoint[];
};

const styles: Record<string, CSSProperties> = {
  shell: {
    width: "100%",
  },

  topGrid: {
    display: "grid",
    gridTemplateColumns: "1.1fr 0.9fr",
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
    backgroundColor: "#F8F8F6",
    padding: "26px 24px",
    borderBottom: "6px solid #126985",
  },

  metricLabel: {
    margin: 0,
    color: "#506070",
    fontSize: "12px",
    fontWeight: 900,
    letterSpacing: "0.08em",
  },

  metricValue: {
    margin: "14px 0 0",
    color: "#063247",
    fontSize: "30px",
    lineHeight: 1.05,
    fontWeight: 900,
    wordBreak: "break-word",
  },

  metricHelper: {
    margin: "10px 0 0",
    color: "#506070",
    fontSize: "13px",
    lineHeight: 1.45,
    fontWeight: 700,
  },

  aside: {
    backgroundColor: "#F8F8F6",
    padding: "30px",
    borderBottom: "6px solid #126985",
  },

  rows: {
    marginTop: "24px",
    display: "grid",
    gap: "12px",
  },

  row: {
    display: "grid",
    gridTemplateColumns: "auto 1fr auto",
    alignItems: "center",
    gap: "14px",
    paddingBottom: "10px",
  },

  rowLabel: {
    margin: 0,
    color: "#506070",
    fontSize: "12px",
    fontWeight: 900,
    letterSpacing: "0.06em",
    whiteSpace: "nowrap",
  },

  rowLine: {
    height: "1px",
    borderBottom: "2px dashed #977B87",
    transform: "translateY(2px)",
  },

  rowValue: {
    margin: 0,
    color: "#063247",
    fontSize: "15px",
    fontWeight: 900,
    textAlign: "right",
    wordBreak: "break-word",
  },

  empty: {
    backgroundColor: "#F8F8F6",
    padding: "56px 38px",
    textAlign: "center",
    borderBottom: "6px solid #126985",
  },

  emptyTitle: {
    margin: 0,
    color: "#063247",
    fontSize: "28px",
    fontWeight: 900,
  },

  emptyText: {
    margin: "14px auto 0",
    maxWidth: "680px",
    color: "#506070",
    fontSize: "15px",
    lineHeight: 1.6,
  },
};

function valueOrDash(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

function formatDetectedFormat(format: string | undefined): string {
  switch (format) {
    case "standard-filtration":
      return "Standard filtration";
    case "scale-export":
      return "Scale export";
    case "unknown":
      return "Unknown";
    default:
      return format ?? "—";
  }
}

function getAcceptedPercent(diagnostics: ParserDiagnosticReport): string {
  if (diagnostics.totalRawRows <= 0) return "—";

  return `${((diagnostics.parsedRows / diagnostics.totalRawRows) * 100).toFixed(
    1
  )}%`;
}

function getRejectedPercent(diagnostics: ParserDiagnosticReport): string {
  if (diagnostics.totalRawRows <= 0) return "—";

  return `${(
    (diagnostics.rejectedRows / diagnostics.totalRawRows) *
    100
  ).toFixed(1)}%`;
}

function getMappedHeaderCount(diagnostics: ParserDiagnosticReport): number {
  return Object.values(diagnostics.headerMapping ?? {}).filter(
    (value) => value !== undefined && value !== null && value !== ""
  ).length;
}

export default function ParserDiagnosticsTab({
  diagnostics,
  rows,
}: ParserDiagnosticsTabProps) {
  if (!diagnostics) {
    return (
      <EmptyState
        title="No parser diagnostics returned"
        description="The current analysis draft does not include parser diagnostics. No file-level parser values are available to display."
      />
    );
  }

  return (
    <div style={styles.shell}>
      <div style={styles.topGrid}>
        <section>
          <h3 style={styles.headline}>
            {formatDetectedFormat(diagnostics.detectedFormat)}
          </h3>

          <p style={styles.explanation}>
            Parsed {diagnostics.parsedRows} of {diagnostics.totalRawRows} raw
            row(s). {diagnostics.rejectedRows} row(s) were rejected before the
            analysis engine received {rows.length} row(s).
          </p>

          <div style={styles.metricGrid}>
            <MetricCard
              label="Detected format"
              value={formatDetectedFormat(diagnostics.detectedFormat)}
              helper={`File extension: ${valueOrDash(
                diagnostics.fileExtension
              )}`}
            />

            <MetricCard
              label="Accepted rows"
              value={diagnostics.parsedRows}
              helper={`${getAcceptedPercent(diagnostics)} accepted from ${diagnostics.totalRawRows} raw row(s)`}
            />

            <MetricCard
              label="Rejected rows"
              value={diagnostics.rejectedRows}
              helper={`${getRejectedPercent(diagnostics)} rejected from ${diagnostics.totalRawRows} raw row(s)`}
            />
          </div>
        </section>

        <aside style={styles.aside}>
          <h4 className="diagnostic-subheading">Source data</h4>

          <div style={styles.rows}>
            <InfoRow label="File name" value={valueOrDash(diagnostics.fileName)} />

            <InfoRow
              label="Extension"
              value={valueOrDash(diagnostics.fileExtension)}
            />

            <InfoRow label="Sheet" value={valueOrDash(diagnostics.sheetName)} />

            <InfoRow label="Raw rows" value={String(diagnostics.totalRawRows)} />

            <InfoRow label="Parsed rows" value={String(diagnostics.parsedRows)} />

            <InfoRow label="Engine rows" value={String(rows.length)} />

            <InfoRow
              label="Mapped headers"
              value={String(getMappedHeaderCount(diagnostics))}
            />

            <InfoRow
              label="Missing headers"
              value={String(diagnostics.missingHeaders.length)}
            />

            <InfoRow
              label="Parser warnings"
              value={String(diagnostics.warnings.length)}
            />

            <InfoRow
              label="Rejected samples"
              value={String(diagnostics.rejectedRowSamples.length)}
            />
          </div>
        </aside>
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
    <div style={styles.row}>
      <p style={styles.rowLabel}>{label}</p>
      <span style={styles.rowLine} />
      <p style={styles.rowValue}>{value}</p>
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