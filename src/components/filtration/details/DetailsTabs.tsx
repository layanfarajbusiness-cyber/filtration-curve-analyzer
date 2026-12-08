const tabs = [
  ["overview", "Fit overview"],
  ["parser", "File import"],
  ["start-point", "Startup detection"],
  ["candidates", "Candidate intervals"],
  ["window-rejection", "Rejected intervals"],
  ["ransac", "RANSAC check"],
  ["adaptive-threshold", "Adaptive threshold"],
  ["data", "Readings and residuals"],
] as const;

export type DetailsTabId = (typeof tabs)[number][0];

type DetailsTabsProps = {
  selectedTab: DetailsTabId;
  onTabChange: (tab: DetailsTabId) => void;
  disabled?: boolean;
};

export default function DetailsTabs({ selectedTab, onTabChange, disabled }: DetailsTabsProps) {
  return (
    <div className="fit-plot-controls">
      <label htmlFor="diagnostic-view">Diagnostic view</label>
      <div className="workspace-select">
        <select id="diagnostic-view" disabled={disabled} value={selectedTab} onChange={(event) => onTabChange(event.target.value as DetailsTabId)}>
          {tabs.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
    </div>
  );
}
