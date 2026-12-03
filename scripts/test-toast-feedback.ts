import * as fs from "fs";
import * as path from "path";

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

console.log("=== Portal Toast Feedback & Kept Inline Cards Test Suite ===\n");

// 1. Toaster configuration (richColors, closeButton, 4s default, header-safe offset & mobile top-center)
console.log("[1] Portal Toaster configuration:");
const layoutSrc = read("src/app/(portal)/portal/layout.tsx");
const sonnerSrc = read("src/components/ui/sonner.tsx");

assert(
  layoutSrc.includes("<Toaster") &&
    layoutSrc.includes("richColors") &&
    layoutSrc.includes("closeButton") &&
    layoutSrc.includes("duration={4000}") &&
    layoutSrc.includes("offset={{ top: 72") &&
    layoutSrc.includes("mobileOffset={{ top: 72"),
  "PortalLayout mounts <Toaster /> with richColors, closeButton, 4s duration, and header-safe top offset"
);
assert(
  sonnerSrc.includes('"(max-width: 639px)"') &&
    sonnerSrc.includes('"top-center"') &&
    sonnerSrc.includes('"top-right"'),
  "Sonner wrapper switches to top-center on mobile (< 640px) and top-right on desktop"
);

// 2. Converted portal components: no inline outcome banners, uses toast.success & 8s toast.error
console.log("\n[2] Converted portal components (no inline outcome banners):");
const convertedComponents: Array<{ file: string; forbidden: string[] }> = [
  { file: "src/components/admin/teacher-manager.tsx", forbidden: ["errorMsg", "successMsg", "setErrorMsg", "setSuccessMsg"] },
  { file: "src/components/admin/class-manager.tsx", forbidden: ["errorMsg", "successMsg", "setErrorMsg", "setSuccessMsg"] },
  { file: "src/components/admin/session-manager.tsx", forbidden: ["errorMsg", "successMsg", "setErrorMsg", "setSuccessMsg"] },
  { file: "src/components/admin/subject-catalog-manager.tsx", forbidden: ["errorMsg", "successMsg", "setErrorMsg", "setSuccessMsg"] },
  { file: "src/components/admin/student-onboarding-manager.tsx", forbidden: ["errorMsg", "successMsg", "setErrorMsg", "setSuccessMsg"] },
  { file: "src/components/admin/class-roster-table.tsx", forbidden: ["setFeedback", "{feedback &&"] },
  { file: "src/components/admin/term-publishing-card.tsx", forbidden: ["setFeedback", "{feedback &&"] },
  { file: "src/components/admin/remarks-review-manager.tsx", forbidden: ["generalFeedback", "setFeedback", "studentFeedback"] },
  { file: "src/components/portal/settings-panel.tsx", forbidden: ["errorMessage", "successMessage", "setErrorMessage", "setSuccessMessage"] },
  { file: "src/components/teacher/attendance-manager.tsx", forbidden: ["saveMessage", "setSaveMessage"] },
  { file: "src/components/teacher/enrollment-grid-manager.tsx", forbidden: ["errorMessage", "setErrorMessage"] },
  { file: "src/components/teacher/remarks-manager.tsx", forbidden: ["setFeedback", "studentFeedback"] },
];

for (const { file, forbidden } of convertedComponents) {
  const src = read(file);
  const hasForbidden = forbidden.some((token) => src.includes(token));
  assert(
    !hasForbidden && src.includes("toast.success(") && src.includes("duration: 8000"),
    `${path.basename(file)} removed inline outcome banner state and uses toast.success + 8s toast.error`
  );
}

// TeacherManager specific UX: preserves selected teacher on assignment + specific toast copy
const teacherMgrSrc = read("src/components/admin/teacher-manager.tsx");
assert(
  teacherMgrSrc.includes("teacherId: data.teacherId") &&
    teacherMgrSrc.includes("formatBatchSuccessToast") &&
    teacherMgrSrc.includes("Reassigned ${reassignedCount}"),
  "TeacherManager keeps selected teacher after assignment and shows specific toast copy"
);

// 3. ScoreSheetManager: toasts for action outcomes + kept inline completeness-gate card
console.log("\n[3] ScoreSheetManager & deliberately kept inline cards:");
const scoreSheetSrc = read("src/components/teacher/score-sheet-manager.tsx");
assert(
  !scoreSheetSrc.includes("setFeedback") &&
    scoreSheetSrc.includes("toast.success(") &&
    scoreSheetSrc.includes("incompleteWarning") &&
    scoreSheetSrc.includes("Missing students:"),
  "ScoreSheetManager uses toasts for Save Draft/Submit outcomes and keeps the inline completeness-gate card"
);

// 4. Kept inline cards: credentials cards, ConfirmDialog error, page warnings, field validation
const appsSrc = read("src/components/admin/applications-manager.tsx");
assert(
  appsSrc.includes("conversionSuccess") && appsSrc.includes("temporaryPassword"),
  "ApplicationsManager keeps inline temporary password / credentials card"
);

const createParentSrc = read("src/components/admin/parents/create-parent-dialog.tsx");
const parentDetailSrc = read("src/components/admin/parents/parent-detail-manager.tsx");
assert(
  createParentSrc.includes("ParentCredentialsCard") &&
    parentDetailSrc.includes("ParentCredentialsCard"),
  "Parent provisioning & detail views keep inline ParentCredentialsCard"
);

const confirmDialogSrc = read("src/components/shared/confirm-dialog.tsx");
assert(
  confirmDialogSrc.includes("errorMessage") && confirmDialogSrc.includes("AlertCircle"),
  "ConfirmDialog keeps inline server error inside the dialog"
);

const classMgrSrc = read("src/components/admin/class-manager.tsx");
const sessionMgrSrc = read("src/components/admin/session-manager.tsx");
assert(
  classMgrSrc.includes("An active session must be set up") &&
    sessionMgrSrc.includes("No active session has been configured yet"),
  "Page-level 'no active session' warnings remain inline"
);

const settingsSrc = read("src/components/portal/settings-panel.tsx");
assert(
  settingsSrc.includes("errors.currentPassword") &&
    settingsSrc.includes("errors.newPassword") &&
    settingsSrc.includes("errors.confirmPassword") &&
    teacherMgrSrc.includes("teacherErrors.password"),
  "Field validation errors stay inline under their respective form inputs"
);

console.log(`\nResults: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  process.exit(1);
}
