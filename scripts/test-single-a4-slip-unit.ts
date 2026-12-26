/**
 * Offline unit tests for the 1-parent-per-A4 Parent Portal Login Slip template.
 * Zero database writes.
 * Run: npx tsx scripts/test-single-a4-slip-unit.ts
 */
import assert from "node:assert/strict";
import { generateSingleParentSlipA4Html } from "../src/lib/pdf/templates";

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

console.log("=== Single-Parent A4 Slip Unit Tests ===");

test("Renders full A4 portrait without cut line and includes bilingual safekeeping warning", () => {
  const html = generateSingleParentSlipA4Html({
    parentName: "Parent of Ahmad Abdullahi",
    phone: "08032817223",
    displayEmail: null,
    temporaryPassword: "TmpPass99",
    children: [
      {
        fullName: "Ahmad Abdullahi",
        admissionNumber: "ALM/2026/0086",
        className: "الحلقة الأولى (Circle 1)",
        program: "boarding",
      },
      {
        fullName: "Zainab O'Brien",
        admissionNumber: "ALM/2026/0087",
        className: "Primary 2",
        program: "day",
      },
    ],
  });

  assert.ok(html.includes("size: A4 portrait;"));
  assert.equal(html.includes("Cut along this line"), false);
  assert.ok(html.includes("Keep Your New Password Safe"));
  assert.ok(html.includes("احتفظ بكلمة المرور الجديدة في مكان آمن"));
  assert.ok(html.includes("Linked Students (2)"));
  assert.ok(html.includes("O&#39;Brien"));
  assert.equal(html.includes("O'Brien"), false);
  assert.ok(html.includes("Boarding"));
  assert.ok(html.includes("Day"));
  assert.ok(html.includes("TmpPass99"));
});

console.log(`\nAll ${passed} single-parent A4 slip unit tests passed.`);
