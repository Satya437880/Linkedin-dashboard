"use client";
import { IconChevronsLeft } from "./Icons";

/** The « button next to the logo: shrinks the sidebar to icons, or opens it again. */
export function SidebarToggle() {
  const flip = () => {
    const el = document.documentElement;
    const next = el.dataset.sidebar === "collapsed" ? "open" : "collapsed";
    if (next === "collapsed") el.dataset.sidebar = "collapsed"; else delete el.dataset.sidebar;
    try { localStorage.setItem("sidebar", next); } catch { /* not remembered in private mode */ }
  };
  return (
    <button type="button" onClick={flip} aria-label="Collapse or expand the sidebar" title="Collapse sidebar" className="side-toggle flex h-[2rem] w-[2rem] shrink-0 items-center justify-center rounded-lg text-[#373e4d] hover:bg-[#eef0f4]">
      <IconChevronsLeft className="h-[1.125rem] w-[1.125rem]" />
    </button>
  );
}
