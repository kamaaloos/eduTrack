import { router } from "expo-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { ErrorBoundary } from "../../components/ErrorBoundary";
import { AdminClassPickList } from "../../components/admin/AdminClassPickList";
import { AdminScreenShell } from "../../components/admin/AdminScreenShell";
import { usePlatformLayout } from "../../hooks/usePlatformLayout";
import { useAdminData } from "../../src/context/adminDataContext";
import { adminScreenScrollStyle } from "../../src/constants/platformLayout";

export default function AdminAttendanceHubScreen() {
  const { t } = useTranslation();
  const layout = usePlatformLayout();
  const { classes, classesLoading, refreshAll } = useAdminData();

  useFocusEffect(
    useCallback(() => {
      void refreshAll();
    }, [refreshAll]),
  );

  return (
    <ErrorBoundary>
      <AdminScreenShell
        title={t("admin.attendanceHubTitle")}
        subtitle={t("admin.attendanceHubSubtitle")}
        showBack
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={adminScreenScrollStyle(layout)}
        >
          <AdminClassPickList
            classes={classes}
            loading={classesLoading}
            onSelect={(cls) =>
              router.push({
                pathname: "/(admin)/class/[classId]",
                params: { classId: cls.id, tab: "attendance" },
              } as never)
            }
          />
        </ScrollView>
      </AdminScreenShell>
    </ErrorBoundary>
  );
}
