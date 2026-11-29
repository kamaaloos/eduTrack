import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { router } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import type { ClassData } from "../../hooks/useAdminClasses";
import { usePaginatedList } from "../../hooks/usePaginatedList";
import { usePlatformLayout } from "../../hooks/usePlatformLayout";
import { useAdminData } from "../../src/context/adminDataContext";
import { SchoolThemeButton } from "../common/SchoolThemeButton";
import {
  adminDirectoryCardStyle,
  adminDirectoryCardsWrapStyle,
  adminDirectoryTableHeadStyle,
  adminModalAnimationType,
  adminModalBackdropStyle,
  adminModalCardStyle,
} from "../../src/constants/platformLayout";
import { INNER_CARD_BORDER_GREEN } from "../../src/constants/innerCardBorders";
import {
  confirmAction,
  showErrorAlert,
  showSuccessAlert,
} from "../../src/utils/confirmDialog";
import { AdminDirectoryHoverSurface, AdminDirectoryTableRow } from "./AdminDirectoryTableRow";
import { DirectoryPagination } from "./DirectoryPagination";

function ClassDirectoryCard({
  item,
  layout,
  subjectCountLabel,
  subjectsPreview,
  teachersLabel,
  onOpen,
  onEdit,
  onDelete,
}: {
  item: ClassData;
  layout: ReturnType<typeof usePlatformLayout>;
  subjectCountLabel: string;
  subjectsPreview: string;
  teachersLabel: string;
  onOpen: (cls: ClassData) => void;
  onEdit: (cls: ClassData) => void;
  onDelete: (cls: ClassData) => void;
}) {
  const { t } = useTranslation();

  return (
    <AdminDirectoryHoverSurface style={adminDirectoryCardStyle(layout)}>
      <TouchableOpacity
        style={styles.cardTop}
        activeOpacity={0.85}
        onPress={() => onOpen(item)}
      >
        <View style={styles.iconWrap}>
          <Ionicons name="school" size={22} color="#D97706" />
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.name}>
            {item.name || t("common.classFallback")}
          </Text>
          <Text style={styles.meta}>
            {subjectCountLabel}
            {subjectsPreview}
          </Text>
          <Text style={styles.meta} numberOfLines={2}>
            {t("admin.classTeachersColumn")}: {teachersLabel || "—"}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#94A3B8" />
      </TouchableOpacity>
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => onEdit(item)}
        >
          <Ionicons name="create-outline" size={18} color="#2563EB" />
          <Text style={styles.actionEdit}>{t("common.rename")}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => onDelete(item)}
        >
          <Ionicons name="trash-outline" size={18} color="#DC2626" />
          <Text style={styles.actionRemove}>{t("common.delete")}</Text>
        </TouchableOpacity>
      </View>
    </AdminDirectoryHoverSurface>
  );
}

