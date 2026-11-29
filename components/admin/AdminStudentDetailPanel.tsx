import { useFocusEffect } from "@react-navigation/native";
import { collection, getDocs } from "firebase/firestore";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useAdminData } from "../../src/context/adminDataContext";
import { INNER_CARD_BORDER_GREEN } from "../../src/constants/innerCardBorders";
import { useSchoolTheme } from "../../src/context/schoolThemeContext";
import { db } from "../../src/services/firebase";

type AdminStudentDetailPanelProps = {
  studentId: string;
};

export function AdminStudentDetailPanel({
  studentId,
}: AdminStudentDetailPanelProps) {
  const { t } = useTranslation();
  const { theme } = useSchoolTheme();
  const {
    students,
    parents,
    teachers,
    classes,
    loadUsers,
    loadClasses,
    loadTeacherClassAssignments,
    loadTeacherSubjectAssignments,
  } = useAdminData();
  const [loadingLinks, setLoadingLinks] = useState(true);
  const [teacherClassLinks, setTeacherClassLinks] = useState<
    { teacherId: string; classId: string }[]
  >([]);
  const [teacherSubjectLinks, setTeacherSubjectLinks] = useState<
    { teacherId: string; classId: string }[]
  >([]);
  const [parentStudentLinks, setParentStudentLinks] = useState<
    { parentId: string; studentId: string }[]
  >([]);

  const student = useMemo(
    () => students.find((item) => item.id === studentId) ?? null,
    [students, studentId],
  );

  const className = useMemo(() => {
    if (!student?.classId) return "—";
    return (
      classes.find((item) => item.id === student.classId)?.name ||
      student.classId
    );
  }, [classes, student]);

  const parentNames = useMemo(() => {
    if (!student) return "—";
    const parentLabelById = Object.fromEntries(
      parents.map((parent) => [
        parent.id,
        parent.name?.trim() || parent.email || parent.id,
      ]),
    ) as Record<string, string>;
    const names = new Set<string>();
    for (const parent of parents) {
      const linked = parent.linkedStudentIds ?? [];
      if (linked.includes(student.id)) {
        const label = parentLabelById[parent.id];
        if (label) names.add(label);
      }
    }
    for (const link of parentStudentLinks) {
      if (link.studentId !== student.id) continue;
      const label = parentLabelById[link.parentId];
      if (label) names.add(label);
    }
    return names.size > 0 ? [...names].join(", ") : "—";
  }, [parents, parentStudentLinks, student]);

  const teacherNames = useMemo(() => {
    if (!student?.classId) return "—";
    const teacherLabelById = Object.fromEntries(
      teachers.map((teacher) => [
        teacher.id,
        teacher.name?.trim() || teacher.email || teacher.id,
      ]),
    ) as Record<string, string>;
    const names: string[] = [];
    const push = (teacherId: string) => {
      const name = teacherLabelById[teacherId];
      if (name && !names.includes(name)) names.push(name);
    };
    for (const link of teacherClassLinks) {
      if (link.classId === student.classId) push(link.teacherId);
    }
    for (const link of teacherSubjectLinks) {
      if (link.classId === student.classId) push(link.teacherId);
    }
    return names.length > 0 ? names.join(", ") : "—";
  }, [student, teachers, teacherClassLinks, teacherSubjectLinks]);

  useFocusEffect(
    useCallback(() => {
      void (async () => {
        setLoadingLinks(true);
        try {
          await Promise.all([loadUsers(), loadClasses()]);
          const [classLinks, subjectLinks, parentSnap] = await Promise.all([
            loadTeacherClassAssignments(),
            loadTeacherSubjectAssignments(),
            getDocs(collection(db, "parentStudents")),
          ]);
          setTeacherClassLinks(classLinks);
          setTeacherSubjectLinks(
            subjectLinks.map((row) => ({
              teacherId: row.teacherId,
              classId: row.classId,
            })),
          );
          setParentStudentLinks(
            parentSnap.docs
              .map((docSnap) => {
                const data = docSnap.data();
                return {
                  parentId: (data.parentId as string | undefined) ?? "",
                  studentId: (data.studentId as string | undefined) ?? "",
                };
              })
              .filter((link) => link.parentId && link.studentId),
          );
        } catch (err) {
          console.error("Load student detail:", err);
        } finally {
          setLoadingLinks(false);
        }
      })();
    }, [
      loadUsers,
      loadClasses,
      loadTeacherClassAssignments,
      loadTeacherSubjectAssignments,
    ]),
  );

  if (!student && loadingLinks) {
    return (
      <ActivityIndicator
        color={theme.primaryColor}
        style={{ marginTop: 24 }}
      />
    );
  }

  if (!student) {
    return <Text style={styles.empty}>{t("admin.studentDetailMissing")}</Text>;
  }

  const rows = [
    {
      key: "name",
      label: t("admin.fullNameLabel"),
      value: student.name?.trim() || t("common.unnamed"),
    },
    {
      key: "email",
      label: t("admin.emailProfileLabel"),
      value: student.email?.trim() || "—",
    },
    {
      key: "class",
      label: t("common.class"),
      value: className,
    },
    {
      key: "teachers",
      label: t("admin.classTeachersColumn"),
      value: teacherNames,
    },
    {
      key: "parent",
      label: t("admin.parentColumn"),
      value: parentNames,
    },
  ];

  return (
    <View style={styles.card}>
      {rows.map((row) => (
        <View key={row.key} style={styles.row}>
          <Text style={styles.label}>{row.label}</Text>
          <Text style={styles.value}>{row.value}</Text>
        </View>
      ))}
      {loadingLinks ? (
        <Text style={styles.hint}>{t("common.loading")}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: INNER_CARD_BORDER_GREEN,
    padding: 16,
    gap: 12,
  },
  row: { gap: 4 },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748B",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  value: {
    fontSize: 16,
    fontWeight: "600",
    color: "#0F172A",
    lineHeight: 22,
  },
  empty: {
    textAlign: "center",
    color: "#64748B",
    marginTop: 24,
    fontSize: 15,
  },
  hint: { fontSize: 12, color: "#94A3B8" },
});
