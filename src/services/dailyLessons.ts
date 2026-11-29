import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "./firebase";

export type DailyLesson = {
  id: string;
  classId: string;
  date: string;
  subject: string;
  title: string;
  details: string;
  createdBy?: string | null;
  createdByName?: string | null;
  createdByRole?: "teacher" | "admin" | string;
};

export function todayLessonDateKey(date: Date = new Date()): string {
  return date.toISOString().split("T")[0];
}

export async function loadDailyLessonsForDate(
  classId: string,
  date: string,
): Promise<DailyLesson[]> {
  const snap = await getDocs(
    query(
      collection(db, "classes", classId, "dailyLessons"),
      where("date", "==", date),
    ),
  );

  const rows = snap.docs.map((docSnap) => {
    const data = docSnap.data();
    const sortAt =
      typeof data.timestamp === "number"
        ? data.timestamp
        : typeof data.createdAt?.toMillis === "function"
          ? data.createdAt.toMillis()
          : 0;
    return {
      id: docSnap.id,
      classId,
      date: String(data.date ?? date),
      subject: String(data.subject ?? ""),
      title: String(data.title ?? ""),
      details: String(data.details ?? ""),
      createdBy: typeof data.createdBy === "string" ? data.createdBy : null,
      createdByName:
        typeof data.createdByName === "string" ? data.createdByName : null,
      createdByRole:
        typeof data.createdByRole === "string" ? data.createdByRole : null,
      sortAt,
    };
  });

  return rows
    .sort((a, b) => b.sortAt - a.sortAt)
    .map(({ sortAt: _sortAt, ...rest }) => rest);
}

export async function publishDailyLesson(params: {
  classId: string;
  date?: string;
  subject: string;
  title: string;
  details?: string;
  createdBy?: string | null;
  createdByName?: string | null;
  createdByRole?: "teacher" | "admin";
}): Promise<string> {
  const date = params.date?.trim() || todayLessonDateKey();
  const ref = await addDoc(collection(db, "classes", params.classId, "dailyLessons"), {
    classId: params.classId,
    date,
    subject: params.subject.trim(),
    title: params.title.trim(),
    details: (params.details ?? "").trim(),
    createdBy: params.createdBy ?? null,
    createdByName: params.createdByName ?? null,
    createdByRole: params.createdByRole ?? null,
    createdAt: serverTimestamp(),
    timestamp: Date.now(),
  });
  return ref.id;
}
