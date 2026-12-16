import { SCHOOL_SEO_DATA } from "@/lib/marketing/seo";

export interface CanonicalSchoolIdentity {
  schoolNameEn: string;
  schoolNameAr: string;
  subtitleEn: string;
  address: string;
  phonePrimary: string;
  phoneSecondary: string;
  emailPrimary: string;
  emailSecondary: string;
}

export const DEFAULT_SCHOOL_IDENTITY: CanonicalSchoolIdentity = {
  schoolNameEn: "Al-Mu’minun International Academy",
  schoolNameAr: SCHOOL_SEO_DATA.arabicName, // "مدرسة المؤمنين العالمية الأكاديمية"
  subtitleEn: "NURSERY, PRIMARY AND SECONDARY SCHOOL",
  address: "Angwan Gwari New Site Kwamba, Suleja, Niger State.",
  phonePrimary: "08062613710, 07031625392, 08057762675",
  phoneSecondary: "07066650238, 08035553148, 08057762675",
  emailPrimary: SCHOOL_SEO_DATA.secondaryEmail,
  emailSecondary: SCHOOL_SEO_DATA.email,
};
