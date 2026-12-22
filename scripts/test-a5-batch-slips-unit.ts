/**
 * Offline unit tests for A4 (2-up A5) batch parent login slips generator.
 * Zero database writes.
 * Run: npx tsx scripts/test-a5-batch-slips-unit.ts
 */
import assert from "node:assert/strict";
import {
  generateBatchParentSlipsA5Html,
  type BatchParentSlipA5Item,
} from "../src/lib/pdf/templates";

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

console.log("=== A4 (2-up A5) Batch Parent Login Slips Unit Tests ===");

function makeSlip(i: number, childrenCount = 1): BatchParentSlipA5Item {
  return {
    parentName: `Parent ${i}`,
    phone: `0803000${String(i).padStart(4, "0")}`,
    displayEmail: null,
    temporaryPassword: `Tmp${1000 + i}A`,
    children: Array.from({ length: childrenCount }, (_, c) => ({
      fullName: `Student ${i}-${c + 1} O'Brien`,
      admissionNumber: `ALM/2026/${String(i * 10 + c).padStart(4, "0")}`,
      className: "Primary 1",
      program: c % 2 === 0 ? "boarding" : "day",
    })),
  };
}

test("Paginates 1, 2, 3, and 150 slips into 1, 1, 2, and 75 A4 pages", () => {
  const countPages = (html: string) => (html.match(/<section class="a4-sheet">/g) ?? []).length;
  assert.equal(countPages(generateBatchParentSlipsA5Html([makeSlip(1)])), 1);
  assert.equal(countPages(generateBatchParentSlipsA5Html([makeSlip(1), makeSlip(2)])), 1);
  assert.equal(countPages(generateBatchParentSlipsA5Html([makeSlip(1), makeSlip(2), makeSlip(3)])), 2);
  const batch150 = Array.from({ length: 150 }, (_, i) => makeSlip(i + 1));
  assert.equal(countPages(generateBatchParentSlipsA5Html(batch150)), 75);
});

test("Uses exact A4 portrait (210mm x 297mm) with 2 A5 halves and dashed cut line", () => {
  const html = generateBatchParentSlipsA5Html([makeSlip(1), makeSlip(2)]);
  assert.ok(html.includes("size: A4 portrait;"));
  assert.ok(html.includes("width: 210mm;"));
  assert.ok(html.includes("height: 297mm;"));
  assert.ok(html.includes("height: 147mm;"));
  assert.ok(html.includes("Cut along this line"));
});

test("Groups multiple siblings on 1 slip and escapes HTML characters", () => {
  const html = generateBatchParentSlipsA5Html([makeSlip(1, 3)]);
  assert.ok(html.includes("Linked Students (3)"));
  assert.ok(html.includes("O&#39;Brien"));
  assert.equal(html.includes("O'Brien"), false);
  assert.ok(html.includes("Boarding"));
  assert.ok(html.includes("Day"));
  assert.ok(html.includes("a5-empty"));
});

console.log(`\nAll ${passed} A5 batch slips unit tests passed.`);
