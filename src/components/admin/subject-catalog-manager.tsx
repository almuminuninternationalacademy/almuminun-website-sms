"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { subjectSchema, type SubjectInput } from "@/lib/admin/schema";
import {
  createSubjectAction,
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
} from "lucide-react";

interface CatalogSubject {
  id: string;
  name: string;
  abbreviation: string;
}

interface SectionOfferingItem {
  id: string;
  code: string;
  is_active: boolean;
  academic_section: "primary" | "jss" | "sss";
  subject_id: string;
  subjects: {
    name: string;
    abbreviation: string;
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
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = React.useState("");

  // Section Offering Selection Form state
  const [selectedSection, setSelectedSection] = React.useState<"primary" | "jss" | "sss">(
    profile.section_scope === "secondary" ? "jss" : "primary"
  );
  const [selectedSubjectId, setSelectedSubjectId] = React.useState<string>("");

  // Determine allowed sections based on profile scope
  const allowedSections: Array<"primary" | "jss" | "sss"> = React.useMemo(() => {
    if (profile.section_scope === "primary") return ["primary"];
    if (profile.section_scope === "secondary") return ["jss", "sss"];
    return ["primary", "jss", "sss"]; // Director / full admin
  }, [profile.section_scope]);

  // Form for creating a new global catalog subject
  const {
    register: registerSubject,
    handleSubmit: handleSubjectSubmit,
    reset: resetSubjectForm,
    formState: { errors: subjectErrors },
  } = useForm<SubjectInput>({
    resolver: zodResolver(subjectSchema),
    defaultValues: {
      name: "",
      abbreviation: "",
    },
  });

  const onCreateSubject = async (data: SubjectInput) => {
    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await createSubjectAction(data);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg(`Subject "${data.name}" (${data.abbreviation.toUpperCase()}) added to master catalog!`);
        resetSubjectForm();
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create subject");
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSeedDefault = async () => {
    setIsSeeding(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await seedDefaultCatalogAction();
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg("Successfully seeded Al-Muminun master catalog and section offerings!");
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to seed catalog");
    } finally {
      setIsSeeding(false);
    }
  };

  const onAddOffering = async () => {
    if (!selectedSubjectId) {
      setErrorMsg("Please select a subject from the catalog to add to this section.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await addSectionOfferingAction({
        academicSection: selectedSection,
        subjectId: selectedSubjectId,
      });

      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg(`Subject successfully offered in ${selectedSection.toUpperCase()} section!`);
        setSelectedSubjectId("");
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add section offering");
    } finally {
      setIsSubmitting(false);
    }
  };

  const onToggleOffering = async (id: string, currentStatus: boolean, code: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await toggleSectionOfferingAction(id, !currentStatus);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg(`Offering ${code} set to ${!currentStatus ? "ACTIVE" : "INACTIVE"}.`);
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update offering status");
    }
  };

  const filteredCatalog = subjects.filter(
    (s) =>
      s.name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
      s.abbreviation.toLowerCase().includes(catalogSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Alert Messages */}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
          {successMsg}
        </div>
      )}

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
                  filteredCatalog.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between p-2 rounded-lg border border-border/80 bg-background text-xs"
                    >
                      <span className="font-medium text-foreground">{sub.name}</span>
                      <Badge variant="outline" className="font-mono text-[10px] uppercase font-bold text-blue-600 border-blue-200">
                        {sub.abbreviation}
                      </Badge>
                    </div>
                  ))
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
                      onChange={(e) => setSelectedSection(e.target.value as "primary" | "jss" | "sss")}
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
                      Add to {selectedSection.toUpperCase()} Offering
                    </>
                  )}
                </Button>
              </div>

              {/* Tabs for Section Offerings */}
              <Tabs
                defaultValue={allowedSections[0]}
                className="w-full"
                onValueChange={(val) => setSelectedSection(val as "primary" | "jss" | "sss")}
              >
                <TabsList className="w-full grid grid-cols-3 h-8">
                  <TabsTrigger value="primary" disabled={!allowedSections.includes("primary")} className="text-xs">
                    Primary ({offerings.filter((o) => o.academic_section === "primary").length})
                  </TabsTrigger>
                  <TabsTrigger value="jss" disabled={!allowedSections.includes("jss")} className="text-xs">
                    JSS ({offerings.filter((o) => o.academic_section === "jss").length})
                  </TabsTrigger>
                  <TabsTrigger value="sss" disabled={!allowedSections.includes("sss")} className="text-xs">
                    SSS ({offerings.filter((o) => o.academic_section === "sss").length})
                  </TabsTrigger>
                </TabsList>

                {(["primary", "jss", "sss"] as const).map((sec) => {
                  const secOfferings = offerings.filter((o) => o.academic_section === sec);

                  return (
                    <TabsContent key={sec} value={sec} className="pt-2">
                      <div className="max-h-[350px] overflow-y-auto space-y-1.5 pr-1">
                        {secOfferings.length === 0 ? (
                          <div className="p-6 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
                            No subjects offered in this section yet. Select subjects from the catalog above.
                          </div>
                        ) : (
                          secOfferings.map((item) => (
                            <div
                              key={item.id}
                              className={`flex items-center justify-between p-2.5 rounded-lg border transition-all text-xs ${
                                item.is_active
                                  ? "border-border/80 bg-background"
                                  : "border-dashed border-muted text-muted-foreground bg-muted/20"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <Badge
                                  variant="outline"
                                  className={`font-mono text-[10px] font-bold ${
                                    item.is_active
                                      ? "text-emerald-700 bg-emerald-500/10 border-emerald-300"
                                      : "text-muted-foreground"
                                  }`}
                                >
                                  {item.code}
                                </Badge>
                                <span className={`font-medium ${!item.is_active ? "line-through opacity-70" : ""}`}>
                                  {item.subjects?.name}
                                </span>
                              </div>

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
                          ))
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
