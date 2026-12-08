"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type SavedFiltrationHistoryItem = {
  id: string;
  createdAt: string;
  fileName: string;
  rowCount: number;
  htmlFileName: string;
  htmlReport: string;
  excelFileName: string;
  excelBase64: string;
};

const HISTORY_STORAGE_KEY = "filtration-analysis-history-v1";

function readHistory(): SavedFiltrationHistoryItem[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeHistory(items: SavedFiltrationHistoryItem[]) {
  window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items));
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);

  for (let i = 0; i < len; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  return new Blob([bytes], { type: mimeType });
}

function downloadBlob(fileName: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = fileName;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function openHtmlReport(html: string) {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  window.open(url, "_blank", "noopener,noreferrer");

  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function downloadHtmlReport(fileName: string, html: string) {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  downloadBlob(fileName || "filtration-report.html", blob);
}

function downloadExcelReport(fileName: string, excelBase64: string) {
  if (!excelBase64) {
    alert(
      "Excel was not stored in history to avoid browser storage limits. Use the Excel Export button directly from the analysis page."
    );
    return;
  }

  const blob = base64ToBlob(
    excelBase64,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );

  downloadBlob(fileName || "filtration-report.xlsx", blob);
}

export default function FiltrationHistoryPage() {
  const [items, setItems] = useState<SavedFiltrationHistoryItem[]>([]);

  useEffect(() => {
    setItems(readHistory());
  }, []);

  function deleteItem(id: string) {
    const next = items.filter((item) => item.id !== id);
    setItems(next);
    writeHistory(next);
  }

  function clearHistory() {
    const confirmed = window.confirm(
      "Delete all saved filtration history items?"
    );

    if (!confirmed) return;

    setItems([]);
    writeHistory([]);
  }

  return (
    <main className="workspace workspace--narrow">
      <div className="workspace-heading">
        <h1>Saved runs</h1>
        <p>Reports saved in this browser.</p>
      </div>
      {items.length === 0 ? (
        <div className="workspace-empty">
          <h2>No saved runs yet</h2>
          <p>Choose “Save run” after analyzing a curve to keep a copy here.</p>
          <Link className="workspace-button workspace-button--primary" href="/filtration/input-method">Start an analysis</Link>
        </div>
      ) : (
        <section className="history-list" aria-label="Saved runs">
          {items.map((item) => (
            <article key={item.id} className="workspace-panel history-run">
              <div>
                <h2>{item.fileName || "Unnamed run"}</h2>
                <p>{item.rowCount || 0} readings · {formatDate(item.createdAt)}</p>
              </div>
              <div className="workspace-actions">
                <button type="button" className="workspace-button" onClick={() => openHtmlReport(item.htmlReport)}>Open HTML</button>
                <button type="button" className="workspace-button" onClick={() => downloadHtmlReport(item.htmlFileName, item.htmlReport)}>Download HTML</button>
                {item.excelBase64 && <button type="button" className="workspace-button" onClick={() => downloadExcelReport(item.excelFileName, item.excelBase64)}>Download Excel</button>}
                <button type="button" className="workspace-button workspace-button--danger" onClick={() => deleteItem(item.id)}>Delete</button>
              </div>
            </article>
          ))}
          <div className="workspace-actions">
            <button type="button" className="workspace-button workspace-button--danger" onClick={clearHistory}>Clear history</button>
          </div>
        </section>
      )}
    </main>
  );
}
