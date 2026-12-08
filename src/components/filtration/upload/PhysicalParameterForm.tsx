"use client";

import type { FiltrationPhysicalInputs } from "../../../lib/filter-engine/types";

type PhysicalParameterFormProps = {
  value: FiltrationPhysicalInputs;
  onChange: (value: FiltrationPhysicalInputs) => void;
  disabled?: boolean;
};

type NumericFieldKey = keyof FiltrationPhysicalInputs;

type FieldConfig = {
  key: NumericFieldKey;
  label: string;
  unit: string;
  helper: string;
};

const fields: FieldConfig[] = [
  {
    key: "pressureDifferenceBar",
    label: "Pressure difference ΔP",
    unit: "bar",
    helper: "Converted internally to Pa.",
  },
  {
    key: "liquidViscosityCp",
    label: "Liquid viscosity μ / η",
    unit: "cP",
    helper: "Converted internally to Pa·s.",
  },
  {
    key: "cakeHeightMm",
    label: "Cake height hc",
    unit: "mm",
    helper: "Used to calculate K.",
  },
  {
    key: "filterDiameterCm",
    label: "Filter diameter",
    unit: "cm",
    helper: "Used when area is not entered.",
  },
  {
    key: "filterAreaCm2",
    label: "Filter area A",
    unit: "cm²",
    helper: "Takes priority over diameter.",
  },
  {
    key: "finalFiltrateVolumeMl",
    label: "Final filtrate volume V",
    unit: "mL",
    helper: "Optional; largest volume can be used.",
  },
];

function normalizeNumericInput(value: string): number | undefined {
  const trimmed = value.trim();

  if (trimmed === "") return undefined;

  const parsed = Number(trimmed.replace(",", "."));

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return undefined;
  }

  return parsed;
}

function getDisplayValue(value: number | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "";
  return String(value);
}

export default function PhysicalParameterForm({
  value,
  onChange,
  disabled = false,
}: PhysicalParameterFormProps) {
  function updateField(key: NumericFieldKey, inputValue: string) {
    const nextValue = normalizeNumericInput(inputValue);

    onChange({
      ...value,
      [key]: nextValue,
    });
  }

  function clearFields() {
    onChange({});
  }

  return (
    <div>
      <p className="workspace-status">Enter the test conditions to estimate filter-medium and cake resistance.</p>
      <div className="workspace-fields">
        {fields.map((field) => (
          <label key={field.key}>
            <span>{field.label} ({field.unit})</span>
            <input
              className="workspace-input"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              disabled={disabled}
              value={getDisplayValue(value[field.key])}
              onChange={(event) => updateField(field.key, event.target.value)}
            />
            <small>{field.helper}</small>
          </label>
        ))}
      </div>
      <button type="button" className="workspace-button workspace-below" disabled={disabled} onClick={clearFields}>Clear inputs</button>
    </div>
  );
}
