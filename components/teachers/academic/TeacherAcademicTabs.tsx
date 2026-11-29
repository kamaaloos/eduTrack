import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, ScrollView, Text } from "react-native";
import { useSchoolTheme } from "../../../src/context/schoolThemeContext";
import type { AcademicTab } from "./teacherAcademicTypes";
import { teacherAcademicStyles as styles } from "./teacherAcademicStyles";

type TeacherAcademicTabsProps = {
  activeTab: AcademicTab;
  onTabChange: (tab: AcademicTab) => void;
  /** Limit which tabs render. Defaults to all academic tabs. */
  visibleTabs?: AcademicTab[];
};

function TabButton({
  title,
  value,
  activeTab,
  onPress,
}: {
  title: string;
  value: AcademicTab;
  activeTab: AcademicTab;
  onPress: (tab: AcademicTab) => void;
}) {
  const { theme } = useSchoolTheme();
  const [hovered, setHovered] = useState(false);
  const isActive = activeTab === value;
  const backgroundColor = isActive
    ? hovered
      ? theme.accentColor
      : theme.primaryColor
    : "white";

  return (
    <Pressable
      style={[
        styles.tabButton,
        isActive && { backgroundColor },
        Platform.OS === "web" && !isActive
          ? ({ cursor: "pointer" } as object)
          : null,
      ]}
      onPress={() => onPress(value)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
    >
      <Text style={[styles.tabText, isActive && styles.activeTabText]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function TeacherAcademicTabs({
  activeTab,
  onTabChange,
  visibleTabs,
}: TeacherAcademicTabsProps) {
  const { t } = useTranslation();
  const show = (tab: AcademicTab) =>
    !visibleTabs || visibleTabs.includes(tab);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.tabsRow}
    >
      {show("lessons") ? (
        <TabButton
          title={t("teacher.academic.todaysLessonTab")}
          value="lessons"
          activeTab={activeTab}
          onPress={onTabChange}
        />
      ) : null}
      {show("homework") ? (
        <TabButton
          title={t("common.homework")}
          value="homework"
          activeTab={activeTab}
          onPress={onTabChange}
        />
      ) : null}
      {show("exams") ? (
        <TabButton
          title={t("common.exams")}
          value="exams"
          activeTab={activeTab}
          onPress={onTabChange}
        />
      ) : null}
      {show("remarks") ? (
        <TabButton
          title={t("common.remarks")}
          value="remarks"
          activeTab={activeTab}
          onPress={onTabChange}
        />
      ) : null}
      {show("announcements") ? (
        <TabButton
          title={t("common.announcements")}
          value="announcements"
          activeTab={activeTab}
          onPress={onTabChange}
        />
      ) : null}
    </ScrollView>
  );
}
