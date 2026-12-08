"use client";

import type { CSSProperties } from "react";
import type { LinearRegionResult } from "../../../lib/filter-engine/types";

type AdaptiveThresholdTabProps = {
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

  badgeGood: {
    backgroundColor: "#E4EDE1",
    color: "#36523A",
  },

  badgeInfo: {
    backgroundColor: "#E3F1F4",
    color: "#126985",
  },

  badgeReview: {
    backgroundColor: "#F8EAE0",
    color: "#88241E",
  },

  badgeWarn: {
    backgroundColor: "#F8EAE0",
    color: "#88241E",
  },

  badgeDanger: {
    backgroundColor: "#F6E1D9",
    color: "#88241E",
  },

  badgeMuted: {
    backgroundColor: "#F8F8F6",
    color: "#506070",
  },

  metricGrid3: {
    marginTop: "30px",
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "16px",
  },

  metricGrid4: {
    marginTop: "28px",
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: "16px",
  },

  metricGrid5: {
    marginTop: "28px",
    display: "grid",
    gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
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

  reasonList: {
    marginTop: "28px",
    display: "grid",
    gap: "16px",
  },

  reasonCard: {
    backgroundColor: "#FFFFFF",
    padding: "22px",
    boxShadow: "0 10px 26px rgba(15, 23, 42, 0.035)",
  },

  reasonHeader: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "12px",
  },

  reasonCode: {
    margin: 0,
    color: "#063247",
    fontFamily:
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: "14px",
    fontWeight: 900,
  },

  reasonMessage: {
    margin: "14px 0 0",
    color: "#506070",
    fontSize: "14px",
    lineHeight: 1.6,
  },

  reasonValues: {
    marginTop: "16px",
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "12px",
  },

  infoBox: {
    backgroundColor: "#F8F8F6",
    padding: "16px",
  },

  empty: {
    border: "1px dashed #D7E3E7",
    backgroundColor: "#F8F8F6",
    padding: "48px 32px",
    textAlign: "center",
  },

  smallEmpty: {
    marginTop: "28px",
    border: "1px dashed #D7E3E7",
    backgroundColor: "#FFFFFF",
    padding: "32px 24px",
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

function formatBoolean(value: boolean | undefined): string {
  if (typeof value !== "boolean") return "—";
  return value ? "Yes" : "No";
}

function getModeState(mode: string | undefined): {
  label: string;
  style: CSSProperties;
  headline: string;
} {
  switch (mode) {
    case "strict":
      return {
        label: "Strict",
        style: { ...styles.badge, ...styles.badgeGood },
        headline: "Strict threshold was kept",
      };

    case "slightly_relaxed":
      return {
        label: "Slightly relaxed",
        style: { ...styles.badge, ...styles.badgeInfo },
        headline: "Threshold was slightly relaxed",
      };

    case "relaxed":
      return {
        label: "Relaxed",
        style: { ...styles.badge, ...styles.badgeReview },
        headline: "Threshold was relaxed",
      };

    case "review_only":
      return {
        label: "Review only",
        style: { ...styles.badge, ...styles.badgeWarn },
        headline: "Engineering review is required",
      };

    case "blocked":
      return {
        label: "Blocked",
        style: { ...styles.badge, ...styles.badgeDanger },
        headline: "Automatic detection was blocked",
      };

    default:
      return {
        label: "Not returned",
        style: { ...styles.badge, ...styles.badgeMuted },
        headline: "Adaptive threshold result was not returned",
      };
  }
}

function getNoiseState(noiseLevel: string | undefined): {
  label: string;
  style: CSSProperties;
} {
  switch (noiseLevel) {
    case "clean":
      return {
        label: "Clean",
        style: { ...styles.badge, ...styles.badgeGood },
      };

    case "low":
      return {
        label: "Low",
        style: { ...styles.badge, ...styles.badgeInfo },
      };

    case "moderate":
      return {
        label: "Moderate",
        style: { ...styles.badge, ...styles.badgeReview },
      };

    case "high":
      return {
        label: "High",
        style: { ...styles.badge, ...styles.badgeWarn },
      };

    case "severe":
      return {
        label: "Severe",
        style: { ...styles.badge, ...styles.badgeDanger },
      };

    default:
      return {
        label: "—",
        style: { ...styles.badge, ...styles.badgeMuted },
      };
  }
}

function getReasonBadgeStyle(severity: string | undefined): CSSProperties {
  if (severity === "high") return { ...styles.badge, ...styles.badgeDanger };
  if (severity === "medium") return { ...styles.badge, ...styles.badgeReview };
  if (severity === "low") return { ...styles.badge, ...styles.badgeInfo };
  return { ...styles.badge, ...styles.badgeMuted };
}

function formatReasonCode(code: string): string {
  return code
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default function AdaptiveThresholdTab({
  result,
}: AdaptiveThresholdTabProps) {
  const adaptive = result?.adaptiveThreshold;
  const modeState = getModeState(adaptive?.mode);
  const noiseState = getNoiseState(adaptive?.noiseLevel);

  if (!result) {
    return (
      <EmptyState
        title="No backend result returned"
        description="The analysis API has not returned a LinearRegionResult yet."
      />
    );
  }

  if (!adaptive) {
    return (
      <EmptyState
        title="Adaptive threshold was not returned"
        description="The backend result does not include adaptiveThreshold."
      />
    );
  }

  return (
    <div style={styles.shell}>
      <section style={styles.topGrid}>
        <div>
          <div style={styles.headerRow}>
            <h4 className="diagnostic-subheading">Adaptive threshold</h4>
            <span style={modeState.style}>{modeState.label}</span>
            <span style={noiseState.style}>Noise: {noiseState.label}</span>
          </div>

          <h3 style={styles.title}>{modeState.headline}</h3>

          <p style={styles.bodyText}>{adaptive.explanation ?? "—"}</p>

          <div style={styles.metricGrid3}>
            <MetricCard
              label="R² threshold used"
              value={formatNumber(adaptive.r2Threshold, 6)}
              helper="Backend r2Threshold"
            />

            <MetricCard
              label="Original strict"
              value={formatNumber(adaptive.originalStrictR2Threshold, 6)}
              helper="Backend originalStrictR2Threshold"
            />

            <MetricCard
              label="Original relaxed"
              value={formatNumber(adaptive.originalRelaxedR2Threshold, 6)}
              helper="Backend originalRelaxedR2Threshold"
            />
          </div>
        </div>

        <aside style={styles.aside}>
          <h4 style={styles.asideTitle}>
            {adaptive.automaticDetectionBlocked
              ? "Blocked"
              : adaptive.engineerReviewRequired
                ? "Review"
                : "Usable"}
          </h4>

          <div style={styles.infoRows}>
            <InfoRow label="Enabled" value={formatBoolean(adaptive.enabled)} />

            <InfoRow
              label="Threshold relaxed"
              value={formatBoolean(adaptive.thresholdWasRelaxed)}
            />

            <InfoRow
              label="Engineer review"
              value={formatBoolean(adaptive.engineerReviewRequired)}
            />

            <InfoRow
              label="Automatic blocked"
              value={formatBoolean(adaptive.automaticDetectionBlocked)}
            />

            <InfoRow
              label="Confidence modifier"
              value={formatNumber(adaptive.confidenceModifier, 2)}
            />
          </div>
        </aside>
      </section>

      <section style={styles.section}>
        <h4 style={styles.sectionTitle}>Returned threshold values</h4>

        <div style={styles.metricGrid4}>
          <EvidenceCard
            title="Strict baseline"
            value={formatNumber(adaptive.originalStrictR2Threshold, 6)}
            description="Backend originalStrictR2Threshold."
          />

          <EvidenceCard
            title="Relaxed baseline"
            value={formatNumber(adaptive.originalRelaxedR2Threshold, 6)}
            description="Backend originalRelaxedR2Threshold."
          />

          <EvidenceCard
            title="Active threshold"
            value={formatNumber(adaptive.r2Threshold, 6)}
            description="Backend r2Threshold."
          />

          <EvidenceCard
            title="Mode"
            value={modeState.label}
            description="Backend adaptive mode."
          />
        </div>
      </section>

      <section style={styles.section}>
        <h4 style={styles.sectionTitle}>
          {adaptive.reasons.length} backend reason
          {adaptive.reasons.length === 1 ? "" : "s"}
        </h4>

        {adaptive.reasons.length > 0 ? (
          <div style={styles.reasonList}>
            {adaptive.reasons.map((reason, index) => (
              <article
                key={`${reason.code}-${index}`}
                style={styles.reasonCard}
              >
                <div style={styles.reasonHeader}>
                  <span style={getReasonBadgeStyle(reason.severity)}>
                    {reason.severity}
                  </span>

                  <p style={styles.reasonCode}>
                    {formatReasonCode(reason.code)}
                  </p>
                </div>

                <p style={styles.reasonMessage}>{reason.message}</p>

                {(typeof reason.actualValue === "number" ||
                  typeof reason.thresholdValue === "number") && (
                  <div style={styles.reasonValues}>
                    <InfoBox
                      label="Actual value"
                      value={formatNumber(reason.actualValue, 6)}
                    />

                    <InfoBox
                      label="Threshold value"
                      value={formatNumber(reason.thresholdValue, 6)}
                    />
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <SmallEmptyState message="No adaptive-threshold reasons were returned by the backend." />
        )}
      </section>

      <section style={styles.section}>
        <h4 style={styles.sectionTitle}>Industrial threshold meaning</h4>

        <div style={styles.metricGrid5}>
          <InterpretationCard
            title="Strict"
            description="Clean data; backend kept the strict threshold."
          />

          <InterpretationCard
            title="Slightly relaxed"
            description="Minor noise; backend applied limited relaxation."
          />

          <InterpretationCard
            title="Relaxed"
            description="More noise; backend lowered the active threshold."
          />

          <InterpretationCard
            title="Review only"
            description="Backend allows review but not automatic acceptance."
          />

          <InterpretationCard
            title="Blocked"
            description="Backend blocked automatic detection."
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
    <div style={styles.metricCard}>
      <p style={styles.metricLabel}>{title}</p>
      <p style={styles.metricValue}>{value}</p>
      <p style={styles.metricHelper}>{description}</p>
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
    <div style={styles.metricCard}>
      <p style={styles.metricLabel}>{title}</p>
      <p style={styles.metricHelper}>{description}</p>
    </div>
  );
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.infoBox}>
      <p style={styles.metricLabel}>{label}</p>
      <p style={styles.infoValue}>{value}</p>
    </div>
  );
}

function SmallEmptyState({ message }: { message: string }) {
  return (
    <div style={styles.smallEmpty}>
      <p style={styles.emptyText}>{message}</p>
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