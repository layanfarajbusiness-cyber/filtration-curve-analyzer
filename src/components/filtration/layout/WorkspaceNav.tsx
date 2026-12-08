"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { projectName } from "../../../lib/project";

export default function WorkspaceNav() {
  const pathname = usePathname();
  const isStart = pathname.startsWith("/filtration/input");

  return (
    <header className="workspace-header">
      <div className="workspace-header-inner">
        <Link className="workspace-brand" href="/">
          <Image src="/brand/filtration-curve-analyzer-mark.svg" width={32} height={32} alt="" />
          <span>{projectName}</span>
        </Link>
        <nav className="workspace-nav" aria-label="Workspace">
          <Link className="workspace-button" href="/filtration/input-method" aria-current={isStart ? "page" : undefined}>New analysis</Link>
          <Link
            className="workspace-button"
            href="/filtration/history"
            aria-current={pathname === "/filtration/history" ? "page" : undefined}
          >
            History
          </Link>
        </nav>
      </div>
    </header>
  );
}
