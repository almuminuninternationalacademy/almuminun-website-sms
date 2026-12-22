import { notFound } from "next/navigation";
import { getStudentProfileData } from "@/lib/students/profile.server";
import { StudentProfileView } from "@/components/students/student-profile-view";

export const dynamic = "force-dynamic";

interface StudentProfilePageProps {
  params: Promise<{ studentId: string }>;
}

export default async function StudentProfilePage({ params }: StudentProfilePageProps) {
  const { studentId } = await params;
  const data = await getStudentProfileData(studentId);

  if (!data) {
    notFound();
  }

  return <StudentProfileView data={data} />;
}
