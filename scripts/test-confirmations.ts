import * as fs from "fs";
import * as path from "path";
import {
  canSubmitConfirmDialog,
  getConfirmButtonClass,
} from "../src/components/shared/confirm-dialog";

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${message}`);
    failed++;
  }
}

function read(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

function walkTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsFiles(full));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      results.push(full);
    }
  }
  return results;
}

console.log("=== Terminal Action Confirmation Dialog Test Suite ===\n");

// 1. Pure gating logic: pending state & typed confirmation
assert(
  canSubmitConfirmDialog({ isPending: false, typedValue: "" }) === true,
  "Confirm is enabled when idle and no typed text is required"
);
assert(
  canSubmitConfirmDialog({ isPending: true, typedValue: "" }) === false,
  "Confirm is disabled while request is pending (prevents double submits)"
);
assert(
  canSubmitConfirmDialog({
    isPending: false,
    requireTypedText: "ALM/2026/0042",
    typedValue: "",
  }) === false,
  "Typed confirmation blocks empty input"
);
assert(
  canSubmitConfirmDialog({
    isPending: false,
    requireTypedText: "ALM/2026/0042",
    typedValue: "ALM/2026/004",
  }) === false,
  "Typed confirmation blocks partial mismatch"
);
assert(
  canSubmitConfirmDialog({
    isPending: false,
    requireTypedText: "ALM/2026/0042",
    typedValue: "ALM/2026/0042",
  }) === true,
  "Typed confirmation enables confirm on exact admission number match"
);
assert(
  canSubmitConfirmDialog({
    isPending: true,
    requireTypedText: "ALM/2026/0042",
    typedValue: "ALM/2026/0042",
  }) === false,
  "Typed confirmation still disables confirm while pending"
);

// 2. Design system colours
assert(
  getConfirmButtonClass("default").includes("#1E3A8A"),
  "Default confirm button uses Brand Royal Blue (#1E3A8A)"
);
assert(
  getConfirmButtonClass("destructive").includes("#DC2626"),
  "Destructive confirm button uses Report Red (#DC2626)"
);

// 3. ConfirmDialog component contract
const dialogSrc = read("src/components/shared/confirm-dialog.tsx");
assert(
  dialogSrc.includes("@base-ui/react/alert-dialog"),
  "ConfirmDialog uses Base UI AlertDialog primitive"
);
assert(
  dialogSrc.includes("initialFocus={cancelButtonRef}"),
  "ConfirmDialog starts focus on Cancel button"
);
assert(
  dialogSrc.includes("if (isPending) return;"),
  "ConfirmDialog ignores Esc / outside-click close while request is pending"
);
assert(
  dialogSrc.includes("outcome.error") &&
    dialogSrc.includes("setErrorMessage(outcome.error)") &&
    dialogSrc.includes('role="alert"'),
  "ConfirmDialog keeps dialog open and renders server error inline on failure"
);
assert(
  dialogSrc.includes("Loader2") && dialogSrc.includes("disabled={isPending}"),
  "ConfirmDialog shows Loader2 spinner and disables Cancel while pending"
);

// 4. Zero window.confirm / confirm() left anywhere in src/
const allSrcFiles = walkTsFiles(path.join(process.cwd(), "src"));
const filesWithBrowserConfirm = allSrcFiles.filter((file) => {
  const text = fs.readFileSync(file, "utf8");
  return /\b(?:window\.)?confirm\s*\(/.test(text);
});
assert(
  filesWithBrowserConfirm.length === 0,
  `No window.confirm / confirm() calls remain in src/ (found: ${filesWithBrowserConfirm.length})`
);

// 5. All 7 terminal actions wire ConfirmDialog with specific contextual copy
const scoreSheetSrc = read("src/components/teacher/score-sheet-manager.tsx");
assert(
  scoreSheetSrc.includes("<ConfirmDialog") &&
    scoreSheetSrc.includes("Scores will be locked and can only be edited if the Section Head reopens this subject.") &&
    scoreSheetSrc.includes("activeAssignment.subject_name") &&
    scoreSheetSrc.includes("activeAssignment.subject_code") &&
    scoreSheetSrc.includes("activeAssignment.class_name") &&
    scoreSheetSrc.includes("activeAssignment.students.length"),
  "Submit Scores opens ConfirmDialog with exact subject, code, class, and student count copy"
);
assert(
  scoreSheetSrc.includes("Cannot submit scores. All enrolled students must have complete scores") &&
    scoreSheetSrc.indexOf("missing.length > 0") < scoreSheetSrc.indexOf("setIsSubmitConfirmOpen(true)"),
  "Submit Scores runs completeness check BEFORE opening ConfirmDialog"
);

const publishingSrc = read("src/components/admin/term-publishing-card.tsx");
assert(
  publishingSrc.includes("<ConfirmDialog") &&
    publishingSrc.includes("visible to parents immediately") &&
    publishingSrc.includes("Resumption Date"),
  "Publish Term Results opens ConfirmDialog showing class, term, and resumption date"
);

const appsSrc = read("src/components/admin/applications-manager.tsx");
assert(
  appsSrc.includes("Confirm & Enrol Student") &&
    appsSrc.includes("permanent, immutable admission number") &&
    appsSrc.includes("Reject Application") &&
    appsSrc.includes("public application status checker"),
  "ApplicationsManager confirms both Approve/Enrol and Reject Application with specific copy"
);

const onboardingSrc = read("src/components/admin/student-onboarding-manager.tsx");
assert(
  onboardingSrc.includes("bulkClassBreakdown") &&
    onboardingSrc.includes("ConfirmDialog") &&
    onboardingSrc.includes("requireTypedText={deleteCandidate?.admission_number}"),
  "StudentOnboardingManager confirms Bulk CSV Import (with per-class breakdown) and Delete Student (with typed admission number)"
);

const rosterSrc = read("src/components/admin/class-roster-table.tsx");
assert(
  rosterSrc.includes("<ConfirmDialog") &&
    rosterSrc.includes("requireTypedText={deleteCandidate?.admission_number}") &&
    rosterSrc.includes('variant="destructive"'),
  "ClassRosterTable confirms Delete Student with destructive variant and typed admission number"
);

const sessionSrc = read("src/components/admin/session-manager.tsx");
assert(
  sessionSrc.includes("<ConfirmDialog") &&
    sessionSrc.includes("moves the entire school"),
  "SessionManager confirms switching active session/term with school-wide impact copy"
);

// 6. Non-terminal actions do NOT open ConfirmDialog
const attendanceSrc = read("src/components/teacher/attendance-manager.tsx");
assert(
  !attendanceSrc.includes("ConfirmDialog") && attendanceSrc.includes("toast.success"),
  "Attendance toggles / Mark All Present / Save Attendance do NOT open a confirm dialog and show toast feedback"
);

const remarksSrc = read("src/components/teacher/remarks-manager.tsx");
assert(
  !remarksSrc.includes("ConfirmDialog") && remarksSrc.includes("toast.success"),
  "Form Master Remarks save does NOT open a confirm dialog and shows toast feedback"
);

const enrollmentSrc = read("src/components/teacher/enrollment-grid-manager.tsx");
assert(
  !enrollmentSrc.includes("ConfirmDialog") && enrollmentSrc.includes("toast.success"),
  "Subject enrollment drop/re-enroll does NOT open a confirm dialog and shows toast feedback"
);

assert(
  scoreSheetSrc.includes("handleSaveDraft") &&
    !scoreSheetSrc
      .slice(scoreSheetSrc.indexOf("const handleSaveDraft"), scoreSheetSrc.indexOf("const handleRequestSubmitScores"))
      .includes("setIsSubmitConfirmOpen"),
  "Save Draft runs immediately without opening ConfirmDialog"
);

// 7. Sidebar & Toaster checks
const sidebarSrc = read("src/components/portal/portal-sidebar.tsx");
assert(!sidebarSrc.includes("v0.2-shell"), "Leftover 'v0.2-shell' badge removed from PortalSidebar");
assert(
  sidebarSrc.includes('href="/portal/profile"') &&
    sidebarSrc.includes("My Profile") &&
    sidebarSrc.includes('href="/portal/settings"'),
  "PortalSidebar Account section includes both My Profile and Settings for all roles"
);

const layoutSrc = read("src/app/(portal)/portal/layout.tsx");
assert(layoutSrc.includes("<Toaster"), "Sonner <Toaster /> is mounted in PortalLayout");

console.log(`\nResults: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  process.exit(1);
}
