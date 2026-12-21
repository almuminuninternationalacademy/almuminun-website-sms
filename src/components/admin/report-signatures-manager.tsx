"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  PenTool,
  Upload,
  ShieldCheck,
  History,
  Save,
  Lock,
} from "lucide-react";
import {
  DEFAULT_SIGNATORY_LABELS,
  SIGNATORY_ROLE_KEYS,
  SIGNATURE_SLOT_ROLE_KEYS,
  type ReportSignatoryRow,
  type ReportSignatureLayoutRow,
  type SignatoryRoleKey,
  type SignatureSectionKey,
  type SignatureSlotRoleKey,
} from "@/lib/reports/signatures";
import {
  updateSignatureLayoutAction,
  updateSignatureSettingsAction,
  uploadReplaceSignatoryAction,
} from "@/lib/reports/signature-actions";

interface ReportSignaturesManagerProps {
  signatories: ReportSignatoryRow[];
  layouts: ReportSignatureLayoutRow[];
  settings: {
    stampFillSignAndDate: boolean;
    signaturesRequirePublished: boolean;
  };
  isDirector: boolean;
  todayIso: string;
  migrationPending: boolean;
}

const ROLE_DISPLAY_NAMES: Record<SignatoryRoleKey, string> = {
  principal: "Principal Signature",
  headmistress: "Headmistress Signature",
  hod_quran: "HOD Daarul-Qur'an Signature",
  school_stamp: "Official School Stamp (Clean)",
};

const SECTION_DISPLAY_NAMES: Record<SignatureSectionKey, { title: string; classes: string }> = {
  primary_nursery: { title: "Primary / Nursery", classes: "All Nursery & Primary classes" },
  secondary: { title: "Secondary", classes: "All JSS & SSS classes (Headed by Principal)" },
  daarul_quran: { title: "Daarul-Qur'an", classes: "All Daarul-Qur'an Circles" },
};

