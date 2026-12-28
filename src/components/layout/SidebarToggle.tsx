"use client";

import { PanelLeft } from "lucide-react";
import { setSidebarCollapsed, useSidebarCollapsed } from "@/hooks/useSidebarCollapsed";

/** Show/hide button for the desktop sidebar, styled for the dark ink sidebar. */
export function SidebarToggle() {
  const collapsed = useSidebarCollapsed();
  const label = collapsed ? "Buka sidebar" : "Tutup sidebar";
  return (
    <button
      type="button"
      onClick={() => setSidebarCollapsed(!collapsed)}
      aria-label={label}
      aria-expanded={!collapsed}
      title={label}
      className="grid size-8 shrink-0 place-items-center rounded-lg text-white/50 outline-none transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:ring-2 focus-visible:ring-mint-strong"
    >
      <PanelLeft className="size-5" strokeWidth={1.5} />
    </button>
  );
}
