/**
 * Exports individual single-page A4 Parent Portal Login Slip PDFs (1 parent per
 * PDF file, named after each parent) from `confidential_parent_slips/parent_credentials_2026-12-22.csv`.
 *
 * SAFETY:
 *   - ZERO database writes. Only a single optional read-only SELECT for program/class enrichment.
 *   - Uses a single headless Chrome instance so all 100 PDFs render in seconds.
 *   - Outputs into `confidential_parent_slips/individual_a4_slips/` (gitignored).
 *
 * Run: npx tsx scripts/export-individual-parent-slips.ts
 */
import fs from "fs";
import path from "path";
import puppeteer from "puppeteer-core";
import { createClient } from "@supabase/supabase-js";
import {
  generateSingleParentSlipA4Html,
  type BatchParentSlipA5Child,
} from "../src/lib/pdf/templates";
import { getBrowserExecutablePath } from "../src/lib/pdf/render";

const CSV_PATH = path.join(
  process.cwd(),
  "confidential_parent_slips",
  "parent_credentials_2026-12-22.csv"
);
const OUT_DIR = path.join(
  process.cwd(),
  "confidential_parent_slips",
  "individual_a4_slips"
);
const ENV_PATH = path.join(process.cwd(), ".env.local");

function loadEnv(): Record<string, string> {
  if (!fs.existsSync(ENV_PATH)) return {};
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(ENV_PATH, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^['"]|['"]$/g, "");
  }
  return out;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function sanitizeParentFilenameBase(parentName: string): string {
  return parentName
    .trim()
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "") || "Parent";
}

function buildUniquePdfFilenames(
  rows: Array<{ parentName: string; phone: string }>
): string[] {
  const baseCounts = new Map<string, number>();
  const bases = rows.map((r) => sanitizeParentFilenameBase(r.parentName));
  for (const b of bases) {
    baseCounts.set(b.toLowerCase(), (baseCounts.get(b.toLowerCase()) ?? 0) + 1);
  }
  return rows.map((r, i) => {
    const base = bases[i];
    if ((baseCounts.get(base.toLowerCase()) ?? 0) > 1) {
      const safePhone = r.phone.replace(/\D/g, "") || String(i + 1);
      return `${base}_${safePhone}.pdf`;
    }
    return `${base}.pdf`;
  });
}

async function main() {
  if (!fs.existsSync(CSV_PATH)) {
    throw new Error(`Credentials CSV not found: ${CSV_PATH}`);
  }

  const raw = fs.readFileSync(CSV_PATH, "utf8").replace(/^\uFEFF/, "");
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  const records = lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = (cells[i] ?? "").trim();
    });
    return obj;
  });

  // Read-only enrichment from public.students for exact class & program (Boarding/Day)
  const studentByAdm = new Map<
    string,
    { fullName: string; className: string; program: string | null }
  >();
  const env = loadEnv();
  if (env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    const sb = createClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );
    const { data: students, error } = await sb
      .from("students")
      .select("admission_number, full_name, program, classes(name)");
    if (!error && students) {
      for (const s of students) {
        const cls = Array.isArray(s.classes) ? s.classes[0] : s.classes;
        studentByAdm.set(s.admission_number.toUpperCase(), {
          fullName: s.full_name,
          className: cls?.name ?? "Unassigned",
          program: (s as { program?: string | null }).program ?? null,
        });
      }
      console.log(`Enriched metadata from ${students.length} students (read-only SELECT).`);
    }
  }

  const filenames = buildUniquePdfFilenames(
    records.map((r) => ({
      parentName: r["Parent Name"] || "Parent",
      phone: r["Login Phone"] || "",
    }))
  );

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const executablePath = await getBrowserExecutablePath();
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
  });

  try {
    const page = await browser.newPage();
    let count = 0;

    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const admList = (r["Admission Numbers"] ?? "")
        .split(";")
        .map((a) => a.trim())
        .filter(Boolean);
      const fallbackNames = (r["Children"] ?? "")
        .split(";")
        .map((c) => c.trim())
        .filter(Boolean);

      const children: BatchParentSlipA5Child[] = admList.map((adm, idx) => {
        const meta = studentByAdm.get(adm.toUpperCase());
        if (meta) {
          return {
            fullName: meta.fullName,
            admissionNumber: adm,
            className: meta.className,
            program: meta.program,
          };
        }
        return {
          fullName: fallbackNames[idx] ?? adm,
          admissionNumber: adm,
          className: "—",
          program: null,
        };
      });

      const html = generateSingleParentSlipA4Html(
        {
          parentName: r["Parent Name"] || "Parent",
          phone: r["Login Phone"] || "",
          displayEmail: null,
          temporaryPassword: r["Temporary Password"] || "",
          children,
        },
        {
          portalUrl: "https://al-muminun.sch.ng/login/parent",
        }
      );

      await page.setContent(html, { waitUntil: "domcontentloaded" });
      const pdfBytes = await page.pdf({
        format: "A4",
        printBackground: true,
        margin: { top: "0mm", bottom: "0mm", left: "0mm", right: "0mm" },
      });

      const outFile = path.join(OUT_DIR, filenames[i]);
      fs.writeFileSync(outFile, pdfBytes);
      count += 1;
    }

    await page.close();
    console.log(`\nExported ${count} individual A4 PDFs to:\n  ${OUT_DIR}`);
    console.log(`Sample filenames: ${filenames.slice(0, 5).join(", ")}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
