"use client";

import { useMemo, useState } from "react";
import type { FilterInputPoint } from "../../lib/filter-engine/types";

export type ManualFiltrationRow = {
  id: string;
  mass: string;
  time: string;
  volume: string;
  tOverV: string;
};

export type InvalidManualRow = {
  index: number;
  reason: string;
  raw: ManualFiltrationRow;
};

export type ManualEntrySummary = {
  totalRows: number;
  validRows: number;
  invalidRows: number;

  minMass: number | null;
  maxMass: number | null;

  minTime: number | null;
  maxTime: number | null;

  minVolume: number | null;
  maxVolume: number | null;

  averageTOverV: number | null;
};

function createId(): string {
  return `manual_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function toNumber(value: string): number {
  const parsed = Number(value.trim().replace(",", "."));
  return Number.isFinite(parsed) ? parsed : NaN;
}

function createEmptyRow(): ManualFiltrationRow {
  return {
    id: createId(),
    mass: "",
    time: "",
    volume: "",
    tOverV: "",
  };
}

function createRow(params: {
  mass: number;
  time: number;
  volume: number;
  tOverV?: number;
}): ManualFiltrationRow {
  return {
    id: createId(),
    mass: String(params.mass),
    time: String(params.time),
    volume: String(params.volume),
    tOverV:
      typeof params.tOverV === "number"
        ? String(params.tOverV)
        : String(params.time / params.volume),
  };
}

function normalizeManualRow(row: ManualFiltrationRow): {
  point?: FilterInputPoint;
  reason?: string;
} {
  const mass = toNumber(row.mass);
  const time = toNumber(row.time);
  const volume = toNumber(row.volume);

  let tOverV = toNumber(row.tOverV);

  if (!Number.isFinite(tOverV) && Number.isFinite(time) && volume > 0) {
    tOverV = time / volume;
  }

  if (!Number.isFinite(mass) || mass <= 0) {
    return {
      reason: "Mass must be a positive number.",
    };
  }

  if (!Number.isFinite(time) || time <= 0) {
    return {
      reason: "Time must be a positive number.",
    };
  }

  if (!Number.isFinite(volume) || volume <= 0) {
    return {
      reason: "Volume must be a positive number.",
    };
  }

  if (!Number.isFinite(tOverV) || tOverV <= 0) {
    return {
      reason: "t/V must be positive, or left empty so the system can calculate it.",
    };
  }

  return {
    point: {
      mass,
      time,
      volume,
      tOverV,
    },
  };
}

function summarize(points: FilterInputPoint[], invalidCount: number, totalRows: number): ManualEntrySummary {
  if (points.length === 0) {
    return {
      totalRows,
      validRows: 0,
      invalidRows: invalidCount,

      minMass: null,
      maxMass: null,

      minTime: null,
      maxTime: null,

      minVolume: null,
      maxVolume: null,

      averageTOverV: null,
    };
  }

  const masses = points.map((point) => point.mass);
  const times = points.map((point) => point.time);
  const volumes = points.map((point) => point.volume);
  const tOverVValues = points.map((point) => point.tOverV);

  return {
    totalRows,
    validRows: points.length,
    invalidRows: invalidCount,

    minMass: Math.min(...masses),
    maxMass: Math.max(...masses),

    minTime: Math.min(...times),
    maxTime: Math.max(...times),

    minVolume: Math.min(...volumes),
    maxVolume: Math.max(...volumes),

    averageTOverV:
      tOverVValues.reduce((sum, value) => sum + value, 0) /
      tOverVValues.length,
  };
}

const SAMPLE_ROWS: ManualFiltrationRow[] = [
  createRow({ mass: 5, time: 20, volume: 5 }),
  createRow({ mass: 10, time: 44, volume: 10 }),
  createRow({ mass: 15, time: 72, volume: 15 }),
  createRow({ mass: 20, time: 104, volume: 20 }),
  createRow({ mass: 25, time: 140, volume: 25 }),
  createRow({ mass: 30, time: 180, volume: 30 }),
  createRow({ mass: 35, time: 224, volume: 35 }),
  createRow({ mass: 40, time: 272, volume: 40 }),
];

export function useManualFiltrationRows() {
  const [rows, setRows] = useState<ManualFiltrationRow[]>([
    createEmptyRow(),
    createEmptyRow(),
    createEmptyRow(),
    createEmptyRow(),
    createEmptyRow(),
  ]);

  const parsed = useMemo(() => {
    const validRows: FilterInputPoint[] = [];
    const invalidRows: InvalidManualRow[] = [];

    rows.forEach((row, index) => {
      const isCompletelyEmpty =
        row.mass.trim() === "" &&
        row.time.trim() === "" &&
        row.volume.trim() === "" &&
        row.tOverV.trim() === "";

      if (isCompletelyEmpty) {
        invalidRows.push({
          index,
          reason: "Row is empty.",
          raw: row,
        });
        return;
      }

      const normalized = normalizeManualRow(row);

      if (normalized.point) {
        validRows.push(normalized.point);
      } else {
        invalidRows.push({
          index,
          reason: normalized.reason ?? "Row is invalid.",
          raw: row,
        });
      }
    });

    return {
      validRows,
      invalidRows,
      summary: summarize(validRows, invalidRows.length, rows.length),
    };
  }, [rows]);

  function addEmptyRow() {
    setRows((current) => [...current, createEmptyRow()]);
  }

  function addSampleRows() {
    setRows(SAMPLE_ROWS.map((row) => ({ ...row, id: createId() })));
  }

  function updateRow(
    rowId: string,
    field: keyof Omit<ManualFiltrationRow, "id">,
    value: string
  ) {
    setRows((current) =>
      current.map((row) => {
        if (row.id !== rowId) return row;

        const updatedRow = {
          ...row,
          [field]: value,
        };

        if (
          field !== "tOverV" &&
          updatedRow.tOverV.trim() === "" &&
          updatedRow.time.trim() !== "" &&
          updatedRow.volume.trim() !== ""
        ) {
          const time = toNumber(updatedRow.time);
          const volume = toNumber(updatedRow.volume);

          if (Number.isFinite(time) && Number.isFinite(volume) && volume > 0) {
            return {
              ...updatedRow,
              tOverV: String(Number((time / volume).toFixed(6))),
            };
          }
        }

        return updatedRow;
      })
    );
  }

  function removeRow(rowId: string) {
    setRows((current) => current.filter((row) => row.id !== rowId));
  }

  function clearRows() {
    setRows([
      createEmptyRow(),
      createEmptyRow(),
      createEmptyRow(),
      createEmptyRow(),
      createEmptyRow(),
    ]);
  }

  return {
    rows,
    validRows: parsed.validRows,
    invalidRows: parsed.invalidRows,
    summary: parsed.summary,
    addEmptyRow,
    addSampleRows,
    updateRow,
    removeRow,
    clearRows,
  };
}