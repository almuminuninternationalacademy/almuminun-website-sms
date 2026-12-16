"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { subjectSchema, type SubjectInput } from "@/lib/admin/schema";
import {
  createSubjectAction,
  updateSubjectNameAction,
  addSectionOfferingAction,
  toggleSectionOfferingAction,
  seedDefaultCatalogAction,
} from "@/lib/admin/actions";
import type { Profile } from "@/lib/auth/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BookOpen,
  Plus,
  Sparkles,
  Loader2,
  Power,
  Layers,
  School,
  Search,
  Pencil,
  Check,
  X,
} from "lucide-react";

interface CatalogSubject {
  id: string;
  name: string;
  abbreviation: string;
  name_ar: string | null;
}

interface SectionOfferingItem {
  id: string;
  code: string;
  is_active: boolean;
  academic_section: "primary" | "jss" | "sss" | "daarul_quran";
  subject_id: string;
  subjects: {
    name: string;
    abbreviation: string;
    name_ar: string | null;
  };
}

interface SubjectCatalogManagerProps {
  profile: Profile;
  subjects: CatalogSubject[];
  offerings: SectionOfferingItem[];
}

export function SubjectCatalogManager({
  profile,
  subjects,
  offerings,
}: SubjectCatalogManagerProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isSeeding, setIsSeeding] = React.useState(false);
  const [catalogSearch, setCatalogSearch] = React.useState("");
  const [editingTarget, setEditingTarget] = React.useState<{
    subjectId: string;
    context: string;
  } | null>(null);
  const [editingName, setEditingName] = React.useState("");
  const [editingNameAr, setEditingNameAr] = React.useState("");
  const [isSavingEdit, setIsSavingEdit] = React.useState(false);
  const [isSuggestingCreate, setIsSuggestingCreate] = React.useState(false);
  const [isSuggestingEdit, setIsSuggestingEdit] = React.useState(false);

  // Section Offering Selection Form state
  const [selectedSection, setSelectedSection] = React.useState<"primary" | "jss" | "sss" | "daarul_quran">(
    profile.section_scope === "secondary"
      ? "jss"
      : profile.section_scope === "daarul_quran"
      ? "daarul_quran"
      : "primary"
  );
  const [selectedSubjectId, setSelectedSubjectId] = React.useState<string>("");

  // Determine allowed sections based on profile scope
  const allowedSections: Array<"primary" | "jss" | "sss" | "daarul_quran"> = React.useMemo(() => {
    if (profile.section_scope === "primary") return ["primary"];
    if (profile.section_scope === "secondary") return ["jss", "sss"];
    if (profile.section_scope === "daarul_quran") return ["daarul_quran"];
    return ["primary", "jss", "sss", "daarul_quran"]; // Director / full admin
  }, [profile.section_scope]);

  // Form for creating a new global catalog subject
  const {
    register: registerSubject,
    handleSubmit: handleSubjectSubmit,
    reset: resetSubjectForm,
    getValues: getSubjectValues,
    setValue: setSubjectValue,
    formState: { errors: subjectErrors },
  } = useForm<SubjectInput>({
    resolver: zodResolver(subjectSchema),
    defaultValues: {
      name: "",
      abbreviation: "",
      nameAr: "",
    },
  });

  const requestArabicSuggestion = async (
    englishName: string,
    onSuccess: (arabic: string) => void,
    setLoading: (v: boolean) => void
  ) => {
    const trimmed = englishName.trim();
    if (trimmed.length < 2) {
      toast.error("Enter the English subject name first.", { duration: 5000 });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/subjects/suggest-arabic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subjectName: trimmed }),
      });
      const json = (await res.json()) as { suggestion?: string; error?: string };
      if (!res.ok || !json.suggestion) {
        toast.error(json.error ?? "Failed to suggest Arabic name.", { duration: 8000 });
        return;
      }
      onSuccess(json.suggestion);
      toast.success("Arabic suggestion added — review and click Save to keep it.");
    } catch {
      toast.error("Unable to reach Arabic suggestion service.", { duration: 8000 });
    } finally {
      setLoading(false);
    }
  };

  const onCreateSubject = async (data: SubjectInput) => {
    setIsSubmitting(true);
    try {
      const normalized: SubjectInput = {
        name: data.name.trim(),
        abbreviation: data.abbreviation.trim().toUpperCase(),
        nameAr: data.nameAr?.trim() ?? "",
      };
      const res = await createSubjectAction(normalized);
      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else {
        toast.success(`Subject "${normalized.name}" (${normalized.abbreviation}) added to master catalog.`);
        resetSubjectForm();
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to create subject", {
        duration: 8000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSeedDefault = async () => {
    setIsSeeding(true);
    try {
      const res = await seedDefaultCatalogAction();
      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else {
        toast.success("Seeded Al-Muminun master catalog and section offerings.");
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to seed catalog", {
        duration: 8000,
      });
    } finally {
      setIsSeeding(false);
    }
  };

  const onAddOffering = async () => {
    if (!selectedSubjectId) {
      toast.error("Please select a subject from the catalog to add to this section.", {
        duration: 8000,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await addSectionOfferingAction({
        academicSection: selectedSection,
        subjectId: selectedSubjectId,
      });

      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else {
        const subName = subjects.find((s) => s.id === selectedSubjectId)?.name ?? "Subject";
        toast.success(`${subName} added to ${selectedSection.toUpperCase()} offerings.`);
        setSelectedSubjectId("");
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to add section offering", {
        duration: 8000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const onToggleOffering = async (id: string, currentStatus: boolean, code: string) => {
    try {
      const res = await toggleSectionOfferingAction(id, !currentStatus);
      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else {
        toast.success(`Offering ${code} set to ${!currentStatus ? "ACTIVE" : "INACTIVE"}.`);
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update offering status", {
        duration: 8000,
      });
    }
  };

  const startEditSubject = (
    subjectId: string,
    currentName: string,
    currentNameAr: string | null,
    context: string
  ) => {
    setEditingTarget({ subjectId, context });
    setEditingName(currentName);
    setEditingNameAr(currentNameAr ?? "");
  };

  const cancelEditSubject = () => {
    setEditingTarget(null);
    setEditingName("");
    setEditingNameAr("");
  };

  const saveEditSubject = async (subjectId: string) => {
    const trimmed = editingName.trim();
    if (trimmed.length < 2) {
      toast.error("Subject name must be at least 2 characters.", { duration: 8000 });
      return;
    }

    setIsSavingEdit(true);
    try {
      const res = await updateSubjectNameAction({
        subjectId,
        name: trimmed,
        nameAr: editingNameAr.trim(),
      });
      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else {
        toast.success(`Updated subject "${trimmed}".`);
        setEditingTarget(null);
        setEditingName("");
        setEditingNameAr("");
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update subject", {
        duration: 8000,
      });
    } finally {
      setIsSavingEdit(false);
    }
  };

  const filteredCatalog = subjects.filter(
    (s) =>
      s.name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
      s.abbreviation.toLowerCase().includes(catalogSearch.toLowerCase()) ||
      (s.name_ar ?? "").includes(catalogSearch.trim())
  );

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-gradient-to-r from-blue-900/10 via-indigo-900/10 to-transparent border border-blue-500/20">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-bold">Two-Layer Subject Architecture</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            {subjects.length} Global catalog subjects • {offerings.length} Active section offerings
          </p>
        </div>

        {subjects.length === 0 && (
          <Button
            size="sm"
            onClick={onSeedDefault}
            disabled={isSeeding}
            className="bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs shadow-xs cursor-pointer"
          >
            {isSeeding ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Seeding 43 Catalog Subjects...
              </>
            ) : (
              <>
                <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-200" />
                Seed School Default Catalog (20 Primary / 25 JSS / 28 SSS)
              </>
            )}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Global Catalog (4 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="border-border/70">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-blue-600" />
                  <span>Master Catalog</span>
                </span>
                <Badge variant="secondary" className="text-[10px]">
                  {subjects.length} Total
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs">
                Global subjects pool. Section heads select from this catalog.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add Subject to Master Catalog Form */}
              <form onSubmit={handleSubjectSubmit(onCreateSubject)} className="space-y-3 p-3 rounded-lg bg-muted/40 border border-border">
                <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Add New Catalog Subject
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="sub-name" className="text-[11px] font-semibold">
                      Subject Name
                    </Label>
                    <Input
                      id="sub-name"
                      placeholder="e.g. Mathematics"
                      className="h-8 text-xs"
                      disabled={isSubmitting}
                      {...registerSubject("name")}
                    />
                    {subjectErrors.name && (
                      <p className="text-[10px] text-red-500">{subjectErrors.name.message}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="sub-abbr" className="text-[11px] font-semibold">
                      Abbr (2-6 chars)
                    </Label>
                    <Input
                      id="sub-abbr"
                      placeholder="MTH"
                      maxLength={6}
                      className="h-8 text-xs uppercase"
                      disabled={isSubmitting}
                      {...registerSubject("abbreviation")}
                    />
                    {subjectErrors.abbreviation && (
                      <p className="text-[10px] text-red-500">{subjectErrors.abbreviation.message}</p>
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="sub-name-ar" className="text-[11px] font-semibold">
                      Arabic Name <span className="text-muted-foreground font-normal">(RTL, report card)</span>
                    </Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={isSubmitting || isSuggestingCreate}
                      onClick={() =>
                        void requestArabicSuggestion(
                          getSubjectValues("name"),
                          (arabic) => setSubjectValue("nameAr", arabic, { shouldDirty: true }),
                          setIsSuggestingCreate
                        )
                      }
                      className="h-6 px-2 text-[10px] font-semibold text-blue-700 hover:bg-blue-50 cursor-pointer gap-1"
                    >
                      {isSuggestingCreate ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Sparkles className="h-3 w-3 text-amber-500" />
                      )}
                      <span>Suggest Arabic name</span>
                    </Button>
                  </div>
                  <Input
                    id="sub-name-ar"
                    dir="rtl"
                    placeholder="مثال: الرياضيات"
                    className="h-8 text-xs font-serif text-right"
                    disabled={isSubmitting}
                    {...registerSubject("nameAr")}
                  />
                  {subjectErrors.nameAr && (
                    <p className="text-[10px] text-red-500">{subjectErrors.nameAr.message}</p>
                  )}
                </div>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  size="sm"
                  className="w-full h-8 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <>
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      Add to Catalog
                    </>
                  )}
                </Button>
              </form>

              {/* Search catalog */}
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search catalog subjects..."
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  className="pl-8 h-8 text-xs"
                />
              </div>

              {/* Catalog list */}
              <div className="max-h-[380px] overflow-y-auto space-y-1.5 pr-1">
                {filteredCatalog.length === 0 ? (
                  <p className="text-center py-4 text-xs text-muted-foreground">
                    No matching subjects found.
                  </p>
                ) : (
                  filteredCatalog.map((sub) => {
                    const isEditing =
                      editingTarget?.subjectId === sub.id &&
                      editingTarget.context === "catalog";

                    return (
                      <div
                        key={sub.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg border border-border/80 bg-background text-xs"
                      >
                        {isEditing ? (
                          <div className="space-y-2 flex-1">
                            <div className="flex items-center gap-1.5">
                              <Input
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void saveEditSubject(sub.id);
                                  } else if (e.key === "Escape") {
                                    cancelEditSubject();
                                  }
                                }}
                                disabled={isSavingEdit}
                                className="h-7 text-xs flex-1"
                                aria-label={`Edit name for ${sub.name}`}
                                autoFocus
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={isSavingEdit}
                                onClick={() => void saveEditSubject(sub.id)}
                                className="h-7 w-7 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                aria-label="Save subject"
                              >
                                {isSavingEdit ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Check className="h-3.5 w-3.5" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={isSavingEdit}
                                onClick={cancelEditSubject}
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground cursor-pointer"
                                aria-label="Cancel editing subject"
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Input
                                dir="rtl"
                                value={editingNameAr}
                                onChange={(e) => setEditingNameAr(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void saveEditSubject(sub.id);
                                  } else if (e.key === "Escape") {
                                    cancelEditSubject();
                                  }
                                }}
                                disabled={isSavingEdit}
                                placeholder="الاسم بالعربية"
                                className="h-7 text-xs font-serif text-right flex-1"
                                aria-label={`Edit Arabic name for ${sub.name}`}
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isSavingEdit || isSuggestingEdit}
                                onClick={() =>
                                  void requestArabicSuggestion(
                                    editingName,
                                    (arabic) => setEditingNameAr(arabic),
                                    setIsSuggestingEdit
                                  )
                                }
                                className="h-7 px-2 text-[10px] font-semibold text-blue-700 shrink-0 cursor-pointer gap-1"
                              >
                                {isSuggestingEdit ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Sparkles className="h-3 w-3 text-amber-500" />
                                )}
                                <span>Suggest</span>
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-medium text-foreground truncate">{sub.name}</span>
                                {!sub.name_ar?.trim() && (
                                  <Badge
                                    variant="outline"
                                    className="text-[9.5px] font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30 shrink-0"
                                  >
                                    Arabic name missing
                                  </Badge>
                                )}
                              </div>
                              {sub.name_ar?.trim() && (
                                <p dir="rtl" className="text-[11px] font-serif text-muted-foreground text-right truncate">
                                  {sub.name_ar}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Badge variant="outline" className="font-mono text-[10px] uppercase font-bold text-blue-600 border-blue-200">
                                {sub.abbreviation}
                              </Badge>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => startEditSubject(sub.id, sub.name, sub.name_ar, "catalog")}
                                className="h-6 w-6 p-0 text-muted-foreground hover:text-blue-600 cursor-pointer"
                                aria-label={`Edit ${sub.name}`}
                              >
                                <Pencil className="h-3 w-3" />
                              </Button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Section Offerings (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <Card className="border-border/70">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <School className="h-4 w-4 text-emerald-600" />
                  <span>Per-Section Offerings (`section_subjects`)</span>
                </span>
              </CardTitle>
              <CardDescription className="text-xs">
                Offerings active for each section. Codes are auto-generated as `[SECTION]-[ABBR]`.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add Offering Form */}
              <div className="p-3 rounded-lg bg-muted/40 border border-border space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Select Catalog Subject Into Section
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">Target Section</Label>
                    <select
                      value={selectedSection}
                      onChange={(e) =>
                        setSelectedSection(e.target.value as "primary" | "jss" | "sss" | "daarul_quran")
                      }
                      className="w-full h-8 rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      {allowedSections.includes("primary") && (
                        <option value="primary">Primary / Nursery</option>
                      )}
                      {allowedSections.includes("jss") && (
                        <option value="jss">Junior Secondary (JSS)</option>
                      )}
                      {allowedSections.includes("sss") && (
                        <option value="sss">Senior Secondary (SSS)</option>
                      )}
                      {allowedSections.includes("daarul_quran") && (
                        <option value="daarul_quran">Daarul-Qur&apos;an</option>
                      )}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">Subject from Catalog</Label>
                    <select
                      value={selectedSubjectId}
                      onChange={(e) => setSelectedSubjectId(e.target.value)}
                      className="w-full h-8 rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      <option value="">-- Choose Subject --</option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.abbreviation})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <Button
                  onClick={onAddOffering}
                  disabled={isSubmitting || !selectedSubjectId}
                  size="sm"
                  className="w-full h-8 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <>
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      Add to {selectedSection === "daarul_quran" ? "DQ" : selectedSection.toUpperCase()} Offering
                    </>
                  )}
                </Button>
              </div>

              {/* Tabs for Section Offerings */}
              <Tabs
                defaultValue={allowedSections[0]}
                className="w-full"
                onValueChange={(val) =>
                  setSelectedSection(val as "primary" | "jss" | "sss" | "daarul_quran")
                }
              >
                <TabsList className="w-full grid grid-cols-4 h-8">
                  <TabsTrigger value="primary" disabled={!allowedSections.includes("primary")} className="text-xs">
                    Primary ({offerings.filter((o) => o.academic_section === "primary").length})
                  </TabsTrigger>
                  <TabsTrigger value="jss" disabled={!allowedSections.includes("jss")} className="text-xs">
                    JSS ({offerings.filter((o) => o.academic_section === "jss").length})
                  </TabsTrigger>
                  <TabsTrigger value="sss" disabled={!allowedSections.includes("sss")} className="text-xs">
                    SSS ({offerings.filter((o) => o.academic_section === "sss").length})
                  </TabsTrigger>
                  <TabsTrigger value="daarul_quran" disabled={!allowedSections.includes("daarul_quran")} className="text-xs">
                    Daarul-Qur&apos;an ({offerings.filter((o) => o.academic_section === "daarul_quran").length})
                  </TabsTrigger>
                </TabsList>

                {(["primary", "jss", "sss", "daarul_quran"] as const).map((sec) => {
                  const secOfferings = offerings.filter((o) => o.academic_section === sec);

                  return (
                    <TabsContent key={sec} value={sec} className="pt-2">
                      <div className="max-h-[350px] overflow-y-auto space-y-1.5 pr-1">
                        {secOfferings.length === 0 ? (
                          <div className="p-6 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
                            No subjects offered in this section yet. Select subjects from the catalog above.
                          </div>
                        ) : (
                          secOfferings.map((item) => {
                            const isEditing =
                              editingTarget?.subjectId === item.subject_id &&
                              editingTarget.context === item.id;

                            return (
                              <div
                                key={item.id}
                                className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border transition-all text-xs ${
                                  item.is_active
                                    ? "border-border/80 bg-background"
                                    : "border-dashed border-muted text-muted-foreground bg-muted/20"
                                }`}
                              >
                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                  <Badge
                                    variant="outline"
                                    className={`font-mono text-[10px] font-bold shrink-0 ${
                                      item.is_active
                                        ? "text-emerald-700 bg-emerald-500/10 border-emerald-300"
                                        : "text-muted-foreground"
                                    }`}
                                  >
                                    {item.code}
                                  </Badge>
                                  {isEditing ? (
                                    <div className="space-y-1.5 flex-1">
                                      <div className="flex items-center gap-1">
                                        <Input
                                          value={editingName}
                                          onChange={(e) => setEditingName(e.target.value)}
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              void saveEditSubject(item.subject_id);
                                            } else if (e.key === "Escape") {
                                              cancelEditSubject();
                                            }
                                          }}
                                          disabled={isSavingEdit}
                                          className="h-7 text-xs flex-1"
                                          aria-label={`Edit name for ${item.subjects?.name}`}
                                          autoFocus
                                        />
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          disabled={isSavingEdit}
                                          onClick={() => void saveEditSubject(item.subject_id)}
                                          className="h-7 w-7 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                          aria-label="Save subject"
                                        >
                                          {isSavingEdit ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                          ) : (
                                            <Check className="h-3.5 w-3.5" />
                                          )}
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          disabled={isSavingEdit}
                                          onClick={cancelEditSubject}
                                          className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground cursor-pointer"
                                          aria-label="Cancel editing subject"
                                        >
                                          <X className="h-3.5 w-3.5" />
                                        </Button>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <Input
                                          dir="rtl"
                                          value={editingNameAr}
                                          onChange={(e) => setEditingNameAr(e.target.value)}
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              void saveEditSubject(item.subject_id);
                                            } else if (e.key === "Escape") {
                                              cancelEditSubject();
                                            }
                                          }}
                                          disabled={isSavingEdit}
                                          placeholder="الاسم بالعربية"
                                          className="h-7 text-xs font-serif text-right flex-1"
                                          aria-label={`Edit Arabic name for ${item.subjects?.name}`}
                                        />
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          disabled={isSavingEdit || isSuggestingEdit}
                                          onClick={() =>
                                            void requestArabicSuggestion(
                                              editingName,
                                              (arabic) => setEditingNameAr(arabic),
                                              setIsSuggestingEdit
                                            )
                                          }
                                          className="h-7 px-2 text-[10px] font-semibold text-blue-700 shrink-0 cursor-pointer gap-1"
                                        >
                                          {isSuggestingEdit ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                          ) : (
                                            <Sparkles className="h-3 w-3 text-amber-500" />
                                          )}
                                          <span>Suggest</span>
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                                      <span className={`font-medium truncate ${!item.is_active ? "line-through opacity-70" : ""}`}>
                                        {item.subjects?.name}
                                      </span>
                                      {item.subjects?.name_ar?.trim() ? (
                                        <span dir="rtl" className="text-[11px] font-serif text-muted-foreground">
                                          {item.subjects.name_ar}
                                        </span>
                                      ) : (
                                        <Badge
                                          variant="outline"
                                          className="text-[9.5px] font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30 shrink-0"
                                        >
                                          Arabic name missing
                                        </Badge>
                                      )}
                                    </div>
                                  )}
                                </div>

                                {!isEditing && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      onClick={() =>
                                        startEditSubject(
                                          item.subject_id,
                                          item.subjects?.name ?? "",
                                          item.subjects?.name_ar ?? null,
                                          item.id
                                        )
                                      }
                                      className="h-6 text-[10px] px-2 text-muted-foreground hover:text-blue-600 cursor-pointer"
                                      aria-label={`Edit ${item.subjects?.name}`}
                                    >
                                      <Pencil className="h-3 w-3 mr-1" />
                                      Edit
                                    </Button>

                                    <Button
                                      size="sm"
                                      variant={item.is_active ? "ghost" : "outline"}
                                      onClick={() => onToggleOffering(item.id, item.is_active, item.code)}
                                      className={`h-6 text-[10px] px-2 cursor-pointer ${
                                        item.is_active
                                          ? "text-red-600 hover:text-red-700 hover:bg-red-50"
                                          : "text-emerald-600 hover:text-emerald-700"
                                      }`}
                                    >
                                      <Power className="h-3 w-3 mr-1" />
                                      {item.is_active ? "Deactivate" : "Activate"}
                                    </Button>
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </TabsContent>
                  );
                })}
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
