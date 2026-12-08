import type { FilterInputPoint } from "../../../lib/filter-engine/types";
import type { ParserDiagnosticReport } from "../../../utils/excel/parserDiagnostics";

export type FiltrationAnalysisDraft = {
  sourceType: string;
  fileName: string;
  rows: FilterInputPoint[];
  diagnostics?: ParserDiagnosticReport | null;
  createdAt?: string;
};

export default function AnalysisFileHeader({ draft }: { draft: FiltrationAnalysisDraft }) {
  const rejected = draft.diagnostics?.rejectedRows ?? 0;
  return (
    <div className="workspace-heading">
      <h1>Curve analysis</h1>
      <p>
        <strong>{draft.fileName || "Filtration run"}</strong> · {draft.rows.length} readings
        {rejected > 0 && <> · {rejected} skipped during import</>}
      </p>
    </div>
  );
}
