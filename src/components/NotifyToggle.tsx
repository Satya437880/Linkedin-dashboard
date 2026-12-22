"use client";

/** On/off switch that saves as soon as it is flipped. */
export function NotifyToggle({ name, label, note, on, disabled }: { name: string; label: string; note: string; on: boolean; disabled?: boolean }) {
  return (
    <label className={`flex items-center justify-between gap-6 px-[1.25rem] py-[1.1rem] ${disabled ? "opacity-60" : "cursor-pointer"}`}>
      <span className="min-w-0">
        <span className="block text-[1.125rem] font-medium leading-snug">{label}</span>
        <span className="mt-0.5 block text-[1rem] text-slate-brand">{note}</span>
      </span>
      <input type="checkbox" role="switch" name={name} defaultChecked={on} disabled={disabled} onChange={(e) => e.currentTarget.form?.requestSubmit()} className="peer sr-only" />
      <span aria-hidden className="relative h-[1.5rem] w-[2.75rem] shrink-0 rounded-full bg-[#cfd3da] transition-colors after:absolute after:left-[0.125rem] after:top-[0.125rem] after:h-[1.25rem] after:w-[1.25rem] after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-wine peer-checked:after:translate-x-[1.25rem] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-wine [input:checked~&]:bg-wine [input:checked~&]:after:translate-x-[1.25rem]" />
    </label>
  );
}
