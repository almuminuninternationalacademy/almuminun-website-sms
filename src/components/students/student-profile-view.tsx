"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  Check,
  FileText,
  GraduationCap,
  Home,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  ShieldBan,
  TrendingDown,
  TrendingUp,
  User,
  Users,
  X,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { STUDENT_STATUS_META } from "@/lib/students/status";
import { formatRelationshipLabel } from "@/lib/parents/schema";
import {
  GENDER_LABELS,
  PROGRAM_LABELS,
  formatStudentDob,
  type StudentGender,
  type StudentProgram,
} from "@/lib/students/profile";
import { updateStudentProfileAction } from "@/lib/students/profile-actions";
import type { StudentProfileViewData } from "@/lib/students/profile.server";

interface StudentProfileViewProps {
  data: StudentProfileViewData;
}

export function StudentProfileView({ data }: StudentProfileViewProps) {
  const router = useRouter();
  const { student, canEdit, viewerRole, profileFieldsAvailable, linkedParents, performance, restrictedTermLabels, statusHistory } = data;

  const [isEditing, setIsEditing] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  const [dateOfBirth, setDateOfBirth] = React.useState(student.dateOfBirth ?? "");
  const [gender, setGender] = React.useState<string>(student.gender ?? "");
  const [program, setProgram] = React.useState<string>(student.program ?? "");
  const [guardianPhone, setGuardianPhone] = React.useState(student.guardianPhone ?? "");
  const [address, setAddress] = React.useState(student.address ?? "");
  const [legacyAdmissionNumber, setLegacyAdmissionNumber] = React.useState(
    student.legacyAdmissionNumber ?? ""
  );
  const [notes, setNotes] = React.useState(student.notes ?? "");

  const resetForm = () => {
    setDateOfBirth(student.dateOfBirth ?? "");
    setGender(student.gender ?? "");
    setProgram(student.program ?? "");
    setGuardianPhone(student.guardianPhone ?? "");
    setAddress(student.address ?? "");
    setLegacyAdmissionNumber(student.legacyAdmissionNumber ?? "");
    setNotes(student.notes ?? "");
  };

  const handleCancel = () => {
    resetForm();
    setIsEditing(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await updateStudentProfileAction({
        studentId: student.id,
        dateOfBirth: dateOfBirth || null,
        gender: (gender === "male" || gender === "female" ? gender : null) as StudentGender | null,
        program: (program === "boarding" || program === "day" ? program : null) as StudentProgram | null,
        guardianPhone: guardianPhone || null,
        address: address || null,
        legacyAdmissionNumber: legacyAdmissionNumber || null,
        notes: notes || null,
      });

      if (res.error) {
        toast.error(res.error, { duration: 8000 });
        return;
      }

      toast.success("Student profile updated.");
      setIsEditing(false);
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  };

  const backHref =
    viewerRole === "admin"
      ? student.classId
        ? `/portal/admin/classes/${student.classId}`
        : "/portal/admin/students"
      : viewerRole === "teacher"
        ? "/portal/teacher/homeroom"
        : `/portal/parent/${student.id}`;

  const backLabel =
    viewerRole === "admin"
      ? student.className
        ? `Back to ${student.className}`
        : "Back to Students"
      : viewerRole === "teacher"
        ? "Back to Homeroom"
        : "Back to Child Record";

  const statusMeta = STUDENT_STATUS_META[student.status];
  const dobDisplay = formatStudentDob(student.dateOfBirth);
  const latestTerm =
    performance.terms.length > 0
      ? performance.terms[performance.terms.length - 1]
      : null;

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Top navigation & quick shortcuts */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={backHref}>
          <Button variant="outline" size="sm" className="h-8 text-xs cursor-pointer">
            <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
            {backLabel}
          </Button>
        </Link>

        <div className="flex items-center gap-2">
          {viewerRole === "admin" && student.classId && (
            <Link href={`/portal/admin/reports/${student.classId}/student/${student.id}/print`}>
              <Button variant="outline" size="sm" className="h-8 text-xs cursor-pointer">
                <FileText className="h-3.5 w-3.5 mr-1.5" />
                Report Card
              </Button>
            </Link>
          )}
          {canEdit && !isEditing && (
            <Button
              size="sm"
              onClick={() => setIsEditing(true)}
              disabled={!profileFieldsAvailable}
              className="h-8 text-xs cursor-pointer bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Pencil className="h-3.5 w-3.5 mr-1.5" />
              Edit Profile
            </Button>
          )}
        </div>
      </div>

      {/* Pending migration notice for admins */}
      {canEdit && !profileFieldsAvailable && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <strong>Database migration pending:</strong> Apply{" "}
          <code className="font-mono font-semibold">030_student_profile_fields.sql</code>{" "}
          to enable editing Date of Birth, Gender, Boarding/Day, Phone, Address, and Notes.
          Live academic performance is already shown below.
        </div>
      )}

      {/* Hero header */}
      <Card className="border-border/60 shadow-sm">
        <CardContent className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="h-14 w-14 rounded-2xl bg-blue-600/10 text-blue-700 dark:text-blue-300 border border-blue-500/20 flex items-center justify-center shrink-0">
              <GraduationCap className="h-7 w-7" />
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground truncate">
                  {student.fullName}
                </h1>
                <Badge variant="outline" className={`text-[10px] font-bold ${statusMeta.badgeClass}`}>
                  {statusMeta.label}
                </Badge>
                {student.program && (
                  <Badge
                    variant="secondary"
                    className={`text-[10px] font-semibold ${
                      student.program === "boarding"
                        ? "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20"
                        : "bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20"
                    }`}
                  >
                    <Home className="h-2.5 w-2.5 mr-1" />
                    {PROGRAM_LABELS[student.program]}
                  </Badge>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="font-mono font-semibold text-foreground">
                  {student.admissionNumber}
                </span>
                <span>•</span>
                <span>{student.className ?? "Unassigned Class"}</span>
                <span>•</span>
                <span>Admitted {student.enrollmentYear}</span>
                {student.age !== null && (
                  <>
                    <span>•</span>
                    <span>{student.age} years old</span>
                  </>
                )}
              </div>
              {student.status !== "active" && student.statusReason && (
                <p className="text-[11px] text-muted-foreground italic">
                  Status reason: {student.statusReason}
                </p>
              )}
            </div>
          </div>

          {!canEdit && (
            <Badge variant="outline" className="text-[10px] font-semibold self-start sm:self-center shrink-0">
              View Only
            </Badge>
          )}
        </CardContent>
      </Card>

      {/* Personal & Program Information */}
      <Card className="border-border/60 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <User className="h-4 w-4 text-blue-600" />
            Personal & Program Details
          </CardTitle>
          <CardDescription className="text-xs">
            {canEdit
              ? "Editable by administrators. Admission number is permanent and cannot be changed."
              : "View-only student information managed by school administration."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isEditing && canEdit ? (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="dob" className="text-xs font-semibold">
                    Date of Birth
                  </Label>
                  <Input
                    id="dob"
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    max={new Date().toISOString().slice(0, 10)}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="gender" className="text-xs font-semibold">
                    Gender
                  </Label>
                  <select
                    id="gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">Not specified</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="program" className="text-xs font-semibold">
                    Program (Boarding / Day)
                  </Label>
                  <select
                    id="program"
                    value={program}
                    onChange={(e) => setProgram(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">Not specified</option>
                    <option value="boarding">Boarding</option>
                    <option value="day">Day</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="guardianPhone" className="text-xs font-semibold">
                    Guardian Phone
                  </Label>
                  <Input
                    id="guardianPhone"
                    type="tel"
                    placeholder="e.g. 08031234567"
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="legacyAdm" className="text-xs font-semibold">
                    Previous / Legacy Adm No
                  </Label>
                  <Input
                    id="legacyAdm"
                    placeholder="e.g. A042"
                    value={legacyAdmissionNumber}
                    onChange={(e) => setLegacyAdmissionNumber(e.target.value)}
                    className="h-9 text-xs font-mono"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                  <Label htmlFor="address" className="text-xs font-semibold">
                    Parent / Residential Address
                  </Label>
                  <Input
                    id="address"
                    placeholder="Residential address..."
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                  <Label htmlFor="notes" className="text-xs font-semibold">
                    Admin Notes
                  </Label>
                  <textarea
                    id="notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional notes (health, preferences, background)..."
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 justify-end pt-2 border-t border-border/50">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCancel}
                  disabled={isSaving}
                  className="h-8 text-xs cursor-pointer"
                >
                  <X className="h-3.5 w-3.5 mr-1" />
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSaving}
                  className="h-8 text-xs cursor-pointer bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {isSaving ? (
                    <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5 mr-1" />
                  )}
                  Save Profile
                </Button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <InfoItem
                icon={<Calendar className="h-3.5 w-3.5" />}
                label="Date of Birth"
                value={dobDisplay}
              />
              <InfoItem
                icon={<User className="h-3.5 w-3.5" />}
                label="Age"
                value={student.age !== null ? `${student.age} years` : null}
              />
              <InfoItem
                icon={<User className="h-3.5 w-3.5" />}
                label="Gender"
                value={student.gender ? GENDER_LABELS[student.gender] : null}
              />
              <InfoItem
                icon={<Home className="h-3.5 w-3.5" />}
                label="Program"
                value={student.program ? PROGRAM_LABELS[student.program] : null}
              />
              <InfoItem
                icon={<Phone className="h-3.5 w-3.5" />}
                label="Guardian Phone"
                value={student.guardianPhone}
              />
              <InfoItem
                icon={<FileText className="h-3.5 w-3.5" />}
                label="Previous Adm No"
                value={student.legacyAdmissionNumber}
              />
              <div className="sm:col-span-2 lg:col-span-3">
                <InfoItem
                  icon={<MapPin className="h-3.5 w-3.5" />}
                  label="Residential Address"
                  value={student.address}
                />
              </div>
              {student.notes && (
                <div className="sm:col-span-2 lg:col-span-3 rounded-lg bg-muted/40 border border-border/50 p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                    Admin Notes
                  </div>
                  <p className="text-xs text-foreground whitespace-pre-wrap">
                    {student.notes}
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Academic Performance */}
      <Card className="border-border/60 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Award className="h-4 w-4 text-emerald-600" />
            Academic Performance
          </CardTitle>
          <CardDescription className="text-xs">
            Computed strictly from submitted subject scores (draft scores are excluded).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {restrictedTermLabels.length > 0 && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-200 flex items-start gap-2">
              <ShieldBan className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Results for <strong>{restrictedTermLabels.join(", ")}</strong> are currently
                restricted and excluded from this summary. Please contact the school office.
              </span>
            </div>
          )}

          {performance.submittedScoreCount === 0 ? (
            <div className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
              <BookOpen className="h-6 w-6 mx-auto mb-2 opacity-50" />
              No submitted subject scores available yet for this student.
            </div>
          ) : (
            <>
              {/* KPI cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl border border-border/60 bg-muted/20 p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Overall Average
                  </div>
                  <div className="text-2xl font-bold text-foreground mt-1">
                    {performance.overallAverage}%
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    Grade {performance.overallGrade} • {performance.overallRemark}
                  </div>
                </div>

                {latestTerm && (
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {latestTerm.termLabel}
                    </div>
                    <div className="text-2xl font-bold text-foreground mt-1">
                      {latestTerm.averagePercentage}%
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {latestTerm.totalObtained} / {latestTerm.totalObtainable} ({latestTerm.subjectCount} subj.)
                    </div>
                  </div>
                )}

                {performance.strongestSubject && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                      <TrendingUp className="h-3 w-3" />
                      Strongest Subject
                    </div>
                    <div className="text-sm font-bold text-foreground mt-1 truncate">
                      {performance.strongestSubject.subjectName}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold mt-0.5">
                      {performance.strongestSubject.averageScore}% • Grade{" "}
                      {performance.strongestSubject.grade}
                    </div>
                  </div>
                )}

                {performance.weakestSubject && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1">
                      <TrendingDown className="h-3 w-3" />
                      Needs Attention
                    </div>
                    <div className="text-sm font-bold text-foreground mt-1 truncate">
                      {performance.weakestSubject.subjectName}
                    </div>
                    <div className="text-[11px] text-amber-800 dark:text-amber-300 font-semibold mt-0.5">
                      {performance.weakestSubject.averageScore}% • Grade{" "}
                      {performance.weakestSubject.grade}
                    </div>
                  </div>
                )}
              </div>

              {/* Subject breakdown bars */}
              <div className="space-y-2 pt-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Subject Performance Breakdown ({performance.subjects.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {performance.subjects.map((sub) => {
                    const barColor =
                      sub.averageScore >= 70
                        ? "bg-emerald-500"
                        : sub.averageScore >= 50
                          ? "bg-blue-500"
                          : sub.averageScore >= 40
                            ? "bg-amber-500"
                            : "bg-red-500";
                    return (
                      <div
                        key={sub.subjectCode || sub.subjectName}
                        className="rounded-lg border border-border/50 p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-foreground truncate">
                            {sub.subjectName}
                          </span>
                          <span className="font-mono font-bold text-foreground shrink-0">
                            {sub.averageScore}% ({sub.grade})
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full ${barColor}`}
                            style={{ width: `${Math.min(100, Math.max(0, sub.averageScore))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Linked Parents & Status History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-blue-600" />
              Linked Parents / Guardians
            </CardTitle>
          </CardHeader>
          <CardContent>
            {linkedParents.length === 0 ? (
              <p className="text-xs text-muted-foreground">No parent accounts linked yet.</p>
            ) : (
              <div className="space-y-2">
                {linkedParents.map((p) => (
                  <div
                    key={p.parentId}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/50 p-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      {viewerRole === "admin" ? (
                        <Link
                          href={`/portal/admin/parents/${p.parentId}`}
                          className="font-semibold text-blue-700 dark:text-blue-300 hover:underline truncate block"
                        >
                          {p.fullName}
                        </Link>
                      ) : (
                        <div className="font-semibold text-foreground truncate">{p.fullName}</div>
                      )}
                      {p.phone && (
                        <div className="text-[11px] text-muted-foreground font-mono">{p.phone}</div>
                      )}
                    </div>
                    <Badge variant="secondary" className="text-[10px] shrink-0">
                      {formatRelationshipLabel(p.relationship)}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {viewerRole === "admin" && (
          <Card className="border-border/60 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Calendar className="h-4 w-4 text-slate-600" />
                Status History
              </CardTitle>
            </CardHeader>
            <CardContent>
              {statusHistory.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No status changes recorded (student has remained active).
                </p>
              ) : (
                <div className="space-y-2">
                  {statusHistory.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-lg border border-border/50 p-2.5 text-xs space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          {STUDENT_STATUS_META[h.oldStatus].label} →{" "}
                          {STUDENT_STATUS_META[h.newStatus].label}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(h.changedAt).toLocaleDateString("en-GB")}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">{h.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div className="rounded-lg border border-border/50 bg-muted/20 p-3 space-y-1">
      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
        {icon}
        {label}
      </div>
      <div
        className={`text-xs font-semibold ${
          value ? "text-foreground" : "text-muted-foreground/70 italic font-normal"
        }`}
      >
        {value || "Not set"}
      </div>
    </div>
  );
}
