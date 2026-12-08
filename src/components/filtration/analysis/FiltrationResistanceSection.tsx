"use client";

import type { CSSProperties } from "react";
import type {
  FiltrationPhysicalInputs,
  FilterInputPoint,
  LinearRegionResult,
} from "../../../lib/filter-engine/types";
import {
  calculateFiltrationResistance,
  formatEngineeringNumber,
} from "../../../lib/filter-engine/resistanceCalculations";

type FiltrationResistanceSectionProps = {
  result: LinearRegionResult | null;
  rows?: FilterInputPoint[];
  physicalInputs?: FiltrationPhysicalInputs | null;
};

const colors = {
  text: "#063247",
  muted: "#506070",
  card: "#F8F8F6",
  accent: "#126985",
  line: "#D7E3E7",
  white: "#FFFFFF",
  warningBg: "#F8EAE0",
  warningBorder: "#2A8EA6",
  warningText: "#88241E",
};

const styles: Record<string, CSSProperties> = {
  shell: {
    width: "100%",
    marginTop: 0,
    backgroundColor: "transparent",
  },

  header: {
    textAlign: "center",
    marginBottom: "34px",
  },

  title: {
    margin: 0,
    color: colors.text,
    fontSize: "31px",
    lineHeight: 1.12,
    fontWeight: 900,
    letterSpacing: "-0.03em",
  },

  description: {
    margin: "18px auto 0",
    maxWidth: "780px",
    color: "#063247",
    fontSize: "15px",
    lineHeight: 1.5,
    fontWeight: 500,
  },

  formulaCard: {
    backgroundColor: colors.card,
    padding: "34px 36px",
    borderRadius: "4px",
    boxShadow: "0 14px 30px rgba(15, 23, 42, 0.03)",
    marginBottom: "24px",
  },

  formulaTitle: {
    margin: 0,
    color: colors.text,
    fontSize: "24px",
    lineHeight: 1.15,
    fontWeight: 900,
    letterSpacing: "-0.02em",
  },

  formulaGrid: {
    marginTop: "24px",
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "24px",
  },

  formulaBlock: {
    borderLeft: `3px solid ${colors.line}`,
    paddingLeft: "24px",
  },

  formulaLabel: {
    margin: 0,
    color: colors.accent,
    fontSize: "12px",
    fontWeight: 900,
    letterSpacing: "0.18em",
  },

  formulaText: {
    margin: "16px 0 0",
    color: colors.text,
    fontFamily:
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: "16px",
    lineHeight: 1.8,
    fontWeight: 900,
  },

  warningBox: {
    margin: "0 0 24px",
    backgroundColor: colors.warningBg,
    border: `1px solid ${colors.warningBorder}`,
    borderRadius: "4px",
    padding: "18px 22px",
    color: colors.warningText,
    fontSize: "14px",
    lineHeight: 1.6,
    fontWeight: 700,
  },

  warningList: {
    margin: "10px 0 0",
    paddingLeft: "20px",
  },

  warningItem: {
    margin: "4px 0",
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: "22px 26px",
  },

  card: {
    minHeight: "168px",
    backgroundColor: colors.card,
    padding: "30px 30px 24px",
    borderRadius: "4px",
    boxShadow: "0 14px 30px rgba(15, 23, 42, 0.03)",
    borderBottom: `6px solid ${colors.accent}`,
    display: "flex",
    flexDirection: "column",
  },

  cardMuted: {
    opacity: 0.62,
  },

  label: {
    margin: 0,
    color: colors.text,
    fontSize: "17px",
    lineHeight: 1.15,
    fontWeight: 900,
  },

  value: {
    margin: "18px 0 0",
    color: colors.text,
    fontSize: "31px",
    lineHeight: 1.05,
    fontWeight: 900,
    letterSpacing: "-0.02em",
    wordBreak: "break-word",
    fontVariantNumeric: "tabular-nums",
  },

  unit: {
    margin: "10px 0 0",
    color: colors.accent,
    fontSize: "15px",
    lineHeight: 1.3,
    fontWeight: 900,
  },

  helper: {
    margin: "16px 0 0",
    color: colors.muted,
    fontSize: "14px",
    lineHeight: 1.45,
    fontWeight: 700,
  },
};

function formatOriginalNumber(
  value: number | undefined | null,
  digits = 6
): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "00";

  const abs = Math.abs(value);

  if (abs >= 10000 || (abs > 0 && abs < 0.001)) {
    return value.toExponential(4);
  }

  return Number(value.toFixed(digits)).toString();
}

