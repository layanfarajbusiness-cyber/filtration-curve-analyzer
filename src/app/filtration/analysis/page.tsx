"use client";

import Link from "next/link";
import { useState } from "react";
import { FitChecks, getBackendWarnings } from "../../../components/filtration/chart/FilterMainChart";
import ResultTabs, { type ResultTab } from "../../../components/filtration/details/ResultTabs";
import AnalysisFileHeader from "../../../components/filtration/analysis/AnalysisFileHeader";
import FiltrationResistanceSection from "../../../components/filtration/analysis/FiltrationResistanceSection";
import AnalysisChartSection from "../../../components/filtration/chart/AnalysisChartSection";
import AnalysisDetailsSection from "../../../components/filtration/details/AnalysisDetailsSection";
import { useFilterAnalysis } from "../../../hooks/filtration/useFilterAnalysis";

export default function FiltrationAnalysisPage() {
  const [detailView, setDetailView] = useState<ResultTab>("checks");
  const {
    draft,
    result,
    error,
    isAnalyzing,
    selectedChartView,
    setSelectedChartView,
    selectedDetailsTab,
    setSelectedDetailsTab,
  } = useFilterAnalysis();

  if (draft === undefined) {
    return <main className="workspace"><p className="workspace-panel workspace-status" role="status">Loading readings…</p></main>;
  }

  if (!draft) {
    return (
      <main className="workspace workspace--narrow">
        <section className="workspace-empty">
          <h1>No readings loaded</h1>
          <p className="workspace-muted">Upload a file or enter a set of measurements to begin.</p>
          <Link className="workspace-button workspace-button--primary" href="/filtration/input-method">Start an analysis</Link>
        </section>
      </main>
    );
  }

  const isManualView = selectedChartView === "manual";
  const needsReview = result?.success && result.industrialDecision?.status === "review_required";
  const fitRejected = result?.success && result.industrialDecision?.status === "rejected";
  const warnings = getBackendWarnings(result);
  let fitLabel = "Waiting for analysis";
  if (isAnalyzing) fitLabel = "Analyzing readings…";
  else if (result?.success) {
    fitLabel = fitRejected ? "Fit rejected by quality checks" : needsReview ? "Review suggested fit" : "Linear fit found";
  } else if (result) fitLabel = "No reliable fit found";

  return (
    <main className="workspace">
      <AnalysisFileHeader draft={draft} />

      {error && <p className="workspace-error" role="alert">{error}</p>}

      <AnalysisChartSection
        rows={draft.rows}
        result={result}
        isAnalyzing={isAnalyzing}
        selectedChartView={selectedChartView}
        onChartViewChange={setSelectedChartView}
        fileName={draft.fileName}
        physicalInputs={draft.physicalInputs}
        status={fitLabel}
        needsReview={Boolean(needsReview || fitRejected || result?.success === false)}
      />

      {!isManualView && (
        <>
          {warnings.length > 0 && (
            <section className="workspace-panel fit-warnings" aria-labelledby="run-warnings-title">
              <h2 id="run-warnings-title">Warnings <span>({warnings.length})</span></h2>
              <ul>
                {warnings.map((warning, index) => <li key={`${index}-${warning}`}>{warning}</li>)}
              </ul>
            </section>
          )}
          <section className="workspace-panel fit-details" aria-labelledby="run-details-title">
            <h2 id="run-details-title">Run details</h2>
            <ResultTabs selected={detailView} onSelect={setDetailView} />
            <div className="result-tab-panel" id="result-tab-panel" role="tabpanel" aria-labelledby={`result-tab-${detailView}`} tabIndex={0}>
              {detailView === "checks" && <FitChecks result={result} readingCount={draft.rows.length} />}
              {detailView === "resistance" && (
                <FiltrationResistanceSection result={result} rows={draft.rows} physicalInputs={draft.physicalInputs} />
              )}
              {detailView === "diagnostics" && (
                <AnalysisDetailsSection
                  result={result}
                  draft={draft}
                  selectedTab={selectedDetailsTab}
                  onTabChange={setSelectedDetailsTab}
                  isAnalyzing={isAnalyzing}
                />
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
