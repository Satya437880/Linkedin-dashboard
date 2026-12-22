"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { IconMoon, IconSettings, IconSignOut, IconSun } from "./Icons";

const nameOf = (email: string) => {
  const n = email.split("@")[0] ?? email;
  return n.charAt(0).toUpperCase() + n.slice(1);
};

const readTheme = (): "light" | "dark" => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
function watchTheme(onChange: () => void) {
  const o = new MutationObserver(onChange);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => o.disconnect();
}

/** Bottom of the sidebar: Settings, the Light / Dark switch, and who is signed in with a log out button. */
export function SidebarFooter({ email, csrf }: { email: string; csrf: string }) {
  const path = usePathname();
  const theme = useSyncExternalStore(watchTheme, readTheme, () => "light" as const);
  const flip = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch { /* private mode: the choice just is not remembered */ }
  };
  const on = path.startsWith("/settings");
  const row = "nav-link w-full";
  return (
    <div className="mt-auto px-[0.75rem]">
      <Link href="/settings" aria-current={on ? "page" : undefined} title="Settings" className={row}>
        <IconSettings /><span className="side-label">Settings</span>
      </Link>
      <button type="button" onClick={flip} aria-label={`Theme: ${theme}. Switch to ${theme === "dark" ? "light" : "dark"}`} className={`${row} mt-0.5 justify-between`}>
        <span className="flex items-center gap-[0.75rem]">{theme === "dark" ? <IconMoon /> : <IconSun />}<span className="side-label">Theme</span></span>
        <span className="side-label text-[0.8125rem] font-normal text-[#636b7d]">{theme === "dark" ? "Dark" : "Light"}</span>
      </button>
      <div className="side-user mt-[0.5rem] flex items-center gap-[0.75rem] rounded-[0.75rem] border border-[#eef0f4] p-[0.5rem]">
        <span aria-hidden="true" className="flex h-[2.125rem] w-[2.125rem] shrink-0 items-center justify-center rounded-full bg-[#6aa543] text-[0.875rem] font-bold text-white">{nameOf(email).charAt(0)}</span>
        <span className="side-label min-w-0 flex-1">
          <span className="block truncate text-[0.875rem] font-medium">{nameOf(email)}</span>
          <span className="block truncate text-[0.8125rem] text-[#636b7d]" title={email}>{email}</span>
        </span>
        <form action="/api/logout" method="post">
          <input type="hidden" name="csrf" value={csrf} />
          <button aria-label="Log out" title="Log out" className="flex h-[2rem] w-[2rem] items-center justify-center rounded-lg text-[#373e4d] hover:bg-[#eef0f4]"><IconSignOut className="h-[1.125rem] w-[1.125rem]" /></button>
        </form>
      </div>
    </div>
  );
}
