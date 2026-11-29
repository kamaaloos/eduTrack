import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ErrorBoundary } from "../../../../components/ErrorBoundary";
import { DailyLessonForm } from "../../../../components/academic/DailyLessonForm";
import { AdminScreenShell } from "../../../../components/admin/AdminScreenShell";
import { TeacherAcademicTabs } from "../../../../components/teachers/academic/TeacherAcademicTabs";
import { TeacherHomeworkForm } from "../../../../components/teachers/academic/TeacherHomeworkForm";
import { TeacherRemarkForm } from "../../../../components/teachers/academic/TeacherRemarkForm";
import { useAdminClassAcademic } from "../../../../hooks/useAdminClassAcademic";
import { usePlatformLayout } from "../../../../hooks/usePlatformLayout";
import { useAdminData } from "../../../../src/context/adminDataContext";
import { adminScreenScrollStyle } from "../../../../src/constants/platformLayout";
import { INNER_CARD_BORDER_GREEN } from "../../../../src/constants/innerCardBorders";

export default function AdminLearningClassScreen() {
  const { t } = useTranslation();
  const layout = usePlatformLayout();
  const { classId: classIdParam } = useLocalSearchParams<{ classId: string }>();
  const classId = String(classIdParam ?? "");
  const { refreshAll } = useAdminData();
  const academic = useAdminClassAcademic(classId);

  useFocusEffect(
    useCallback(() => {
      void refreshAll();
    }, [refreshAll]),
  );

  const classTitle =
    academic.classInfo?.name || t("common.classFallback");

  return (
    <ErrorBoundary>
      <AdminScreenShell
        title={classTitle}
        subtitle={t("admin.learningClassSubtitle")}
        showBack
      >
        <View style={styles.container}>
          <TeacherAcademicTabs
            activeTab={academic.activeTab}
            onTabChange={academic.setActiveTab}
            visibleTabs={["lessons", "homework", "remarks"]}
          />

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={adminScreenScrollStyle(layout)}
            keyboardShouldPersistTaps="handled"
          >
            {academic.activeTab === "lessons" ? (
              <DailyLessonForm
                classId={classId}
                allowedSubjects={academic.allowedSubjects}
                subject={academic.lessonSubject}
                onSubjectChange={academic.setLessonSubject}
                title={academic.lessonTitle}
                onTitleChange={academic.setLessonTitle}
                details={academic.lessonDetails}
                onDetailsChange={academic.setLessonDetails}
                onPublish={academic.publishTodaysLesson}
                publishing={academic.publishingLesson}
              />
            ) : null}

            {academic.activeTab === "homework" ? (
              <TeacherHomeworkForm
                allowedSubjects={academic.allowedSubjects}
                hwSubject={academic.hwSubject}
                onHwSubjectChange={academic.setHwSubject}
                hwTitle={academic.hwTitle}
                onHwTitleChange={academic.setHwTitle}
                hwDaysLeft={academic.hwDaysLeft}
                onHwDaysLeftChange={academic.setHwDaysLeft}
                hwDetails={academic.hwDetails}
                onHwDetailsChange={academic.setHwDetails}
                onPublish={() => void academic.publishHomework()}
              />
            ) : null}

            {academic.activeTab === "remarks" ? (
              <>
                <TeacherRemarkForm
                  selectedClassId={classId}
                  loadingStudents={false}
                  students={academic.classStudents}
                  studentSelectorItems={academic.studentSelectorItems}
                  selectedStudentId={academic.selectedStudentId}
                  onSelectStudent={academic.handleSelectStudent}
                  remarkText={academic.remarkText}
                  onRemarkTextChange={academic.setRemarkText}
                  remarkTypeOptions={academic.remarkTypeOptions}
                  remarkType={academic.remarkType}
                  onRemarkTypeChange={academic.setRemarkType}
                  rating={academic.rating}
                  onRatingChange={academic.setRating}
                  onPublish={() => void academic.publishRemark()}
                />

                <View style={styles.assessmentCard}>
                  <Text style={styles.assessmentTitle}>
                    {t("admin.learningStudents")}
                  </Text>
                  <Text style={styles.assessmentHint}>
                    {t("admin.learningStudentsHint")}
                  </Text>
                  {academic.classStudents.length === 0 ? (
                    <Text style={styles.empty}>
                      {t("admin.classStudentsEmpty")}
                    </Text>
                  ) : (
                    academic.classStudents.map((student, index) => (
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
                        style={[
                          styles.studentRow,
                          index === academic.classStudents.length - 1
                            ? styles.studentRowLast
                            : null,
                        ]}
                      >
                        <Text style={styles.studentName} numberOfLines={1}>
                          {student.name ||
                            student.email ||
                            t("common.student")}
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
              </>
            ) : null}
          </ScrollView>
        </View>
      </AdminScreenShell>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  assessmentCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: INNER_CARD_BORDER_GREEN,
    padding: 16,
    marginBottom: 14,
    gap: 8,
  },
  assessmentTitle: { fontSize: 16, fontWeight: "800", color: "#0F172A" },
  assessmentHint: { fontSize: 13, color: "#64748B", lineHeight: 18 },
  empty: { color: "#94A3B8", fontSize: 14 },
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
});
