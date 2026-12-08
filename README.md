# Filtration Curve Analyzer

<img src="public/brand/filtration-curve-analyzer-mark.svg" width="56" alt="Filtration Curve Analyzer mark">

A local tool for analyzing **constant-pressure filtration tests**. Find the linear region of time per unit volume (`t/V`) versus cumulative filtrate volume (`V`), inspect the readings that produced the fit, and estimate filter-medium and cake resistance when test conditions are available.

## Why this exists

A filtration run can start with unsettled readings and end with a curved tail. Fitting one line through the entire run can give a misleading slope or intercept. Choosing a section by eye can make it hard for someone else to reproduce the result.

The analyzer searches for a contiguous linear interval and marks the readings actually used. It also shows alternatives, rejection reasons, and residuals. You can see what drove the result and decide whether the selected interval is suitable for the run.

![Analysis workspace with the fitted interval marked and the regression values below the chart](docs/screenshots/curve-analysis.png)

## What it can do

| Task | What you get |
| --- | --- |
| Bring in measurements | Import CSV, XLS, or XLSX, import a supported scale export, or enter readings by hand. The import summary separates usable and skipped rows. |
| Find and inspect a fit | See the selected interval, fitted line, slope, intercept, R², and number of readings used. Inspect startup detection, alternative intervals, rejection reasons, residuals, and a RANSAC comparison in **Run details**. |
| Compare a line by hand | Choose **Draw a comparison line** and drag on the chart. The app shows the line and residuals for readings it covers. While that view is open, a completed manual line is included separately in HTML and Excel reports. |
| Estimate resistance | Enter the pressure difference, liquid viscosity, and filter area or diameter for filter-medium resistance. Cake resistance also uses cake height and final filtrate volume. |
| Keep the result | Open an HTML report, download an Excel workbook, or save the run to browser history. The data export identifies readings used in the automatic fit. |

## Run it locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open [the product page](http://127.0.0.1:3000). Choose **Open the workspace** → **Try a synthetic example** → **Analyze curve**.

The [curved example](public/examples/synthetic-curved-run.csv) contains 42 synthetic readings. With the default settings, the app fits 28 of them and reports a slope of about `0.0578 s/mL²`, an intercept of about `1.0898 s/mL`, and an R² of about `0.9991`. Its residuals still trigger a warning, even with a high R². The separate [straight-line fixture](public/examples/synthetic-filtration.csv) has a known slope of `0.075 s/mL²` and intercept of `1.5 s/mL`.

![Product page showing a fitted interval and readings near its boundary](docs/screenshots/product-landing.png)

## Prepare a file

For a standard CSV or worksheet, use the headers below. The importer reads the first worksheet in a workbook.

| Column | Unit | Required |
| --- | --- | --- |
| `mass` | g | Yes |
| `time` | s | Yes |
| `volume` | mL | Yes |
| `tOverV` | s/mL | Optional. The importer calculates `time / volume` when omitted. |

Use cumulative filtrate volume and elapsed time within one run. A scale export can use `Time` and `Data` columns, with `Data` representing measured mass. The scale importer estimates volume using **1 g/mL**, so check that assumption before relying on its results.

![Upload page showing the recognized readings and optional resistance inputs](docs/screenshots/import-readings.png)

## How the analysis works

1. **Parse and clean.** The browser imports the file and reports invalid rows. The analysis engine checks for startup behavior, duplicate readings, and other data issues while keeping track of row indexes in the imported run.
2. **Scan candidate intervals.** A sliding-window search evaluates interval length, slope, curvature, and fit quality. Smoothing helps screen intervals. The final regression uses the selected measurements.
3. **Explain the result.** The engine returns the fitted points, residuals, warnings, and diagnostics. If no interval passes the checks, the UI presents the failure and any candidate evidence for review.

The fitted model is **`t/V = b × V + a`**, where **`b`** is slope and **`a`** is intercept. In the chart’s units, these are `s/mL²` and `s/mL`, respectively. Consistent units matter because the resistance calculation converts the regression to SI before using pressure, viscosity, and filter geometry. Missing inputs or a rejected fit leave the relevant estimates unavailable.

## Project structure

Import and manual entry run in the browser. The workspace sends parsed rows to the local `POST /api/filter/analyze` endpoint. The engine returns a structured result, and the browser draws the charts, builds reports, and manages saved runs.

| Path | Responsibility |
| --- | --- |
| [`src/app/`](src/app/) | Product page, workspace routes, and local Next.js API handlers |
| [`src/components/filtration/`](src/components/filtration/) | Input forms, plots, diagnostics, manual comparison, and report export |
| [`src/hooks/filtration/`](src/hooks/filtration/) | Browser state for importing, entering, and analyzing a run |
| [`src/utils/excel/`](src/utils/excel/) | Spreadsheet parsing, scale-export normalization, and import diagnostics |
| [`src/lib/filter-engine/`](src/lib/filter-engine/) | Input cleanup, interval selection, regression, residuals, reliability, and resistance calculations |
| [`public/examples/`](public/examples/) and [`tests/`](tests/) | Synthetic data and tests for parsing, fit accuracy, row tracking, resistance, and API validation |
| [`electron/`](electron/) | Optional desktop wrapper for the same local application |

To adapt the project, edit the app name and description in [`src/lib/project.ts`](src/lib/project.ts), the package metadata in [`package.json`](package.json), and the [brand mark](public/brand/filtration-curve-analyzer-mark.svg). For a new instrument format, start with the spreadsheet parser and add a synthetic fixture for its columns and units.

```sh
npm test
npm run typecheck
npm run build
npm start
```

For desktop development, use `npm run electron:dev` in place of `npm run dev`. The source template includes an optional development wrapper for Electron. GitHub Actions checks run only when manually requested.

## Data handling and limits

Both web start commands bind to the local machine. The browser reads the file and sends the parsed measurements to the local analysis process. Drafts and saved runs use browser storage. Save reports externally if you need to keep them across browser resets. Treat exports as copies of the original measurement data when sharing.

Use the analyzer for exploratory lab work. Independently validate the fit, units, and test assumptions before using any result for equipment design, process control, safety, regulatory, or financial decisions. Scale capture in the workspace uses synthetic readings.

The application has no billing, paid API, analytics integration, or hosted backend. The local analysis endpoint does not save measurements to a server-side file. Drafts and saved runs remain in the browser profile until cleared. Use the browser’s site-data controls to remove drafts and history, and delete exported copies separately.

## License

The project is available under the [MIT License](LICENSE). Dependencies retain their own licenses.
