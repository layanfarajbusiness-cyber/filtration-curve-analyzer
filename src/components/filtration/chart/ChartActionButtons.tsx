"use client";

import { useState } from "react";
import * as XLSX from "xlsx";

import type {
  FiltrationPhysicalInputs,
  FilterInputPoint,
  LinearRegionResult,
} from "../../../lib/filter-engine/types";
import { calculateFiltrationResistance } from "../../../lib/filter-engine/resistanceCalculations";

const RESULT_USE_NOTE =
  "For exploratory analysis. Independently validate the fit, units, and test assumptions before using results for equipment design, process control, safety, regulatory, or financial decisions.";

type ManualRegressionInput = {
  enabled?: boolean;
  slope?: number | null;
  intercept?: number | null;
  equation?: string | null;
  source?: string | null;
};

type ChartActionButtonsProps = {
  rows: FilterInputPoint[];
  result: LinearRegionResult | null;
  physicalInputs?: FiltrationPhysicalInputs | null;
  manualRegression?: ManualRegressionInput | null;
  isAnalyzing?: boolean;
  fileName?: string;
};

type CapturedGraphs = {
  automaticGraphDataUrl: string | null;
  manualGraphDataUrl: string | null;
};

type ExportPayload = ReturnType<typeof buildExportPayload>;

type SavedFiltrationHistoryItem = {
  id: string;
  createdAt: string;
  fileName: string;
  rowCount: number;
  status: string;
  htmlFileName: string;
  htmlReport: string;
  excelFileName: string;
  excelBase64: string;
  exportPayload: ExportPayload;
};

const HISTORY_STORAGE_KEY = "filtration-analysis-history-v1";

function sanitizeFileName(value: string): string {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "") || "filtration-analysis"
  );
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";

  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "—";

    if (
      Math.abs(value) >= 10000 ||
      (Math.abs(value) > 0 && Math.abs(value) < 0.001)
    ) {
      return value.toExponential(4);
    }

    return Number(value.toFixed(6)).toString();
  }

  return String(value);
}

function getObjectValue(source: unknown, keys: string[]): unknown {
  if (!source || typeof source !== "object") return undefined;

  const record = source as Record<string, unknown>;

  for (const key of keys) {
    if (key in record) return record[key];
  }

  return undefined;
}

function getRowIndex(row: FilterInputPoint, fallbackIndex: number): number {
  const value = getObjectValue(row, ["index", "rowIndex", "originalIndex"]);

  return typeof value === "number" && Number.isFinite(value)
    ? value
    : fallbackIndex;
}

function getRowTime(row: FilterInputPoint): unknown {
  return getObjectValue(row, ["time", "timeSeconds", "t"]);
}

function getRowMass(row: FilterInputPoint): unknown {
  return getObjectValue(row, ["mass", "massValue", "m"]);
}

function getRowVolume(row: FilterInputPoint): unknown {
  return getObjectValue(row, ["volume", "volumeMl", "V"]);
}

function getRowTV(row: FilterInputPoint): unknown {
  return getObjectValue(row, ["tPerV", "tv", "tOverV", "timePerVolume"]);
}

function getAnalysisStatus(result: LinearRegionResult | null): string {
  if (!result) return "not_calculated";
  if (!result.success) return "review_required";

  return result.industrialDecision?.status ?? "detected";
}

function getRegressionValues(result: LinearRegionResult | null) {
  if (!result || !result.success) {
    return {
      slope: null,
      intercept: null,
      r2: null,
      pointsUsed: null,
      selectedRegion: "—",
      reliabilityScore: null,
      equation: "—",
    };
  }

  const equation = `t/V = ${formatValue(result.slope)} · V + ${formatValue(
    result.intercept
  )}`;

  return {
    slope: result.slope,
    intercept: result.intercept,
    r2: result.r2,
    pointsUsed: result.pointsUsed,
    selectedRegion: `${result.regionStartIndex}–${result.regionEndIndex}`,
    reliabilityScore: result.reliabilityScore ?? null,
    equation,
  };
}

function serializeSvgToDataUrl(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;

  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");

  const serialized = new XMLSerializer().serializeToString(clone);

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;
}

