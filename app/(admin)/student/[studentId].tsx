import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { ScrollView } from "react-native";
import { AdminScreenShell } from "../../../components/admin/AdminScreenShell";
import { AdminStudentDetailPanel } from "../../../components/admin/AdminStudentDetailPanel";
import { usePlatformLayout } from "../../../hooks/usePlatformLayout";
import { useAdminData } from "../../../src/context/adminDataContext";
import { adminScreenScrollStyle } from "../../../src/constants/platformLayout";

export default function AdminStudentDetailScreen() {
  const { t } = useTranslation();
  const layout = usePlatformLayout();
  const { studentId: studentIdParam } = useLocalSearchParams<{
    studentId: string;
  }>();
  const studentId = String(studentIdParam ?? "");
  const { students } = useAdminData();
  const student = students.find((item) => item.id === studentId);

  return (
    <AdminScreenShell
      title={student?.name || t("admin.studentDetailTitle")}
      subtitle={t("admin.studentDetailSubtitle")}
      showBack
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={adminScreenScrollStyle(layout)}
      >
        <AdminStudentDetailPanel studentId={studentId} />
      </ScrollView>
    </AdminScreenShell>
  );
}