export function ClassDirectoryList() {
  const { t } = useTranslation();
  const layout = usePlatformLayout();
  const showTableLayout = layout.isDesktopWeb;
  const {
    classes,
    classesLoading,
    teachers,
    updateClass,
    deleteClass,
    loadTeacherClassAssignments,
    loadTeacherSubjectAssignments,
  } = useAdminData();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<ClassData | null>(null);
  const [editName, setEditName] = useState("");
  const [saving, setSaving] = useState(false);
  const [teacherClassLinks, setTeacherClassLinks] = useState<
    { teacherId: string; classId: string }[]
  >([]);
  const [teacherSubjectLinks, setTeacherSubjectLinks] = useState<
    { teacherId: string; classId: string }[]
  >([]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return classes;
    return classes.filter((c) => c.name?.toLowerCase().includes(q));
  }, [classes, search]);

  const pagination = usePaginatedList(filtered, showTableLayout ? 8 : 4, search);

  const loadClassTeachers = useCallback(async () => {
    try {
      const [classLinks, subjectLinks] = await Promise.all([
        loadTeacherClassAssignments(),
        loadTeacherSubjectAssignments(),
      ]);
      setTeacherClassLinks(classLinks);
      setTeacherSubjectLinks(
        subjectLinks.map((row) => ({
          teacherId: row.teacherId,
          classId: row.classId,
        })),
      );
    } catch (err) {
      console.error("Load class teacher assignments:", err);
    }
  }, [loadTeacherClassAssignments, loadTeacherSubjectAssignments]);

  useFocusEffect(
    useCallback(() => {
      void loadClassTeachers();
    }, [loadClassTeachers]),
  );

  const classTeachersByClassId = useMemo(() => {
    const teacherLabelById = Object.fromEntries(
      teachers.map((teacher) => [
        teacher.id,
        teacher.name?.trim() || teacher.email || teacher.id,
      ]),
    ) as Record<string, string>;

    const namesByClass = new Map<string, string[]>();
    const pushTeacher = (classId: string, teacherId: string) => {
      const name = teacherLabelById[teacherId];
      if (!classId || !name) return;
      const existing = namesByClass.get(classId) ?? [];
      if (!existing.includes(name)) {
        namesByClass.set(classId, [...existing, name]);
      }
    };

    for (const link of teacherClassLinks) {
      pushTeacher(link.classId, link.teacherId);
    }
    for (const link of teacherSubjectLinks) {
      pushTeacher(link.classId, link.teacherId);
    }

    return Object.fromEntries(
      [...namesByClass.entries()].map(([classId, names]) => [
        classId,
        names.join(", "),
      ]),
    ) as Record<string, string>;
  }, [teacherClassLinks, teacherSubjectLinks, teachers]);

  const openClass = (cls: ClassData) => {
    router.push({
      pathname: "/(admin)/class/[classId]",
      params: { classId: cls.id },
    });
  };

  const openEdit = (cls: ClassData) => {
    setEditing(cls);
    setEditName(cls.name || "");
  };

  const closeEdit = () => {
    setEditing(null);
    setEditName("");
  };

  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await updateClass(editing.id, editName);
      showSuccessAlert(t("common.saved"), t("admin.classUpdated"));
      closeEdit();
    } catch (err) {
      showErrorAlert(
        t("common.error"),
        err instanceof Error ? err.message : t("admin.couldNotSave"),
      );
    } finally {
      setSaving(false);
    }
  };

  const onDelete = (cls: ClassData) => {
    void (async () => {
      const confirmed = await confirmAction(
        t("admin.deleteClassTitle"),
        t("admin.deleteClassMessage", { name: cls.name }),
        t("common.delete"),
        t("common.cancel"),
      );
      if (!confirmed) return;

      try {
        await deleteClass(cls.id);
        showSuccessAlert(t("common.success"), t("admin.classRemoved"));
      } catch (err) {
        showErrorAlert(
          t("common.error"),
          err instanceof Error ? err.message : t("admin.couldNotDelete"),
        );
      }
    })();
  };

  const formatSubjects = (item: ClassData) => {
    const subjects = Array.isArray(item.subjects) ? item.subjects : [];
    const subjectCountLabel =
      subjects.length === 1
        ? t("admin.subjectsCount", { count: subjects.length })
        : t("admin.subjectsCount_plural", { count: subjects.length });
    const subjectsPreview =
      subjects.length > 0
        ? `: ${subjects.slice(0, 4).join(", ")}${subjects.length > 4 ? "…" : ""}`
        : "";
    return { subjects, subjectCountLabel, subjectsPreview };
  };

  const renderCardList = () => (
    <View style={adminDirectoryCardsWrapStyle(layout)}>
      {pagination.pageItems.map((item) => {
        const { subjectCountLabel, subjectsPreview } = formatSubjects(item);
        return (
          <ClassDirectoryCard
            key={item.id}
            item={item}
            layout={layout}
            subjectCountLabel={subjectCountLabel}
            subjectsPreview={subjectsPreview}
            teachersLabel={classTeachersByClassId[item.id] || "—"}
            onOpen={openClass}
            onEdit={openEdit}
            onDelete={onDelete}
          />
        );
      })}
    </View>
  );

  const renderTableList = () => (
    <>
      <View style={adminDirectoryTableHeadStyle()}>
        <Text style={[styles.th, styles.colName]}>
          {t("admin.classNameField")}
        </Text>
        <Text style={[styles.th, styles.colSubjects]}>
          {t("admin.classSubjectsColumn")}
        </Text>
        <Text style={[styles.th, styles.colTeachers]}>
          {t("admin.classTeachersColumn")}
        </Text>
        <Text style={[styles.th, styles.colActions]}>
          {t("admin.directoryActionsColumn")}
        </Text>
      </View>

      {pagination.pageItems.map((item) => {
        const { subjectCountLabel, subjectsPreview } = formatSubjects(item);

        return (
          <AdminDirectoryTableRow key={item.id}>
            <TouchableOpacity
              style={[styles.colName, styles.tableNameCell]}
              activeOpacity={0.85}
              onPress={() => openClass(item)}
            >
              <View style={styles.iconWrapSmall}>
                <Ionicons name="school" size={18} color="#D97706" />
              </View>
              <Text style={styles.tableName} numberOfLines={1}>
                {item.name || t("common.classFallback")}
              </Text>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>
            <Text style={[styles.tableCell, styles.colSubjects]} numberOfLines={2}>
              {subjectCountLabel}
              {subjectsPreview}
            </Text>
            <Text style={[styles.tableCell, styles.colTeachers]} numberOfLines={2}>
              {classTeachersByClassId[item.id] || "—"}
            </Text>
            <View style={styles.colActions}>
              <View style={styles.actionsCompact}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => openEdit(item)}
                  accessibilityLabel={t("common.rename")}
                >
                  <Ionicons name="create-outline" size={18} color="#2563EB" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => onDelete(item)}
                  accessibilityLabel={t("common.delete")}
                >
                  <Ionicons name="trash-outline" size={18} color="#DC2626" />
                </TouchableOpacity>
              </View>
            </View>
          </AdminDirectoryTableRow>
        );
      })}
    </>
  );

  return (
    <View style={styles.wrap}>
      <TextInput
        style={styles.search}
        placeholder={t("admin.searchClasses")}
        value={search}
        onChangeText={setSearch}
        clearButtonMode="while-editing"
      />

      {classesLoading && classes.length === 0 ? (
        <ActivityIndicator style={styles.loader} color="#2563EB" />
      ) : filtered.length === 0 ? (
        <Text style={styles.empty}>{t("admin.noClassesFound")}</Text>
      ) : (
        <>
          <DirectoryPagination
            rangeStart={pagination.rangeStart}
            rangeEnd={pagination.rangeEnd}
            totalCount={pagination.totalCount}
            page={pagination.page}
            totalPages={pagination.totalPages}
            canPrev={pagination.canPrev}
            canNext={pagination.canNext}
            onPrev={pagination.prevPage}
            onNext={pagination.nextPage}
          />

          {showTableLayout ? renderTableList() : renderCardList()}
        </>
      )}

      <Modal
        visible={editing != null}
        animationType={adminModalAnimationType(layout)}
        transparent
        onRequestClose={closeEdit}
      >
        <Pressable style={adminModalBackdropStyle(layout)} onPress={closeEdit}>
          <Pressable
            style={adminModalCardStyle(layout)}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t("admin.renameClass")}</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={closeEdit}
                disabled={saving}
                accessibilityLabel={t("common.close")}
              >
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              value={editName}
              onChangeText={setEditName}
              editable={!saving}
              placeholder={t("admin.classNameField")}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={closeEdit}
                disabled={saving}
              >
                <Text style={styles.cancelBtnText}>{t("common.cancel")}</Text>
              </TouchableOpacity>
              <SchoolThemeButton
                label={t("common.save")}
                onPress={() => void saveEdit()}
                loading={saving}
                style={styles.saveBtn}
                textStyle={styles.saveBtnText}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  search: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: INNER_CARD_BORDER_GREEN,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 12,
  },
  loader: { marginTop: 40 },
  empty: { textAlign: "center", color: "#64748B", marginTop: 32 },
  cardTop: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
    alignItems: "center",
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#FFFBEB",
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapSmall: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#FFFBEB",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  cardBody: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, fontWeight: "800", color: "#0F172A" },
  meta: { fontSize: 12, color: "#64748B", marginTop: 4, lineHeight: 17 },
  actions: {
    flexDirection: "row",
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 10,
  },
  actionsCompact: {
    flexDirection: "row",
    gap: 4,
    justifyContent: "flex-end",
  },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  actionEdit: { color: "#2563EB", fontWeight: "600", fontSize: 13 },
  actionRemove: { color: "#DC2626", fontWeight: "600", fontSize: 13 },
  th: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748B",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  colName: { flex: 1.2, minWidth: 0 },
  colSubjects: { flex: 1.6, minWidth: 0 },
  colTeachers: { flex: 1.4, minWidth: 0 },
  colActions: { width: 88, alignItems: "flex-end" },
  tableNameCell: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1.2,
    minWidth: 0,
  },
  tableName: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
    minWidth: 0,
  },
  tableCell: {
    fontSize: 13,
    color: "#64748B",
    lineHeight: 18,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    gap: 12,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: { fontSize: 20, fontWeight: "800", color: "#0F172A", flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    marginBottom: 16,
    backgroundColor: "#F9FAFB",
  },
  modalActions: { flexDirection: "row", gap: 10 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
  },
  cancelBtnText: { fontWeight: "700", color: "#475569" },
  saveBtn: {
    flex: 1,
  },
  saveBtnText: { fontWeight: "700", color: "#FFFFFF", fontSize: 15 },
  btnDisabled: { opacity: 0.6 },
});
