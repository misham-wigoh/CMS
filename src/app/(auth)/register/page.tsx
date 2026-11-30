import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/register-form";
import { getDataDriver } from "@/lib/firebase/config";

export const metadata: Metadata = { title: "Create an account" };

export default function RegisterPage() {
  return <RegisterForm mode={getDataDriver()} />;
}
