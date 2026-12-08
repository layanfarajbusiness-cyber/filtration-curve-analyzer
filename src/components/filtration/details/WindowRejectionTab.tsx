"use client";

import type { CSSProperties } from "react";
import type {
  LinearRegionResult,
  WindowRejectionRecord,
  WindowRejectionReasonCode,
  WindowRejectionReport,
} from "../../../lib/filter-engine/types";

type WindowRejectionTabProps = {
  result: LinearRegionResult | null;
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

  metricGrid4: {
    marginTop: "30px",
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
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

  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: "22px",
    alignItems: "flex-end",
  },

  sectionTitle: {
    margin: "16px 0 0",
    color: "#063247",
    fontSize: "34px",
    lineHeight: 1.05,
    fontWeight: 900,
    letterSpacing: "-0.04em",
  },

  sectionHelper: {
    margin: 0,
    maxWidth: "430px",
    color: "#506070",
    fontSize: "14px",
    lineHeight: 1.6,
    fontWeight: 800,
    textAlign: "right",
  },

  reasonGrid: {
    marginTop: "28px",
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: "16px",
  },

  reasonCard: {
    backgroundColor: "#FFFFFF",
    padding: "22px",
    boxShadow: "0 10px 26px rgba(15, 23, 42, 0.035)",
  },

  reasonTitle: {
    margin: 0,
    color: "#063247",
    fontFamily:
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: "13px",
    lineHeight: 1.45,
    fontWeight: 900,
  },

  reasonCount: {
    margin: "12px 0 0",
    color: "#126985",
    fontSize: "32px",
    lineHeight: 1,
    fontWeight: 900,
  },

  progressTrack: {
    marginTop: "16px",
    height: "8px",
    width: "100%",
    overflow: "hidden",
    borderRadius: "999px",
    backgroundColor: "#D7E3E7",
  },

  progressFill: {
    height: "100%",
    borderRadius: "999px",
    backgroundColor: "#126985",
  },

  recordList: {
    marginTop: "28px",
    display: "grid",
    gap: "18px",
  },

  recordCard: {
    display: "grid",
    gridTemplateColumns: "110px 1fr 1.3fr",
    gap: "24px",
    backgroundColor: "#FFFFFF",
    padding: "24px",
    boxShadow: "0 10px 26px rgba(15, 23, 42, 0.035)",
  },

  statusColumn: {
    minWidth: 0,
  },

  rankLabel: {
    margin: 0,
    color: "#506070",
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "0.14em",
  },

  windowTitle: {
    margin: "10px 0 0",
    color: "#063247",
    fontSize: "32px",
    lineHeight: 1,
    fontWeight: 900,
    letterSpacing: "-0.04em",
  },

  badge: {
    display: "inline-flex",
    borderRadius: "999px",
    padding: "7px 12px",
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "0.08em",
  },

  badgeSelected: {
    backgroundColor: "#126985",
    color: "#FFFFFF",
  },

  badgeAccepted: {
    backgroundColor: "#E3F1F4",
    color: "#126985",
  },

  badgeCandidate: {
    backgroundColor: "#F8EAE0",
    color: "#88241E",
  },

  badgeRejected: {
    backgroundColor: "#F6E1D9",
    color: "#88241E",
  },

  badgeMuted: {
    backgroundColor: "#F8F8F6",
    color: "#506070",
  },

  miniMetricGrid: {
    marginTop: "22px",
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "12px",
  },

  miniMetric: {
    backgroundColor: "#F8F8F6",
    padding: "16px",
  },

  miniMetricLabel: {
    margin: 0,
    color: "#506070",
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "0.12em",
  },

  miniMetricValue: {
    margin: "8px 0 0",
    color: "#063247",
    fontFamily:
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: "15px",
    fontWeight: 900,
  },

  detailGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "12px 18px",
  },

  checks: {
    gridColumn: "1 / -1",
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    marginTop: "4px",
  },

  checkBadge: {
    display: "inline-flex",
    borderRadius: "999px",
    padding: "7px 11px",
    fontSize: "12px",
    fontWeight: 900,
  },

  checkPass: {
    backgroundColor: "#E4EDE1",
    color: "#36523A",
  },

  checkFail: {
    backgroundColor: "#F6E1D9",
    color: "#88241E",
  },

  checkUnknown: {
    backgroundColor: "#F8F8F6",
    color: "#506070",
  },

  reasonsBox: {
    gridColumn: "1 / -1",
    marginTop: "4px",
    display: "grid",
    gap: "10px",
  },

  reasonItem: {
    backgroundColor: "#F8F8F6",
    padding: "14px",
  },

  reasonHeader: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "8px",
  },

  reasonMessage: {
    margin: "10px 0 0",
    color: "#506070",
    fontSize: "12px",
    lineHeight: 1.55,
    fontWeight: 700,
  },

  reasonValues: {
    margin: "8px 0 0",
    color: "#506070",
    fontFamily:
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: "12px",
    lineHeight: 1.5,
  },

  evidenceGrid: {
    marginTop: "28px",
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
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

  evidenceDescription: {
    margin: "12px 0 0",
    color: "#506070",
    fontSize: "13px",
    lineHeight: 1.55,
    fontWeight: 700,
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

function formatPercent(value: number | undefined | null, digits = 2): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${formatNumber(value * 100, digits)}%`;
}

function formatReasonCode(code: WindowRejectionReasonCode): string {
  switch (code) {
    case "STARTUP_ZONE":
      return "Startup zone";
    case "TOO_SHORT":
      return "Too short";
    case "TOO_LONG":
      return "Too long";
    case "CURVATURE_TOO_HIGH":
      return "Curvature too high";
    case "REGRESSION_FAILED":
      return "Regression failed";
    case "NEGATIVE_OR_ZERO_SLOPE":
      return "Negative/zero slope";
    case "LOW_R2":
      return "Low R²";
    case "HIGH_RESIDUALS":
      return "High residuals";
    case "RANSAC_DISAGREEMENT":
      return "RANSAC disagreement";
    case "LOW_EXPERT_SCORE":
      return "Low expert score";
    case "NOT_SELECTED":
      return "Not selected";
    case "UNKNOWN":
      return "Unknown";
    default:
      return code;
  }
}

function getStatusBadge(status: WindowRejectionRecord["status"]): {
  label: string;
  style: CSSProperties;
} {
  switch (status) {
    case "selected":
      return {
        label: "Selected",
        style: { ...styles.badge, ...styles.badgeSelected },
      };

    case "accepted":
      return {
        label: "Accepted",
        style: { ...styles.badge, ...styles.badgeAccepted },
      };

    case "candidate":
      return {
        label: "Candidate",
        style: { ...styles.badge, ...styles.badgeCandidate },
      };

    case "rejected":
      return {
        label: "Rejected",
        style: { ...styles.badge, ...styles.badgeRejected },
      };

    default:
      return {
        label: "Unknown",
        style: { ...styles.badge, ...styles.badgeMuted },
      };
  }
}

function getReasonBadgeStyle(
  severity: WindowRejectionRecord["reasons"][number]["severity"]
): CSSProperties {
  switch (severity) {
    case "high":
      return { ...styles.badge, ...styles.badgeRejected };
    case "medium":
      return { ...styles.badge, ...styles.badgeCandidate };
    case "low":
      return { ...styles.badge, ...styles.badgeAccepted };
    default:
      return { ...styles.badge, ...styles.badgeMuted };
  }
}

function getTopRecords(report: WindowRejectionReport): WindowRejectionRecord[] {
  return [...report.records]
    .sort((a, b) => {
      const statusPriority = {
        selected: 4,
        accepted: 3,
        candidate: 2,
        rejected: 1,
      } as const;

      const aPriority = statusPriority[a.status] ?? 0;
      const bPriority = statusPriority[b.status] ?? 0;

      if (bPriority !== aPriority) return bPriority - aPriority;

      if ((b.expertScore ?? 0) !== (a.expertScore ?? 0)) {
        return (b.expertScore ?? 0) - (a.expertScore ?? 0);
      }

      if ((b.r2 ?? 0) !== (a.r2 ?? 0)) {
        return (b.r2 ?? 0) - (a.r2 ?? 0);
      }

      return b.size - a.size;
    })
    .slice(0, 80);
}

export default function WindowRejectionTab({
  result,
}: WindowRejectionTabProps) {
  const report = result?.windowRejectionReport;

  if (!result) {
    return (
      <EmptyState
        title="No backend result returned"
        description="The analysis API has not returned a LinearRegionResult yet."
      />
    );
  }

  if (!report || report.summary.totalWindows === 0) {
    return (
      <EmptyState
        title="No rejection records returned"
        description="The backend result does not include windowRejectionReport records."
      />
    );
  }

  const topRecords = getTopRecords(report);

  return (
    <div style={styles.shell}>
      <section style={styles.topGrid}>
        <div>
          <h3 style={styles.title}>
            {report.summary.totalWindows} scanned window record
            {report.summary.totalWindows === 1 ? "" : "s"}
          </h3>

          <p style={styles.bodyText}>
            These values are returned by the backend window rejection report.
            The UI only formats the returned decisions, scores, checks, and
            reasons.
          </p>

          <div style={styles.metricGrid4}>
            <MetricCard
              label="Total"
              value={report.summary.totalWindows}
              helper="Returned window records"
            />

            <MetricCard
              label="Rejected"
              value={report.summary.rejectedWindows}
              helper="Failed backend checks"
            />

            <MetricCard
              label="Accepted"
              value={report.summary.acceptedWindows}
              helper="Passed threshold"
            />

            <MetricCard
              label="Selected"
              value={report.summary.selectedWindows}
              helper="Final selected window"
            />
          </div>
        </div>

        <aside style={styles.aside}>
          <h4 style={styles.asideTitle}>
            {report.summary.topReasons.length} reason
            {report.summary.topReasons.length === 1 ? "" : "s"}
          </h4>

          <div style={styles.infoRows}>
            {report.summary.topReasons.length > 0 ? (
              report.summary.topReasons.slice(0, 8).map((reason) => (
                <InfoRow
                  key={reason.code}
                  label={formatReasonCode(reason.code)}
                  value={String(reason.count)}
                />
              ))
            ) : (
              <p style={styles.bodyText}>No rejection reasons were recorded.</p>
            )}
          </div>
        </aside>
      </section>

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h4 className="diagnostic-subheading">Rejection counts</h4>
            <h4 style={styles.sectionTitle}>Reason distribution</h4>
          </div>

          <p style={styles.sectionHelper}>
            Counts are produced by the backend, not calculated as mock data.
          </p>
        </div>

        <div style={styles.reasonGrid}>
          {Object.entries(report.summary.rejectionCountsByReason).map(
            ([code, count]) => {
              if (count === 0) return null;

              return (
                <ReasonCountCard
                  key={code}
                  code={code as WindowRejectionReasonCode}
                  count={count}
                  total={report.summary.totalWindows}
                />
              );
            }
          )}
        </div>
      </section>

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h4 className="diagnostic-subheading">Window records</h4>
            <h4 style={styles.sectionTitle}>Backend decision cards</h4>
          </div>

          <p style={styles.sectionHelper}>
            Showing top {topRecords.length} record
            {topRecords.length === 1 ? "" : "s"}.
          </p>
        </div>

        <div style={styles.recordList}>
          {topRecords.map((record, index) => {
            const badge = getStatusBadge(record.status);

            return (
              <article
                key={`${record.startIndex}-${record.endIndex}-${record.status}-${index}`}
                style={styles.recordCard}
              >
                <div style={styles.statusColumn}>
                  <p style={styles.rankLabel}>Record</p>
                  <p style={styles.windowTitle}>#{index + 1}</p>
                  <span style={badge.style}>{badge.label}</span>
                </div>

                <div>
                  <p style={styles.rankLabel}>Window</p>

                  <h5 style={styles.windowTitle}>
                    {record.startIndex}–{record.endIndex}
                  </h5>

                  <div style={styles.miniMetricGrid}>
                    <MiniMetric label="Size" value={record.size} />
                    <MiniMetric
                      label="Score"
                      value={
                        typeof record.expertScore === "number"
                          ? `${record.expertScore}/100`
                          : "—"
                      }
                    />
                  </div>
                </div>

                <div style={styles.detailGrid}>
                  <InfoRow
                    label="R²"
                    value={formatNumber(record.r2 ?? record.regression?.r2, 6)}
                  />

                  <InfoRow
                    label="Slope"
                    value={formatNumber(
                      record.slope ?? record.regression?.slope,
                      6
                    )}
                  />

                  <InfoRow
                    label="Intercept"
                    value={formatNumber(
                      record.intercept ?? record.regression?.intercept,
                      6
                    )}
                  />

                  <InfoRow
                    label="Curved ratio"
                    value={formatPercent(record.curvedPointRatio)}
                  />

                  <div style={styles.checks}>
                    <CheckBadge
                      label="Curv"
                      value={record.passedCurvatureCheck}
                    />

                    <CheckBadge label="R²" value={record.passedR2Check} />

                    <CheckBadge
                      label="Slope"
                      value={record.hasPositiveSlope}
                    />
                  </div>

                  {record.reasons.length > 0 ? (
                    <div style={styles.reasonsBox}>
                      {record.reasons.map((reason, reasonIndex) => (
                        <div
                          key={`${reason.code}-${reasonIndex}`}
                          style={styles.reasonItem}
                        >
                          <div style={styles.reasonHeader}>
                            <span style={getReasonBadgeStyle(reason.severity)}>
                              {reason.severity}
                            </span>

                            <span style={styles.reasonTitle}>
                              {formatReasonCode(reason.code)}
                            </span>
                          </div>

                          <p style={styles.reasonMessage}>{reason.message}</p>

                          {(typeof reason.actualValue === "number" ||
                            typeof reason.thresholdValue === "number") && (
                            <p style={styles.reasonValues}>
                              Actual: {formatNumber(reason.actualValue, 6)} ·
                              Threshold:{" "}
                              {formatNumber(reason.thresholdValue, 6)}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section style={styles.section}>
        <h4 style={styles.sectionTitle}>How to read the backend status</h4>

        <div style={styles.evidenceGrid}>
          <EvidenceCard
            title="Rejected"
            description="The window failed a returned backend check."
          />

          <EvidenceCard
            title="Candidate"
            description="The window survived early checks but was not accepted or selected."
          />

          <EvidenceCard
            title="Accepted"
            description="The window passed the active backend threshold."
          />

          <EvidenceCard
            title="Selected"
            description="The final region selected by the backend result."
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
      <p style={styles.infoValue}>{value}</p>
    </div>
  );
}

function MiniMetric({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div style={styles.miniMetric}>
      <p style={styles.miniMetricLabel}>{label}</p>
      <p style={styles.miniMetricValue}>{value}</p>
    </div>
  );
}

function ReasonCountCard({
  code,
  count,
  total,
}: {
  code: WindowRejectionReasonCode;
  count: number;
  total: number;
}) {
  const percentage = total > 0 ? (count / total) * 100 : 0;

  return (
    <div style={styles.reasonCard}>
      <p style={styles.reasonTitle}>{formatReasonCode(code)}</p>

      <p style={styles.reasonCount}>{count}</p>

      <p style={styles.metricHelper}>
        {formatNumber(percentage, 1)}% of returned records
      </p>

      <div style={styles.progressTrack}>
        <div
          style={{
            ...styles.progressFill,
            width: `${Math.min(100, Math.max(0, percentage))}%`,
          }}
        />
      </div>
    </div>
  );
}

function CheckBadge({ label, value }: { label: string; value?: boolean }) {
  const style =
    value === true
      ? { ...styles.checkBadge, ...styles.checkPass }
      : value === false
        ? { ...styles.checkBadge, ...styles.checkFail }
        : { ...styles.checkBadge, ...styles.checkUnknown };

  return (
    <span style={style}>
      {label}: {value === true ? "Pass" : value === false ? "Fail" : "—"}
    </span>
  );
}

function EvidenceCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div style={styles.evidenceCard}>
      <p style={styles.evidenceTitle}>{title}</p>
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