function captureElementDataUrl(root: Element | null): string | null {
  if (!root) return null;

  if (root instanceof HTMLCanvasElement) {
    return root.toDataURL("image/png");
  }

  if (root instanceof SVGSVGElement) {
    return serializeSvgToDataUrl(root);
  }

  const canvas = root.querySelector("canvas");

  if (canvas instanceof HTMLCanvasElement) {
    return canvas.toDataURL("image/png");
  }

  const svg = root.querySelector("svg");

  if (svg instanceof SVGSVGElement) {
    return serializeSvgToDataUrl(svg);
  }

  return null;
}

function extractGraphDataUrls(): CapturedGraphs {
  if (typeof document === "undefined") {
    return {
      automaticGraphDataUrl: null,
      manualGraphDataUrl: null,
    };
  }

  const automaticRoot = document.querySelector("[data-filtration-main-chart]");
  const manualRoot = document.querySelector("[data-filtration-manual-chart]");

  return {
    automaticGraphDataUrl: captureElementDataUrl(automaticRoot),
    manualGraphDataUrl: captureElementDataUrl(manualRoot),
  };
}

function buildPhysicalInputsRows(
  physicalInputs?: FiltrationPhysicalInputs | null
) {
  return [
    {
      field: "Pressure difference ΔP",
      enteredUnit: "bar",
      value: physicalInputs?.pressureDifferenceBar ?? null,
    },
    {
      field: "Liquid viscosity μ",
      enteredUnit: "cP",
      value: physicalInputs?.liquidViscosityCp ?? null,
    },
    {
      field: "Cake height hc",
      enteredUnit: "mm",
      value: physicalInputs?.cakeHeightMm ?? null,
    },
    {
      field: "Filter diameter",
      enteredUnit: "cm",
      value: physicalInputs?.filterDiameterCm ?? null,
    },
    {
      field: "Filter area A",
      enteredUnit: "cm²",
      value: physicalInputs?.filterAreaCm2 ?? null,
    },
    {
      field: "Final filtrate volume V",
      enteredUnit: "mL",
      value: physicalInputs?.finalFiltrateVolumeMl ?? null,
    },
  ];
}

function buildResistanceRows(params: {
  rows: FilterInputPoint[];
  result: LinearRegionResult | null;
  physicalInputs?: FiltrationPhysicalInputs | null;
}) {
  const resistance = calculateFiltrationResistance({
    rows: params.rows,
    result: params.result,
    physicalInputs: params.physicalInputs ?? null,
  });

  const regression = getRegressionValues(params.result);

  return {
    resistance,
    tableRows: [
      {
        field: "Graph slope b",
        value: regression.slope,
        unit: "s/mL²",
      },
      {
        field: "Graph intercept a",
        value: regression.intercept,
        unit: "s/mL",
      },
      {
        field: "SI slope b",
        value: resistance?.regressionSlopeB_SPerM6 ?? null,
        unit: "s/m⁶",
      },
      {
        field: "SI intercept a",
        value: resistance?.regressionInterceptA_SPerM3 ?? null,
        unit: "s/m³",
      },
      {
        field: "Pressure difference ΔP",
        value: resistance?.pressureDifferencePa ?? null,
        unit: "Pa",
      },
      {
        field: "Liquid viscosity μ",
        value: resistance?.viscosityPaS ?? null,
        unit: "Pa·s",
      },
      {
        field: "Filter area A",
        value: resistance?.filterAreaM2 ?? null,
        unit: "m²",
      },
      {
        field: "Cake height hc",
        value: resistance?.cakeHeightM ?? null,
        unit: "m",
      },
      {
        field: "Cake volume Vc",
        value: resistance?.cakeVolumeM3 ?? null,
        unit: "m³",
      },
      {
        field: "Cake concentration factor K",
        value: resistance?.concentrationFactorK ?? null,
        unit: "dimensionless",
      },
      {
        field: "Rm",
        value: resistance?.filterMediumResistanceRm_1PerM ?? null,
        unit: "1/m",
      },
      {
        field: "rc / α",
        value: resistance?.specificCakeResistanceRc_1PerM2 ?? null,
        unit: "1/m²",
      },
    ],
  };
}

