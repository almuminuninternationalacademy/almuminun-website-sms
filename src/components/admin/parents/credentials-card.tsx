"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Copy, KeyRound, Printer, ShieldAlert } from "lucide-react";

export interface ParentCredentialsSlipInfo {
  parentName: string;
  phone: string;
  displayEmail: string | null;
  temporaryPassword: string;
  children: Array<{
    fullName: string;
    admissionNumber: string;
    className: string;
  }>;
}

interface ParentCredentialsCardProps {
  info: ParentCredentialsSlipInfo;
  onClose?: () => void;
  closeLabel?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildParentSlipHtml(info: ParentCredentialsSlipInfo, loginUrl: string): string {
  const childrenHtml =
    info.children.length > 0
      ? info.children
          .map(
            (c) =>
              `<li><strong>${escapeHtml(c.fullName)}</strong> — ${escapeHtml(c.className)} (<span class="mono">${escapeHtml(c.admissionNumber)}</span>)</li>`
          )
          .join("")
      : "<li>No children linked yet</li>";

  const identifierHtml = info.displayEmail
    ? `<div><strong>Phone:</strong> <span class="mono">${escapeHtml(info.phone)}</span></div><div><strong>Email:</strong> ${escapeHtml(info.displayEmail)}</div>`
    : `<div><strong>Phone:</strong> <span class="mono">${escapeHtml(info.phone)}</span> <span style="color:#64748b">(phone login)</span></div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Parent Portal Login Slip — ${escapeHtml(info.parentName)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; margin: 0; }
    .slip { max-width: 180mm; border: 1.5px solid #1e3a8a; border-radius: 10px; overflow: hidden; }
    .header { background: #1e3a8a; color: #fff; padding: 14px 18px; display: flex; align-items: center; gap: 12px; }
    .header img { width: 42px; height: 42px; object-fit: contain; background: #fff; border-radius: 8px; padding: 3px; }
    .header h1 { margin: 0; font-size: 15px; letter-spacing: 0.3px; }
    .header p { margin: 2px 0 0; font-size: 11px; color: #dbeafe; }
    .body { padding: 16px 18px; font-size: 12.5px; line-height: 1.5; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 12px 0; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; }
    .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 3px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 700; }
    .pass { font-size: 16px; color: #1e3a8a; letter-spacing: 1px; }
    ul { margin: 4px 0 0; padding-left: 18px; }
    .note { margin-top: 12px; padding: 10px 12px; background: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; font-size: 11.5px; color: #78350f; }
    .footer { border-top: 1px solid #e2e8f0; padding: 8px 18px; font-size: 10.5px; color: #64748b; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="slip">
    <div class="header">
      <img src="${escapeHtml(window.location.origin)}/brand-logo.png" alt="Al-Mu'minun Crest" />
      <div>
        <h1>AL-MU'MINUN INTERNATIONAL ACADEMY</h1>
        <p>Parent Portal Login Slip • Confidential</p>
      </div>
    </div>
    <div class="body">
      <div><strong>Parent / Guardian:</strong> ${escapeHtml(info.parentName)}</div>
      <div class="grid">
        <div class="box">
          <div class="label">Login URL</div>
          <div class="mono" style="word-break:break-all;">${escapeHtml(loginUrl)}</div>
        </div>
        <div class="box">
          <div class="label">Login Identifier</div>
          ${identifierHtml}
        </div>
      </div>
      <div class="box" style="margin-bottom:12px;">
        <div class="label">Temporary Password (One-Time)</div>
        <div class="mono pass">${escapeHtml(info.temporaryPassword)}</div>
      </div>
      <div>
        <div class="label">Linked Children</div>
        <ul>${childrenHtml}</ul>
      </div>
      <div class="note">
        <strong>Instructions:</strong> Sign in at <strong>${escapeHtml(loginUrl)}</strong> using your phone number${info.displayEmail ? " or email" : ""} and this temporary password. You will be prompted to set your own new password immediately.
      </div>
    </div>
    <div class="footer">
      <span>Angwan Gwari New Site, Kwamba, Suleja, Niger State</span>
      <span>Enquiries: 07066650238</span>
    </div>
  </div>
  <script>window.onload = function () { window.print(); };</script>
</body>
</html>`;
}

export function ParentCredentialsCard({
  info,
  onClose,
  closeLabel = "Done",
}: ParentCredentialsCardProps) {
  const [copiedPass, setCopiedPass] = React.useState(false);
  const [copiedAll, setCopiedAll] = React.useState(false);

  const loginUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/login/parent`
      : "/login/parent";

  const handleCopyPassword = async () => {
    try {
      await navigator.clipboard.writeText(info.temporaryPassword);
      setCopiedPass(true);
      toast.success("Temporary password copied.");
      setTimeout(() => setCopiedPass(false), 2000);
    } catch {
      toast.error("Unable to copy to clipboard.");
    }
  };

  const handleCopyAll = async () => {
    const lines = [
      `Al-Mu'minun International Academy — Parent Portal Login`,
      `Parent: ${info.parentName}`,
      `Login URL: ${loginUrl}`,
      `Phone: ${info.phone}`,
      ...(info.displayEmail ? [`Email: ${info.displayEmail}`] : []),
      `Temporary Password: ${info.temporaryPassword}`,
      ...(info.children.length > 0
        ? [
            `Linked Children: ${info.children
              .map((c) => `${c.fullName} (${c.className} • ${c.admissionNumber})`)
              .join(", ")}`,
          ]
        : []),
      `Instruction: Sign in with your phone number${info.displayEmail ? " or email" : ""} and this temporary password; you'll be asked to set a new password.`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedAll(true);
      toast.success("Login credentials copied.");
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      toast.error("Unable to copy to clipboard.");
    }
  };

  const handlePrintSlip = () => {
    const html = buildParentSlipHtml(info, loginUrl);
    const win = window.open("", "_blank", "width=760,height=640");
    if (!win) {
      toast.error("Pop-up blocked. Please allow pop-ups to print the login slip.");
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  return (
    <div className="rounded-xl border border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/20 p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-amber-600 shrink-0" />
          <div>
            <h4 className="text-sm font-bold text-foreground">Parent Login Credentials</h4>
            <p className="text-[11px] text-amber-900/90 dark:text-amber-200">
              Shown <strong>once</strong>. This temporary password is not stored in plain text and cannot be viewed again after closing.
            </p>
          </div>
        </div>
        <Badge className="bg-[#D97706] text-white text-[10px] font-bold shrink-0">
          One-Time View
        </Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-card border border-border/70 rounded-lg p-3.5">
        <div>
          <span className="text-[10px] uppercase font-bold text-muted-foreground block">
            Parent / Guardian
          </span>
          <span className="font-semibold text-foreground">{info.parentName}</span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-bold text-muted-foreground block">
            Login URL
          </span>
          <span className="font-mono text-[11px] text-blue-700 dark:text-blue-400 break-all">
            {loginUrl}
          </span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-bold text-muted-foreground block">
            Phone Number
          </span>
          <span className="font-mono font-bold text-foreground">{info.phone}</span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-bold text-muted-foreground block">
            Email Address
          </span>
          <span className="font-semibold text-foreground">
            {info.displayEmail ?? "No email (phone login)"}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-lg border border-[#1E3A8A]/25 bg-card p-3">
        <div>
          <span className="text-[10px] uppercase font-bold text-muted-foreground block">
            Temporary Password
          </span>
          <span className="font-mono text-base font-extrabold tracking-wider text-[#1E3A8A] dark:text-blue-400 select-all">
            {info.temporaryPassword}
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleCopyPassword}
          className="h-8 text-xs font-semibold gap-1.5 cursor-pointer"
        >
          {copiedPass ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copiedPass ? "Copied" : "Copy"}</span>
        </Button>
      </div>

      {info.children.length > 0 && (
        <div className="text-xs space-y-1">
          <span className="text-[10px] uppercase font-bold text-muted-foreground">
            Linked Children ({info.children.length})
          </span>
          <div className="flex flex-wrap gap-1.5">
            {info.children.map((c) => (
              <Badge key={c.admissionNumber} variant="secondary" className="text-[11px] font-medium">
                {c.fullName} ({c.className})
              </Badge>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-start gap-2 text-[11px] text-muted-foreground bg-muted/40 rounded-lg p-2.5">
        <ShieldAlert className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
        <span>
          Sign in with your phone number{info.displayEmail ? " or email" : ""} and this temporary password; you&apos;ll be asked to set a new password.
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleCopyAll}
            className="h-8 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            {copiedAll ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedAll ? "Copied All" : "Copy All"}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handlePrintSlip}
            className="h-8 text-xs font-semibold gap-1.5 bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Slip</span>
          </Button>
        </div>
        {onClose && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={onClose}
            className="h-8 text-xs font-semibold cursor-pointer"
          >
            {closeLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
