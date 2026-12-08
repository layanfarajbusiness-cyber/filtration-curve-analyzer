"use client";

import { useRef, useState } from "react";

type UploadDropzoneProps = {
  file: File | null;
  isParsing: boolean;
  onFileSelected: (file: File) => void;
  onClear: () => void;
};

export default function UploadDropzone({ file, isParsing, onFileSelected, onClear }: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");

  function selectFile(nextFile?: File) {
    if (!nextFile || isParsing) return;
    if (!/\.(csv|xlsx?)$/i.test(nextFile.name)) {
      setError("Choose a CSV, XLS, or XLSX file.");
      return;
    }
    setError("");
    onFileSelected(nextFile);
  }

  function clearFile() {
    if (inputRef.current) inputRef.current.value = "";
    setError("");
    onClear();
  }

  return (
    <div
      className={file ? "upload-zone upload-zone--loaded" : "upload-zone"}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => { event.preventDefault(); selectFile(event.dataTransfer.files[0]); }}
    >
      {(!file || isParsing) && <p>{isParsing ? "Reading measurements…" : "Drop a measurement file here or choose one below."}</p>}
      <div className="workspace-actions">
        <div className="upload-file-control">
          <label className="workspace-button" htmlFor="measurements">{file ? "Replace file" : "Choose file"}</label>
          <input
          id="measurements"
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          disabled={isParsing}
          onChange={(event) => selectFile(event.target.files?.[0])}
          />
        </div>
        {file && <button className="workspace-button" type="button" onClick={clearFile} disabled={isParsing}>Clear file</button>}
      </div>
      {error && <p className="workspace-error" role="alert">{error}</p>}
    </div>
  );
}
