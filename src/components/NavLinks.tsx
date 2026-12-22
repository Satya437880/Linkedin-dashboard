"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconBell, IconDashboard, IconNote, IconPaste, IconSettings, IconTable, IconUpload, IconUsers } from "./Icons";

const NAV = [
  { href: "/dashboard", label: "Dashboard", Icon: IconDashboard },
  { href: "/reminders", label: "Reminders", Icon: IconBell },
  { href: "/prospects", label: "Prospects", Icon: IconUsers },
  { href: "/import-sheet", label: "Sync", Icon: IconTable },
  { href: "/paste-audit", label: "Insights", Icon: IconNote },
  { href: "/paste", label: "Profile", Icon: IconPaste },
  { href: "/import", label: "CSV import", Icon: IconUpload },
  { href: "/settings", label: "Settings", Icon: IconSettings },
];

export function NavLinks({ onNavigate, hideSettings }: { onNavigate?: () => void; hideSettings?: boolean }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      {NAV.filter((n) => !(hideSettings && n.href === "/settings")).map(({ href, label, Icon }) => {
        const on = path === href || path.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} onClick={onNavigate} title={label} className="nav-link">
            <Icon />
            <span className="side-label">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
