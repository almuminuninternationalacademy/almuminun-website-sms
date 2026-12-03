export interface ParsedBulkParentRow {
  rowNumber: number;
  parentFullName: string;
  phone: string;
  email: string;
  relationship: string;
  admissionNumbers: string[];
}

/**
 * Parses CSV text with columns:
 * parent_full_name, phone, email (optional), relationship, admission_numbers (semicolon-separated)
 */
export function parseBulkParentCsv(csvText: string): ParsedBulkParentRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return [];

  const firstLower = lines[0].toLowerCase();
  const hasHeader =
    firstLower.includes("parent_full_name") ||
    firstLower.includes("admission_numbers") ||
    firstLower.includes("phone");

  const startIdx = hasHeader ? 1 : 0;
  const rows: ParsedBulkParentRow[] = [];

  for (let i = startIdx; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i]);
    const parentFullName = (cols[0] ?? "").trim();
    const phone = (cols[1] ?? "").trim();
    const email = (cols[2] ?? "").trim();
    const relationship = (cols[3] ?? "").trim() || "parent";
    const rawAdmissions = (cols[4] ?? "").trim();
    const admissionNumbers = rawAdmissions
      .split(";")
      .map((s) => s.trim().toUpperCase())
      .filter((s) => s.length > 0);

    rows.push({
      rowNumber: i + 1,
      parentFullName,
      phone,
      email,
      relationship,
      admissionNumbers,
    });
  }

  return rows;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}
