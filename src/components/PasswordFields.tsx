"use client";
import { useState } from "react";
import { SubmitButton } from "./SubmitButton";

/** Current, new and confirm password, with one Show passwords checkbox. */
export function PasswordFields({ minLength }: { minLength: number }) {
  const [show, setShow] = useState(false);
  const type = show ? "text" : "password";
  return (
    <>
      <div className="field">
        <label htmlFor="current" className="field-label">Current password</label>
        <input id="current" name="current" type={type} autoComplete="current-password" required className="input" />
      </div>
      <div className="field">
        <label htmlFor="password" className="field-label">New password <span className="font-normal text-slate-brand">(at least {minLength} characters)</span></label>
        <input id="password" name="password" type={type} autoComplete="new-password" minLength={minLength} required className="input" />
      </div>
      <div className="field">
        <label htmlFor="confirm" className="field-label">Confirm new password</label>
        <input id="confirm" name="confirm" type={type} autoComplete="new-password" minLength={minLength} required className="input" />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show passwords
      </label>
      <SubmitButton className="btn btn-primary w-full">Change password</SubmitButton>
    </>
  );
}
