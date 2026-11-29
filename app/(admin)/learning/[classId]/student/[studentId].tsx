import { useFocusEffect } from "@react-navigation/native";
import {
  addDoc,
  collection,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useContext, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ErrorBoundary } from "../../../../../../components/ErrorBoundary";
import { AdminScreenShell } from "../../../../../../components/admin/AdminScreenShell";
import { SchoolThemeButton } from "../../../../../../components/common/SchoolThemeButton";
import { usePlatformLayout } from "../../../../../../hooks/usePlatformLayout";
import { AuthContext } from "../../../../../../src/context/authContext";
import { useAdminData } from "../../../../../../src/context/adminDataContext";
import { useSchoolTheme } from "../../../../../../src/context/schoolThemeContext";
import { adminScreenScrollStyle } from "../../../../../../src/constants/platformLayout";
import { INNER_CARD_BORDER_GREEN } from "../../../../../../src/constants/innerCardBorders";
import { db } from "../../../../../../src/services/firebase";
import {
  loadStudentHomeworkAssessments,
  saveHomeworkAssessment,
  summarizeHomeworkAssessments,
  type HomeworkAssessment,
  type HomeworkAssessmentStatus,
} from "../../../../../../src/services/homeworkAssessments";
import {
  notifyHomeworkAssessment,
  notifyRemarkPublished,
} from "../../../../../../src/services/notificationEvents";
import {
  showErrorAlert,
  showSuccessAlert,
} from "../../../../../../src/utils/confirmDialog";

type HomeworkOption = { id: string; title: string };

const ASSESSMENT_STATUSES: HomeworkAssessmentStatus[] = [
  "done",
  "partial",
  "not_done",
];

