import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging, type Messaging } from "firebase-admin/messaging";

export interface FirebaseConfigStatus {
  configured: boolean;
  projectIdPresent: boolean;
  clientEmailPresent: boolean;
  privateKeyPresent: boolean;
}

function readFirebaseEnv() {
  const projectId = (process.env.FIREBASE_PROJECT_ID || "").trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || "").trim();
  const rawKey = (process.env.FIREBASE_PRIVATE_KEY || "").trim();
  const privateKey = rawKey ? rawKey.replace(/\\n/g, "\n") : "";

  return {
    projectId,
    clientEmail,
    privateKey,
  };
}

export function getFirebaseConfigStatus(): FirebaseConfigStatus {
  const { projectId, clientEmail, privateKey } = readFirebaseEnv();
  return {
    configured: Boolean(projectId && clientEmail && privateKey),
    projectIdPresent: Boolean(projectId),
    clientEmailPresent: Boolean(clientEmail),
    privateKeyPresent: Boolean(privateKey),
  };
}

export function getFirebaseAdminMessaging(): Messaging | null {
  const { projectId, clientEmail, privateKey } = readFirebaseEnv();
  if (!projectId || !clientEmail || !privateKey) {
    return null;
  }

  try {
    const app =
      getApps().length > 0
        ? getApp()
        : initializeApp({
            credential: cert({
              projectId,
              clientEmail,
              privateKey,
            }),
          });
    return getMessaging(app);
  } catch (err) {
    // Never log private key or credentials
    console.error("Firebase Admin initialization failed:", err instanceof Error ? err.message : "Unknown error");
    return null;
  }
}
