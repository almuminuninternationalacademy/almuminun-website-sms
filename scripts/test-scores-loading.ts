import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildEnrolledStudentScores,
  resolveActiveAssignment,
  type RawEnrollmentRow,
  type RawScoreRow,
} from "../src/lib/teacher/scores-data";

function run() {
  console.log("Running scoresheet loading & optimization tests...\n");

  // 1. resolveActiveAssignment behavior
  const assignments = [
    { id: "assign-1", label: "SSS 1 • PHY" },
    { id: "assign-2", label: "Primary 5 • MTH" },
    { id: "assign-3", label: "Primary 5 • ENG" },
  ];

  assert.equal(resolveActiveAssignment([], "assign-1"), null, "Empty list returns null");
  assert.equal(
    resolveActiveAssignment(assignments, undefined)?.id,
    "assign-1",
    "Missing query param falls back to first assignment"
  );
  assert.equal(
    resolveActiveAssignment(assignments, "assign-2")?.id,
    "assign-2",
    "Matching query param selects exact assignment"
  );
  assert.equal(
    resolveActiveAssignment(assignments, "non-existent")?.id,
    "assign-1",
    "Unknown query param safely falls back to first assignment"
  );
  console.log("  [PASS] resolveActiveAssignment handles exact, missing, invalid, and empty cases");

  // 2. buildEnrolledStudentScores merging, null handling, array-shape students, and alphabetical sorting
  const enrollments: RawEnrollmentRow[] = [
    {
      student_id: "s-3",
      students: { id: "s-3", admission_number: "ALM/2026/0003", full_name: "Zainab Musa" },
    },
    {
      student_id: "s-1",
      students: { id: "s-1", admission_number: "ALM/2026/0001", full_name: "Amina Yusuf" },
    },
    {
      student_id: "s-null",
      students: null,
    },
    {
      student_id: "s-2",
      students: [{ id: "s-2", admission_number: "ALM/2026/0002", full_name: "Ibrahim Bello" }],
    },
  ];

  const scores: RawScoreRow[] = [
    { student_id: "s-1", ca1: 18, ca2: 19, exam: 52, total: 89, remark: "Excellent" },
    { student_id: "s-3", ca1: 15, ca2: null, exam: null, total: null, remark: null },
    // Extra score for a student in another class sharing the same section_subject_id should be ignored
    { student_id: "s-other-class", ca1: 20, ca2: 20, exam: 60, total: 100, remark: "Excellent" },
  ];

  const merged = buildEnrolledStudentScores(enrollments, scores);
  assert.equal(merged.length, 3, "Filters out null student relations and non-enrolled students");
  assert.deepEqual(
    merged.map((s) => s.full_name),
    ["Amina Yusuf", "Ibrahim Bello", "Zainab Musa"],
    "Sorts roster alphabetically by full_name"
  );
  assert.deepEqual(merged[0], {
    student_id: "s-1",
    admission_number: "ALM/2026/0001",
    full_name: "Amina Yusuf",
    ca1: 18,
    ca2: 19,
    exam: 52,
    total: 89,
    remark: "Excellent",
  });
  assert.deepEqual(merged[1], {
    student_id: "s-2",
    admission_number: "ALM/2026/0002",
    full_name: "Ibrahim Bello",
    ca1: null,
    ca2: null,
    exam: null,
    total: null,
    remark: null,
  });
  assert.equal(merged[2].ca1, 15);
  assert.equal(merged[2].ca2, null);
  console.log("  [PASS] buildEnrolledStudentScores merges, filters, and sorts roster correctly");

  // 3. Structural regression guard: scores/page.tsx must not reintroduce an N+1 loop over assignments
  const scoresPagePath = path.join(
    process.cwd(),
    "src",
    "app",
    "(portal)",
    "portal",
    "teacher",
    "scores",
    "page.tsx"
  );
  const scoresLoadingPath = path.join(
    process.cwd(),
    "src",
    "app",
    "(portal)",
    "portal",
    "teacher",
    "scores",
    "loading.tsx"
  );

  const pageSource = fs.readFileSync(scoresPagePath, "utf8");
  assert.ok(
    !pageSource.includes("for (const a of rawAssignments)"),
    "scores/page.tsx must not contain a sequential for-loop over rawAssignments"
  );
  assert.ok(
    pageSource.includes("resolveActiveAssignment("),
    "scores/page.tsx must resolve a single active assignment before fetching roster/scores"
  );
  assert.ok(
    pageSource.includes("Promise.all(["),
    "scores/page.tsx must parallelize independent queries with Promise.all"
  );
  assert.ok(
    fs.existsSync(scoresLoadingPath),
    "scores/loading.tsx must exist for immediate navigation feedback"
  );
  console.log("  [PASS] Structural regression checks pass (no N+1 loop, Promise.all + loading.tsx present)");

  console.log("\nAll scoresheet loading tests passed!");
}

run();
