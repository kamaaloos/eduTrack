import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useContext, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { AcademicTab } from "../components/teachers/academic/teacherAcademicTypes";
import { AuthContext } from "../src/context/authContext";
import { useAdminData } from "../src/context/adminDataContext";
import { publishDailyLesson } from "../src/services/dailyLessons";
import { db } from "../src/services/firebase";
import {
  notifyHomeworkPublished,
  notifyRemarkPublished,
} from "../src/services/notificationEvents";
import {
  showErrorAlert,
  showSuccessAlert,
} from "../src/utils/confirmDialog";

export function useAdminClassAcademic(classId: string) {
  const { t } = useTranslation();
  const { user, userData } = useContext(AuthContext);
  const { classes, students } = useAdminData();

  const [activeTab, setActiveTab] = useState<AcademicTab>("lessons");
  const [lessonSubject, setLessonSubject] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonDetails, setLessonDetails] = useState("");
  const [publishingLesson, setPublishingLesson] = useState(false);
  const [hwSubject, setHwSubject] = useState("");
  const [hwTitle, setHwTitle] = useState("");
  const [hwDaysLeft, setHwDaysLeft] = useState("");
  const [hwDetails, setHwDetails] = useState("");
  const [publishingHomework, setPublishingHomework] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedStudentName, setSelectedStudentName] = useState("");
  const [remarkType, setRemarkType] = useState("");
  const [remarkText, setRemarkText] = useState("");
  const [rating, setRating] = useState("");
  const [publishingRemark, setPublishingRemark] = useState(false);

  const classInfo = useMemo(
    () => classes.find((item) => item.id === classId) ?? null,
    [classes, classId],
  );

  const allowedSubjects = useMemo(() => {
    const list = Array.isArray(classInfo?.subjects) ? classInfo!.subjects : [];
    return list.map((s) => String(s).trim()).filter(Boolean);
  }, [classInfo]);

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

  const studentSelectorItems = useMemo(
    () =>
      classStudents.map((s) => ({
        id: s.id,
        name: s.name || s.email || t("common.student"),
      })),
    [classStudents, t],
  );

  const remarkTypeOptions = useMemo(
    () => [
      { value: "compliment", label: t("teacher.academic.remarkTypeCompliment") },
      { value: "warning", label: t("teacher.academic.remarkTypeWarning") },
      { value: "absent", label: t("teacher.academic.remarkTypeAbsent") },
      { value: "late", label: t("teacher.academic.remarkTypeLate") },
      { value: "homework", label: t("teacher.academic.remarkTypeHomework") },
      { value: "behavior", label: t("teacher.academic.remarkTypeBehavior") },
      { value: "performance", label: t("teacher.academic.remarkTypePerformance") },
    ],
    [t],
  );

  useEffect(() => {
    if (allowedSubjects.length === 1) {
      setLessonSubject(allowedSubjects[0]);
      setHwSubject(allowedSubjects[0]);
    } else {
      setLessonSubject("");
      setHwSubject("");
    }
    setSelectedStudentId("");
    setSelectedStudentName("");
  }, [classId, allowedSubjects]);

  const handleSelectStudent = (id: string) => {
    setSelectedStudentId(id);
    const match = classStudents.find((s) => s.id === id);
    setSelectedStudentName(match?.name || match?.email || "");
  };

  const publishTodaysLesson = async () => {
    if (!classId) return;
    if (!lessonSubject || !allowedSubjects.length) {
      showErrorAlert(
        t("teacher.academic.alerts.subjectRequired"),
        t("admin.addSubjectsFirst"),
      );
      return;
    }
    if (!lessonTitle.trim()) {
      showErrorAlert(
        t("common.error"),
        t("teacher.academic.alerts.enterLessonTitle"),
      );
      return;
    }
    setPublishingLesson(true);
    try {
      await publishDailyLesson({
        classId,
        subject: lessonSubject,
        title: lessonTitle.trim(),
        details: lessonDetails.trim(),
        createdBy: user?.uid ?? null,
        createdByName: userData?.name || t("common.admin"),
        createdByRole: "admin",
      });
      showSuccessAlert(
        t("common.success"),
        t("teacher.academic.alerts.lessonPublished"),
      );
      setLessonTitle("");
      setLessonDetails("");
    } catch (err) {
      showErrorAlert(
        t("common.error"),
        err instanceof Error
          ? err.message
          : t("teacher.academic.alerts.publishLessonFailed"),
      );
    } finally {
      setPublishingLesson(false);
    }
  };

  const publishHomework = async () => {
    if (!classId) return;
    if (!hwSubject || !allowedSubjects.length) {
      showErrorAlert(
        t("teacher.academic.alerts.subjectRequired"),
        t("admin.addSubjectsFirst"),
      );
      return;
    }
    if (!hwTitle || !hwDaysLeft) {
      showErrorAlert(
        t("common.error"),
        t("teacher.academic.alerts.fillAllFields"),
      );
      return;
    }
    setPublishingHomework(true);
    try {
      await addDoc(collection(db, "classes", classId, "homework"), {
        subject: hwSubject,
        title: hwTitle,
        daysLeft: Number(hwDaysLeft),
        details: hwDetails.trim(),
        classId,
        teacherId: user?.uid ?? null,
        teacherName: userData?.name || t("common.admin"),
        createdByRole: "admin",
        createdAt: serverTimestamp(),
      });
      void notifyHomeworkPublished({
        classId,
        title: hwTitle,
        subject: hwSubject,
        teacherName: userData?.name || t("common.admin"),
        actorId: user?.uid ?? null,
      });
      showSuccessAlert(
        t("common.success"),
        t("teacher.academic.alerts.homeworkPublished"),
      );
      setHwTitle("");
      setHwDaysLeft("");
      setHwDetails("");
    } catch (err) {
      showErrorAlert(
        t("common.error"),
        err instanceof Error
          ? err.message
          : t("teacher.academic.alerts.publishHomeworkFailed", {
              message: t("common.unknown"),
            }),
      );
    } finally {
      setPublishingHomework(false);
    }
  };

  const publishRemark = async () => {
    if (!classId) return;
    if (!selectedStudentId) {
      showErrorAlert(
        t("common.error"),
        t("teacher.academic.alerts.selectStudent"),
      );
      return;
    }
    if (!remarkText.trim()) {
      showErrorAlert(
        t("common.error"),
        t("teacher.academic.alerts.enterRemark"),
      );
      return;
    }
    const student = classStudents.find((s) => s.id === selectedStudentId);
    const studentName =
      student?.name ||
      student?.email ||
      selectedStudentName ||
      t("common.student");
    setPublishingRemark(true);
    try {
      await addDoc(collection(db, "classes", classId, "remarks"), {
        studentId: selectedStudentId,
        studentName,
        teacherId: user?.uid ?? null,
        teacherName: userData?.name || t("common.admin"),
        classId,
        text: remarkText.trim(),
        remark: remarkText.trim(),
        type: remarkType || "behavior",
        rating: rating ? Number(rating) : null,
        createdByRole: "admin",
        createdAt: serverTimestamp(),
      });
      void notifyRemarkPublished({
        classId,
        studentId: selectedStudentId,
        studentName,
        preview: remarkText.trim().slice(0, 160),
        actorId: user?.uid ?? null,
      });
      showSuccessAlert(
        t("common.success"),
        t("teacher.academic.alerts.remarkPublished"),
      );
      setRemarkText("");
      setSelectedStudentId("");
      setSelectedStudentName("");
      setRating("");
      setRemarkType("");
    } catch (err) {
      showErrorAlert(
        t("common.error"),
        err instanceof Error
          ? err.message
          : t("teacher.academic.alerts.publishRemarkFailed"),
      );
    } finally {
      setPublishingRemark(false);
    }
  };

  return {
    classInfo,
    activeTab,
    setActiveTab,
    allowedSubjects,
    classStudents,
    studentSelectorItems,
    remarkTypeOptions,
    lessonSubject,
    setLessonSubject,
    lessonTitle,
    setLessonTitle,
    lessonDetails,
    setLessonDetails,
    publishingLesson,
    hwSubject,
    setHwSubject,
    hwTitle,
    setHwTitle,
    hwDaysLeft,
    setHwDaysLeft,
    hwDetails,
    setHwDetails,
    publishingHomework,
    selectedStudentId,
    handleSelectStudent,
    remarkType,
    setRemarkType,
    remarkText,
    setRemarkText,
    rating,
    setRating,
    publishingRemark,
    publishTodaysLesson,
    publishHomework,
    publishRemark,
  };
}
