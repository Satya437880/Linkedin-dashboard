import Link from "next/link";
import { AuthCard } from "@/components/AuthCard";
import { InviteForm } from "@/components/InviteForm";
import { MIN_PASSWORD } from "@/server/auth/accounts";
import { getBundle } from "@/server/db/client";
import { getInvite } from "@/server/invites";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  short: `Use a password of at least ${MIN_PASSWORD} characters.`,
  mismatch: "The two passwords do not match.",
};

export default async function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  const { token } = await params;
  const { error } = await searchParams;
  const invite = await getInvite(getBundle().db, token);
  if (!invite) {
    return (
      <AuthCard title="This invite cannot be used">
        <p className="type-body text-slate-brand">The link has expired, was already used, or was cancelled. Ask an admin to send you a new invite.</p>
        <Link href="/login" className="btn btn-primary btn-block mt-8">Go to log in</Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Join LinkedIn Dashboard">
      <p className="type-body mb-6 text-slate-brand">You were invited as <strong className="text-ink">{invite.email}</strong>{invite.admin ? " (Admin)" : ""}. Choose your own password to finish.</p>
      {error && <p role="alert" className="type-body mb-6 rounded-xl bg-danger-bg p-3 text-danger">{ERRORS[error] ?? "Something went wrong. Try again."}</p>}
      <InviteForm token={token} minLength={MIN_PASSWORD} />
    </AuthCard>
  );
}
