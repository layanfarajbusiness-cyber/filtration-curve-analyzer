"use client";

const views = [
  ["all", "Complete curve"],
  ["raw", "Readings only"],
  ["start-point", "Startup readings"],
  ["selected-region", "Selected interval"],
  ["fitted-line", "Fitted line"],
  ["ransac", "RANSAC comparison"],
] as const;

export type ChartViewMode = (typeof views)[number][0] | "manual";

type ChartToggleTabsProps = {
  selectedView: ChartViewMode;
  onViewChange: (view: ChartViewMode) => void;
  disabled?: boolean;
};

export default function ChartToggleTabs({ selectedView, onViewChange, disabled }: ChartToggleTabsProps) {
  return (
    <div className="workspace-select">
      <select
        aria-label="Chart view"
        disabled={disabled}
        value={selectedView}
        onChange={(event) => onViewChange(event.target.value as ChartViewMode)}
      >
        {views.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        <option value="manual">Draw a comparison line</option>
      </select>
    </div>
  );
}
