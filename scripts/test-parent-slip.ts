import { generateParentPortalSlipHtml } from "../src/lib/pdf/templates";
import { renderHtmlToPdf } from "../src/lib/pdf/render";

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${label}`);
    failed++;
  }
}

async function main() {
  console.log("==================================================");
  console.log("   PARENT PORTAL CREDENTIALS SLIP TEST SUITE      ");
  console.log("==================================================");

  const html = generateParentPortalSlipHtml({
    admissionNumber: "ALM/2026/0059",
    studentName: "Blessing Gabriel",
    className: "JSS 1",
    parentName: "Mr. Gabriel",
    parentEmail: "gabriel@gmail.com",
    parentPhone: "08031234567",
    temporaryPassword: "TyAM3fhFfBze",
    portalUrl: "https://almuminun.edu.ng/login/parent",
  });

  assert(html.includes("Dear Mr. Gabriel,"), "Addresses slip directly to the parent");
  assert(html.includes("Blessing Gabriel"), "Includes student name");
  assert(html.includes("ALM/2026/0059"), "Includes admission number");
  assert(html.includes("JSS 1"), "Includes assigned class name");
  assert(html.includes("gabriel@gmail.com"), "Includes parent email");
  assert(html.includes("08031234567"), "Includes parent phone number");
  assert(html.includes("TyAM3fhFfBze"), "Includes temporary password");
  assert(
    html.includes("At least <strong>8 characters</strong>") &&
      html.includes("1 uppercase (CAPITAL) letter") &&
      html.includes("1 number (digit)"),
    "Includes explicit password requirements (8 chars, capital letter, number)"
  );
  assert(
    html.includes("@media print"),
    "Includes print stylesheet for clean A4 printing"
  );

  const escaped = generateParentPortalSlipHtml({
    admissionNumber: "ALM/2026/0060",
    studentName: "<script>alert(1)</script>",
    className: "Primary 1",
    parentName: "A & B",
    parentEmail: "test@example.com",
    temporaryPassword: "Abc<123>Def",
    portalUrl: "https://almuminun.edu.ng/login/parent",
  });
  assert(
    !escaped.includes("<script>alert(1)</script>") &&
      escaped.includes("&lt;script&gt;alert(1)&lt;/script&gt;"),
    "Escapes HTML special characters safely"
  );

  const pdfBuffer = await renderHtmlToPdf(html, {
    format: "A4",
    margin: { top: "10mm", bottom: "10mm", left: "10mm", right: "10mm" },
  });
  assert(
    pdfBuffer.subarray(0, 4).toString("utf8") === "%PDF" && pdfBuffer.length > 5000,
    `Renders valid %PDF buffer (${pdfBuffer.length} bytes)`
  );

  console.log("\n==================================================");
  console.log(`TEST SUMMARY: ${passed} passed, ${failed} failed`);
  console.log("==================================================");
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Unhandled error:", err);
  process.exit(1);
});
