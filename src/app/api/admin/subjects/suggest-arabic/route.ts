import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const suggestRequestSchema = z.object({
  subjectName: z
    .string()
    .trim()
    .min(2, "Enter a subject name first (at least 2 characters).")
    .max(120, "Subject name is too long."),
});

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

export async function POST(request: NextRequest) {
  const supabase = await createClient();

  // 1. Admin-only authentication check
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admins only." }, { status: 403 });
  }

  // 2. Validate request body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = suggestRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid subject name." },
      { status: 400 }
    );
  }

  // 3. Server-only Gemini API key (never exposed to browser)
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Arabic suggestion service is not configured yet (missing GEMINI_API_KEY on server). You can still type the Arabic name manually.",
      },
      { status: 503 }
    );
  }

  const { subjectName } = parsed.data;
  const prompt = [
    "You are translating a school subject name into concise standard Arabic for a Nigerian Islamic school (Nursery/Primary/Secondary) bilingual report card.",
    "Rules:",
    "- Return ONLY the Arabic subject name (no English, no quotes, no parentheses, no explanation, no punctuation).",
    "- Keep it short enough to fit neatly in a narrow report card table column (typically 1 to 4 Arabic words).",
    "- Use standard Arabic school terminology (e.g. Mathematics -> الرياضيات, Basic Science and Technology -> العلوم الأساسية والتكنولوجيا, Civic Education -> التربية المدنية, Creative Art -> الفنون الإبداعية, Phonics -> الصوتيات).",
    `- Subject to translate: ${subjectName}`,
  ].join("\n");

  try {
    const geminiRes = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 64,
        },
      }),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text().catch(() => "");
      console.error("Gemini suggest-arabic error:", geminiRes.status, errText);
      return NextResponse.json(
        { error: "Failed to generate Arabic suggestion. Please try again or enter it manually." },
        { status: 502 }
      );
    }

    const json = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText =
      json.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join(" ")
        .trim() ?? "";

    const cleaned = rawText
      .split(/\r?\n/)[0]
      ?.replace(/^["'«»“”]+|["'«»“”]+$/g, "")
      .trim();

    if (!cleaned) {
      return NextResponse.json(
        { error: "Could not produce a suggestion for this subject. Please enter it manually." },
        { status: 422 }
      );
    }

    return NextResponse.json({ suggestion: cleaned }, { status: 200 });
  } catch (err) {
    console.error("Gemini suggest-arabic fetch failed:", err);
    return NextResponse.json(
      { error: "Unable to reach suggestion service. Please enter the Arabic name manually." },
      { status: 502 }
    );
  }
}
