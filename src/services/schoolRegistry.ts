import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  query,
  where,
  type Query,
  type DocumentReference,
} from "firebase/firestore";
import type { SchoolFirebaseConfig, SchoolRecord } from "../types/school";
import { isSchoolEntitled } from "../utils/schoolSubscriptionAccess";
import { getDefaultFirebaseConfig, registryDb } from "./firebase";
import { mapSchoolRegistryDoc } from "./schoolRegistryMappers";

const COLLECTION = "schoolRegistry";

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    }),
  ]);
}

/** Prefer server data; fall back to cache so login still works offline/flaky network. */
async function getDocsPreferServer<T>(q: Query) {
  try {
    return await getDocsFromServer(q);
  } catch (err) {
    console.warn("schoolRegistry getDocsFromServer failed, using cache:", err);
    return getDocs(q);
  }
}

async function getDocPreferServer(ref: DocumentReference) {
  try {
    return await getDocFromServer(ref);
  } catch (err) {
    console.warn("schoolRegistry getDocFromServer failed, using cache:", err);
    return getDoc(ref);
  }
}

export async function loadActiveSchools(): Promise<SchoolRecord[]> {
  if (registryDb) {
    try {
      const schoolsQuery = query(
        collection(registryDb, COLLECTION),
        where("active", "==", true),
      );
      const snapshot = await withTimeout(
        getDocsPreferServer(schoolsQuery),
        5000,
        "schoolRegistry load",
      );
      const schools = snapshot.docs
        .map((docSnap) => mapSchoolRegistryDoc(docSnap.id, docSnap.data()))
        .filter((school): school is SchoolRecord => school !== null)
        .filter((school) => isSchoolEntitled(school))
        .sort((a, b) => a.name.localeCompare(b.name));

      if (schools.length > 0) {
        return schools;
      }
    } catch (err) {
      console.warn("schoolRegistry load failed, using default project:", err);
    }
  }

  const fallback = getDefaultFirebaseConfig();
  if (!fallback.apiKey || !fallback.projectId) {
    return [];
  }

  return [
    {
      id: "default",
      name: "Default School",
      active: true,
      firebase: fallback as SchoolFirebaseConfig,
    },
  ];
}

export async function getSchoolById(schoolId: string): Promise<SchoolRecord | null> {
  const schools = await loadActiveSchools();
  return schools.find((school) => school.id === schoolId) ?? null;
}

/** Fresh registry metadata for the selected school (subscription + name). */
export async function getSchoolRegistryEntry(
  schoolId: string,
): Promise<
  Pick<
    SchoolRecord,
    | "id"
    | "name"
    | "active"
    | "testingExpiresAt"
    | "usageExpiresAt"
    | "logoUrl"
    | "theme"
  > | null
> {
  if (!schoolId || schoolId === "default" || !registryDb) return null;
  try {
    const snap = await getDocPreferServer(doc(registryDb, COLLECTION, schoolId));
    if (!snap.exists()) return null;
    const mapped = mapSchoolRegistryDoc(snap.id, snap.data());
    if (!mapped) return null;
    return {
      id: mapped.id,
      name: mapped.name,
      active: mapped.active,
      testingExpiresAt: mapped.testingExpiresAt ?? null,
      usageExpiresAt: mapped.usageExpiresAt ?? null,
      logoUrl: mapped.logoUrl ?? null,
      theme: mapped.theme ?? null,
    };
  } catch (err) {
    console.warn("getSchoolRegistryEntry failed:", err);
    return null;
  }
}