export default function AdminLearningStudentScreen() {
  const { t } = useTranslation();
  const layout = usePlatformLayout();
  const { theme } = useSchoolTheme();
  const primary = theme.primaryColor;
  const { user } = useContext(AuthContext);
  const { classId: classIdParam, studentId: studentIdParam } =
    useLocalSearchParams<{ classId: string; studentId: string }>();
  const classId = String(classIdParam ?? "");
  const studentId = String(studentIdParam ?? "");
  const { students, classes } = useAdminData();

  const student = useMemo(
    () => students.find((item) => item.id === studentId),
    [students, studentId],
  );
  const className =
    classes.find((item) => item.id === classId)?.name ||
    t("common.classFallback");
  const studentName =
    student?.name || student?.email || t("common.student");

  const [behaviorText, setBehaviorText] = useState("");
  const [savingBehavior, setSavingBehavior] = useState(false);
  const [homeworkOptions, setHomeworkOptions] = useState<HomeworkOption[]>([]);
  const [selectedHomeworkId, setSelectedHomeworkId] = useState("");
  const [assessmentStatus, setAssessmentStatus] =
    useState<HomeworkAssessmentStatus>("done");
  const [savingAssessment, setSavingAssessment] = useState(false);
  const [assessments, setAssessments] = useState<HomeworkAssessment[]>([]);
  const [remarksCount, setRemarksCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const metrics = useMemo(
    () => summarizeHomeworkAssessments(assessments),
    [assessments],
  );

  const selectedHomework = useMemo(
    () => homeworkOptions.find((hw) => hw.id === selectedHomeworkId) ?? null,
    [homeworkOptions, selectedHomeworkId],
  );

  const reload = useCallback(async () => {
    if (!classId || !studentId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [hwSnap, assessmentRows, remarksSnap] = await Promise.all([
        getDocs(collection(db, "classes", classId, "homework")),
        loadStudentHomeworkAssessments(classId, studentId),
        getDocs(collection(db, "classes", classId, "remarks")),
      ]);

      const options = hwSnap.docs
        .map((docSnap) => {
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
            createdAt,
          };
        })
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 20)
        .map(({ id, title }) => ({ id, title }));
      setHomeworkOptions(options);
      setSelectedHomeworkId((prev) => prev || options[0]?.id || "");
      setAssessments(assessmentRows);
      setRemarksCount(
        remarksSnap.docs.filter(
          (docSnap) => docSnap.data().studentId === studentId,
        ).length,
      );
    } catch (err) {
      console.error("Load student learning detail:", err);
    } finally {
      setLoading(false);
    }
  }, [classId, studentId, t]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const saveBehavior = async () => {
    if (!behaviorText.trim()) {
      showErrorAlert(t("common.error"), t("admin.behaviorRequired"));
      return;
    }
    setSavingBehavior(true);
    try {
      await addDoc(collection(db, "classes", classId, "remarks"), {
        studentId,
        studentName,
        classId,
        type: "behavior",
        text: behaviorText.trim(),
        remark: behaviorText.trim(),
        createdBy: user?.uid ?? null,
        createdAt: serverTimestamp(),
        timestamp: Date.now(),
      });
      await notifyRemarkPublished({
        classId,
        studentId,
        studentName,
        preview: behaviorText.trim().slice(0, 160),
        actorId: user?.uid ?? null,
      });
      setBehaviorText("");
      showSuccessAlert(t("common.success"), t("admin.behaviorSavedNotified"));
      await reload();
    } catch (err) {
      showErrorAlert(
        t("common.error"),
        err instanceof Error ? err.message : t("admin.couldNotSave"),
      );
    } finally {
      setSavingBehavior(false);
    }
  };

  const saveAssessment = async () => {
    if (!selectedHomework) {
      showErrorAlert(t("common.error"), t("admin.selectHomeworkFirst"));
      return;
    }
    setSavingAssessment(true);
    try {
      await saveHomeworkAssessment({
        classId,
        studentId,
        homeworkId: selectedHomework.id,
        homeworkTitle: selectedHomework.title,
        status: assessmentStatus,
        assessedBy: user?.uid,
      });
      await notifyHomeworkAssessment({
        classId,
        studentId,
        studentName,
        homeworkTitle: selectedHomework.title,
        status: assessmentStatus,
        actorId: user?.uid ?? null,
      });
      showSuccessAlert(
        t("common.success"),
        t("admin.homeworkAssessmentSavedNotified"),
      );
      await reload();
    } catch (err) {
      showErrorAlert(
        t("common.error"),
        err instanceof Error ? err.message : t("admin.couldNotSave"),
      );
    } finally {
      setSavingAssessment(false);
    }
  };

  const statusLabel = (status: HomeworkAssessmentStatus) => {
    if (status === "done") return t("admin.hwStatusDone");
    if (status === "partial") return t("admin.hwStatusPartial");
    return t("admin.hwStatusNotDone");
  };

  return (
    <ErrorBoundary>
      <AdminScreenShell
        title={studentName}
        subtitle={`${className} · ${t("admin.learningStudentSubtitle")}`}
        showBack
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={adminScreenScrollStyle(layout)}
        >
          {loading ? (
            <ActivityIndicator color={primary} style={{ marginTop: 24 }} />
          ) : (
            <>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {t("admin.progressMetricsTitle")}
                </Text>
                <View style={styles.metricsRow}>
                  <Text style={styles.metricChip}>
                    {t("admin.hwStatusDone")}: {metrics.done}
                  </Text>
                  <Text style={styles.metricChip}>
                    {t("admin.hwStatusPartial")}: {metrics.partial}
                  </Text>
                  <Text style={styles.metricChip}>
                    {t("admin.hwStatusNotDone")}: {metrics.notDone}
                  </Text>
                  <Text style={styles.metricChip}>
                    {t("admin.behaviorNotesCount")}: {remarksCount}
                  </Text>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {t("admin.classBehaviorTitle")}
                </Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={behaviorText}
                  onChangeText={setBehaviorText}
                  placeholder={t("admin.classBehaviorPlaceholder")}
                  multiline
                />
                <SchoolThemeButton
                  label={t("admin.saveBehaviorNotify")}
                  onPress={() => void saveBehavior()}
                  loading={savingBehavior}
                />
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {t("admin.homeworkAssessmentTitle")}
                </Text>
                {homeworkOptions.length === 0 ? (
                  <Text style={styles.empty}>{t("admin.noClassHomework")}</Text>
                ) : (
                  <>
                    <Text style={styles.label}>{t("common.homework")}</Text>
                    <View style={styles.optionList}>
                      {homeworkOptions.map((hw) => {
                        const active = hw.id === selectedHomeworkId;
                        return (
                          <Pressable
                            key={hw.id}
                            onPress={() => setSelectedHomeworkId(hw.id)}
                            style={[
                              styles.optionChip,
                              active
                                ? {
                                    backgroundColor: primary,
                                    borderColor: primary,
                                  }
                                : null,
                            ]}
                          >
                            <Text
                              style={[
                                styles.optionChipText,
                                active ? styles.optionChipTextOn : null,
                              ]}
                              numberOfLines={2}
                            >
                              {hw.title}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <Text style={styles.label}>{t("admin.assessmentStatus")}</Text>
                    <View style={styles.optionList}>
                      {ASSESSMENT_STATUSES.map((status) => {
                        const active = assessmentStatus === status;
                        return (
                          <Pressable
                            key={status}
                            onPress={() => setAssessmentStatus(status)}
                            style={[
                              styles.optionChip,
                              active
                                ? {
                                    backgroundColor: primary,
                                    borderColor: primary,
                                  }
                                : null,
                            ]}
                          >
                            <Text
                              style={[
                                styles.optionChipText,
                                active ? styles.optionChipTextOn : null,
                              ]}
                            >
                              {statusLabel(status)}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <SchoolThemeButton
                      label={t("admin.saveAssessmentNotify")}
                      onPress={() => void saveAssessment()}
                      loading={savingAssessment}
                    />
                  </>
                )}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {t("admin.recentAssessments")}
                </Text>
                {assessments.length === 0 ? (
                  <Text style={styles.empty}>
                    {t("admin.noAssessmentsYet")}
                  </Text>
                ) : (
                  assessments
                    .slice()
                    .sort((a, b) => (b.assessedAt ?? 0) - (a.assessedAt ?? 0))
                    .slice(0, 10)
                    .map((row) => (
                      <View key={row.id} style={styles.historyRow}>
                        <Text style={styles.historyMain} numberOfLines={2}>
                          {row.homeworkTitle || t("common.homework")}
                        </Text>
                        <Text style={styles.historySub}>
                          {statusLabel(row.status)}
                        </Text>
                      </View>
                    ))
                )}
              </View>
            </>
          )}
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
  cardTitle: { fontSize: 16, fontWeight: "800", color: "#0F172A" },
  label: { fontSize: 13, fontWeight: "600", color: "#475569" },
  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "#F8FAFC",
    fontSize: 15,
    color: "#0F172A",
  },
  textArea: { minHeight: 96, textAlignVertical: "top" },
  metricsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metricChip: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  optionList: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  optionChip: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#F8FAFC",
    maxWidth: "100%",
  },
  optionChipText: { fontSize: 13, fontWeight: "600", color: "#334155" },
  optionChipTextOn: { color: "#FFFFFF" },
  empty: { color: "#94A3B8", fontSize: 14 },
  historyRow: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    gap: 2,
  },
  historyMain: { fontSize: 14, fontWeight: "600", color: "#0F172A" },
  historySub: { fontSize: 12, color: "#64748B" },
});
