import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseFilterExcel } from "../../utils/excel/parseFilterExcel";
import { detectLinearRegion } from "./detectLinearRegion";

const sampleName = "synthetic-curved-run.csv";

export async function loadSampleRun() {
  const csv = await readFile(path.join(process.cwd(), "public", "examples", sampleName), "utf8");
  const { rows } = await parseFilterExcel(new File([csv], sampleName, { type: "text/csv" }));
  return { rows, result: detectLinearRegion(rows) };
}
