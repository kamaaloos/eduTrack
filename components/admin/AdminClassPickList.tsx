import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { ClassData } from "../../hooks/useAdminClasses";
import { usePaginatedList } from "../../hooks/usePaginatedList";
import { INNER_CARD_BORDER_GREEN } from "../../src/constants/innerCardBorders";
import { useSchoolTheme } from "../../src/context/schoolThemeContext";
import { DirectoryPagination } from "./DirectoryPagination";

type AdminClassPickListProps = {
  classes: ClassData[];
  loading?: boolean;
  onSelect: (cls: ClassData) => void;
};

export function AdminClassPickList({
  classes,
  loading = false,
  onSelect,
}: AdminClassPickListProps) {
  const { t } = useTranslation();
  const { theme } = useSchoolTheme();
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return classes;
    return classes.filter((c) => c.name?.toLowerCase().includes(q));
  }, [classes, search]);

  const pagination = usePaginatedList(filtered, 10, search);

  if (loading && classes.length === 0) {
    return <ActivityIndicator color={theme.primaryColor} style={styles.loader} />;
  }

  return (
    <View style={styles.wrap}>
      <TextInput
        style={styles.search}
        placeholder={t("admin.searchClasses")}
        value={search}
        onChangeText={setSearch}
        clearButtonMode="while-editing"
      />

      {filtered.length === 0 ? (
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
          <View style={styles.list}>
            {pagination.pageItems.map((item, index) => (
              <Pressable
                key={item.id}
                onPress={() => onSelect(item)}
                style={({ pressed }) => [
                  styles.row,
                  index === pagination.pageItems.length - 1
                    ? styles.rowLast
                    : null,
                  pressed ? styles.pressed : null,
                ]}
              >
                <View style={styles.iconWrap}>
                  <Ionicons name="school" size={18} color="#D97706" />
                </View>
                <Text style={styles.name} numberOfLines={2}>
                  {item.name || t("common.classFallback")}
                </Text>
                <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
              </Pressable>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  search: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: INNER_CARD_BORDER_GREEN,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  loader: { marginTop: 40 },
  empty: { textAlign: "center", color: "#64748B", marginTop: 24 },
  list: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: INNER_CARD_BORDER_GREEN,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  rowLast: { borderBottomWidth: 0 },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#FFFBEB",
    alignItems: "center",
    justifyContent: "center",
  },
  name: { flex: 1, fontSize: 15, fontWeight: "700", color: "#0F172A" },
  pressed: { opacity: 0.85 },
});
