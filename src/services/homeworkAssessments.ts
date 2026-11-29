import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "./firebase";

export type HomeworkAssessmentStatus = "done" | "partial" | "not_done";

export type HomeworkAssessment = {
  id: string;
  classId: string;
  studentId: string;
  homeworkId: string;
  homeworkTitle: string;
  status: HomeworkAssessmentStatus;
  assessedBy?: string;
  assessedAt?: number;
};

export async function loadStudentHomeworkAssessments(
  classId: string,
  studentId: string,
): Promise<HomeworkAssessment[]> {
  const snap = await getDocs(
    query(
      collection(db, "classes", classId, "homeworkAssessments"),
      where("studentId", "==", studentId),
    ),
  );

  return snap.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      classId,
      studentId: String(data.studentId ?? studentId),
      homeworkId: String(data.homeworkId ?? ""),
      homeworkTitle: String(data.homeworkTitle ?? ""),
      status: (data.status as HomeworkAssessmentStatus) || "not_done",
      assessedBy:
        typeof data.assessedBy === "string" ? data.assessedBy : undefined,
      assessedAt:
        typeof data.assessedAt === "number" ? data.assessedAt : undefined,
    };
  });
}

export async function saveHomeworkAssessment(params: {
  classId: string;
  studentId: string;
  homeworkId: string;
  homeworkTitle: string;
  status: HomeworkAssessmentStatus;
  assessedBy?: string | null;
}): Promise<string> {
  const ref = await addDoc(
    collection(db, "classes", params.classId, "homeworkAssessments"),
    {
      classId: params.classId,
      studentId: params.studentId,
      homeworkId: params.homeworkId,
      homeworkTitle: params.homeworkTitle,
      status: params.status,
      assessedBy: params.assessedBy ?? null,
      assessedAt: Date.now(),
      createdAt: serverTimestamp(),
    },
  );
  return ref.id;
}

export function summarizeHomeworkAssessments(
  rows: HomeworkAssessment[],
): { done: number; partial: number; notDone: number; total: number } {
  let done = 0;
  let partial = 0;
  let notDone = 0;
  for (const row of rows) {
    if (row.status === "done") done += 1;
    else if (row.status === "partial") partial += 1;
    else notDone += 1;
  }
  return { done, partial, notDone, total: rows.length };
}
