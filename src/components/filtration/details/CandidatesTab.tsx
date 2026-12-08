"use client";

import type { CSSProperties } from "react";
import type {
  CandidateWindow,
  LinearRegionResult,
} from "../../../lib/filter-engine/types";

type CandidatesTabProps = {
  result: LinearRegionResult | null;
};

type CandidateRole =
  | "selected"
  | "early-suggestion"
  | "best-review"
  | "alternative"
  | "returned";

type CandidateViewModel = {
  candidate: CandidateWindow;
  key: string;
  roles: CandidateRole[];
};

type ResultWithEarlySuggestion = LinearRegionResult & {
  earlyCandidate?: CandidateWindow | null;
  earlySuggestionCandidate?: CandidateWindow | null;
  beginningCandidate?: CandidateWindow | null;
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
    maxWidth: "760px",
    color: "#063247",
    fontSize: "40px",
    lineHeight: 1.05,
    fontWeight: 900,
    letterSpacing: "-0.045em",
  },

  bodyText: {
    margin: "18px 0 0",
    maxWidth: "760px",
    color: "#506070",
    fontSize: "16px",
    lineHeight: 1.75,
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

  rankingSection: {
    backgroundColor: "#F8F8F6",
    padding: "30px",
  },

  rankingHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: "22px",
    alignItems: "flex-end",
  },

  rankingTitle: {
    margin: "16px 0 0",
    color: "#063247",
    fontSize: "34px",
    lineHeight: 1.05,
    fontWeight: 900,
    letterSpacing: "-0.04em",
  },

  rankingHelper: {
    margin: 0,
    maxWidth: "460px",
    color: "#506070",
    fontSize: "14px",
    lineHeight: 1.6,
    fontWeight: 800,
    textAlign: "right",
  },

  candidateList: {
    marginTop: "28px",
    display: "grid",
    gap: "18px",
  },

  candidateCard: {
    display: "grid",
    gridTemplateColumns: "96px 1fr 1.25fr",
    gap: "24px",
    backgroundColor: "#FFFFFF",
    padding: "24px",
    boxShadow: "0 10px 26px rgba(15, 23, 42, 0.035)",
  },

  rankLabel: {
    margin: 0,
    color: "#506070",
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "0.14em",
  },

  rankValue: {
    margin: "10px 0 0",
    color: "#063247",
    fontSize: "42px",
    lineHeight: 1,
    fontWeight: 900,
  },

  badgeWrap: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    marginTop: "16px",
  },

  badge: {
    display: "inline-flex",
    borderRadius: "999px",
    padding: "7px 12px",
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "0.08em",
  },

  selectedBadge: {
    backgroundColor: "#126985",
    color: "#FFFFFF",
  },

  earlyBadge: {
    backgroundColor: "#F8EAE0",
    color: "#88241E",
  },

  bestBadge: {
    backgroundColor: "#BEE3F8",
    color: "#063247",
  },

  passedBadge: {
    backgroundColor: "#E3F1F4",
    color: "#126985",
  },

  rejectedBadge: {
    backgroundColor: "#F6E1D9",
    color: "#88241E",
  },

  returnedBadge: {
    backgroundColor: "#F8F8F6",
    color: "#506070",
  },

  windowTitle: {
    margin: "10px 0 0",
    color: "#063247",
    fontSize: "32px",
    lineHeight: 1,
    fontWeight: 900,
    letterSpacing: "-0.04em",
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

  rejectionText: {
    gridColumn: "1 / -1",
    margin: "6px 0 0",
    color: "#88241E",
    fontSize: "12px",
    lineHeight: 1.5,
    fontWeight: 800,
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

function formatNumber(value: unknown, digits = 4): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return String(Number(value.toFixed(digits)));
}

function formatPercent(value: unknown, digits = 2): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${formatNumber(value * 100, digits)}%`;
}

function formatBoolean(value: unknown): string {
  if (value === true) return "Pass";
  if (value === false) return "Fail";
  return "—";
}

function getCandidateKey(candidate: CandidateWindow): string {
  return `${candidate.startIndex}-${candidate.endIndex}-${candidate.size}`;
}

function isSameCandidate(
  left: CandidateWindow | null | undefined,
  right: CandidateWindow | null | undefined
): boolean {
  if (!left || !right) return false;
  return getCandidateKey(left) === getCandidateKey(right);
}

function getSelectedCandidate(
  result: LinearRegionResult | null
): CandidateWindow | null {
  if (!result?.success) return null;
  return result.selectedCandidate ?? null;
}

function getBestCandidate(
  result: LinearRegionResult | null
): CandidateWindow | null {
  if (!result) return null;
  if (result.success) return result.selectedCandidate ?? null;
  return result.bestCandidate ?? null;
}

function getEarlyCandidate(
  result: LinearRegionResult | null
): CandidateWindow | null {
  if (!result) return null;

  const extended = result as ResultWithEarlySuggestion;

  return (
    extended.earlyCandidate ??
    extended.earlySuggestionCandidate ??
    extended.beginningCandidate ??
    null
  );
}

function getSelectedKey(result: LinearRegionResult | null): string | null {
  const selectedCandidate = getSelectedCandidate(result);
  return selectedCandidate ? getCandidateKey(selectedCandidate) : null;
}

function pushCandidate(
  map: Map<string, CandidateViewModel>,
  candidate: CandidateWindow | null | undefined,
  role: CandidateRole
): void {
  if (!candidate) return;

  const key = getCandidateKey(candidate);
  const existing = map.get(key);

  if (!existing) {
    map.set(key, {
      candidate,
      key,
      roles: [role],
    });
    return;
  }

  if (!existing.roles.includes(role)) {
    existing.roles.push(role);
  }

  map.set(key, {
    ...existing,
    candidate: {
      ...existing.candidate,
      ...candidate,
      expertScore: candidate.expertScore ?? existing.candidate.expertScore,
      acceptedR2Threshold:
        candidate.acceptedR2Threshold ??
        existing.candidate.acceptedR2Threshold,
      rejectionReasonCodes:
        candidate.rejectionReasonCodes ??
        existing.candidate.rejectionReasonCodes,
    },
  });
}

function collectCandidates(
  result: LinearRegionResult | null
): CandidateViewModel[] {
  if (!result) return [];

  const candidatesByKey = new Map<string, CandidateViewModel>();

  const selectedCandidate = getSelectedCandidate(result);
  const bestCandidate = getBestCandidate(result);
  const earlyCandidate = getEarlyCandidate(result);

  pushCandidate(candidatesByKey, selectedCandidate, "selected");

  if (bestCandidate && !isSameCandidate(bestCandidate, selectedCandidate)) {
    pushCandidate(candidatesByKey, bestCandidate, "best-review");
  }

  if (
    earlyCandidate &&
    !isSameCandidate(earlyCandidate, selectedCandidate) &&
    !isSameCandidate(earlyCandidate, bestCandidate)
  ) {
    pushCandidate(candidatesByKey, earlyCandidate, "early-suggestion");
  }

  for (const candidate of result.alternativeCandidates ?? []) {
    pushCandidate(candidatesByKey, candidate, "alternative");
  }

  return Array.from(candidatesByKey.values()).sort((a, b) => {
    const aIsSelected = a.roles.includes("selected") ? 1 : 0;
    const bIsSelected = b.roles.includes("selected") ? 1 : 0;

    if (bIsSelected !== aIsSelected) return bIsSelected - aIsSelected;

    const aIsEarly = a.roles.includes("early-suggestion") ? 1 : 0;
    const bIsEarly = b.roles.includes("early-suggestion") ? 1 : 0;

    if (bIsEarly !== aIsEarly) return bIsEarly - aIsEarly;

    const scoreA =
      typeof a.candidate.expertScore === "number"
        ? a.candidate.expertScore
        : -Infinity;

    const scoreB =
      typeof b.candidate.expertScore === "number"
        ? b.candidate.expertScore
        : -Infinity;

    if (scoreB !== scoreA) return scoreB - scoreA;

    const r2A =
      typeof a.candidate.regression?.r2 === "number" &&
      Number.isFinite(a.candidate.regression.r2)
        ? a.candidate.regression.r2
        : -Infinity;

    const r2B =
      typeof b.candidate.regression?.r2 === "number" &&
      Number.isFinite(b.candidate.regression.r2)
        ? b.candidate.regression.r2
        : -Infinity;

    if (r2B !== r2A) return r2B - r2A;

    const sizeDifference = b.candidate.size - a.candidate.size;
    if (sizeDifference !== 0) return sizeDifference;

    return a.candidate.startIndex - b.candidate.startIndex;
  });
}

function getCandidateStatus(
  candidate: CandidateWindow,
  roles: CandidateRole[],
  selectedKey: string | null
): Array<{
  label: string;
  style: CSSProperties;
}> {
  const badges: Array<{
    label: string;
    style: CSSProperties;
  }> = [];

  if (selectedKey && getCandidateKey(candidate) === selectedKey) {
    badges.push({
      label: "Selected",
      style: {
        ...styles.badge,
        ...styles.selectedBadge,
      },
    });
  }

  if (roles.includes("early-suggestion")) {
    badges.push({
      label: "Early suggestion",
      style: {
        ...styles.badge,
        ...styles.earlyBadge,
      },
    });
  }

  if (roles.includes("best-review")) {
    badges.push({
      label: "Best review",
      style: {
        ...styles.badge,
        ...styles.bestBadge,
      },
    });
  }

  if (badges.length > 0) return badges;

  if (candidate.passedR2Check === true) {
    return [
      {
        label: "Passed",
        style: {
          ...styles.badge,
          ...styles.passedBadge,
        },
      },
    ];
  }

  if (candidate.passedR2Check === false) {
    return [
      {
        label: "Rejected",
        style: {
          ...styles.badge,
          ...styles.rejectedBadge,
        },
      },
    ];
  }

  return [
    {
      label: "Returned",
      style: {
        ...styles.badge,
        ...styles.returnedBadge,
      },
    },
  ];
}

export default function CandidatesTab({ result }: CandidatesTabProps) {
  if (!result) {
    return (
      <EmptyState
        title="No backend result returned"
        description="The analysis API has not returned a LinearRegionResult yet."
      />
    );
  }

  const candidates = collectCandidates(result);
  const selectedCandidate = getSelectedCandidate(result);
  const bestCandidate = getBestCandidate(result);
  const earlyCandidate = getEarlyCandidate(result);
  const selectedKey = getSelectedKey(result);

  if (candidates.length === 0) {
    return (
      <EmptyState
        title="No candidate windows returned"
        description="The backend result did not include selectedCandidate, bestCandidate, earlyCandidate, or alternativeCandidates."
      />
    );
  }

  return (
    <div style={styles.shell}>
      <section style={styles.topGrid}>
        <div>
          <h3 style={styles.title}>
            {candidates.length} backend candidate window
            {candidates.length === 1 ? "" : "s"}
          </h3>

          <p style={styles.bodyText}>
            These are the candidate windows returned by the detection engine,
            including the selected region, alternatives, and an optional early
            beginning-region suggestion when the backend provides one.
          </p>

          <div style={styles.metricGrid}>
            <MetricCard
              label="Returned"
              value={candidates.length}
              helper="Total candidate objects"
            />

            <MetricCard
              label="Alternatives"
              value={result.alternativeCandidates?.length ?? 0}
              helper="Alternative candidate list"
            />

            <MetricCard
              label="Early suggestion"
              value={
                earlyCandidate
                  ? `${earlyCandidate.startIndex}–${earlyCandidate.endIndex}`
                  : "—"
              }
              helper="Beginning-region candidate"
            />
          </div>
        </div>

        <aside style={styles.aside}>
          <h4 style={styles.asideTitle}>
            {bestCandidate
              ? `${bestCandidate.startIndex}–${bestCandidate.endIndex}`
              : "—"}
          </h4>

          <div style={styles.infoRows}>
            <InfoRow
              label="Selected"
              value={
                selectedCandidate
                  ? `${selectedCandidate.startIndex}–${selectedCandidate.endIndex}`
                  : "—"
              }
            />
            <InfoRow
              label="Points"
              value={bestCandidate ? String(bestCandidate.size) : "—"}
            />
            <InfoRow
              label="R²"
              value={formatNumber(bestCandidate?.regression?.r2, 6)}
            />
            <InfoRow
              label="Slope"
              value={formatNumber(bestCandidate?.regression?.slope, 6)}
            />
            <InfoRow
              label="Intercept"
              value={formatNumber(bestCandidate?.regression?.intercept, 6)}
            />
            <InfoRow
              label="Expert score"
              value={
                typeof bestCandidate?.expertScore === "number"
                  ? `${bestCandidate.expertScore}/100`
                  : "—"
              }
            />
            <InfoRow
              label="Curved ratio"
              value={formatPercent(bestCandidate?.curvedPointRatio)}
            />
          </div>
        </aside>
      </section>

      <section style={styles.rankingSection}>
        <div style={styles.rankingHeader}>
          <div>
            <h4 style={styles.rankingTitle}>Backend selection evidence</h4>
          </div>

          <p style={styles.rankingHelper}>
            Selected and early-suggestion candidates are surfaced first, then
            candidates are sorted by expert score, R², and window size.
          </p>
        </div>

        <div style={styles.candidateList}>
          {candidates.map((item, index) => {
            const candidate = item.candidate;
            const badges = getCandidateStatus(
              candidate,
              item.roles,
              selectedKey
            );

            return (
              <article key={item.key} style={styles.candidateCard}>
                <div>
                  <p style={styles.rankLabel}>Rank</p>
                  <p style={styles.rankValue}>{index + 1}</p>

                  <div style={styles.badgeWrap}>
                    {badges.map((badge) => (
                      <span key={badge.label} style={badge.style}>
                        {badge.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p style={styles.rankLabel}>Window</p>

                  <h5 style={styles.windowTitle}>
                    {candidate.startIndex}–{candidate.endIndex}
                  </h5>

                  <div style={styles.miniMetricGrid}>
                    <MiniMetric label="Points" value={candidate.size} />

                    <MiniMetric
                      label="Score"
                      value={
                        typeof candidate.expertScore === "number"
                          ? `${candidate.expertScore}/100`
                          : "—"
                      }
                    />
                  </div>
                </div>

                <div style={styles.detailGrid}>
                  <InfoRow
                    label="R²"
                    value={formatNumber(candidate.regression?.r2, 6)}
                  />
                  <InfoRow
                    label="Slope"
                    value={formatNumber(candidate.regression?.slope, 6)}
                  />
                  <InfoRow
                    label="Intercept"
                    value={formatNumber(candidate.regression?.intercept, 6)}
                  />
                  <InfoRow
                    label="Curved ratio"
                    value={formatPercent(candidate.curvedPointRatio)}
                  />
                  <InfoRow
                    label="R² threshold"
                    value={formatNumber(candidate.acceptedR2Threshold, 6)}
                  />
                  <InfoRow
                    label="Positive slope"
                    value={formatBoolean(candidate.hasPositiveSlope)}
                  />

                  <div style={styles.checks}>
                    <CheckBadge
                      label="Curvature"
                      value={candidate.passedCurvatureCheck}
                    />
                    <CheckBadge label="R²" value={candidate.passedR2Check} />
                    <CheckBadge
                      label="Slope"
                      value={candidate.hasPositiveSlope}
                    />
                  </div>

                  {candidate.rejectionReasonCodes?.length ? (
                    <p style={styles.rejectionText}>
                      {candidate.rejectionReasonCodes.join(", ")}
                    </p>
                  ) : null}
                </div>
              </article>
            );
          })}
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

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.infoRow}>
      <p style={styles.infoLabel}>{label}</p>
      <p style={styles.infoValue}>{value}</p>
    </div>
  );
}

function CheckBadge({
  label,
  value,
}: {
  label: string;
  value: boolean | undefined;
}) {
  const style =
    value === true
      ? { ...styles.checkBadge, ...styles.checkPass }
      : value === false
        ? { ...styles.checkBadge, ...styles.checkFail }
        : { ...styles.checkBadge, ...styles.checkUnknown };

  return (
    <span style={style}>
      {label}: {formatBoolean(value)}
    </span>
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