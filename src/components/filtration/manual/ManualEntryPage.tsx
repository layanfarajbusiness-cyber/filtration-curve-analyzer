"use client";

import { useRouter } from "next/navigation";

import ManualEntryTable from "./ManualEntryTable";
import { useManualFiltrationRows } from "../../../hooks/filtration/useManualFiltrationRows";

const DRAFT_STORAGE_KEY = "filtration-analysis-draft";

export default function ManualEntryPage() {
  const router = useRouter();

  const {
    rows,
    validRows,
    invalidRows,
    addEmptyRow,
    addSampleRows,
    updateRow,
    removeRow,
    clearRows,
  } = useManualFiltrationRows();

  const canContinue = validRows.length >= 5 && invalidRows.length === 0;

  function handleContinue() {
    if (!canContinue) return;

    const draft = {
      sourceType: "manual-entry",
      fileName: "Manual entry",
      rows: validRows,
      diagnostics: {
        fileName: "Manual entry",
        fileExtension: "manual",
        sheetName: "Manual",
        detectedFormat: "manual-entry",
        totalRawRows: rows.length,
        parsedRows: validRows.length,
        rejectedRows: invalidRows.length,
        headerMapping: {
          mass: "Manual",
          time: "Manual",
          volume: "Manual",
          tOverV: "Manual",
        },
        missingHeaders: [],
        warnings:
          invalidRows.length > 0
            ? ["Some manual rows are incomplete or invalid."]
            : [],
        rejectedRowSamples: invalidRows.map((row) => ({
          rowIndex: row.index,
          reason: row.reason,
          rawRow: row.raw,
        })),
      },
      physicalInputs: {},
      config: null,
      createdAt: new Date().toISOString(),
    };

    const serializedDraft = JSON.stringify(draft);

    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, serializedDraft);
    window.localStorage.setItem(DRAFT_STORAGE_KEY, serializedDraft);

    window.sessionStorage.setItem("filtration_draft", serializedDraft);
    window.localStorage.setItem("filtration_draft", serializedDraft);

    window.sessionStorage.setItem("filtration-upload-draft", serializedDraft);
    window.localStorage.setItem("filtration-upload-draft", serializedDraft);

    router.push("/filtration/analysis");
  }

  return (
    <main className="workspace">
      <div className="workspace-heading">
        <h1>Enter readings</h1>
        <p>Enter mass, time, and filtrate volume. Leave t/V blank to calculate it from time and volume.</p>
      </div>
      <section className="workspace-panel" aria-label="Manual readings">
        <div className="workspace-actions">
          <button type="button" className="workspace-button" onClick={addEmptyRow}>Add row</button>
          <button type="button" className="workspace-button" onClick={addSampleRows}>Add sample readings</button>
          <button type="button" className="workspace-button workspace-button--danger" onClick={clearRows}>Clear readings</button>
        </div>
        <p className="workspace-status" role="status">
          {validRows.length} usable readings
          {invalidRows.length > 0 && ` · ${invalidRows.length} to fix`}
          {!canContinue && " · A minimum of 5 valid readings is required"}
        </p>
        <div className="workspace-table-scroll">
          <ManualEntryTable rows={rows} invalidRows={invalidRows} onUpdateRow={updateRow} onRemoveRow={removeRow} />
        </div>
        <div className="workspace-actions workspace-below">
          <button type="button" className="workspace-button workspace-button--primary" disabled={!canContinue} onClick={handleContinue}>
            Analyze curve
          </button>
        </div>
      </section>
    </main>
  );
}
