import { useContext, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { addDoc, collection } from "firebase/firestore";
import type { UserData } from "../../hooks/useAdminUsers";
import {
  ATTENDANCE_MARK_COLUMNS,
  resolveAttendanceColumn,
  type AttendanceMarkStatus,
} from "../teachers/attendance/attendanceMarkStatus";
import { attendanceStatusLabel } from "../teachers/attendance/attendanceStatusLabel";
import { INNER_CARD_BORDER_GREEN } from "../../src/constants/innerCardBorders";
import { AuthContext } from "../../src/context/authContext";
import { useSchoolTheme } from "../../src/context/schoolThemeContext";
import { db } from "../../src/services/firebase";
import {
  notifyAdminsAttendanceSaved,
  notifyAttendanceMarked,
} from "../../src/services/notificationEvents";
import {
  subscribeClassAttendance,
  type TeacherAttendanceRecord,
} from "../../src/services/teacherAttendanceResponses";
import { showErrorAlert, showSuccessAlert } from "../../src/utils/confirmDialog";
import { FormDateInput } from "../common/FormDateInput";

function todayKey() {
  return new Date().toISOString().split("T")[0];
}

type AdminClassAttendancePanelProps = {
  classId: string;
  className?: string;
  students: UserData[];
  /** When true, admin can mark attendance (default true). */
  canMark?: boolean;
};

export function AdminClassAttendancePanel({
  classId,
  className,
  students,
  canMark = true,
}: AdminClassAttendancePanelProps) {
  const { t } = useTranslation();
  const { user } = useContext(AuthContext);
  const { theme } = useSchoolTheme();
  const primary = theme.primaryColor;
  const [date, setDate] = useState(todayKey());
  const [records, setRecords] = useState<TeacherAttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!classId || !date) {
      setRecords([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeClassAttendance(
      classId,
      date.trim(),
      (next) => {
        setRecords(next);
        setLoading(false);
      },
      () => {
        setRecords([]);
        setLoading(false);
      },
    );
    return unsub;
  }, [classId, date]);

  const byStudent = useMemo(() => {
    const map = new Map<string, TeacherAttendanceRecord>();
    records.forEach((r) => map.set(r.studentId, r));
    return map;
  }, [records]);

  const todayByStudent = useMemo(() => {
    const map: Record<string, TeacherAttendanceRecord> = {};
    records.forEach((r) => {
      map[r.studentId] = r;
    });
    return map;
  }, [records]);

  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let unmarked = 0;
    students.forEach((s) => {
      const status = byStudent.get(s.id)?.status;
      if (status === "present") present += 1;
      else if (status === "absent") absent += 1;
      else if (status === "late") late += 1;
      else unmarked += 1;
    });
    return { present, absent, late, unmarked };
  }, [students, byStudent]);

  const markOne = async (studentId: string, status: AttendanceMarkStatus) => {
    if (!canMark || !classId || saving) return;
    const student = students.find((s) => s.id === studentId);
    const studentName =
      student?.name || student?.email || t("common.student");
    setSaving(true);
    try {
      await addDoc(collection(db, "attendance"), {
        studentId,
        classId,
        date: date.trim(),
        status,
        markedBy: user?.uid ?? null,
        markedAt: Date.now(),
      });
      if (status === "absent" || status === "late") {
        void notifyAttendanceMarked({
          classId,
          studentId,
          studentName,
          status,
          date: date.trim(),
          actorId: user?.uid ?? null,
        });
      }
    } catch (err) {
      showErrorAlert(
        t("common.error"),
        err instanceof Error ? err.message : t("teacher.attendance.saveError"),
      );
    } finally {
      setSaving(false);
    }
  };

  const markAll = async (status: AttendanceMarkStatus) => {
    if (!canMark || !classId || students.length === 0 || saving) return;
    setSaving(true);
    try {
      await Promise.all(
        students.map(async (student) => {
          await addDoc(collection(db, "attendance"), {
            studentId: student.id,
            classId,
            date: date.trim(),
            status,
            markedBy: user?.uid ?? null,
            markedAt: Date.now(),
          });
          if (status === "absent" || status === "late") {
            void notifyAttendanceMarked({
              classId,
              studentId: student.id,
              studentName:
                student.name || student.email || t("common.student"),
              status,
              date: date.trim(),
              actorId: user?.uid ?? null,
            });
          }
        }),
      );
      showSuccessAlert(t("common.success"), t("teacher.attendance.saved"));
      void notifyAdminsAttendanceSaved({
        classId,
        className: className || t("common.classFallback"),
        date: date.trim(),
        summary: t("admin.attendanceBulkSavedSummary", {
          count: students.length,
          status,
        }),
        actorId: user?.uid ?? null,
      });
    } catch (err) {
      showErrorAlert(
        t("common.error"),
        err instanceof Error ? err.message : t("teacher.attendance.saveError"),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.hint}>
        {canMark
          ? t("admin.classAttendanceMarkHint")
          : t("admin.classAttendanceHint")}
      </Text>
      <Text style={styles.label}>{t("admin.classAttendanceDate")}</Text>
      <FormDateInput
        style={styles.dateInput}
        value={date}
        onChangeText={setDate}
        placeholder="YYYY-MM-DD"
      />

      <View style={styles.summaryRow}>
        <Text style={styles.summaryChip}>
          {t("common.present")}: {summary.present}
        </Text>
        <Text style={styles.summaryChip}>
          {t("common.absent")}: {summary.absent}
        </Text>
        <Text style={styles.summaryChip}>
          {t("common.late")}: {summary.late}
        </Text>
        <Text style={styles.summaryChip}>
          {t("admin.attendanceUnmarked")}: {summary.unmarked}
        </Text>
      </View>

      {canMark ? (
        <View style={styles.bulkRow}>
          {ATTENDANCE_MARK_COLUMNS.map((status) => (
            <Pressable
              key={status}
              disabled={saving || students.length === 0}
              onPress={() => void markAll(status)}
              style={({ pressed }) => [
                styles.bulkBtn,
                { borderColor: primary },
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={[styles.bulkBtnText, { color: primary }]}>
                {t("admin.markAllStatus", {
                  status: attendanceStatusLabel(status.toUpperCase(), t),
                })}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator color={primary} style={styles.loader} />
      ) : students.length === 0 ? (
        <Text style={styles.empty}>{t("admin.classStudentsEmpty")}</Text>
      ) : (
        <View style={styles.list}>
          {students.map((student, index) => {
            const record = todayByStudent[student.id];
            const selected = resolveAttendanceColumn(record);
            return (
              <View
                key={student.id}
                style={[
                  styles.row,
                  index === students.length - 1 && styles.rowLast,
                ]}
              >
                <Text style={styles.name} numberOfLines={2}>
                  {student.name || student.email || t("common.student")}
                </Text>
                {canMark ? (
                  <View style={styles.marks}>
                    {ATTENDANCE_MARK_COLUMNS.map((status) => {
                      const active = selected === status;
                      return (
                        <Pressable
                          key={status}
                          disabled={saving}
                          onPress={() => void markOne(student.id, status)}
                          style={({ pressed }) => [
                            styles.markChip,
                            active
                              ? {
                                  backgroundColor: primary,
                                  borderColor: primary,
                                }
                              : null,
                            pressed ? styles.pressed : null,
                          ]}
                        >
                          <Text
                            style={[
                              styles.markChipText,
                              active ? styles.markChipTextOn : null,
                            ]}
                          >
                            {attendanceStatusLabel(status.toUpperCase(), t)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <Text style={[styles.status, { color: primary }]}>
                    {selected
                      ? attendanceStatusLabel(selected.toUpperCase(), t)
                      : t("admin.attendanceUnmarked")}
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  hint: {
    fontSize: 13,
    lineHeight: 18,
    color: "#64748B",
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
  },
  dateInput: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "#F8FAFC",
  },
  summaryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  summaryChip: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  bulkRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  bulkBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "#FFFFFF",
  },
  bulkBtnText: { fontSize: 12, fontWeight: "700" },
  loader: { marginTop: 16 },
  empty: {
    textAlign: "center",
    color: "#64748B",
    paddingVertical: 20,
  },
  list: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: INNER_CARD_BORDER_GREEN,
    overflow: "hidden",
    backgroundColor: "#F8FAFC",
  },
  row: {
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  rowLast: { borderBottomWidth: 0 },
  name: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0F172A",
  },
  marks: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  markChip: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#F8FAFC",
  },
  markChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
  },
  markChipTextOn: { color: "#FFFFFF" },
  status: {
    fontSize: 13,
    fontWeight: "800",
    textTransform: "capitalize",
    alignSelf: "flex-end",
  },
  pressed: { opacity: 0.85 },
});