function isPositiveFinite(value: number | undefined | null): boolean {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export default function FiltrationResistanceSection({
  result,
  rows = [],
  physicalInputs = null,
}: FiltrationResistanceSectionProps) {
  const regression = result?.success && result.industrialDecision?.status !== "rejected" ? result : null;

  const resistance = calculateFiltrationResistance({
    result,
    rows,
    physicalInputs,
  });

  const canCalculateRm = isPositiveFinite(
    resistance?.filterMediumResistanceRm_1PerM
  );

  const canCalculateRc = isPositiveFinite(
    resistance?.specificCakeResistanceRc_1PerM2
  );

  const warnings = resistance?.warnings ?? [];

  return (
    <section style={styles.shell}>
      <div style={styles.header}>
        <h2 style={styles.title}>Filter-medium and cake resistance</h2>

        <p style={styles.description}>
          This section uses the selected linear regression, converts the slope
          and intercept into SI units, and calculates filter medium resistance Rm
          and specific cake resistance rc.
        </p>
      </div>

      <div style={styles.formulaCard}>
        <h3 style={styles.formulaTitle}>Calculation formulas</h3>

        <div style={styles.formulaGrid}>
          <div style={styles.formulaBlock}>
            <p style={styles.formulaLabel}>Graph relation</p>

            <p style={styles.formulaText}>
              t/V = b · V + a
              <br />
              a = (μ · Rm) / (A · ΔP)
              <br />
              b = (μ · rc · K) / (2 · A² · ΔP)
            </p>
          </div>

          <div style={styles.formulaBlock}>
            <p style={styles.formulaLabel}>Resistance equations</p>

            <p style={styles.formulaText}>
              Rm = a · A · ΔP / μ
              <br />
              K = hc · A / V
              <br />
              rc = (2 · b · A² · ΔP) / (K · μ)
            </p>
          </div>
        </div>
      </div>

      {!regression ? (
        <div style={styles.warningBox}>
          Resistance estimates require an available fit that passes rejection checks.
        </div>
      ) : null}

      {regression && warnings.length > 0 ? (
        <div style={styles.warningBox}>
          Some resistance values need additional physical inputs.
          <ul style={styles.warningList}>
            {warnings.map((warning, index) => (
              <li key={`${warning}-${index}`} style={styles.warningItem}>
                {warning}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div style={styles.grid}>
        <MetricCard
          label="Graph slope b"
          value={formatOriginalNumber(regression?.slope)}
          unit="s/mL²"
          helper="From the fitted line: t/V = b · V + a."
          muted={!regression}
        />

        <MetricCard
          label="Graph intercept a"
          value={formatOriginalNumber(regression?.intercept)}
          unit="s/mL"
          helper="Used to calculate filter medium resistance Rm."
          muted={!regression}
        />

        <MetricCard
          label="R²"
          value={formatOriginalNumber(regression?.r2, 5)}
          unit="fit quality"
          helper="Regression fit quality for the selected region."
          muted={!regression}
        />

        <MetricCard
          label="SI slope b"
          value={formatEngineeringNumber(resistance?.regressionSlopeB_SPerM6)}
          unit="s/m⁶"
          helper="Converted from s/mL² into SI units."
          muted={!resistance}
        />

        <MetricCard
          label="SI intercept a"
          value={formatEngineeringNumber(
            resistance?.regressionInterceptA_SPerM3
          )}
          unit="s/m³"
          helper="Converted from s/mL into SI units."
          muted={!resistance}
        />

        <MetricCard
          label="Pressure difference ΔP"
          value={formatEngineeringNumber(resistance?.pressureDifferencePa)}
          unit="Pa"
          helper="Converted from bar when entered during upload."
          muted={!isPositiveFinite(resistance?.pressureDifferencePa)}
        />

        <MetricCard
          label="Liquid viscosity μ"
          value={formatEngineeringNumber(resistance?.viscosityPaS)}
          unit="Pa·s"
          helper="Converted from cP when entered during upload."
          muted={!isPositiveFinite(resistance?.viscosityPaS)}
        />

        <MetricCard
          label="Filter area A"
          value={formatEngineeringNumber(resistance?.filterAreaM2)}
          unit="m²"
          helper="Taken directly from area or calculated from filter diameter."
          muted={!isPositiveFinite(resistance?.filterAreaM2)}
        />

        <MetricCard
          label="Cake height hc"
          value={formatEngineeringNumber(resistance?.cakeHeightM)}
          unit="m"
          helper="Converted from mm when entered during upload."
          muted={!isPositiveFinite(resistance?.cakeHeightM)}
        />

        <MetricCard
          label="Cake volume"
          value={formatEngineeringNumber(resistance?.cakeVolumeM3)}
          unit="m³"
          helper="Calculated as hc · A."
          muted={!isPositiveFinite(resistance?.cakeVolumeM3)}
        />

        <MetricCard
          label="K"
          value={formatEngineeringNumber(resistance?.concentrationFactorK)}
          unit="dimensionless"
          helper="K = hc · A / V."
          muted={!isPositiveFinite(resistance?.concentrationFactorK)}
        />

        <MetricCard
          label="Rm"
          value={formatEngineeringNumber(
            resistance?.filterMediumResistanceRm_1PerM
          )}
          unit="m⁻¹"
          helper="Rm = a · A · ΔP / μ."
          muted={!canCalculateRm}
        />

        <MetricCard
          label="rc / α"
          value={formatEngineeringNumber(
            resistance?.specificCakeResistanceRc_1PerM2
          )}
          unit="m⁻²"
          helper="rc = (2 · b · A² · ΔP) / (K · μ)."
          muted={!canCalculateRc}
        />
      </div>
    </section>
  );
}

function MetricCard({
  label,
  value,
  unit,
  helper,
  muted = false,
}: {
  label: string;
  value: string;
  unit: string;
  helper: string;
  muted?: boolean;
}) {
  return (
    <div
      style={{
        ...styles.card,
        ...(muted ? styles.cardMuted : null),
      }}
    >
      <p style={styles.label}>{label}</p>
      <p style={styles.value}>{value}</p>
      <p style={styles.unit}>{unit}</p>
      <p style={styles.helper}>{helper}</p>
    </div>
  );
}