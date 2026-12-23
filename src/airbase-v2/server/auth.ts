import { initializeApp, getApps, getApp } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import { eq } from "drizzle-orm";
import firebaseConfig from "../../../firebase-applet-config.json";
import { db } from "../../db/index.ts";
import { systemSettings, users } from "../../db/schema.ts";

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
    });

export const adminAuth = getAuth(adminApp);

export async function verifyBearerRequest(req: Request): Promise<DecodedIdToken | null> {
  const header = req.headers.get("authorization");
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  if (!token) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch (err) {
    console.error("Firebase ID token verification failed:", err);
    return null;
  }
}

export async function syncAuthenticatedUser(decoded: DecodedIdToken): Promise<{
  uid: string;
  email: string;
  displayName: string | null;
}> {
  const uid = decoded.uid;
  const email = decoded.email ?? `${uid}@firebase.local`;
  const displayName = typeof decoded.name === "string" ? decoded.name : null;

  try {
    await db
      .insert(users)
      .values({ uid, email, displayName, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName, updatedAt: new Date() },
      });

    const existingSettings = await db
      .select({ id: systemSettings.id })
      .from(systemSettings)
      .where(eq(systemSettings.userUid, uid));

    if (existingSettings.length === 0) {
      await db.insert(systemSettings).values({
        userUid: uid,
        automationMode: "OFF",
        activeEnvironment: "DEMO",
        theme: "dark",
        density: "focused",
        watchlistEpics: [],
      });
    }
    return { uid, email, displayName };
  } catch (error) {
    console.error("Failed to sync authenticated user:", error);
    throw new Error("Database user sync failed. Please try again later.", { cause: error });
  }
}
