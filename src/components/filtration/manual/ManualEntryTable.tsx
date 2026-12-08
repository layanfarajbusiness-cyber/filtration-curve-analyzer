import type { InvalidManualRow, ManualFiltrationRow } from "../../../hooks/filtration/useManualFiltrationRows";

const columns = [
  ["mass", "Mass (g)"],
  ["time", "Time (s)"],
  ["volume", "Volume (mL)"],
  ["tOverV", "t/V (s/mL)"],
] as const;

type ReadingField = (typeof columns)[number][0];

type ManualEntryTableProps = {
  rows: ManualFiltrationRow[];
  invalidRows: InvalidManualRow[];
  onUpdateRow: (rowId: string, field: ReadingField, value: string) => void;
  onRemoveRow: (rowId: string) => void;
};

export default function ManualEntryTable({ rows, invalidRows, onUpdateRow, onRemoveRow }: ManualEntryTableProps) {
  if (rows.length === 0) return <p className="workspace-muted">Add a row to enter measurements.</p>;

  const issues = new Map(invalidRows.map((row) => [row.index, row.reason]));

  return (
    <table className="workspace-table manual-table">
      <thead>
        <tr>
          <th scope="col">Row</th>
          {columns.map(([key, label]) => <th key={key} scope="col">{label}</th>)}
          <th scope="col">Validation</th>
          <th scope="col">Action</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => {
          const issue = issues.get(index);
          return (
            <tr key={row.id}>
              <th scope="row">{index + 1}</th>
              {columns.map(([field, label]) => (
                <td key={field}>
                  <input
                    className="workspace-input"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    placeholder={field === "tOverV" ? "auto" : undefined}
                    aria-label={`Row ${index + 1}, ${label}`}
                    value={row[field]}
                    onChange={(event) => onUpdateRow(row.id, field, event.target.value)}
                  />
                </td>
              ))}
              <td className={issue ? "manual-issue" : undefined}>{issue ?? "Valid"}</td>
              <td>
                <button type="button" className="workspace-button" aria-label={`Remove row ${index + 1}`} onClick={() => onRemoveRow(row.id)}>Remove</button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
