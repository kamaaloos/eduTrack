import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions";

const SCHOOL_REGISTRY = "schoolRegistry";

export type SchoolRegistryFirebase = {
  projectId?: string;
};

export type SchoolRegistryRow = {
  firebase?: SchoolRegistryFirebase;
};

export type SyncSchoolResult = {
  schoolId: string;
  ok: boolean;
  userCount?: number;
  error?: string;
};

/** Ensure the default Admin app exists (named apps alone do not count). */
export function ensureAdminApp() {
  try {
    getApp();
  } catch {
    initializeApp();
  }
}

function getRegistryDb() {
  ensureAdminApp();
  return getFirestore();
}

export function getSchoolFirestore(projectId: string) {
  ensureAdminApp();
  const appName = `edutrack-school-${projectId}`;
  const existing = getApps().find((app) => app.name === appName);
  const app =
    existing ??
    initializeApp(
      {
        projectId,
      },
      appName,
    );
  return getFirestore(app);
}

async function countUsersInProject(projectId: string): Promise<number> {
  const schoolDb = getSchoolFirestore(projectId);
  const snapshot = await schoolDb.collection("users").count().get();
  return snapshot.data().count;
}

export async function syncSchoolUserCount(
  schoolId: string,
  data: SchoolRegistryRow,
): Promise<SyncSchoolResult> {
  const projectId = data.firebase?.projectId?.trim();
  const registryDb = getRegistryDb();
  const docRef = registryDb.collection(SCHOOL_REGISTRY).doc(schoolId);

  if (!projectId) {
    const error = "missing_project_id";
    await docRef.set(
      {
        userCountSyncError: error,
        userCountUpdatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return { schoolId, ok: false, error };
  }

  try {
    const userCount = await countUsersInProject(projectId);
    await docRef.set(
      {
        userCount,
        userCountUpdatedAt: FieldValue.serverTimestamp(),
        userCountSyncError: null,
      },
      { merge: true },
    );
    return { schoolId, ok: true, userCount };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await docRef.set(
      {
        userCountSyncError: message.slice(0, 500),
        userCountUpdatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return { schoolId, ok: false, error: message };
  }
}

export async function syncAllSchoolUserCounts(): Promise<SyncSchoolResult[]> {
  const registryDb = getRegistryDb();
  const snapshot = await registryDb.collection(SCHOOL_REGISTRY).get();
  const results: SyncSchoolResult[] = [];

  for (const doc of snapshot.docs) {
    results.push(await syncSchoolUserCount(doc.id, doc.data() as SchoolRegistryRow));
  }

  return results;
}

function normalizeSuperAdminRole(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/[-_\s]/g, "").toLowerCase();
}

function isSuperAdminRole(value: unknown): boolean {
  return normalizeSuperAdminRole(value) === "superadmin";
}

export async function assertRegistrySuperAdmin(
  uid: string,
  authToken?: Record<string, unknown> | null,
): Promise<void> {
  ensureAdminApp();

  // Custom claims travel on the ID token — prefer this so mobile/web don't
  // depend only on a Firestore read after setCustomUserClaims + re-login.
  if (isSuperAdminRole(authToken?.role)) {
    return;
  }

  const registryDb = getRegistryDb();
  const profile = await registryDb.collection("users").doc(uid).get();
  const profileRole = profile.data()?.role ?? null;
  if (profile.exists && isSuperAdminRole(profileRole)) {
    return;
  }

  let claimsRole: unknown = null;
  try {
    const authUser = await getAuth().getUser(uid);
    claimsRole = authUser.customClaims?.role ?? null;
    if (isSuperAdminRole(claimsRole)) {
      return;
    }
  } catch {
    // Auth user missing — fall through to permission_denied.
  }

  logger.error("assertRegistrySuperAdmin denied", {
    uid,
    profileExists: profile.exists,
    profileRole,
    tokenRole: authToken?.role ?? null,
    claimsRole,
  });

  if (!profile.exists) {
    throw new Error(
      `Super admin profile missing: create Firestore users/${uid} with role "superAdmin".`,
    );
  }

  throw new Error(
    `Super admin role mismatch on users/${uid}: found "${String(profileRole)}", expected "superAdmin".`,
  );
}

export { getRegistryDb };
