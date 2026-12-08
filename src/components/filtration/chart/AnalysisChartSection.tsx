"use client";

import { useState } from "react";
import type { FiltrationPhysicalInputs, FilterInputPoint, LinearRegionResult } from "../../../lib/filter-engine/types";
import ChartActionButtons from "./ChartActionButtons";
import ChartToggleTabs, { type ChartViewMode } from "./ChartToggleTabs";
import FilterMainChart from "./FilterMainChart";
import ManualLineChart, { type ManualFit } from "./ManualLineChart";

type AnalysisChartSectionProps = {
  rows: FilterInputPoint[];
  result: LinearRegionResult | null;
  isAnalyzing: boolean;
  selectedChartView: ChartViewMode;
  onChartViewChange: (view: ChartViewMode) => void;
  fileName?: string;
  physicalInputs?: FiltrationPhysicalInputs | null;
  status: string;
  needsReview: boolean;
};

function formatFitNumber(value: number, precision: number) {
  if (value !== 0 && (Math.abs(value) < 0.0001 || Math.abs(value) >= 10000)) {
    return value.toExponential(3);
  }
  return value.toFixed(precision);
}

export default function AnalysisChartSection({
  rows,
  result,
  isAnalyzing,
  selectedChartView,
  onChartViewChange,
  fileName,
  physicalInputs = null,
  status,
  needsReview,
}: AnalysisChartSectionProps) {
  const manual = selectedChartView === "manual";
  const [manualFit, setManualFit] = useState<ManualFit | null>(null);

  function handleViewChange(view: ChartViewMode) {
    if (view !== "manual") setManualFit(null);
    onChartViewChange(view);
  }

  const manualRegression = manual && manualFit
    ? {
        enabled: true,
        ...manualFit,
        equation: `t/V = ${formatFitNumber(manualFit.slope, 6)} × V ${manualFit.intercept < 0 ? "−" : "+"} ${formatFitNumber(Math.abs(manualFit.intercept), 6)}`,
        source: "Line drawn on the chart",
      }
    : null;

  return (
    <section className="workspace-panel fit-layout" aria-labelledby="fit-plot-title">
      <div className="fit-plot">
        <div className="fit-plot-header">
          <div>
            <h2 id="fit-plot-title">{manual ? "Manual comparison" : "Time per volume vs. volume"}</h2>
            {!manual && <p className={needsReview ? "fit-state fit-state--review" : "fit-state"} role="status">{status}</p>}
          </div>
          <ChartToggleTabs selectedView={selectedChartView} onViewChange={handleViewChange} disabled={isAnalyzing || rows.length === 0} />
        </div>

        <div className="fit-plot-area">
          {manual && (
            <div data-filtration-manual-chart>
              <ManualLineChart rows={rows} fileName={fileName} onFitChange={setManualFit} />
            </div>
          )}
          <div data-filtration-main-chart className={manual ? "fit-export-chart" : undefined} aria-hidden={manual || undefined}>
            <FilterMainChart rows={rows} result={result} selectedView={manual ? "all" : selectedChartView} fileName={fileName} isAnalyzing={isAnalyzing} />
          </div>
        </div>

        {!manual && result && !result.success && <p className="fit-plot-status workspace-muted">{result.reason}</p>}

      </div>

      <div className="fit-reading" role="group" aria-label="Fit results and reports">
        {!manual && result?.success && (
          <dl className="fit-numbers">
            <div><dt>Slope (s/mL²)</dt><dd>{formatFitNumber(result.slope, 4)}</dd></div>
            <div><dt>Intercept (s/mL)</dt><dd>{formatFitNumber(result.intercept, 4)}</dd></div>
            <div><dt>R²</dt><dd>{formatFitNumber(result.r2, 4)}</dd></div>
            <div><dt>Readings in fit</dt><dd>{result.pointsUsed} / {rows.length}</dd></div>
          </dl>
        )}

        <div className="fit-plot-actions">
          <ChartActionButtons rows={rows} result={result} isAnalyzing={isAnalyzing} fileName={fileName} physicalInputs={physicalInputs} manualRegression={manualRegression} />
        </div>
      </div>
    </section>
  );
}
