import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { collection, getDocs } from "firebase/firestore";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ErrorBoundary } from "../../../../components/ErrorBoundary";
import { AdminScreenShell } from "../../../../components/admin/AdminScreenShell";
import { usePlatformLayout } from "../../../../hooks/usePlatformLayout";
import { useAdminData } from "../../../../src/context/adminDataContext";
import { useSchoolTheme } from "../../../../src/context/schoolThemeContext";
import { adminScreenScrollStyle } from "../../../../src/constants/platformLayout";
import { INNER_CARD_BORDER_GREEN } from "../../../../src/constants/innerCardBorders";
import { db } from "../../../../src/services/firebase";
import { loadClassScheduleForDay } from "../../../../src/services/classSchedule";
import {
  getTodayDayKey,
  scheduleDateTimeLine,
  scheduleSubjectTeacherLine,
} from "../../../../src/utils/scheduleFormat";

type HomeworkRow = {
  id: string;
  title: string;
  details?: string;
  dueDate?: string;
};

export default function AdminLearningClassScreen() {
  const { t } = useTranslation();
  const layout = usePlatformLayout();
  const { theme } = useSchoolTheme();
  const primary = theme.primaryColor;
  const { classId: classIdParam } = useLocalSearchParams<{ classId: string }>();
  const classId = String(classIdParam ?? "");
  const { classes, students, refreshAll, classesLoading, usersLoading } =
    useAdminData();

  const [lessonsLoading, setLessonsLoading] = useState(true);
  const [homeworkLoading, setHomeworkLoading] = useState(true);
  const [lessons, setLessons] = useState<
    { id: string; line: string; subjectLine: string }[]
  >([]);
  const [homework, setHomework] = useState<HomeworkRow[]>([]);

  const classInfo = useMemo(
    () => classes.find((item) => item.id === classId),
    [classes, classId],
  );

  const classStudents = useMemo(
    () =>
      students
        .filter((student) => student.classId === classId)
        .sort((a, b) =>
          (a.name || a.email || "").localeCompare(
            b.name || b.email || "",
            undefined,
            { sensitivity: "base" },
          ),
        ),
    [students, classId],
  );

  const loadClassLearning = useCallback(async () => {
    if (!classId) {
      setLessons([]);
      setHomework([]);
      setLessonsLoading(false);
      setHomeworkLoading(false);
      return;
    }

    setLessonsLoading(true);
    setHomeworkLoading(true);
    try {
      const day = getTodayDayKey();
      const schedule = await loadClassScheduleForDay(classId, day);
      setLessons(
        schedule.map((slot) => ({
          id: slot.id,
          line: scheduleDateTimeLine(slot, day),
          subjectLine: scheduleSubjectTeacherLine(slot),
        })),
      );
    } catch (err) {
      console.error("Load class lessons:", err);
      setLessons([]);
    } finally {
      setLessonsLoading(false);
    }

    try {
      const snap = await getDocs(collection(db, "classes", classId, "homework"));
      const rows = snap.docs.map((docSnap) => {
        const data = docSnap.data();
        const createdAt =
          typeof data.timestamp === "number"
            ? data.timestamp
            : typeof data.createdAt?.toMillis === "function"
              ? data.createdAt.toMillis()
              : 0;
        return {
          id: docSnap.id,
          title: String(data.title || data.name || t("common.homework")),
          details:
            typeof data.details === "string"
              ? data.details
              : typeof data.description === "string"
                ? data.description
                : undefined,
          dueDate:
            typeof data.dueDate === "string"
              ? data.dueDate
              : typeof data.due === "string"
                ? data.due
                : undefined,
          createdAt,
        };
      });
      rows.sort((a, b) => b.createdAt - a.createdAt);
      setHomework(
        rows.slice(0, 12).map(({ id, title, details, dueDate }) => ({
          id,
          title,
          details,
          dueDate,
        })),
      );
    } catch (err) {
      console.error("Load class homework:", err);
      setHomework([]);
    } finally {
      setHomeworkLoading(false);
    }
  }, [classId, t]);

  useFocusEffect(
    useCallback(() => {
      void refreshAll();
      void loadClassLearning();
    }, [refreshAll, loadClassLearning]),
  );

  const classTitle = classInfo?.name || t("common.classFallback");
  const busy =
    (classesLoading || usersLoading) && classStudents.length === 0;

  return (
    <ErrorBoundary>
      <AdminScreenShell
        title={classTitle}
        subtitle={t("admin.learningClassSubtitle")}
        showBack
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={adminScreenScrollStyle(layout)}
        >
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("admin.todaysLessons")}</Text>
            {lessonsLoading ? (
              <ActivityIndicator color={primary} />
            ) : lessons.length === 0 ? (
              <Text style={styles.empty}>{t("admin.noLessonsToday")}</Text>
            ) : (
              lessons.map((lesson) => (
                <View key={lesson.id} style={styles.item}>
                  <Text style={styles.itemMain}>{lesson.subjectLine}</Text>
                  <Text style={styles.itemSub}>{lesson.line}</Text>
                </View>
              ))
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("admin.classHomeworkOpen")}</Text>
            {homeworkLoading ? (
              <ActivityIndicator color={primary} />
            ) : homework.length === 0 ? (
              <Text style={styles.empty}>{t("admin.noClassHomework")}</Text>
            ) : (
              homework.map((hw) => (
                <View key={hw.id} style={styles.item}>
                  <Text style={styles.itemMain}>{hw.title}</Text>
                  {hw.dueDate ? (
                    <Text style={styles.itemSub}>
                      {t("admin.dueLabel")}: {hw.dueDate}
                    </Text>
                  ) : null}
                  {hw.details ? (
                    <Text style={styles.itemSub} numberOfLines={3}>
                      {hw.details}
                    </Text>
                  ) : null}
                </View>
              ))
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("admin.learningStudents")}</Text>
            <Text style={styles.hint}>{t("admin.learningStudentsHint")}</Text>
            {busy ? (
              <ActivityIndicator color={primary} />
            ) : classStudents.length === 0 ? (
              <Text style={styles.empty}>{t("admin.classStudentsEmpty")}</Text>
            ) : (
              classStudents.map((student, index) => (
                <Pressable
                  key={student.id}
                  onPress={() =>
                    router.push({
                      pathname:
                        "/(admin)/learning/[classId]/student/[studentId]",
                      params: {
                        classId,
                        studentId: student.id,
                      },
                    } as never)
                  }
                  style={({ pressed }) => [
                    styles.studentRow,
                    index === classStudents.length - 1
                      ? styles.studentRowLast
                      : null,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={styles.studentName} numberOfLines={1}>
                    {student.name || student.email || t("common.student")}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color="#94A3B8"
                  />
                </Pressable>
              ))
            )}
          </View>
        </ScrollView>
      </AdminScreenShell>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: INNER_CARD_BORDER_GREEN,
    padding: 16,
    marginBottom: 14,
    gap: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },
  hint: { fontSize: 13, color: "#64748B", lineHeight: 18 },
  empty: { color: "#94A3B8", fontSize: 14 },
  item: {
    gap: 2,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  itemMain: { fontSize: 14, fontWeight: "700", color: "#0F172A" },
  itemSub: { fontSize: 12, color: "#64748B", lineHeight: 17 },
  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  studentRowLast: {},
  studentName: { flex: 1, fontSize: 15, fontWeight: "600", color: "#0F172A" },
  pressed: { opacity: 0.85 },
});
