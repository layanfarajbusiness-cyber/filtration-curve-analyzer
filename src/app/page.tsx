import Link from "next/link";
import FilterMainChart from "../components/filtration/chart/FilterMainChart";
import { loadSampleRun } from "../lib/filter-engine/sampleRun";
import { projectName } from "../lib/project";
import styles from "./landing.module.css";

const productDetails = [
  {
    title: "Bring your measurements",
    text: "Import CSV, Excel, or scale readings, or enter them by hand.",
  },
  {
    title: "Check the fit",
    text: "Review the slope, intercept, residuals, and warnings.",
  },
  {
    title: "Save or export",
    text: "Add test conditions to estimate resistance. Save the run or export it as HTML or Excel.",
  },
];

export default async function LandingPage() {
  const { rows, result } = await loadSampleRun();
  const transitionIndex = result.success ? result.regionEndIndex : Math.floor(rows.length / 2);
  const previewStart = Math.max(0, transitionIndex - 1);
  const previewRows = rows.slice(previewStart, previewStart + 4);

  return (
    <main className={styles.landing}>
      <section className={styles.intro} aria-labelledby="landing-title">
        <h1 id="landing-title">Find the linear region of a filtration curve</h1>
        <p>See which readings produced the fit in a constant-pressure filtration test.</p>
        <Link className="workspace-button workspace-button--primary" href="/filtration/input-method">
          Open the workspace
        </Link>
      </section>

      <section className={styles.showcase} aria-label="Synthetic run preview">
        <div className={styles.gallery}>
          <div className={styles.numbers}>
            <strong>{result.success ? result.pointsUsed : rows.length}</strong>
            <span>{result.success ? `of ${rows.length} readings used` : "readings in the sample run"}</span>
          </div>

          <figure className={styles.curve}>
            <FilterMainChart rows={rows} result={result} selectedView="selected-region" preview showLegend={false} />
          </figure>

          <section className={styles.readings} aria-labelledby="readings-title">
            <h2 id="readings-title">Readings at the fit boundary</h2>
            <table>
              <thead><tr><th scope="col">V (mL)</th><th scope="col">t/V (s/mL)</th></tr></thead>
              <tbody>
                {previewRows.map((row, offset) => {
                  const index = previewStart + offset;
                  const selected = result.success && index >= result.regionStartIndex && index <= result.regionEndIndex;
                  return (
                    <tr key={index} data-selected={selected}>
                      <td>{row.volume.toFixed(1)}</td><td>{row.tOverV.toFixed(3)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </div>

        <div className={styles.caption}>
          <p>Example run using synthetic readings</p>
          <Link className="workspace-button" href="/filtration/input/upload?sample=1">Try a synthetic example</Link>
        </div>
      </section>

      <section className={styles.product} aria-labelledby="product-name">
        <h2 id="product-name">{projectName}</h2>
        <div className={styles.details}>
          {productDetails.map(({ title, text }) => (
            <section key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </section>
          ))}
        </div>
      </section>
    </main>
  );
}
