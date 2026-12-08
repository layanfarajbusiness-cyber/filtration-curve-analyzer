"use client";

import type { LinearRegionResult } from "../../../lib/filter-engine/types";
import type { FiltrationAnalysisDraft } from "../analysis/AnalysisFileHeader";
import AdaptiveThresholdTab from "./AdaptiveThresholdTab";
import CandidatesTab from "./CandidatesTab";
import DataPreviewTab from "./DataPreviewTab";
import DetailsTabs, { type DetailsTabId } from "./DetailsTabs";
import OverviewTab from "./OverviewTab";
import ParserDiagnosticsTab from "./ParserDiagnosticsTab";
import RansacTab from "./RansacTab";
import StartPointDetectionTab from "./StartPointDetectionTab";
import WindowRejectionTab from "./WindowRejectionTab";

type AnalysisDetailsSectionProps = {
  result: LinearRegionResult | null;
  draft: FiltrationAnalysisDraft | null;
  selectedTab: DetailsTabId;
  onTabChange: (tab: DetailsTabId) => void;
  isAnalyzing: boolean;
};

export default function AnalysisDetailsSection({
  result,
  draft,
  selectedTab,
  onTabChange,
  isAnalyzing,
}: AnalysisDetailsSectionProps) {
  const rows = draft?.rows ?? [];

  return (
    <section className="fit-diagnostics">
      <DetailsTabs selectedTab={selectedTab} onTabChange={onTabChange} disabled={isAnalyzing} />
      <div className="fit-diagnostics-content">
        {selectedTab === "overview" ? (
          <OverviewTab result={result} draft={draft} isAnalyzing={isAnalyzing} />
        ) : null}

        {selectedTab === "parser" ? (
          <ParserDiagnosticsTab
            diagnostics={draft?.diagnostics ?? null}
            rows={rows}
          />
        ) : null}

        {selectedTab === "start-point" ? (
          <StartPointDetectionTab result={result} />
        ) : null}

        {selectedTab === "candidates" ? (
          <CandidatesTab result={result} />
        ) : null}

        {selectedTab === "window-rejection" ? (
          <WindowRejectionTab result={result} />
        ) : null}

        {selectedTab === "ransac" ? (
          <RansacTab result={result} rows={rows} />
        ) : null}

        {selectedTab === "adaptive-threshold" ? (
          <AdaptiveThresholdTab result={result} />
        ) : null}

        {selectedTab === "data" ? (
          <DataPreviewTab rows={rows} result={result} />
        ) : null}
      </div>
    </section>
  );
}