function buildDataRows(
  rows: FilterInputPoint[],
  result: LinearRegionResult | null
) {
  const selected = new Set(result?.success ? result.fittedLine.map((point) => point.originalIndex) : []);
  return rows.map((row, index) => [
    getRowIndex(row, index),
    getRowTime(row),
    getRowMass(row),
    getRowVolume(row),
    getRowTV(row),
    selected.has(index) ? "Yes" : "No",
  ]);
}

function buildExportPayload(params: {
  rows: FilterInputPoint[];
  result: LinearRegionResult | null;
  fileName: string;
  physicalInputs?: FiltrationPhysicalInputs | null;
  manualRegression?: ManualRegressionInput | null;
  automaticGraphDataUrl?: string | null;
  manualGraphDataUrl?: string | null;
}) {
  const resistanceBundle = buildResistanceRows({
    rows: params.rows,
    result: params.result,
    physicalInputs: params.physicalInputs ?? null,
  });

  return {
    exportedAt: new Date().toISOString(),
    source: "filtration-analysis-ui",
    fileName: params.fileName,
    rowCount: params.rows.length,
    status: getAnalysisStatus(params.result),
    rows: params.rows,
    dataRows: buildDataRows(params.rows, params.result),
    result: params.result,
    physicalInputs: params.physicalInputs ?? null,
    manualRegression: params.manualRegression ?? null,
    automaticGraphDataUrl: params.automaticGraphDataUrl ?? null,
    manualGraphDataUrl: params.manualGraphDataUrl ?? null,
    resistance: resistanceBundle.resistance ?? null,
    resistanceRows: resistanceBundle.tableRows,
    physicalInputRows: buildPhysicalInputsRows(params.physicalInputs),
  };
}

function buildSummaryCards(payload: ExportPayload) {
  const regression = getRegressionValues(payload.result);

  return [
    { label: "File", value: payload.fileName },
    { label: "Status", value: payload.status },
    { label: "Rows parsed", value: payload.rowCount },
    { label: "Selected region", value: regression.selectedRegion },
    { label: "Slope b", value: regression.slope },
    { label: "Intercept a", value: regression.intercept },
    { label: "R²", value: regression.r2 },
  ];
}

function buildHtmlTable(headers: string[], rows: Array<Array<unknown>>): string {
  const headerHtml = headers
    .map((header) => `<th>${escapeHtml(header)}</th>`)
    .join("");

  const bodyHtml = rows
    .map(
      (row) =>
        `<tr>${row
          .map((cell) => `<td>${escapeHtml(formatValue(cell))}</td>`)
          .join("")}</tr>`
    )
    .join("");

  return `
    <table class="report-table">
      <thead>
        <tr>${headerHtml}</tr>
      </thead>
      <tbody>
        ${bodyHtml || `<tr><td colspan="${headers.length}">No data</td></tr>`}
      </tbody>
    </table>
  `;
}

function buildGraphsHtml(payload: ExportPayload): string {
  const automaticGraphHtml = payload.automaticGraphDataUrl
    ? `
      <div class="graph-box">
        <h3>Automatic detection graph</h3>
        <img src="${payload.automaticGraphDataUrl}" alt="Automatic filtration graph" />
      </div>
    `
    : `<div class="empty-box">Automatic graph was not captured. Check data-filtration-main-chart.</div>`;

  const manualGraphHtml = payload.manualGraphDataUrl
    ? `
      <div class="graph-box graph-box-spaced">
        <h3>Manual drawn graph</h3>
        <img src="${payload.manualGraphDataUrl}" alt="Manual drawn filtration graph" />
      </div>
    `
    : "";

  return `${automaticGraphHtml}${manualGraphHtml}`;
}

function buildManualSectionHtml(payload: ExportPayload): string {
  const hasManualInput =
    Boolean(payload.manualGraphDataUrl) ||
    Boolean(payload.manualRegression?.enabled) ||
    typeof payload.manualRegression?.slope === "number" ||
    typeof payload.manualRegression?.intercept === "number" ||
    Boolean(payload.manualRegression?.equation);

  if (!hasManualInput) return "";

  const manualRegressionTable = buildHtmlTable(
    ["Field", "Value"],
    [
      [
        "Enabled",
        payload.manualRegression?.enabled ?? Boolean(payload.manualGraphDataUrl),
      ],
      ["Slope", payload.manualRegression?.slope ?? null],
      ["Intercept", payload.manualRegression?.intercept ?? null],
      ["Equation", payload.manualRegression?.equation ?? null],
      ["Source", payload.manualRegression?.source ?? "manual graph"],
    ]
  );

  return `
    <section class="section">
      <h2>Manual graph input</h2>
      ${manualRegressionTable}
    </section>
  `;
}

