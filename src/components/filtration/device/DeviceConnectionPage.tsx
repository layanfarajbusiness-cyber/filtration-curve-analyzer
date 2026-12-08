"use client";

import { useRouter } from "next/navigation";

const DRAFT_STORAGE_KEY = "filtration-analysis-draft";

type DeviceRow = {
  index: number;
  mass: number;
  time: number;
  volume: number;
  tOverV: number;
};

const sampleRows: DeviceRow[] = [
  { index: 0, mass: 4.2, time: 1, volume: 4.2, tOverV: 0.238095 },
  { index: 1, mass: 9.4, time: 2, volume: 9.4, tOverV: 0.212766 },
  { index: 2, mass: 15.1, time: 3, volume: 15.1, tOverV: 0.198675 },
  { index: 3, mass: 21.3, time: 4, volume: 21.3, tOverV: 0.187793 },
  { index: 4, mass: 28.2, time: 5, volume: 28.2, tOverV: 0.177305 },
  { index: 5, mass: 35.8, time: 6, volume: 35.8, tOverV: 0.167598 },
];

export default function DeviceConnectionPage() {
  const router = useRouter();

  const rows = sampleRows;

  function handleUseSampleDeviceData() {
    const draft = {
      sourceType: "device-capture",
      fileName: "Simulated scale run",
      rows,
      diagnostics: {
        fileName: "Simulated scale run",
        fileExtension: "device",
        sheetName: "Device",
        detectedFormat: "device-capture",
        totalRawRows: rows.length,
        parsedRows: rows.length,
        rejectedRows: 0,
        headerMapping: {
          mass: "Device",
          time: "Device",
          volume: "Device",
          tOverV: "Device",
        },
        missingHeaders: [],
        warnings: [
          "These readings come from the scale simulator.",
        ],
        rejectedRowSamples: [],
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
    <main className="workspace workspace--narrow">
      <div className="workspace-heading">
        <h1>Scale simulator</h1>
        <p>Run a fixed set of sample readings through the analysis engine.</p>
      </div>
      <section className="workspace-panel" aria-label="Simulated readings">
        <div className="workspace-table-scroll">
          <table className="workspace-table">
            <thead>
              <tr><th>Reading</th><th>Mass (g)</th><th>Time (s)</th><th>Volume (mL)</th><th>t/V (s/mL)</th></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.index}>
                  <th scope="row">{row.index + 1}</th><td>{row.mass}</td><td>{row.time}</td>
                  <td>{row.volume}</td><td>{row.tOverV}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button" className="workspace-button workspace-button--primary workspace-below" onClick={handleUseSampleDeviceData}>
          Analyze simulated readings
        </button>
      </section>
    </main>
  );
}
