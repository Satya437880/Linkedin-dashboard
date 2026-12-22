/* eslint-disable @next/next/no-img-element */
import { Suspense, cache } from "react";
import Link from "next/link";
import { getBundle } from "@/server/db/client";
import { lastCaptureAt } from "@/server/ingest/ingestEvent";
import { requireSession } from "@/server/auth/auth";
import { AlertBar } from "./AlertBar";
import { AutoRefresh } from "./AutoRefresh";
import { MobileNav } from "./MobileNav";
import { NavLinks } from "./NavLinks";
import { SidebarToggle } from "./SidebarToggle";
import { SidebarFooter } from "./SidebarFooter";

const fmt = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: process.env.APP_TIMEZONE ?? "America/Toronto" }).format(d);

const getLast = cache(() => lastCaptureAt(getBundle()));

/** Loaded on its own so the page itself does not wait for this extra database call. */
async function CaptureInfo() {
  const last = await getLast();
  return (
    <>
      <span className="rounded-full bg-cream px-3 py-1 font-medium">
        Last capture: <span className="text-ink">{last ? fmt(last) : "none yet"}</span>
      </span>
    </>
  );
}

export async function Shell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  const session = await requireSession();

  return (
    <div className="min-h-screen app-grid">
      {/* Desktop sidebar: logo, navigation, and at the bottom Settings, theme and the signed-in user. */}
      <aside className="hidden border-r border-line bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:pb-3">
        <div className="side-head flex h-[4rem] shrink-0 items-center justify-between px-[1rem]">
          <Link href="/dashboard" aria-label="Maple MPSS home" className="side-label">
            <img src="/logo-full.png" alt="Maple MPSS" className="h-auto w-[9.5rem]" />
          </Link>
          <SidebarToggle />
        </div>
        <p className="side-label mb-2 mt-2 px-[1.375rem] text-[0.8125rem] font-medium uppercase tracking-wider text-[#767e8f]">LinkedIn Dashboard</p>
        <div className="px-[0.75rem]"><NavLinks hideSettings /></div>
        <SidebarFooter email={session.email} csrf={session.csrf} />
      </aside>

      <div className="min-w-0">
        <MobileNav csrf={session.csrf} />
        <header className="flex min-h-14 items-center justify-end gap-3 border-b border-line bg-white px-4 py-2 text-sm text-slate-brand md:px-6 lg:px-8">
          <Suspense fallback={<span className="rounded-full bg-cream px-3 py-1 font-medium text-slate-brand">Last capture: ...</span>}>
            <CaptureInfo />
          </Suspense>
        </header>
        <Suspense fallback={null}><AlertBar csrf={session.csrf} /></Suspense>
        <AutoRefresh />
        <main id="main" tabIndex={-1} className={`mx-auto w-full px-4 pb-24 pt-6 md:px-6 md:pt-8 lg:px-8 lg:pb-16 ${wide ? "max-w-[125rem]" : "max-w-[112rem]"}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
