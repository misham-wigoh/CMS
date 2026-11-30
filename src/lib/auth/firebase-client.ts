"use client";

import type { Auth, UserCredential } from "firebase/auth";
import { getFirebaseClientConfig } from "@/lib/firebase/config";

let authPromise: Promise<Auth | null> | null = null;

/**
 * Lazily loads the Firebase client SDK only when a real Firebase config exists.
 * In local mode the app authenticates against the local auth service instead.
 */
export async function getFirebaseAuth(): Promise<Auth | null> {
  const config = getFirebaseClientConfig();
  if (!config) return null;
  if (!authPromise) {
    authPromise = (async () => {
      const { initializeApp, getApps, getApp } = await import("firebase/app");
      const { connectAuthEmulator, getAuth } = await import("firebase/auth");
      const app = getApps().length ? getApp() : initializeApp(config);
      const auth = getAuth(app);
      const emulatorHost = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST;
      const useEmulator =
        process.env.NEXT_PUBLIC_FIREBASE_USE_EMULATOR === "true" || Boolean(emulatorHost);
      if (useEmulator && !auth.emulatorConfig) {
        const host = emulatorHost || "127.0.0.1:9099";
        const url = host.startsWith("http") ? host : `http://${host}`;
        connectAuthEmulator(auth, url, { disableWarnings: true });
      }
      return auth;
    })();
  }
  return authPromise;
}

export async function signInWithFirebase(email: string, password: string): Promise<UserCredential> {
  const auth = await getFirebaseAuth();
  if (!auth) throw new Error("Firebase is not configured");
  const { signInWithEmailAndPassword } = await import("firebase/auth");
  return signInWithEmailAndPassword(auth, email, password);
}

export async function registerWithFirebase(
  name: string,
  email: string,
  password: string,
): Promise<UserCredential> {
  const auth = await getFirebaseAuth();
  if (!auth) throw new Error("Firebase is not configured");
  const { createUserWithEmailAndPassword, updateProfile } = await import("firebase/auth");
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName: name });
  return credential;
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  const auth = await getFirebaseAuth();
  if (!auth) throw new Error("Firebase is not configured");
  const { sendPasswordResetEmail } = await import("firebase/auth");
  await sendPasswordResetEmail(auth, email);
}

export async function signOutFirebase(): Promise<void> {
  const auth = await getFirebaseAuth();
  if (!auth) return;
  const { signOut } = await import("firebase/auth");
  await signOut(auth);
}

export function hasFirebaseClient(): boolean {
  return getFirebaseClientConfig() !== null;
}