export function ReportSignaturesManager({
  signatories,
  layouts,
  settings,
  isDirector,
  todayIso,
  migrationPending,
}: ReportSignaturesManagerProps) {
  const router = useRouter();

  // Global settings state
  const [stampFill, setStampFill] = React.useState(settings.stampFillSignAndDate);
  const [requirePublished, setRequirePublished] = React.useState(
    settings.signaturesRequirePublished
  );
  const [isSavingSettings, setIsSavingSettings] = React.useState(false);

  // Upload/replace form state
  const [roleKey, setRoleKey] = React.useState<SignatoryRoleKey>("principal");
  const [labelEn, setLabelEn] = React.useState(DEFAULT_SIGNATORY_LABELS.principal.labelEn);
  const [labelAr, setLabelAr] = React.useState(DEFAULT_SIGNATORY_LABELS.principal.labelAr);
  const [effectiveFrom, setEffectiveFrom] = React.useState(todayIso);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [isUploading, setIsUploading] = React.useState(false);

  // Section layout state (Director-editable)
  const [layoutDrafts, setLayoutDrafts] = React.useState<
    Record<SignatureSectionKey, ReportSignatureLayoutRow>
  >(() => {
    const map = {} as Record<SignatureSectionKey, ReportSignatureLayoutRow>;
    for (const l of layouts) {
      map[l.section_key] = { ...l };
    }
    return map;
  });
  const [savingSection, setSavingSection] = React.useState<SignatureSectionKey | null>(null);

  const handleRoleChange = (nextRole: SignatoryRoleKey) => {
    setRoleKey(nextRole);
    const current = signatories.find((s) => s.role_key === nextRole && s.is_active && !s.effective_to);
    setLabelEn(current?.label_en ?? DEFAULT_SIGNATORY_LABELS[nextRole].labelEn);
    setLabelAr(current?.label_ar ?? DEFAULT_SIGNATORY_LABELS[nextRole].labelAr);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Please choose a transparent PNG file.", { duration: 6000 });
      return;
    }
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.set("roleKey", roleKey);
      fd.set("labelEn", labelEn);
      fd.set("labelAr", labelAr);
      fd.set("effectiveFrom", effectiveFrom);
      fd.set("file", selectedFile);

      const res = await uploadReplaceSignatoryAction(fd);
      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else {
        toast.success(`Uploaded new version for ${ROLE_DISPLAY_NAMES[roleKey]}.`);
        setSelectedFile(null);
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Upload failed", { duration: 8000 });
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveSettings = async () => {
    setIsSavingSettings(true);
    try {
      const res = await updateSignatureSettingsAction({
        stampFillSignAndDate: stampFill,
        signaturesRequirePublished: requirePublished,
      });
      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else {
        toast.success("Signature & stamp rendering settings saved.");
        router.refresh();
      }
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleSaveLayout = async (sectionKey: SignatureSectionKey) => {
    const draft = layoutDrafts[sectionKey];
    if (!draft) return;
    setSavingSection(sectionKey);
    try {
      const res = await updateSignatureLayoutAction({
        sectionKey,
        leftRoleKey: draft.left_role_key,
        rightRoleKey: draft.right_role_key,
        showStamp: draft.show_stamp,
      });
      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else {
        toast.success(`Updated signature layout for ${SECTION_DISPLAY_NAMES[sectionKey].title}.`);
        router.refresh();
      }
    } finally {
      setSavingSection(null);
    }
  };

  return (
    <div className="space-y-6">
      {migrationPending && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <strong>Migration 029 is not yet applied to the database.</strong> Showing default layout preview; apply{" "}
          <code className="font-mono">029_report_signatures_and_stamp.sql</code> in Supabase SQL Editor before uploading signature assets.
        </div>
      )}

      {/* 1. Active Signatory Previews */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {SIGNATORY_ROLE_KEYS.map((rk) => {
          const active = signatories.find(
            (s) => s.role_key === rk && s.is_active && s.effective_to === null
          );
          return (
            <Card key={rk} className="border-border/70">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-xs font-bold">{ROLE_DISPLAY_NAMES[rk]}</CardTitle>
                  <Badge variant="outline" className="text-[10px] font-mono">
                    {rk}
                  </Badge>
                </div>
                <CardDescription className="text-[11px]">
                  {active
                    ? `Effective from ${active.effective_from}`
                    : "No active version recorded"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="h-24 rounded-md border border-dashed border-border bg-white flex items-center justify-center p-2 overflow-hidden">
                  {active ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/admin/signatures/${active.id}`}
                      alt={active.label_en}
                      className="max-h-20 max-w-full object-contain"
                    />
                  ) : (
                    <span className="text-[11px] text-muted-foreground">Not uploaded</span>
                  )}
                </div>
                {active && (
                  <div className="text-center space-y-0.5">
                    <p className="text-[10px] font-bold uppercase text-foreground">
                      {active.label_en}
                    </p>
                    <p dir="rtl" className="text-[11px] font-serif text-muted-foreground">
                      {active.label_ar}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* 2. Upload / Replace + Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 border-border/70">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Upload className="h-4 w-4 text-blue-600" />
              <span>Upload / Replace Signature or Stamp</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Uploads a new transparent PNG version to private storage and closes the previous version&apos;s effective end date (no files or records are ever deleted).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUploadSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="sig-role" className="text-xs font-semibold">
                    Signatory Role
                  </Label>
                  <select
                    id="sig-role"
                    value={roleKey}
                    onChange={(e) => handleRoleChange(e.target.value as SignatoryRoleKey)}
                    disabled={isUploading || migrationPending}
                    className="w-full h-9 px-2.5 text-xs rounded-md border border-input bg-background"
                  >
                    {SIGNATORY_ROLE_KEYS.map((rk) => (
                      <option key={rk} value={rk}>
                        {ROLE_DISPLAY_NAMES[rk]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="sig-eff" className="text-xs font-semibold">
                    Effective From Date
                  </Label>
                  <Input
                    id="sig-eff"
                    type="date"
                    value={effectiveFrom}
                    onChange={(e) => setEffectiveFrom(e.target.value)}
                    disabled={isUploading || migrationPending}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="sig-label-en" className="text-xs font-semibold">
                    English Label
                  </Label>
                  <Input
                    id="sig-label-en"
                    value={labelEn}
                    onChange={(e) => setLabelEn(e.target.value)}
                    disabled={isUploading || migrationPending}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="sig-label-ar" className="text-xs font-semibold">
                    Arabic Label (RTL)
                  </Label>
                  <Input
                    id="sig-label-ar"
                    dir="rtl"
                    value={labelAr}
                    onChange={(e) => setLabelAr(e.target.value)}
                    disabled={isUploading || migrationPending}
                    className="h-9 text-xs font-serif text-right"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="sig-file" className="text-xs font-semibold">
                  Transparent PNG File (max 2 MB)
                </Label>
                <Input
                  id="sig-file"
                  type="file"
                  accept="image/png"
                  disabled={isUploading || migrationPending}
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  className="h-9 text-xs"
                />
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={isUploading || migrationPending || !selectedFile}
                className="h-8 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="h-3.5 w-3.5 mr-1.5" />
                    Save New Signatory Version
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 border-border/70">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Rendering Controls</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Control when signatures and stamp internals appear on report cards.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={requirePublished}
                onChange={(e) => setRequirePublished(e.target.checked)}
                disabled={isSavingSettings || migrationPending}
                className="mt-0.5"
              />
              <div>
                <span className="font-semibold block">
                  Require published results (`signatures_require_published`)
                </span>
                <span className="text-[11px] text-muted-foreground">
                  When ON, signatures and stamp only appear after a class&apos;s term results are published; unpublished previews print empty lines.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={stampFill}
                onChange={(e) => setStampFill(e.target.checked)}
                disabled={isSavingSettings || migrationPending}
                className="mt-0.5"
              />
              <div>
                <span className="font-semibold block">
                  Fill stamp Sign &amp; Date lines (`stamp_fill_sign_and_date`)
                </span>
                <span className="text-[11px] text-muted-foreground">
                  When ON, overlays the Principal&apos;s signature and the publication date onto the clean school stamp using the calibrated manifest fractions.
                </span>
              </div>
            </label>

            <Button
              type="button"
              size="sm"
              onClick={handleSaveSettings}
              disabled={isSavingSettings || migrationPending}
              className="h-8 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
            >
              {isSavingSettings ? (
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5 mr-1.5" />
              )}
              Save Rendering Settings
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* 3. Section-to-Signatory Mapping Table (Director Only Editable) */}
      <Card className="border-border/70">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <PenTool className="h-4 w-4 text-indigo-600" />
                <span>Section-to-Signatory Mapping</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Controls the Left column, Right column, and School Stamp per school section. Middle column is always DATE.
              </CardDescription>
            </div>
            {!isDirector && (
              <Badge variant="outline" className="text-[10px] gap-1">
                <Lock className="h-3 w-3" />
                Director Only (Read-Only)
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-left text-[11px] text-muted-foreground uppercase">
                  <th className="py-2 pr-3">Section</th>
                  <th className="py-2 px-3">Left Signature</th>
                  <th className="py-2 px-3">Middle</th>
                  <th className="py-2 px-3">Right Signature</th>
                  <th className="py-2 px-3">School Stamp</th>
                  {isDirector && <th className="py-2 pl-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {(["primary_nursery", "secondary", "daarul_quran"] as SignatureSectionKey[]).map(
                  (sk) => {
                    const row = layoutDrafts[sk];
                    if (!row) return null;
                    return (
                      <tr key={sk}>
                        <td className="py-2.5 pr-3">
                          <p className="font-bold text-foreground">
                            {SECTION_DISPLAY_NAMES[sk].title}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {SECTION_DISPLAY_NAMES[sk].classes}
                          </p>
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            disabled={!isDirector || migrationPending || savingSection === sk}
                            value={row.left_role_key ?? ""}
                            onChange={(e) =>
                              setLayoutDrafts((prev) => ({
                                ...prev,
                                [sk]: {
                                  ...prev[sk],
                                  left_role_key: (e.target.value || null) as SignatureSlotRoleKey | null,
                                },
                              }))
                            }
                            className="h-8 px-2 text-xs rounded-md border border-input bg-background"
                          >
                            <option value="">(Empty — keep date centred)</option>
                            {SIGNATURE_SLOT_ROLE_KEYS.map((rk) => (
                              <option key={rk} value={rk}>
                                {ROLE_DISPLAY_NAMES[rk]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-muted-foreground">
                          Published Date
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            disabled={!isDirector || migrationPending || savingSection === sk}
                            value={row.right_role_key}
                            onChange={(e) =>
                              setLayoutDrafts((prev) => ({
                                ...prev,
                                [sk]: {
                                  ...prev[sk],
                                  right_role_key: e.target.value as SignatureSlotRoleKey,
                                },
                              }))
                            }
                            className="h-8 px-2 text-xs rounded-md border border-input bg-background"
                          >
                            {SIGNATURE_SLOT_ROLE_KEYS.map((rk) => (
                              <option key={rk} value={rk}>
                                {ROLE_DISPLAY_NAMES[rk]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={row.show_stamp}
                              disabled={!isDirector || migrationPending || savingSection === sk}
                              onChange={(e) =>
                                setLayoutDrafts((prev) => ({
                                  ...prev,
                                  [sk]: { ...prev[sk], show_stamp: e.target.checked },
                                }))
                              }
                            />
                            <span>Show below right</span>
                          </label>
                        </td>
                        {isDirector && (
                          <td className="py-2.5 pl-3 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={migrationPending || savingSection === sk}
                              onClick={() => handleSaveLayout(sk)}
                              className="h-7 text-xs cursor-pointer"
                            >
                              {savingSection === sk ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                "Save"
                              )}
                            </Button>
                          </td>
                        )}
                      </tr>
                    );
                  }
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* 4. Permanent Version History */}
      <Card className="border-border/70">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <History className="h-4 w-4 text-slate-600" />
            <span>Signatory Version History ({signatories.length})</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Historical reprints automatically select the signatory version active on that term&apos;s publish date.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {signatories.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">
              No signatory records found yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] text-muted-foreground uppercase">
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 px-3">Labels (EN / AR)</th>
                    <th className="py-2 px-3">Effective Window</th>
                    <th className="py-2 pl-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {signatories.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 pr-3 font-mono font-semibold">{s.role_key}</td>
                      <td className="py-2 px-3">
                        <span className="font-medium">{s.label_en}</span>{" "}
                        <span dir="rtl" className="font-serif text-muted-foreground ml-1">
                          ({s.label_ar})
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono">
                        {s.effective_from} → {s.effective_to ?? "Present"}
                      </td>
                      <td className="py-2 pl-3">
                        <Badge
                          variant={s.is_active && !s.effective_to ? "default" : "secondary"}
                          className="text-[10px]"
                        >
                          {s.is_active && !s.effective_to ? "Current" : "Historical"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
