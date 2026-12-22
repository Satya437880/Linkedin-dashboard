"use client";
import { useState } from "react";
import { acceptInviteAction } from "@/app/settings/actions";
import { SubmitButton } from "./SubmitButton";

/** The invited person chooses their own password. */
export function InviteForm({ token, minLength }: { token: string; minLength: number }) {
  const [show, setShow] = useState(false);
  const type = show ? "text" : "password";
  return (
    <form action={acceptInviteAction} className="flex flex-col gap-5">
      <input type="hidden" name="token" value={token} />
      <div className="field">
        <label htmlFor="password" className="field-label">Choose a password <span className="font-normal text-slate-brand">(at least {minLength} characters)</span></label>
        <input id="password" name="password" type={type} autoComplete="new-password" minLength={minLength} required autoFocus className="input" />
      </div>
      <div className="field">
        <label htmlFor="confirm" className="field-label">Confirm password</label>
        <input id="confirm" name="confirm" type={type} autoComplete="new-password" minLength={minLength} required className="input" />
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show passwords</label>
      <SubmitButton pendingLabel="Creating..." className="btn btn-primary btn-block">Accept invite and log in</SubmitButton>
    </form>
  );
}
