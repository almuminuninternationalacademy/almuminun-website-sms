"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Search,
  Filter,
  FileDown,
  UserCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  School,
  Phone,
  Mail,
  User,
  AlertCircle,
  Copy,
  Check,
  KeyRound,
  Printer,
  Download,
  Loader2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  convertApplicationToStudent,
  rejectApplicationAction,
} from "@/app/(portal)/portal/admin/applications/actions";

export interface ApplicationItem {
  id: string;
  reference_number: string;
  student_full_name: string;
  date_of_birth: string;
  gender: string;
  applying_for_section: "primary" | "jss" | "sss" | "daarul_quran";
  applying_for_grade: string;
  parent_full_name: string;
  parent_phone: string;
  parent_email: string | null;
  residential_address: string;
  previous_school: string | null;
  status: string;
  converted_student_id: string | null;
  created_at: string;
  students?: {
    admission_number: string;
    full_name: string;
  } | null;
}

export interface ClassOption {
  id: string;
  name: string;
  academic_section: "primary" | "jss" | "sss";
  sessions?: {
    label: string;
  } | null;
}

interface ApplicationsManagerProps {
  initialApplications: ApplicationItem[];
  classes: ClassOption[];
  currentYear: number;
}

export function ApplicationsManager({
  initialApplications,
  classes,
  currentYear,
}: ApplicationsManagerProps) {
  const [applications, setApplications] = React.useState(initialApplications);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [sectionFilter, setSectionFilter] = React.useState<string>("all");

  // Conversion Modal State
  const [selectedApp, setSelectedApp] = React.useState<ApplicationItem | null>(null);
  const [targetClassId, setTargetClassId] = React.useState<string>("");
  const [enrollmentYear, setEnrollmentYear] = React.useState<number>(currentYear);
  const [relationship, setRelationship] = React.useState<string>("Parent/Guardian");
  const [parentEmail, setParentEmail] = React.useState<string>("");
  const [isConverting, setIsConverting] = React.useState(false);
  const [isEnrolConfirmOpen, setIsEnrolConfirmOpen] = React.useState(false);
  const [rejectCandidate, setRejectCandidate] = React.useState<ApplicationItem | null>(null);
  const [conversionError, setConversionError] = React.useState<string | null>(null);
  const [conversionSuccess, setConversionSuccess] = React.useState<{
    admissionNumber: string;
    studentName: string;
    className: string;
    parentName: string;
    parentEmail: string;
    parentPhone: string;
    isExistingParent: boolean;
    temporaryPassword?: string | null;
  } | null>(null);
  const [copiedPassword, setCopiedPassword] = React.useState(false);
  const [isDownloadingSlip, setIsDownloadingSlip] = React.useState(false);
  const [isPrintingSlip, setIsPrintingSlip] = React.useState(false);
  const [slipError, setSlipError] = React.useState<string | null>(null);

  // Filtered applications
  const filteredApps = React.useMemo(() => {
    return applications.filter((app) => {
      const matchSearch =
        searchTerm.trim() === "" ||
        app.reference_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        app.student_full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        app.parent_full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        app.parent_phone.includes(searchTerm) ||
        (app.parent_email && app.parent_email.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchStatus = statusFilter === "all" || app.status === statusFilter;
      const matchSection = sectionFilter === "all" || app.applying_for_section === sectionFilter;

      return matchSearch && matchStatus && matchSection;
    });
  }, [applications, searchTerm, statusFilter, sectionFilter]);

  const openConversionModal = (app: ApplicationItem) => {
    setSelectedApp(app);
    setConversionError(null);
    setConversionSuccess(null);
    setEnrollmentYear(currentYear);
    setRelationship("Parent/Guardian");
    setParentEmail(app.parent_email || "");

    // Preselect a class matching section if available
    const matchingClass = classes.find((c) => c.academic_section === app.applying_for_section);
    setTargetClassId(matchingClass ? matchingClass.id : classes[0]?.id || "");
  };

  const handleConvert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp) return;

    if (!targetClassId) {
      setConversionError("Please select an active target class for the student.");
      return;
    }

    if (!parentEmail || !parentEmail.includes("@")) {
      setConversionError("A valid parent email address is required to provision the parent portal account.");
      return;
    }

    setConversionError(null);
    setIsEnrolConfirmOpen(true);
  };

  const handleConfirmEnrol = async () => {
    if (!selectedApp) return;

    setIsConverting(true);
    setConversionError(null);
    setCopiedPassword(false);

    const result = await convertApplicationToStudent({
      applicationId: selectedApp.id,
      classId: targetClassId,
      enrollmentYear,
      relationship,
      overrideParentEmail: parentEmail,
    });

    setIsConverting(false);

    if (!result.success || !result.data) {
      const errMsg = result.error || "Failed to convert application.";
      setConversionError(errMsg);
      return { error: errMsg };
    }

    const assignedClass = classes.find((c) => c.id === targetClassId);
    setSlipError(null);
    setConversionSuccess({
      admissionNumber: result.data.admissionNumber,
      studentName: result.data.studentName,
      className: assignedClass?.name || selectedApp.applying_for_grade,
      parentName: result.data.parentName,
      parentEmail: result.data.parentEmail,
      parentPhone: result.data.parentPhone,
      isExistingParent: result.data.isExistingParent,
      temporaryPassword: result.data.temporaryPassword,
    });

    // Update state in table
    setApplications((prev) =>
      prev.map((a) =>
        a.id === selectedApp.id
          ? {
              ...a,
              status: "admitted",
              converted_student_id: result.data!.studentId,
              parent_email: result.data!.parentEmail,
              students: {
                admission_number: result.data!.admissionNumber,
                full_name: result.data!.studentName,
              },
            }
          : a
      )
    );
    toast.success(
      `Enrolled ${result.data.studentName} (${result.data.admissionNumber}).`
    );
  };

  const handleConfirmReject = async () => {
    if (!rejectCandidate) return;
    const res = await rejectApplicationAction(rejectCandidate.id);
    if (!res.success) {
      return { error: res.error || "Failed to reject application." };
    }
    setApplications((prev) =>
      prev.map((a) =>
        a.id === rejectCandidate.id ? { ...a, status: "rejected" } : a
      )
    );
    toast.success(
      `Application ${rejectCandidate.reference_number} (${rejectCandidate.student_full_name}) marked as rejected.`
    );
    setRejectCandidate(null);
  };

  return (
    <div className="space-y-6">
      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-card border border-border/60 p-4 rounded-xl shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search candidate, ref number, parent..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-border bg-background focus:outline-hidden focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>Filter:</span>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-border bg-background text-foreground"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="admitted">Admitted</option>
            <option value="under_review">Under Review</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-border bg-background text-foreground"
          >
            <option value="all">All Sections</option>
            <option value="primary">Primary</option>
            <option value="jss">JSS</option>
            <option value="sss">SSS</option>
            <option value="daarul_quran">Daarul-Qur&apos;an</option>
          </select>
        </div>
      </div>

      {/* Applications Roster */}
      <div className="border border-border/60 rounded-xl overflow-hidden bg-card shadow-xs">
        <div className="p-4 border-b border-border/60 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-foreground">Online Admissions Applications</h2>
            <p className="text-xs text-muted-foreground">
              Showing {filteredApps.length} of {applications.length} submitted applications
            </p>
          </div>
        </div>

        {filteredApps.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <School className="h-8 w-8 text-muted-foreground mx-auto opacity-50" />
            <p className="text-xs text-muted-foreground">No applications match the current filter criteria.</p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {filteredApps.map((app) => {
              const isAdmitted = app.status === "admitted" || !!app.converted_student_id;

              return (
                <div
                  key={app.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-muted/30 transition-colors"
                >
                  {/* Left: Candidate Particulars */}
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-xs bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 px-2 py-0.5 rounded">
                        {app.reference_number}
                      </span>

                      <h3 className="font-bold text-sm text-foreground">{app.student_full_name}</h3>

                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-muted text-muted-foreground">
                        {app.applying_for_section} • {app.applying_for_grade}
                      </span>

                      {isAdmitted ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Enrolled: {app.students?.admission_number || "ALM/ACTIVE"}</span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          <span>Pending Conversion</span>
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-muted-foreground pt-1">
                      <div className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-slate-400" />
                        <span>Parent: <strong className="text-foreground">{app.parent_full_name}</strong></span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span className="font-mono">{app.parent_phone}</span>
                      </div>

                      {app.parent_email && (
                        <div className="flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 text-slate-400" />
                          <span>{app.parent_email}</span>
                        </div>
                      )}

                      <div className="text-[11px] text-muted-foreground">
                        <span>Submitted: {new Date(app.created_at).toLocaleDateString("en-GB")}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Download Official Voucher PDF */}
                    <a
                      href={`/api/pdf/admission-voucher/${app.id}?ref=${encodeURIComponent(app.reference_number)}`}
                      download
                    >
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs font-semibold gap-1.5 border-border bg-background"
                      >
                        <FileDown className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400" />
                        <span>Download Voucher PDF</span>
                      </Button>
                    </a>

                    {/* Convert to Student & Reject Buttons */}
                    {!isAdmitted && app.status !== "rejected" && (
                      <>
                        <Button
                          onClick={() => openConversionModal(app)}
                          size="sm"
                          className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs gap-1.5 shadow-xs cursor-pointer"
                        >
                          <UserCheck className="h-3.5 w-3.5 text-amber-300" />
                          <span>Convert to Student</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setRejectCandidate(app)}
                          className="text-xs font-semibold gap-1.5 border-red-300 text-[#DC2626] hover:bg-red-50 hover:text-[#B91C1C] dark:hover:bg-red-950/30 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Conversion Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-card border border-border text-card-foreground rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-blue-600" />
                <h3 className="font-bold text-sm text-foreground">Enrol Candidate & Setup Parent Portal</h3>
              </div>
              <button
                onClick={() => setSelectedApp(null)}
                className="text-muted-foreground hover:text-foreground text-xs font-bold"
              >
                ✕ Close
              </button>
            </div>

            {conversionSuccess ? (
              <div className="space-y-4 py-2">
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>Candidate Enrolled Successfully!</span>
                  </div>
                  <p className="text-xs">
                    Admission Number: <strong className="font-mono text-sm">{conversionSuccess.admissionNumber}</strong>
                  </p>
                  <p className="text-xs">
                    Student: <strong>{conversionSuccess.studentName}</strong>
                  </p>
                  <p className="text-xs">
                    Parent Portal: {conversionSuccess.isExistingParent ? (
                      <span>Linked to existing parent account (<strong>{conversionSuccess.parentEmail}</strong>).</span>
                    ) : (
                      <span>Created new parent account for <strong>{conversionSuccess.parentEmail}</strong>.</span>
                    )}
                  </p>
                </div>

                {conversionSuccess.temporaryPassword && (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg text-xs space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-amber-900 dark:text-amber-200">
                      <KeyRound className="h-3.5 w-3.5 text-amber-600" />
                      <span>Temporary Parent Password (Shown Once)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={conversionSuccess.temporaryPassword}
                        aria-label="Temporary Parent Password"
                        className="flex-1 font-mono text-sm font-bold tracking-wider p-2 bg-background border border-border rounded"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await navigator.clipboard.writeText(conversionSuccess.temporaryPassword!);
                          setCopiedPassword(true);
                        }}
                        className="h-9 text-xs gap-1.5 shrink-0 cursor-pointer"
                      >
                        {copiedPassword ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </Button>
                    </div>
                    <p className="text-[11px] text-amber-900/90 dark:text-amber-300 leading-snug">
                      Share this email and temporary password with the parent (via phone, WhatsApp, or in person). They will be required to set a new password on their first login.
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPrintingSlip || isDownloadingSlip}
                        onClick={async () => {
                          if (!conversionSuccess?.temporaryPassword) return;
                          setSlipError(null);
                          const printWindow = window.open("", "_blank", "width=900,height=1000");
                          if (!printWindow) {
                            setSlipError("Pop-up blocked. Please allow pop-ups to print the slip.");
                            return;
                          }
                          setIsPrintingSlip(true);
                          try {
                            const res = await fetch("/api/pdf/parent-credentials-slip", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                admissionNumber: conversionSuccess.admissionNumber,
                                studentName: conversionSuccess.studentName,
                                className: conversionSuccess.className,
                                parentName: conversionSuccess.parentName,
                                parentEmail: conversionSuccess.parentEmail,
                                parentPhone: conversionSuccess.parentPhone,
                                temporaryPassword: conversionSuccess.temporaryPassword,
                                portalUrl: `${window.location.origin}/login/parent`,
                                format: "html",
                              }),
                            });
                            if (!res.ok) {
                              printWindow.close();
                              setSlipError("Failed to prepare printable slip.");
                              return;
                            }
                            const html = await res.text();
                            printWindow.document.open();
                            printWindow.document.write(html);
                            printWindow.document.close();
                            printWindow.focus();
                            setTimeout(() => {
                              printWindow.print();
                            }, 350);
                          } catch {
                            printWindow.close();
                            setSlipError("Failed to print Parent Portal slip.");
                          } finally {
                            setIsPrintingSlip(false);
                          }
                        }}
                        className="h-8 text-xs gap-1.5 bg-background cursor-pointer"
                      >
                        {isPrintingSlip ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Printer className="h-3.5 w-3.5" />
                        )}
                        <span>Print Slip</span>
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isDownloadingSlip || isPrintingSlip}
                        onClick={async () => {
                          if (!conversionSuccess?.temporaryPassword) return;
                          setSlipError(null);
                          setIsDownloadingSlip(true);
                          try {
                            const res = await fetch("/api/pdf/parent-credentials-slip", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                admissionNumber: conversionSuccess.admissionNumber,
                                studentName: conversionSuccess.studentName,
                                className: conversionSuccess.className,
                                parentName: conversionSuccess.parentName,
                                parentEmail: conversionSuccess.parentEmail,
                                parentPhone: conversionSuccess.parentPhone,
                                temporaryPassword: conversionSuccess.temporaryPassword,
                                portalUrl: `${window.location.origin}/login/parent`,
                                format: "pdf",
                              }),
                            });
                            if (!res.ok) {
                              setSlipError("Failed to generate PDF slip.");
                              return;
                            }
                            const blob = await res.blob();
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = `AlMuminun_Parent_Portal_Slip_${conversionSuccess.admissionNumber.replace(
                              /[\/\\]/g,
                              "_"
                            )}.pdf`;
                            document.body.appendChild(a);
                            a.click();
                            a.remove();
                            URL.revokeObjectURL(url);
                          } catch {
                            setSlipError("Failed to download PDF slip.");
                          } finally {
                            setIsDownloadingSlip(false);
                          }
                        }}
                        className="h-8 text-xs gap-1.5 bg-background cursor-pointer"
                      >
                        {isDownloadingSlip ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        <span>Download PDF Slip</span>
                      </Button>
                    </div>
                    {slipError && (
                      <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                        {slipError}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <Button
                    onClick={() => setSelectedApp(null)}
                    className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs"
                  >
                    Done
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConvert} className="space-y-4">
                {conversionError && (
                  <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-lg text-xs flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{conversionError}</span>
                  </div>
                )}

                <div className="bg-muted/40 p-3 rounded-lg text-xs space-y-1">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground">Candidate:</span>
                  <p className="font-bold text-foreground text-sm">{selectedApp.student_full_name}</p>
                  <p className="text-muted-foreground">
                    Applied For: {selectedApp.applying_for_section.toUpperCase()} — {selectedApp.applying_for_grade}
                  </p>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="font-semibold text-foreground block mb-1">
                      Assign to Active Class *
                    </label>
                    <select
                      value={targetClassId}
                      onChange={(e) => setTargetClassId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    >
                      {classes.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name} ({cls.academic_section.toUpperCase()})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold text-foreground block mb-1">
                        Enrollment Year *
                      </label>
                      <input
                        type="number"
                        value={enrollmentYear}
                        onChange={(e) => setEnrollmentYear(parseInt(e.target.value, 10))}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground font-mono"
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-foreground block mb-1">
                        Relationship
                      </label>
                      <select
                        value={relationship}
                        onChange={(e) => setRelationship(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground"
                      >
                        <option value="Parent/Guardian">Parent/Guardian</option>
                        <option value="Father">Father</option>
                        <option value="Mother">Mother</option>
                        <option value="Guardian">Guardian</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold text-foreground block mb-1">
                      Parent Portal Login Email *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="parent@example.com"
                      value={parentEmail}
                      onChange={(e) => setParentEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground"
                    />
                    <span className="text-[10px] text-muted-foreground mt-0.5 block">
                      The parent will use this email to log in and access report cards & attendance.
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedApp(null)}
                    disabled={isConverting}
                    className="text-xs"
                  >
                    Cancel
                  </Button>

                  <Button
                    type="submit"
                    disabled={isConverting}
                    className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs gap-1.5"
                  >
                    {isConverting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Enrolling &amp; Provisioning...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                        <span>Confirm & Enrol Student</span>
                      </>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Terminal Confirmation: Confirm & Enrol Student */}
      {selectedApp && (
        <ConfirmDialog
          open={isEnrolConfirmOpen}
          onOpenChange={setIsEnrolConfirmOpen}
          title={`Enrol ${selectedApp.student_full_name}?`}
          description="This creates a permanent, immutable admission number (ALM/YYYY/XXXX) and provisions a parent portal login account."
          details={[
            { label: "Candidate", value: selectedApp.student_full_name },
            { label: "Reference", value: selectedApp.reference_number },
            {
              label: "Target Class",
              value: classes.find((c) => c.id === targetClassId)?.name || selectedApp.applying_for_grade,
            },
            { label: "Enrollment Year", value: String(enrollmentYear) },
            { label: "Parent Email", value: parentEmail },
          ]}
          confirmLabel="Confirm & Enrol Student"
          onConfirm={handleConfirmEnrol}
        />
      )}

      {/* Terminal Confirmation: Reject Application */}
      <ConfirmDialog
        open={Boolean(rejectCandidate)}
        onOpenChange={(open) => {
          if (!open) setRejectCandidate(null);
        }}
        title={
          rejectCandidate
            ? `Reject ${rejectCandidate.student_full_name}'s application?`
            : "Reject application?"
        }
        description="This records a final rejection decision that the parent will immediately see on the public application status checker."
        details={
          rejectCandidate
            ? [
                { label: "Candidate", value: rejectCandidate.student_full_name },
                { label: "Reference", value: rejectCandidate.reference_number },
                { label: "Applying For", value: rejectCandidate.applying_for_grade },
                { label: "Parent / Guardian", value: rejectCandidate.parent_full_name },
              ]
            : undefined
        }
        confirmLabel="Reject Application"
        variant="destructive"
        onConfirm={handleConfirmReject}
      />
    </div>
  );
}
