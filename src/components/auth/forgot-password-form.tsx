"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Spinner } from "@/components/ui/feedback";
import { AuthError, AuthHeading, AuthNotice } from "@/components/auth/auth-shell";
import { sendFirebasePasswordReset } from "@/lib/auth/firebase-client";
import { getErrorMessage } from "@/lib/utils";

export function ForgotPasswordForm({ mode }: { mode: "local" | "firebase" }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (mode === "firebase") {
        await sendFirebasePasswordReset(email);
      } else {
        await fetch("/api/auth/password-reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
      }
      setSent(true);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <AuthHeading
        eyebrow="Account recovery"
        title="Reset your password."
        description="Enter the email tied to your account and we'll send a reset link."
      />
      <AuthError>{error}</AuthError>
      <AuthNotice>
        {sent
          ? mode === "firebase"
            ? "If that account exists, Firebase has sent a reset email."
            : "If that account exists, a reset link has been queued. Local mode does not send email — use the seeded demo password or create a new account."
          : null}
      </AuthNotice>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email address" htmlFor="email" required>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@studio.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? <Spinner /> : null}
          Send reset link
        </Button>
      </form>
      <p className="mt-7 text-[12px] text-muted">
        <Link href="/login" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
