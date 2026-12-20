import type { ReactNode } from "react";
import { ToolsShellHeader } from "@/components/tools/ToolsShellHeader";
import "./tools.css";

export default function ToolsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="tools-shell flex min-h-screen flex-col">
      <ToolsShellHeader />
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
