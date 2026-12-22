"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { IconClose, IconDownload, IconPlus, IconSearch, IconTrash } from "@/components/Icons";

const PAGE_SIZE = 5;

export type DncRow = { id: number; name: string; company: string; added: string; source: string };
export type DncCandidate = { id: number; label: string };
type Act = (form: FormData) => void | Promise<void>;

function AddDnc({ csrf, candidates, action, onClose }: { csrf: string; candidates: DncCandidate[]; action: Act; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="dnc-title" className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-start gap-4 border-b border-line p-5 md:p-6">
          <div className="min-w-0 flex-1">
            <h2 id="dnc-title" className="text-[1.25rem] font-semibold leading-tight">Add to DNC list</h2>
            <p className="mt-1 text-[0.9375rem] text-slate-brand">Pick a person you will not message again. They leave Reminders and no follow-up is sent.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-brand hover:bg-cream"><IconClose /></button>
        </div>
        <form action={action}>
          <div className="flex flex-col gap-2 p-5 md:p-6">
            <input type="hidden" name="csrf" value={csrf} />
            <label htmlFor="dnc-person" className="text-[0.9375rem] font-medium">Person</label>
            <select id="dnc-person" name="prospectId" required defaultValue="" className="input w-full">
              <option value="" disabled>Select a person</option>
              {candidates.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-3 bg-cream/60 px-5 py-4 md:px-6">
            <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary">Add DNC</button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** DNC list: search, select, bulk delete, export, add, 5 per page. */
export function DncTable({ rows, csrf, removeAction, addAction, candidates }: { rows: DncRow[]; csrf: string; removeAction: Act; addAction: Act; candidates: DncCandidate[] }) {
  const [sel, setSel] = useState<number[]>([]);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? rows.filter((r) => `${r.name} ${r.company} ${r.source}`.toLowerCase().includes(t)) : rows;
  }, [rows, q]);
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const shown = found.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);
  const all = shown.length > 0 && shown.every((r) => sel.includes(r.id));
  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  function exportCsv() {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [["Person name", "Company name", "Source", "Added"].map(esc).join(",")];
    for (const r of rows) lines.push([r.name, r.company, r.source, r.added].map(esc).join(","));
    const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = "dnc-list.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  const th = "px-[1.25rem] text-left text-[1rem] font-normal text-slate-brand";
  const td = "px-[1.25rem] text-[1rem]";
  const box = "h-[1rem] w-[1rem] cursor-pointer accent-[var(--wine,#6b2737)]";
  const btn = "btn btn-secondary !px-[1rem] !font-semibold inline-flex items-center gap-2";
  return (
    <section aria-label="DNC list" className="flex flex-col gap-[1.3rem]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[1.5rem] font-semibold leading-tight">Do Not Contact (DNC) list</h2>
          <p className="mt-1 text-[1rem] text-slate-brand">People you will not message again. They never appear in Reminders.</p>
        </div>
        <div className="flex gap-3">
          <button type="button" onClick={exportCsv} disabled={rows.length === 0} className={`${btn} disabled:opacity-50`}><IconDownload className="h-4 w-4" /> Export DNC list</button>
          <button type="button" onClick={() => setAdding(true)} className="btn btn-primary !px-[1rem] !font-semibold inline-flex items-center gap-2"><IconPlus className="h-4 w-4" /> Add DNC</button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <form action={removeAction}>
          <input type="hidden" name="csrf" value={csrf} />
          {sel.map((id) => <input key={id} type="hidden" name="prospectId" value={id} />)}
          <div className="flex items-center gap-[1rem] px-[1.25rem] py-[1.2rem]">
            <span className="whitespace-nowrap text-[1rem] font-semibold">{rows.length} {rows.length === 1 ? "DNC" : "DNCs"}</span>
            <div className="relative w-full max-w-[21.5rem]">
              <IconSearch className="pointer-events-none absolute left-[0.9rem] top-1/2 h-4 w-4 -translate-y-1/2 text-slate-brand" />
              <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search..." aria-label="Search the DNC list" className="input h-[2.6875rem] w-full !pl-[2.5rem] text-[1rem]" />
            </div>
            <button type="submit" disabled={sel.length === 0} className={`${btn} ml-auto disabled:cursor-not-allowed disabled:opacity-50`}><IconTrash className="h-4 w-4" /> Bulk delete{sel.length > 0 && ` (${sel.length})`}</button>
          </div>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] table-fixed border-collapse">
            <caption className="sr-only">Do not contact list</caption>
            <thead className="border-y border-line bg-cream/60">
              <tr className="h-[3rem]">
                <th scope="col" className="w-[3.4rem] px-[1.25rem]"><input type="checkbox" aria-label="Select all on this page" className={box} checked={all} onChange={() => setSel(all ? sel.filter((id) => !shown.some((r) => r.id === id)) : [...new Set([...sel, ...shown.map((r) => r.id)])])} /></th>
                <th scope="col" className={`${th} w-[28%]`}>Person name</th>
                <th scope="col" className={`${th} w-[30%]`}>Company name</th>
                <th scope="col" className={th}>Source</th>
                <th scope="col" className={th}>Added</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.length === 0 && (
                <tr className="h-[3.375rem]"><td colSpan={5} className={`${td} text-slate-brand`}>{rows.length === 0 ? "No one on the list. People who ask you to stop, or who reply Negative, show up here." : "No matches."}</td></tr>
              )}
              {shown.map((r) => (
                <tr key={r.id} className={`h-[3.375rem] ${sel.includes(r.id) ? "bg-cream/40" : ""}`}>
                  <td className="px-[1.25rem]"><input type="checkbox" aria-label={`Select ${r.name}`} className={box} checked={sel.includes(r.id)} onChange={() => toggle(r.id)} /></td>
                  <td className={`${td} truncate`}><Link href={`/prospects/${r.id}`} className="underline-offset-2 hover:underline">{r.name}</Link></td>
                  <td className={`${td} truncate`}>{r.company}</td>
                  <td className={`${td} text-slate-brand`}>{r.source}</td>
                  <td className={`${td} text-slate-brand`}>{r.added}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex h-[4rem] items-center justify-between gap-3 border-t border-line px-[1.25rem] text-[1rem] text-slate-brand">
          <span>{found.length} total</span>
          <span className="flex items-center gap-2">
            Page {cur} of {pages}
            <button type="button" className="btn btn-secondary btn-sm" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>Prev</button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>Next</button>
          </span>
        </div>
      </div>
      {adding && <AddDnc csrf={csrf} candidates={candidates} action={addAction} onClose={() => setAdding(false)} />}
    </section>
  );
}
