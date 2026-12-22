"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { parseBulkParentCsv, type ParsedBulkParentRow } from "@/lib/parents/bulk-csv";
import {
  commitBulkParentImportAction,
  previewBulkParentImportAction,
  type BulkCommitCredentialItem,
  type BulkPreviewSummary,
} from "@/lib/parents/bulk-import";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Printer,
  ShieldAlert,
  Upload,
  X,
} from "lucide-react";

interface BulkParentImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeCsvCell(val: string): string {
  if (/[",\n\r]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function buildBulkSlipsSheetHtml(credentials: BulkCommitCredentialItem[], loginUrl: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const renderSlip = (c: BulkCommitCredentialItem) => {
    const rows = c.children
      .slice(0, 6)
      .map(
        (ch) => `<tr>
          <td class="c-name">${escapeHtml(ch.fullName)}</td>
          <td class="c-adm">${escapeHtml(ch.admissionNumber)}</td>
          <td class="c-cls">${escapeHtml(ch.className)}</td>
        </tr>`
      )
      .join("");
    return `<div class="a5-slip">
      <div class="slip-inner">
        <div class="hdr">
          <img src="${escapeHtml(origin)}/brand-logo.png" alt="Crest" />
          <div class="hdr-text">
            <div class="title">AL-MU'MINUN INTERNATIONAL ACADEMY</div>
            <div class="sub">Parent Portal Login Slip &bull; Confidential</div>
          </div>
          <div class="hdr-badge">PARENT<br/>COPY</div>
        </div>
        <div class="grid-top">
          <div class="meta-box">
            <div class="lbl">Parent / Guardian</div>
            <div class="val">${escapeHtml(c.parentName)}</div>
            <div class="meta-row"><strong>Login Phone:</strong> <span class="mono phone">${escapeHtml(c.phone)}</span></div>
            <div class="meta-row"><strong>Email:</strong> ${escapeHtml(c.displayEmail ?? "Use phone number above")}</div>
          </div>
          <div class="pass-box">
            <div class="lbl-blue">Temporary Password</div>
            <div class="mono pass">${escapeHtml(c.temporaryPassword)}</div>
            <div class="hint">Set your own password on first login.</div>
          </div>
        </div>
        <div class="children-wrap">
          <div class="lbl-blue">Linked Student${c.children.length > 1 ? "s" : ""} (${c.children.length})</div>
          <table>
            <thead><tr><th>Student Name</th><th>Admission No</th><th>Class</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="note">1. Visit <span class="mono">${escapeHtml(loginUrl)}</span> &bull; 2. Sign in with your phone number &amp; temporary password &bull; 3. Create your own password to access your dashboard.</div>
        <div class="ftr"><span>CONFIDENTIAL: Destroy after changing your password.</span><span>Helpdesk: 08102301860</span></div>
      </div>
    </div>`;
  };

  const pages: string[] = [];
  for (let i = 0; i < credentials.length; i += 2) {
    const first = credentials[i];
    const second = credentials[i + 1];
    pages.push(`<section class="a4-sheet">
      ${renderSlip(first)}
      <div class="cut-line"><span>&#9986; Cut along this line (A4 &rarr; 2 &times; A5)</span></div>
      ${second ? renderSlip(second) : `<div class="a5-slip a5-empty"></div>`}
    </section>`);
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Al-Mu'minun Parent Portal Login Slips (${credentials.length})</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 210mm; background: #fff; color: #0f172a; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .a4-sheet { width: 210mm; height: 297mm; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; break-after: page; overflow: hidden; }
    .a4-sheet:last-child { page-break-after: auto; break-after: auto; }
    .a5-slip { width: 210mm; height: 147mm; padding: 8mm 10mm; display: flex; overflow: hidden; }
    .a5-empty { visibility: hidden; }
    .slip-inner { width: 100%; height: 100%; border: 1.5px solid #1e3a8a; border-radius: 6px; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; }
    .cut-line { height: 3mm; display: flex; align-items: center; justify-content: center; position: relative; }
    .cut-line::before { content: ""; position: absolute; left: 8mm; right: 8mm; top: 50%; border-top: 1px dashed #64748b; }
    .cut-line span { position: relative; background: #fff; padding: 0 6px; font-size: 7.5px; color: #64748b; }
    .hdr { background: #1e3a8a; color: #fff; padding: 7px 12px; display: flex; align-items: center; gap: 10px; }
    .hdr img { width: 32px; height: 32px; background: #fff; border-radius: 5px; padding: 2px; object-fit: contain; }
    .hdr-text { flex: 1; }
    .title { font-size: 13px; font-weight: 800; }
    .sub { font-size: 8.5px; color: #dbeafe; }
    .hdr-badge { font-size: 7.5px; font-weight: 800; text-align: center; background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.35); border-radius: 4px; padding: 3px 6px; }
    .grid-top { display: grid; grid-template-columns: 1.15fr 1fr; gap: 8px; padding: 8px 12px 0; }
    .meta-box { border: 1px solid #cbd5e1; border-radius: 5px; padding: 7px 9px; background: #f8fafc; font-size: 9.5px; }
    .lbl { font-size: 7.5px; font-weight: 700; text-transform: uppercase; color: #475569; }
    .lbl-blue { font-size: 7.5px; font-weight: 800; text-transform: uppercase; color: #1e3a8a; margin-bottom: 2px; }
    .val { font-size: 11.5px; font-weight: 800; margin: 1px 0 4px; }
    .meta-row { line-height: 1.35; }
    .phone { font-size: 11px; color: #1e3a8a; }
    .pass-box { border: 1.5px solid #1e3a8a; border-radius: 5px; padding: 7px 9px; background: #eff6ff; text-align: center; display: flex; flex-direction: column; justify-content: center; }
    .pass { font-size: 18px; color: #0f172a; background: #fff; border: 1px dashed #1e3a8a; border-radius: 4px; padding: 4px 6px; margin: 4px 0 3px; letter-spacing: 1px; }
    .hint { font-size: 7.5px; color: #334155; }
    .children-wrap { padding: 6px 12px 0; flex: 1; min-height: 0; }
    table { width: 100%; border-collapse: collapse; font-size: 9px; }
    th { text-align: left; font-size: 7.5px; text-transform: uppercase; color: #475569; border-bottom: 1px solid #cbd5e1; padding: 2px 4px; background: #f1f5f9; }
    td { padding: 3px 4px; border-bottom: 1px solid #e2e8f0; }
    .c-name { font-weight: 700; }
    .c-adm { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: #1e3a8a; font-weight: 700; white-space: nowrap; }
    .c-cls { white-space: nowrap; color: #334155; }
    .note { margin: 6px 12px 0; padding: 5px 8px; font-size: 8.2px; color: #713f12; background: #fefce8; border: 1px solid #fde68a; border-radius: 4px; }
    .ftr { padding: 5px 12px; border-top: 1px solid #e2e8f0; background: #f8fafc; font-size: 7.5px; color: #475569; display: flex; justify-content: space-between; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 700; }
  </style>
</head>
<body>
  ${pages.join("\n")}
  <script>window.onload = function () { window.print(); };</script>
</body>
</html>`;
}

export function BulkParentImportDialog({ open, onOpenChange }: BulkParentImportDialogProps) {
  const router = useRouter();
  const [csvText, setCsvText] = React.useState("");
  const [parsedRows, setParsedRows] = React.useState<ParsedBulkParentRow[]>([]);
  const [preview, setPreview] = React.useState<BulkPreviewSummary | null>(null);
  const [isPreviewing, setIsPreviewing] = React.useState(false);
  const [previewError, setPreviewError] = React.useState<string | null>(null);
  const [isCommitConfirmOpen, setIsCommitConfirmOpen] = React.useState(false);
  const [commitResult, setCommitResult] = React.useState<{
    createdCount: number;
    linkedExistingCount: number;
    totalLinksCreated: number;
    skippedCount: number;
    credentials: BulkCommitCredentialItem[];
  } | null>(null);

  if (!open) return null;

  const handleClose = () => {
    setCsvText("");
    setParsedRows([]);
    setPreview(null);
    setPreviewError(null);
    setCommitResult(null);
    onOpenChange(false);
  };

  const handleTextChange = (text: string) => {
    setCsvText(text);
    setPreview(null);
    setPreviewError(null);
    setParsedRows(parseBulkParentCsv(text));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      handleTextChange(String(ev.target?.result ?? ""));
    };
    reader.readAsText(file);
  };

  const downloadTemplate = () => {
    const sample =
      "parent_full_name,phone,email,relationship,admission_numbers\n" +
      "Aisha Bello,08031234567,aisha.bello@example.com,mother,ALM/2026/0001;ALM/2026/0002\n" +
      "Musa Ibrahim,08098765432,,father,ALM/2026/0001\n";
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "al_muminun_parent_import_template.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePreview = async () => {
    if (parsedRows.length === 0) {
      setPreviewError("Paste or upload at least one CSV row first.");
      return;
    }
    setIsPreviewing(true);
    setPreviewError(null);
    const res = await previewBulkParentImportAction(parsedRows);
    setIsPreviewing(false);

    if (!res.success || !res.data) {
      setPreviewError(res.error || "Failed to preview CSV.");
      toast.error(res.error || "Failed to preview CSV.");
      return;
    }
    setPreview(res.data);
  };

  const handleConfirmCommit = async () => {
    // Chunk requests to avoid serverless timeouts on large imports (25 rows per server action call)
    const BATCH_SIZE = 25;
    let totalCreated = 0;
    let totalLinkedExisting = 0;
    let totalLinks = 0;
    let totalSkipped = 0;
    const allCredentials: BulkCommitCredentialItem[] = [];

    for (let i = 0; i < parsedRows.length; i += BATCH_SIZE) {
      const batch = parsedRows.slice(i, i + BATCH_SIZE);
      const res = await commitBulkParentImportAction(batch);
      if (!res.success || !res.data) {
        return { error: res.error || "Bulk import failed mid-batch." };
      }
      totalCreated += res.data.createdCount;
      totalLinkedExisting += res.data.linkedExistingCount;
      totalLinks += res.data.totalLinksCreated;
      totalSkipped += res.data.skippedCount;
      allCredentials.push(...res.data.credentials);
    }

    setCommitResult({
      createdCount: totalCreated,
      linkedExistingCount: totalLinkedExisting,
      totalLinksCreated: totalLinks,
      skippedCount: totalSkipped,
      credentials: allCredentials,
    });
    toast.success(
      `Imported ${totalCreated} new parent accounts and ${totalLinks} child links.`
    );
    router.refresh();
  };

  const handleDownloadCredentialsCsv = () => {
    if (!commitResult) return;
    const header = "parent_full_name,phone,email,temporary_password,children\n";
    const body = commitResult.credentials
      .map((c) => {
        const childrenStr = c.children
          .map((ch) => `${ch.fullName} (${ch.className} - ${ch.admissionNumber})`)
          .join("; ");
        return [
          escapeCsvCell(c.parentName),
          escapeCsvCell(c.phone),
          escapeCsvCell(c.displayEmail ?? "No email (phone login)"),
          escapeCsvCell(c.temporaryPassword),
          escapeCsvCell(childrenStr),
        ].join(",");
      })
      .join("\n");

    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `almuminun_new_parent_credentials_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintSlipsSheet = () => {
    if (!commitResult || commitResult.credentials.length === 0) return;
    const loginUrl = `${window.location.origin}/login/parent`;
    const html = buildBulkSlipsSheetHtml(commitResult.credentials, loginUrl);
    const win = window.open("", "_blank", "width=840,height=720");
    if (!win) {
      toast.error("Pop-up blocked. Please allow pop-ups to print login slips.");
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-card border border-border text-card-foreground rounded-2xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl space-y-5 my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-[#1E3A8A]" />
            <h3 className="font-bold text-base">Bulk Import Parents (CSV)</h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-muted-foreground hover:text-foreground p-1 rounded-md cursor-pointer"
            aria-label="Close bulk import dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {commitResult ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs space-y-1">
              <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>Bulk Parent Import Complete</span>
              </div>
              <p className="text-emerald-900/90 dark:text-emerald-200">
                Created <strong>{commitResult.createdCount}</strong> new parent accounts, linked{" "}
                <strong>{commitResult.linkedExistingCount}</strong> existing parents, applied{" "}
                <strong>{commitResult.totalLinksCreated}</strong> child links, and skipped{" "}
                <strong>{commitResult.skippedCount}</strong> error rows.
              </p>
            </div>

            {commitResult.credentials.length > 0 ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/20 p-4 space-y-3">
                <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                  <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      One-Time Credentials Export ({commitResult.credentials.length} new parents)
                    </p>
                    <p className="mt-0.5">
                      This file contains plain-text temporary passwords and <strong>cannot be retrieved after closing this dialog</strong>. Handle securely and destroy printed copies after distribution.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleDownloadCredentialsCsv}
                    className="h-9 text-xs font-semibold bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white gap-1.5 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Credentials CSV</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handlePrintSlipsSheet}
                    className="h-9 text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print A4 Login Slips Sheet</span>
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No new parent accounts were created (all valid rows matched existing parents and were linked).
              </p>
            )}

            <div className="flex justify-end pt-2 border-t border-border">
              <Button type="button" size="sm" onClick={handleClose} className="h-9 text-xs font-semibold cursor-pointer">
                Done
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <p className="text-muted-foreground">
                Columns:{" "}
                <code className="font-mono text-foreground">
                  parent_full_name, phone, email, relationship, admission_numbers
                </code>{" "}
                (semicolon-separated admission numbers)
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadTemplate}
                className="h-7 text-[11px] font-semibold gap-1 cursor-pointer"
              >
                <Download className="h-3 w-3" />
                <span>Sample CSV</span>
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-input bg-background text-xs font-semibold cursor-pointer hover:bg-accent">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload CSV File</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <span className="text-xs text-muted-foreground">
                {parsedRows.length} {parsedRows.length === 1 ? "row" : "rows"} detected
              </span>
            </div>

            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => handleTextChange(e.target.value)}
              placeholder="parent_full_name,phone,email,relationship,admission_numbers&#10;Aisha Bello,08031234567,,mother,ALM/2026/0001;ALM/2026/0002"
              className="w-full rounded-lg border border-input bg-background p-3 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />

            {previewError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{previewError}</span>
              </div>
            )}

            {preview && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-2.5">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                      New Parents
                    </span>
                    <span className="text-base font-extrabold text-[#1E3A8A]">
                      {preview.newParentsCount}
                    </span>
                  </div>
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2.5">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                      Existing Parents
                    </span>
                    <span className="text-base font-extrabold text-emerald-700">
                      {preview.existingParentsCount}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border p-2.5">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                      Total Child Links
                    </span>
                    <span className="text-base font-extrabold text-foreground">
                      {preview.totalLinksCount}
                    </span>
                  </div>
                  <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-2.5">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                      Errors (Skipped)
                    </span>
                    <span className="text-base font-extrabold text-[#DC2626]">
                      {preview.skippedErrorCount}
                    </span>
                  </div>
                </div>

                <div className="max-h-56 overflow-y-auto rounded-lg border border-border/70">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/50 text-[10px] uppercase text-muted-foreground sticky top-0">
                      <tr>
                        <th className="px-2.5 py-2 text-left">Row</th>
                        <th className="px-2.5 py-2 text-left">Parent</th>
                        <th className="px-2.5 py-2 text-left">Phone</th>
                        <th className="px-2.5 py-2 text-left">Children</th>
                        <th className="px-2.5 py-2 text-left">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {preview.rows.map((r) => (
                        <tr key={r.rowNumber}>
                          <td className="px-2.5 py-2 font-mono text-muted-foreground">
                            #{r.rowNumber}
                          </td>
                          <td className="px-2.5 py-2 font-semibold">{r.parentFullName || "—"}</td>
                          <td className="px-2.5 py-2 font-mono">{r.normalizedPhone ?? r.phone}</td>
                          <td className="px-2.5 py-2">
                            {r.resolvedChildren.length > 0
                              ? r.resolvedChildren.map((c) => c.admissionNumber).join(", ")
                              : r.admissionNumbers.join(", ") || "—"}
                          </td>
                          <td className="px-2.5 py-2">
                            {r.classification === "create_new" ? (
                              <Badge className="bg-blue-500/15 text-blue-700 text-[10px]">
                                New parent
                              </Badge>
                            ) : r.classification === "link_existing" ? (
                              <Badge className="bg-emerald-500/15 text-emerald-700 text-[10px]">
                                Link existing
                              </Badge>
                            ) : (
                              <span className="text-[11px] text-[#DC2626] font-medium">
                                {r.error}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClose}
                className="h-9 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPreviewing || parsedRows.length === 0}
                onClick={handlePreview}
                className="h-9 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                {isPreviewing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isPreviewing ? "Validating..." : "Preview Import"}</span>
              </Button>
              {preview && preview.newParentsCount + preview.existingParentsCount > 0 && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setIsCommitConfirmOpen(true)}
                  className="h-9 text-xs font-semibold bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white cursor-pointer"
                >
                  Commit Import
                </Button>
              )}
            </div>
          </div>
        )}

        {preview && (
          <ConfirmDialog
            open={isCommitConfirmOpen}
            onOpenChange={setIsCommitConfirmOpen}
            title="Confirm Bulk Parent Import?"
            description={`Create ${preview.newParentsCount} parent ${
              preview.newParentsCount === 1 ? "account" : "accounts"
            }, link ${preview.existingParentsCount} to existing parents, link ${
              preview.totalLinksCount
            } ${preview.totalLinksCount === 1 ? "child" : "children"}; ${
              preview.skippedErrorCount
            } ${preview.skippedErrorCount === 1 ? "row" : "rows"} skipped.`}
            details={[
              { label: "New Parent Accounts", value: `${preview.newParentsCount}` },
              { label: "Existing Parents Linked", value: `${preview.existingParentsCount}` },
              { label: "Total Child Links", value: `${preview.totalLinksCount}` },
              { label: "Skipped Error Rows", value: `${preview.skippedErrorCount}` },
            ]}
            confirmLabel="Commit Bulk Import"
            onConfirm={handleConfirmCommit}
          />
        )}
      </div>
    </div>
  );
}
