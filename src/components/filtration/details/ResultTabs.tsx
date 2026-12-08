"use client";

import type { KeyboardEvent } from "react";

const tabs = [
  ["checks", "Fit checks"],
  ["resistance", "Resistance estimates"],
  ["diagnostics", "Diagnostics and readings"],
] as const;

export type ResultTab = (typeof tabs)[number][0];

export default function ResultTabs({ selected, onSelect }: {
  selected: ResultTab;
  onSelect: (tab: ResultTab) => void;
}) {
  function handleKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowLeft": next = (index + tabs.length - 1) % tabs.length; break;
      case "ArrowRight": next = (index + 1) % tabs.length; break;
      case "Home": next = 0; break;
      case "End": next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    const id = tabs[next][0];
    onSelect(id);
    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`#result-tab-${id}`)?.focus();
  }

  return (
    <div className="workspace-actions result-tabs" role="tablist" aria-label="Run details">
      {tabs.map(([id, label], index) => (
        <button
          key={id}
          id={`result-tab-${id}`}
          className="workspace-button result-tab"
          type="button"
          role="tab"
          aria-selected={selected === id}
          aria-controls="result-tab-panel"
          tabIndex={selected === id ? 0 : -1}
          onClick={() => onSelect(id)}
          onKeyDown={(event) => handleKey(event, index)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
