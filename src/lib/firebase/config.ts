export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  appId: string;
}

/**
 * Public Firebase client configuration. These values are safe to ship to the
 * browser; access is controlled by Firebase Auth, Security Rules and our API.
 */
export function getFirebaseClientConfig(): FirebaseClientConfig | null {
  const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
  };
  return config.apiKey && config.projectId && config.appId ? config : null;
}

export type DataDriver = "local" | "firebase";

export function getDataDriver(): DataDriver {
  const explicit = process.env.CMS_DATA_DRIVER?.toLowerCase();
  if (explicit === "local" || explicit === "firebase") return explicit;
  if (process.env.NODE_ENV === "production") return "firebase";
  return getFirebaseClientConfig() && process.env.FIREBASE_PROJECT_ID ? "firebase" : "local";
}

export function isLocalMode(): boolean {
  return getDataDriver() === "local";
}
