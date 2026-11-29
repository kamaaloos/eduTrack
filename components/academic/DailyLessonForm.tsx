import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { SchoolThemeButton } from "../common/SchoolThemeButton";
import { SelectChips } from "../teachers/SelectChips";
import {
  loadDailyLessonsForDate,
  todayLessonDateKey,
  type DailyLesson,
} from "../../src/services/dailyLessons";
import { INNER_CARD_BORDER_GREEN } from "../../src/constants/innerCardBorders";

type DailyLessonFormProps = {
  classId: string;
  allowedSubjects: string[];
  subject: string;
  onSubjectChange: (value: string) => void;
  title: string;
  onTitleChange: (value: string) => void;
  details: string;
  onDetailsChange: (value: string) => void;
  onPublish: () => void | Promise<void>;
  publishing?: boolean;
};

export function DailyLessonForm({
  classId,
  allowedSubjects,
  subject,
  onSubjectChange,
  title,
  onTitleChange,
  details,
  onDetailsChange,
  onPublish,
  publishing = false,
}: DailyLessonFormProps) {
  const { t } = useTranslation();
  const today = todayLessonDateKey();
  const [todaysLessons, setTodaysLessons] = useState<DailyLesson[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  const reload = async () => {
    if (!classId) {
      setTodaysLessons([]);
      return;
    }
    setLoadingList(true);
    try {
      setTodaysLessons(await loadDailyLessonsForDate(classId, today));
    } catch (err) {
      console.error("Load daily lessons:", err);
      setTodaysLessons([]);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    void reload();
  }, [classId, today]);

  const handlePublish = async () => {
    await onPublish();
    await reload();
  };

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>
        {t("teacher.academic.todaysLessonTitle")}
      </Text>
      <Text style={styles.hint}>
        {t("teacher.academic.todaysLessonHint", { date: today })}
      </Text>
      <Text style={styles.dateBadge}>
        {t("teacher.academic.lessonDateLabel")}: {today}
      </Text>

      {allowedSubjects.length > 0 ? (
        <>
          <Text style={styles.fieldLabel}>{t("common.subject")}</Text>
          <SelectChips
            options={allowedSubjects.map((s) => ({ value: s, label: s }))}
            selectedValue={subject || allowedSubjects[0]}
            onSelect={onSubjectChange}
          />
        </>
      ) : (
        <Text style={styles.warn}>{t("teacher.academic.noSubjectsWarn")}</Text>
      )}

      <TextInput
        placeholder={t("teacher.academic.lessonTitlePlaceholder")}
        style={styles.input}
        value={title}
        onChangeText={onTitleChange}
      />
      <TextInput
        placeholder={t("teacher.academic.lessonDetailsPlaceholder")}
        style={[styles.input, styles.textArea]}
        value={details}
        onChangeText={onDetailsChange}
        multiline
      />
      <SchoolThemeButton
        label={t("teacher.academic.publishTodaysLesson")}
        onPress={() => void handlePublish()}
        loading={publishing}
      />

      <Text style={styles.listTitle}>{t("teacher.academic.todaysLessonList")}</Text>
      {loadingList ? (
        <Text style={styles.meta}>{t("common.loading")}</Text>
      ) : todaysLessons.length === 0 ? (
        <Text style={styles.meta}>{t("teacher.academic.noTodaysLessonsYet")}</Text>
      ) : (
        todaysLessons.map((lesson) => (
          <View key={lesson.id} style={styles.lessonRow}>
            <Text style={styles.lessonMain}>
              {lesson.subject ? `${lesson.subject}: ` : ""}
              {lesson.title}
            </Text>
            {lesson.details ? (
              <Text style={styles.meta} numberOfLines={3}>
                {lesson.details}
              </Text>
            ) : null}
            {lesson.createdByName ? (
              <Text style={styles.meta}>
                {lesson.createdByName}
                {lesson.createdByRole ? ` · ${lesson.createdByRole}` : ""}
              </Text>
            ) : null}
          </View>
        ))
      )}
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
    gap: 10,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: "#0F172A" },
  hint: { fontSize: 13, color: "#64748B", lineHeight: 18 },
  dateBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#F1F5F9",
    color: "#334155",
    fontWeight: "700",
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: "hidden",
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
  },
  warn: { color: "#B45309", fontSize: 13 },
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
  textArea: { minHeight: 90, textAlignVertical: "top" },
  listTitle: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
  },
  meta: { fontSize: 12, color: "#64748B", lineHeight: 17 },
  lessonRow: {
    gap: 2,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  lessonMain: { fontSize: 14, fontWeight: "700", color: "#0F172A" },
});
