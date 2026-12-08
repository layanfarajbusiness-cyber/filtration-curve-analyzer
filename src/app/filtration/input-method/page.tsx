import Link from "next/link";
import FilterMainChart from "../../../components/filtration/chart/FilterMainChart";
import { loadSampleRun } from "../../../lib/filter-engine/sampleRun";

export default async function AnalysisStartPage() {
  const { rows, result } = await loadSampleRun();

  return (
    <main className="workspace workspace-start">
      <header className="workspace-heading start-heading workspace-panel">
        <div>
          <h1>New filtration run</h1>
          <p>Find the linear interval in a constant-pressure filtration curve</p>
        </div>
        <div className="workspace-actions start-actions">
          <Link className="workspace-button workspace-button--primary" href="/filtration/input/upload">
            Upload measurements
          </Link>
          <Link className="workspace-button" href="/filtration/input/manual">Enter readings by hand</Link>
        </div>
      </header>

      <section className="start-figure workspace-panel" aria-labelledby="sample-title">
        <div className="start-figure-heading">
          <h2 id="sample-title">Example fit</h2>
        </div>
        <figure>
          <FilterMainChart rows={rows} result={result} selectedView="selected-region" preview />
          <figcaption className="sample-caption">
            <span>
              Synthetic run{result.success && <> · <strong>{result.pointsUsed} of {rows.length} readings</strong> in the fit</>}
            </span>
            <Link className="workspace-button" href="/filtration/input/upload?sample=1">
              Try a synthetic example
            </Link>
          </figcaption>
        </figure>
      </section>
    </main>
  );
}
