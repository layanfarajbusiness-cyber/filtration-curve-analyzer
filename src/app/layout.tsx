import type { Metadata } from "next";
import type { ReactNode } from "react";
import WorkspaceNav from "../components/filtration/layout/WorkspaceNav";
import { projectDescription, projectName } from "../lib/project";
import "@fontsource-variable/nunito";
import "./globals.css";

export const metadata: Metadata = {
  title: projectName,
  description: projectDescription,
  icons: { icon: "/brand/filtration-curve-analyzer-mark.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#workspace-main">Skip to content</a>
        <WorkspaceNav />
        <div id="workspace-main">{children}</div>
      </body>
    </html>
  );
}
