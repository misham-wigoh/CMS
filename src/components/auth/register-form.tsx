"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Spinner } from "@/components/ui/feedback";
import { AuthError, AuthHeading } from "@/components/auth/auth-shell";
import { registerWithFirebase, signOutFirebase } from "@/lib/auth/firebase-client";
import { getErrorMessage } from "@/lib/utils";

export function RegisterForm({ mode }: { mode: "local" | "firebase" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      let body: Record<string, string>;
      if (mode === "firebase") {
        const credential = await registerWithFirebase(name, email, password);
        const idToken = await credential.user.getIdToken(true);
        body = { idToken };
      } else {
        body = { name, email, password };
      }
      const endpoint = mode === "firebase" ? "/api/auth/session" : "/api/auth/register";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "Could not create account");
      if (mode === "firebase") await signOutFirebase().catch(() => undefined);
      router.push("/onboarding");
      router.refresh();
    } catch (caught) {
      setError(getErrorMessage(caught));
      setLoading(false);
    }
  }

  return (
    <div>
      <AuthHeading
        eyebrow="Create an account"
        title="Start a new WIGOH."
        description="Create your account, then set up your first workspace and content model."
      />
      <AuthError>{error}</AuthError>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Full name" htmlFor="name" required>
          <Input
            id="name"
            autoComplete="name"
            placeholder="Ada Lovelace"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </Field>
        <Field label="Work email" htmlFor="email" required>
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
        <Field
          label="Password"
          htmlFor="password"
          required
          description="At least 8 characters, with a letter and a number."
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={8}
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? <Spinner /> : null}
          Create account
        </Button>
      </form>
      <p className="mt-7 text-[12px] text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
          Sign in
        </Link>
      </p>
    </div>
  );
}
