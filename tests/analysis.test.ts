import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import * as XLSX from "xlsx";
import { POST as analyze } from "../src/app/api/filter/analyze/route";
import { calculateFiltrationResistance } from "../src/lib/filter-engine/resistanceCalculations";
import { detectLinearRegion } from "../src/lib/filter-engine/detectLinearRegion";
import { parseFilterExcel } from "../src/utils/excel/parseFilterExcel";

const fixture = new URL("../public/examples/synthetic-filtration.csv", import.meta.url);

test("the public CSV parses and recovers the known fit", async () => {
  const csv = await readFile(fixture, "utf8");
  const parsed = await parseFilterExcel(new File([csv], "synthetic.csv"));
  assert.equal(parsed.diagnostics.detectedFormat, "standard-filtration");
  assert.equal(parsed.rows.length, 32);

  const result = detectLinearRegion(parsed.rows);
  assert.ok(result.success, result.success ? undefined : result.reason);
  assert.ok(Math.abs(result.slope - 0.075) < 1e-8);
  assert.ok(Math.abs(result.intercept - 1.5) < 1e-8);
  assert.ok(result.r2 > 0.99999);
});

for (const format of ["xlsx", "xls"] as const) {
  test(`imports a synthetic .${format} workbook`, async () => {
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ["mass", "time", "volume", "tOverV"],
      [1, 2, 1, 2],
      [2, 5, 2, 2.5],
      [3, 9, 3, 3],
    ]);
    XLSX.utils.book_append_sheet(workbook, sheet, "Synthetic");
    const bytes: ArrayBuffer = XLSX.write(workbook, {
      type: "array",
      bookType: format === "xls" ? "biff8" : "xlsx",
    });
    const parsed = await parseFilterExcel(new File([bytes], `synthetic.${format}`));
    assert.equal(parsed.diagnostics.detectedFormat, "standard-filtration");
    assert.equal(parsed.rows.length, 3);
    assert.deepEqual(parsed.rows[2], { mass: 3, time: 9, volume: 3, tOverV: 3 });
  });
}

test("unusable sensor rows do not produce a fit", () => {
  const result = detectLinearRegion(
    Array.from({ length: 15 }, (_, i) => ({
      mass: 0,
      time: i + 1,
      volume: 0,
      tOverV: 0,
    }))
  );
  assert.equal(result.success, false);
});

test("scale CSV uses elapsed time and volume relative to the idle reading", async () => {
  const csv = "Time,Data\n10,0\n11,0\n12,2\n13,4\n14,6\n15,8\n";
  const parsed = await parseFilterExcel(new File([csv], "synthetic-scale.csv"));
  assert.equal(parsed.diagnostics.detectedFormat, "scale-export");
  assert.equal(parsed.rows.length, 4);
  assert.deepEqual(parsed.rows[0], { mass: 2, time: 1, volume: 2, tOverV: 0.5 });
});

test("resistance uses SI units and leaves missing or rejected estimates unavailable", async () => {
  const csv = await readFile(fixture, "utf8");
  const { rows } = await parseFilterExcel(new File([csv], "synthetic.csv"));
  const result = detectLinearRegion(rows);
  assert.ok(result.success);

  const missing = calculateFiltrationResistance({ result, rows });
  assert.ok(missing);
  assert.equal(missing.filterMediumResistanceRm_1PerM, undefined);
  assert.equal(missing.pressureDifferencePa, undefined);

  const physicalInputs = {
    pressureDifferenceBar: 1,
    liquidViscosityCp: 1,
    cakeHeightMm: 10,
    filterAreaCm2: 10,
    finalFiltrateVolumeMl: 20,
  };
  const estimate = calculateFiltrationResistance({ result, rows, physicalInputs });
  assert.ok(estimate);
  assert.equal(estimate.pressureDifferencePa, 100000);
  assert.equal(estimate.viscosityPaS, 0.001);
  assert.equal(estimate.filterAreaM2, 0.001);
  assert.ok(Math.abs((estimate.concentrationFactorK ?? 0) - 0.5) < 1e-8);
  assert.ok(Math.abs((estimate.filterMediumResistanceRm_1PerM ?? 0) / 1.5e11 - 1) < 1e-8);
  assert.ok(Math.abs((estimate.specificCakeResistanceRc_1PerM2 ?? 0) / 3e13 - 1) < 1e-8);

  assert.equal(calculateFiltrationResistance({
    result: { success: false, reason: "Candidate rejected", warnings: [], bestCandidate: result.selectedCandidate },
    rows,
    physicalInputs,
  }), null);
});

test("analysis rejects malformed JSON and non-object bodies as client errors", async () => {
  for (const body of ["{", "null", "[]", JSON.stringify("text")]) {
    const response = await analyze(new Request("http://localhost/api/filter/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    }));
    assert.equal(response.status, 400, body);
  }
});

test("fitted points keep their input row indexes after an intervening reading is discarded", async () => {
  const csv = await readFile(fixture, "utf8");
  const { rows } = await parseFilterExcel(new File([csv], "synthetic.csv"));
  const skippedIndex = 12;
  rows.splice(skippedIndex, 0, { mass: 12, time: 0, volume: 12, tOverV: 0 });

  const result = detectLinearRegion(rows);
  assert.ok(result.success);
  const fittedIndexes = result.fittedLine.map((point) => point.originalIndex);
  assert.ok(result.regionStartIndex < skippedIndex && result.regionEndIndex > skippedIndex);
  assert.equal(fittedIndexes.includes(skippedIndex), false);
  assert.equal(fittedIndexes.length, result.pointsUsed);
  for (const point of result.fittedLine) assert.equal(rows[point.originalIndex].volume, point.volume);
});