function buildHtmlReport(payload: ExportPayload): string {
  const summaryCards = buildSummaryCards(payload);
  const regression = getRegressionValues(payload.result);
  const graphHtml = buildGraphsHtml(payload);

  const physicalInputTable = buildHtmlTable(
    ["Field", "Entered unit", "Value"],
    payload.physicalInputRows.map((item) => [
      item.field,
      item.enteredUnit,
      item.value,
    ])
  );

  const resistanceTable = buildHtmlTable(
    ["Field", "Value", "Unit"],
    payload.resistanceRows.map((item) => [item.field, item.value, item.unit])
  );

  const dataTable = buildHtmlTable(
    ["Index", "Time", "Mass", "Volume", "t/V", "Selected region"],
    payload.dataRows
  );

  const regressionRows = buildHtmlTable(
    ["Field", "Value"],
    [
      ["Equation", regression.equation],
      ["Slope b", regression.slope],
      ["Intercept a", regression.intercept],
      ["R²", regression.r2],
      ["Points used", regression.pointsUsed],
      ["Reliability", regression.reliabilityScore],
    ]
  );

  const manualSectionHtml = buildManualSectionHtml(payload);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${escapeHtml(sanitizeFileName(payload.fileName))}-report</title>
<style>
  * { box-sizing: border-box; }

  body {
    margin: 0;
    background: #f5f7fb;
    color: #132231;
    font-family: Inter, Arial, sans-serif;
    line-height: 1.5;
  }

  .page {
    max-width: 1300px;
    margin: 0 auto;
    padding: 32px;
  }

  .hero,
  .section {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 24px;
    box-shadow: 0 10px 26px rgba(15, 23, 42, 0.04);
  }

  .hero {
    padding: 28px;
  }

  .eyebrow {
    margin: 0;
    color: #195f73;
    font-size: 12px;
    font-weight: 900;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  h1 {
    margin: 12px 0 8px;
    font-size: 34px;
    line-height: 1.1;
  }

  h3 {
    margin: 0 0 12px;
    color: #132231;
    font-size: 18px;
  }

  .meta {
    color: #667085;
    font-size: 14px;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 16px;
    margin-top: 24px;
  }

  .card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 18px;
    padding: 18px;
    box-shadow: 0 8px 24px rgba(15, 23, 42, 0.04);
  }

  .label {
    color: #64748b;
    font-size: 12px;
    font-weight: 900;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .value {
    margin-top: 10px;
    font-size: 24px;
    font-weight: 900;
    color: #132231;
    word-break: break-word;
  }

  .section {
    margin-top: 24px;
    padding: 24px;
  }

  .section h2 {
    margin: 0 0 18px;
    font-size: 28px;
    line-height: 1.15;
  }

  .report-table {
    width: 100%;
    border-collapse: collapse;
    overflow: hidden;
    border-radius: 16px;
  }

  .report-table th {
    background: #195f73;
    color: #ffffff;
    padding: 12px 14px;
    text-align: left;
    font-size: 13px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .report-table td {
    border-bottom: 1px solid #e2e8f0;
    padding: 12px 14px;
    vertical-align: top;
    font-size: 14px;
  }

  .graph-box {
    padding: 14px;
    border: 1px solid #e2e8f0;
    border-radius: 18px;
    background: #ffffff;
  }

  .graph-box-spaced {
    margin-top: 16px;
  }

  .graph-box img {
    width: 100%;
    height: auto;
    display: block;
  }

  .empty-box {
    border: 1px dashed #cbd5e1;
    border-radius: 18px;
    padding: 18px;
    color: #64748b;
    background: #f8fafc;
  }
</style>
</head>
<body>
  <div class="page">
    <section class="hero">
      <p class="eyebrow">Filtration analysis report</p>
      <h1>${escapeHtml(payload.fileName)}</h1>
      <div class="meta">Exported: ${escapeHtml(payload.exportedAt)}</div>

      <div class="summary-grid">
        ${summaryCards
          .map(
            (item) => `
              <div class="card">
                <div class="label">${escapeHtml(item.label)}</div>
                <div class="value">${escapeHtml(formatValue(item.value))}</div>
              </div>
            `
          )
          .join("")}
      </div>
    </section>

    <p>${RESULT_USE_NOTE}</p>

    <section class="section">
      <h2>Graphs</h2>
      ${graphHtml}
    </section>

    <section class="section">
      <h2>Regression result</h2>
      ${regressionRows}
    </section>

    ${manualSectionHtml}

    <section class="section">
      <h2>Physical inputs</h2>
      ${physicalInputTable}
    </section>

    <section class="section">
      <h2>Resistance calculation</h2>
      ${resistanceTable}
    </section>

    <section class="section">
      <h2>Data</h2>
      ${dataTable}
    </section>
  </div>
</body>
</html>`;
}

function applySheetWidth(sheet: XLSX.WorkSheet, widths: number[]) {
  sheet["!cols"] = widths.map((width) => ({ wch: width }));
}

function appendSheet(workbook: XLSX.WorkBook, name: string, data: unknown[][]) {
  const sheet = XLSX.utils.aoa_to_sheet(data);
  applySheetWidth(sheet, data[0]?.map(() => 24) ?? []);
  XLSX.utils.book_append_sheet(workbook, sheet, name);
}

function createWorkbookBase64(payload: ExportPayload): string {
  const workbook = XLSX.utils.book_new();
  const regression = getRegressionValues(payload.result);

  appendSheet(workbook, "Summary", [
    ["Field", "Value"],
    ["File", payload.fileName],
    ["Exported at", payload.exportedAt],
    ["Status", payload.status],
    ["Rows parsed", payload.rowCount],
    ["Selected region", regression.selectedRegion],
    ["Slope b", regression.slope],
    ["Intercept a", regression.intercept],
    ["R²", regression.r2],
    ["Points used", regression.pointsUsed],
    ["Reliability", regression.reliabilityScore],
    ["Use of results", RESULT_USE_NOTE],
  ]);

  appendSheet(workbook, "Physical Inputs", [
    ["Field", "Entered unit", "Value"],
    ...payload.physicalInputRows.map((item) => [
      item.field,
      item.enteredUnit,
      item.value,
    ]),
  ]);

  appendSheet(workbook, "Resistance", [
    ["Field", "Value", "Unit"],
    ...payload.resistanceRows.map((item) => [
      item.field,
      item.value,
      item.unit,
    ]),
  ]);

  appendSheet(workbook, "Data", [
    ["Index", "Time", "Mass", "Volume", "t/V", "Used in final fit"],
    ...payload.dataRows,
  ]);

  if (payload.manualRegression?.enabled) {
    appendSheet(workbook, "Manual fit", [
      ["Field", "Value"],
      ["Slope (s/mL²)", payload.manualRegression.slope],
      ["Intercept (s/mL)", payload.manualRegression.intercept],
      ["Equation", payload.manualRegression.equation],
    ]);
  }

  appendSheet(workbook, "Graphs", [
    ["Graph", "Included"],
    ["Automatic detection graph", payload.automaticGraphDataUrl ? "Yes" : "No"],
    ["Manual drawn graph", payload.manualGraphDataUrl ? "Yes" : "No"],
    [
      "Note",
      "Graph images are embedded in the HTML report. Excel records whether each graph was captured.",
    ],
  ]);

  return XLSX.write(workbook, {
    bookType: "xlsx",
    type: "base64",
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

function openHtmlInNewTab(html: string) {
  const blob = new Blob([html], {
    type: "text/html;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);

  window.open(url, "_blank", "noopener,noreferrer");

  setTimeout(() => URL.revokeObjectURL(url), 60000);
}



function removeHeavyImagesFromHistoryHtml(html: string): string {
  return html
    .replace(
      /<img[^>]+src=["']data:image\/[^"']+["'][^>]*>/g,
      '<div style="padding:18px;border:1px dashed #cbd5e1;background:#f8fafc;color:#475569;font-weight:700;">Graph image was not stored in history to avoid browser storage limits. Use the HTML Report button on the analysis page to download the full graph report.</div>'
    )
    .replace(
      /data:image\/[a-zA-Z]+;base64,[A-Za-z0-9+/=]+/g,
      "GRAPH_IMAGE_REMOVED_FROM_HISTORY"
    );
}

function createHistorySafeItem(
  item: SavedFiltrationHistoryItem
): SavedFiltrationHistoryItem {
  return {
    ...item,
    htmlReport: removeHeavyImagesFromHistoryHtml(item.htmlReport),
    excelBase64: "",
  };
}

function readHistory(): SavedFiltrationHistoryItem[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);

    if (!raw) return [];

    const parsed = JSON.parse(raw);

    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeHistory(items: SavedFiltrationHistoryItem[]) {
  if (typeof window === "undefined") return;

  const safeItems = items.map(createHistorySafeItem);

  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(safeItems));
    return;
  } catch (error) {
    console.warn("History storage exceeded. Retrying with latest item only.", error);
  }

  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
    localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify(safeItems.slice(0, 1))
    );
    return;
  } catch (error) {
    console.error("History could not be saved:", error);
  }

  alert(
    "History could not be saved because browser storage is full. The HTML and Excel export buttons still work for direct download."
  );
}

function saveToHistory(item: SavedFiltrationHistoryItem) {
  const existing = readHistory();
  const next = [item, ...existing].slice(0, 50);

  writeHistory(next);
}

export default function ChartActionButtons({
  rows,
  result,
  physicalInputs = null,
  manualRegression = null,
  isAnalyzing = false,
  fileName = "filtration-analysis",
}: ChartActionButtonsProps) {
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const canExport = rows.length > 0 && result !== null && !isAnalyzing;

  function buildAllArtifacts() {
    const graphs = extractGraphDataUrls();

    const payload = buildExportPayload({
      rows,
      result,
      fileName,
      physicalInputs,
      manualRegression,
      automaticGraphDataUrl: graphs.automaticGraphDataUrl,
      manualGraphDataUrl: manualRegression?.enabled ? graphs.manualGraphDataUrl : null,
    });

    const htmlReport = buildHtmlReport(payload);
    const excelBase64 = createWorkbookBase64(payload);

    return {
      payload,
      htmlReport,
      excelBase64,
      htmlFileName: `${sanitizeFileName(fileName)}-report.html`,
      excelFileName: `${sanitizeFileName(fileName)}-report.xlsx`,
    };
  }

  function handleOpenHtmlReport() {
    if (!canExport) return;

    const { htmlReport } = buildAllArtifacts();

    openHtmlInNewTab(htmlReport);
  }

  function handleExportExcel() {
    if (!canExport) return;

    const { excelBase64, excelFileName } = buildAllArtifacts();

    const blob = base64ToBlob(
      excelBase64,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );

    downloadBlob(excelFileName, blob);
  }

  function handleSave() {
    if (!canExport) return;

    try {
      const artifacts = buildAllArtifacts();

      saveToHistory({
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        fileName,
        rowCount: rows.length,
        status: getAnalysisStatus(result),
        htmlFileName: artifacts.htmlFileName,
        htmlReport: artifacts.htmlReport,
        excelFileName: artifacts.excelFileName,
        excelBase64: artifacts.excelBase64,
        exportPayload: artifacts.payload,
      });

      setNotice({ text: "Run saved to history.", error: false });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "The run could not be saved.", error: true });
    }
  }

  return (
    <>
      <div className="workspace-actions">
        <button type="button" className="workspace-button workspace-button--primary" onClick={handleSave} disabled={!canExport}>Save run</button>
        <button type="button" className="workspace-button" onClick={handleOpenHtmlReport} disabled={!canExport}>Open HTML report</button>
        <button type="button" className="workspace-button" onClick={handleExportExcel} disabled={!canExport}>Download Excel</button>
      </div>
      {notice && <p className={notice.error ? "workspace-error" : "workspace-status"} role={notice.error ? "alert" : "status"}>{notice.text}</p>}
    </>
  );
}
