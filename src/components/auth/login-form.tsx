"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Spinner } from "@/components/ui/feedback";
import { AuthError, AuthHeading } from "@/components/auth/auth-shell";
import { signInWithFirebase, signOutFirebase } from "@/lib/auth/firebase-client";
import { getErrorMessage } from "@/lib/utils";

export function LoginForm({
  mode,
  next,
}: {
  mode: "local" | "firebase";
  next?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(mode === "local" ? "demo@ledger.local" : "");
  const [password, setPassword] = useState(mode === "local" ? "demo1234" : "");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function signIn(withEmail: string, withPassword: string) {
    setLoading(true);
    setError(null);
    try {
      let body: Record<string, string>;
      if (mode === "firebase") {
        const credential = await signInWithFirebase(withEmail, withPassword);
        const idToken = await credential.user.getIdToken();
        body = { idToken };
      } else {
        body = { email: withEmail, password: withPassword };
      }
      const response = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "Could not sign in");
      if (mode === "firebase") await signOutFirebase().catch(() => undefined);
      router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
      router.refresh();
    } catch (caught) {
      setError(getErrorMessage(caught));
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await signIn(email, password);
  }

  return (
    <div>
      <AuthHeading
        eyebrow="Welcome back"
        title="Sign in to WIGOH."
        description="Use your workspace account. Sessions are stored in HttpOnly cookies."
      />
      <AuthError>{error}</AuthError>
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
        <Field
          label="Password"
          htmlFor="password"
          required
          hint=""
        >
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-[4px] text-muted transition-colors hover:bg-paper-deep hover:text-ink"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            </button>
          </div>
        </Field>
        <div className="flex items-center justify-between">
          <Link
            href="/forgot-password"
            className="text-[11.5px] text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
          >
            Forgot password?
          </Link>
          <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
            {mode === "firebase" ? "Firebase auth" : "Local auth"}
          </span>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? <Spinner /> : null}
          Sign in
        </Button>
      </form>

      {mode === "local" ? (
        <div className="mt-5 border-t border-line pt-4">
          <button
            type="button"
            onClick={() => {
              setEmail("demo@ledger.local");
              setPassword("demo1234");
              void signIn("demo@ledger.local", "demo1234");
            }}
            disabled={loading}
            className="group flex w-full items-center justify-between rounded-[5px] border border-line-strong bg-surface px-3 py-2.5 text-left transition-colors hover:border-ink/30"
          >
            <span>
              <span className="block text-[12px] font-medium text-ink">Open the demo workspace</span>
              <span className="mono mt-0.5 block text-[9.5px] text-muted">
                demo@ledger.local · demo1234
              </span>
            </span>
            <span className="mono text-[9px] uppercase tracking-[0.12em] text-accent">Enter →</span>
          </button>
        </div>
      ) : null}

      <p className="mt-7 text-[12px] text-muted">
        New to WIGOH?{" "}
        <Link href="/register" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
          Create an account
        </Link>
      </p>
    </div>
  );
}
