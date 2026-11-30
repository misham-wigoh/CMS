import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { getDataDriver } from "@/lib/firebase/config";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return <LoginForm mode={getDataDriver()} next={next} />;
}
