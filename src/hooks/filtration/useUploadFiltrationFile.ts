"use client";

import { useCallback, useState } from "react";
import type {
  FiltrationPhysicalInputs,
  FilterInputPoint,
} from "../../lib/filter-engine/types";
import { parseFilterExcel } from "../../utils/excel/parseFilterExcel";
import type { ParserDiagnosticReport } from "../../utils/excel/parserDiagnostics";

type UploadState = {
  file: File | null;
  rows: FilterInputPoint[];
  diagnostics: ParserDiagnosticReport | null;
  physicalInputs: FiltrationPhysicalInputs;
  error: string | null;
  isParsing: boolean;
};

function createEmptyPhysicalInputs(): FiltrationPhysicalInputs {
  return {};
}

export function useUploadFiltrationFile() {
  const [state, setState] = useState<UploadState>({
    file: null,
    rows: [],
    diagnostics: null,
    physicalInputs: createEmptyPhysicalInputs(),
    error: null,
    isParsing: false,
  });

  const selectFile = useCallback(async (file: File) => {
    setState((previous) => ({
      ...previous,
      file,
      rows: [],
      diagnostics: null,
      error: null,
      isParsing: true,
    }));

    try {
      const result = await parseFilterExcel(file);

      setState((previous) => ({
        ...previous,
        file,
        rows: result.rows,
        diagnostics: result.diagnostics,
        error:
          result.rows.length === 0
            ? "The file was parsed, but no valid filtration rows were found."
            : null,
        isParsing: false,
      }));
    } catch (error) {
      setState((previous) => ({
        ...previous,
        file,
        rows: [],
        diagnostics: null,
        error:
          error instanceof Error
            ? error.message
            : "The file could not be parsed.",
        isParsing: false,
      }));
    }
  }, []);

  function updatePhysicalInputs(value: FiltrationPhysicalInputs) {
    setState((previous) => ({
      ...previous,
      physicalInputs: {
        ...value,
      },
    }));
  }

  function clearFile() {
    setState((previous) => ({
      ...previous,
      file: null,
      rows: [],
      diagnostics: null,
      error: null,
      isParsing: false,
    }));
  }

  function clearAll() {
    setState({
      file: null,
      rows: [],
      diagnostics: null,
      physicalInputs: createEmptyPhysicalInputs(),
      error: null,
      isParsing: false,
    });
  }

  return {
    ...state,
    selectFile,
    updatePhysicalInputs,
    clearFile,
    clearAll,
  };
}