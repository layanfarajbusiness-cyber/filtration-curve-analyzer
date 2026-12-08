"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useUploadFiltrationFile } from "../../../hooks/filtration/useUploadFiltrationFile";
import type { FiltrationPhysicalInputs } from "../../../lib/filter-engine/types";
import PhysicalParameterForm from "./PhysicalParameterForm";
import UploadDropzone from "./UploadDropzone";

const SAMPLE = "/examples/synthetic-curved-run.csv";
const DRAFT_KEYS = ["filtration-analysis-draft", "filtration_draft", "filtration-upload-draft"];

export default function UploadFiltrationPage({ loadExample = false }: { loadExample?: boolean }) {
  const router = useRouter();
  const { file, rows, diagnostics, error, isParsing, selectFile, clearFile } =
    useUploadFiltrationFile();
  const [physicalInputs, setPhysicalInputs] = useState<FiltrationPhysicalInputs>({});
  const [isLoadingExample, setIsLoadingExample] = useState(loadExample);
  const [pageError, setPageError] = useState("");
  const busy = isParsing || isLoadingExample;
  const canContinue = rows.length > 0 && diagnostics !== null && !busy;

  useEffect(() => {
    if (!loadExample) return;
    const controller = new AbortController();
    async function prepareExample() {
      try {
        const response = await fetch(SAMPLE, { signal: controller.signal });
        if (!response.ok) throw new Error("Example unavailable");
        const blob = await response.blob();
        if (!controller.signal.aborted) {
          await selectFile(new File([blob], "synthetic-curved-run.csv", { type: "text/csv" }));
        }
      } catch {
        if (!controller.signal.aborted) setPageError("Could not load the example. Choose a file to continue.");
      } finally {
        if (!controller.signal.aborted) setIsLoadingExample(false);
      }
    }
    void prepareExample();
    return () => controller.abort();
  }, [loadExample, selectFile]);

  function handleContinue() {
    if (!canContinue || !diagnostics) return;
    const draft = JSON.stringify({
      sourceType: "excel-upload",
      fileName: diagnostics.fileName ?? file?.name ?? "Uploaded file",
      rows,
      diagnostics,
      physicalInputs,
      config: null,
      createdAt: new Date().toISOString(),
    });

    try {
      for (const key of DRAFT_KEYS) {
        window.sessionStorage.setItem(key, draft);
        window.localStorage.setItem(key, draft);
      }
      router.push("/filtration/analysis");
    } catch {
      setPageError("The browser could not store this run. Try a smaller file or free up browser storage.");
    }
  }

  return (
    <main className="workspace">
      <header className="workspace-heading">
        <h1>Upload measurements</h1>
        <p>Only the first worksheet in an Excel file is read.</p>
      </header>

      <div className="upload-sheet">
        <div className="upload-form">
          <section className="workspace-panel upload-file" aria-label="Measurement file">
            {diagnostics && (
              <p className="upload-file-meta" role="status">
                <strong>{file?.name}</strong> · {rows.length} usable readings
                {diagnostics.rejectedRows > 0 ? ` · ${diagnostics.rejectedRows} skipped` : ""}
              </p>
            )}
            <UploadDropzone
              file={file}
              isParsing={busy}
              onFileSelected={(nextFile) => { setPageError(""); void selectFile(nextFile); }}
              onClear={() => { clearFile(); setPageError(""); }}
            />
            {(pageError || error) && <p className="workspace-error" role="alert">{pageError || error}</p>}
            <div className="workspace-actions workspace-below">
              <button type="button" className="workspace-button workspace-button--primary" disabled={!canContinue} onClick={handleContinue}>
                Analyze curve
              </button>
            </div>
          </section>

          <section className="workspace-panel resistance-inputs" aria-labelledby="resistance-inputs-title">
            <h2 id="resistance-inputs-title">Resistance inputs <span className="workspace-muted">(optional)</span></h2>
            <PhysicalParameterForm value={physicalInputs} onChange={setPhysicalInputs} disabled={busy} />
          </section>
        </div>

        <aside className="workspace-panel upload-format" aria-labelledby="format-title">
          <h2 id="format-title">File format</h2>
          <p>CSV, XLS, or XLSX</p>
          <dl>
            <div><dt>Mass</dt><dd>g</dd></div>
            <div><dt>Time</dt><dd>s</dd></div>
            <div><dt>Volume</dt><dd>mL</dd></div>
            <div><dt>t/V, if provided</dt><dd>s/mL</dd></div>
          </dl>
          <p>Scale exports can use <code>Time</code> and <code>Data</code> columns.</p>
          <a className="workspace-button" href={SAMPLE} download>Download the sample CSV</a>
        </aside>
      </div>
    </main>
  );
}
