/**
 * SEO Structured Data & Institutional Metadata Constants
 * Formatted per Schema.org (School, EducationalOrganization, FAQPage, BreadcrumbList)
 * Derived from verified physical geodata and official documents in PROJECT_CONTEXT.md.
 */

export const SCHOOL_SEO_DATA = {
  fullName: "Al-Mu’minun International Academy — Nursery, Primary and Secondary School",
  shortName: "Al-Mu’minun Academy",
  arabicName: "مدرسة المؤمنين العالمية الأكاديمية",
  arabicCampusCenter: "مركز المؤمنين",
  motto: "The Right Paths",
  mottoArabic: "الصراط المستقيم",
  foundationalInscription: "حيث يُبنى العلم على تقوى الله",
  buildingMotto: "العلم كتاب وسنة على فهم السلف الصالح",
  buildingMottoEnglish: "Knowledge is the Book and Sunnah upon the understanding of the righteous predecessors",
  description:
    "Premier Islamic and Western dual-curriculum academy in Suleja, Niger State. Offering Nursery, Primary, JSS, and SSS education integrated with Qur'anic memorization (Tahfeez), sciences, and character building.",
  streetAddress: "Angwan Gwari New Site, Kwamba",
  locality: "Suleja",
  region: "Niger State",
  postalCode: "910101",
  nipostCode: "NI 23 A31 CC",
  country: "NG",
  plusCode: "65M8+2R Kwamba",
  latitude: 9.182,
  longitude: 7.166,
  googleMapsUrl: "https://maps.app.goo.gl/C5fkoy8V7buoxUvL9",
  phones: ["+2347066650238", "+2348035553148", "+2348062613710", "+2347031625392"],
  email: "almuminuminternational@gmail.com",
  secondaryEmail: "almuminuminternationalacademy@gmail.com",
  foundedYear: 2023,
  founder: "Alhaji Yusuf Abdussalam Jabratah",
  curriculum: "Nigerian National Curriculum integrated with Islamic & Arabic Studies (Dual Curriculum)",
  socialFacebook: "https://facebook.com/AL-Mu-minun-Intl-Academy-Suleja",
};

/**
 * Returns JSON-LD structured data for schema.org/School and EducationalOrganization
 */
export function getSchoolJsonLd(baseUrl = "https://almuminun.sch.ng") {
  return {
    "@context": "https://schema.org",
    "@type": ["School", "EducationalOrganization"],
    "@id": `${baseUrl}/#school`,
    name: SCHOOL_SEO_DATA.shortName,
    legalName: SCHOOL_SEO_DATA.fullName,
    alternateName: [
      SCHOOL_SEO_DATA.arabicName,
      SCHOOL_SEO_DATA.arabicCampusCenter,
      "Al-Mu'minun International Academy Suleja",
      "Al-Muminun Academy",
      "Markaz Al-Mu'mineen",
    ],
    url: baseUrl,
    logo: `${baseUrl}/brand-logo.png`,
    image: `${baseUrl}/brand-logo.png`,
    slogan: SCHOOL_SEO_DATA.motto,
    description: SCHOOL_SEO_DATA.description,
    founder: {
      "@type": "Person",
      name: SCHOOL_SEO_DATA.founder,
    },
    foundingDate: "2023",
    hasMap: SCHOOL_SEO_DATA.googleMapsUrl,
    address: {
      "@type": "PostalAddress",
      streetAddress: SCHOOL_SEO_DATA.streetAddress,
      addressLocality: SCHOOL_SEO_DATA.locality,
      addressRegion: SCHOOL_SEO_DATA.region,
      postalCode: SCHOOL_SEO_DATA.postalCode,
      addressCountry: SCHOOL_SEO_DATA.country,
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: SCHOOL_SEO_DATA.latitude,
      longitude: SCHOOL_SEO_DATA.longitude,
    },
    telephone: SCHOOL_SEO_DATA.phones,
    email: SCHOOL_SEO_DATA.email,
    openingHours: "Mo-Fr 07:30-15:30",
    sameAs: [SCHOOL_SEO_DATA.googleMapsUrl],
  };
}

/**
 * Returns JSON-LD structured data for admissions FAQPage
 */
export function getAdmissionsFaqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "What curriculum does Al-Mu’minun International Academy offer?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "We provide an integrated dual curriculum combining the Nigerian National Curriculum (sciences, mathematics, English, computing) with comprehensive Islamic and Arabic studies (Qur'an memorization with Tajweed, Hadith, Tawheed, Fiqh, and Arabic grammar).",
        },
      },
      {
        "@type": "Question",
        name: "What classes and academic sections are available for admission?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "We admit pupils and students across Nursery/Early Childhood, Primary (Classes 1–6), Junior Secondary School (JSS 1–3), and Senior Secondary School (SSS 1–3).",
        },
      },
      {
        "@type": "Question",
        name: "What documents are required to complete an admission application?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Applicants require: 2 recent passport photographs, a photocopy of birth certificate or statutory declaration of age, and the candidate's last academic result sheet from their previous school.",
        },
      },
      {
        "@type": "Question",
        name: "Where is the Academy located in Suleja?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "The campus is situated at Angwan Gwari New Site, Kwamba 910101, Suleja, Niger State (Google Plus Code: 65M8+2R Kwamba), accessible via the Bida-Abuja Rd and Madalla axis.",
        },
      },
      {
        "@type": "Question",
        name: "Does the school provide hostel facilities for boarders?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, Al-Mu’minun International Academy provides well-maintained, secure boarding facilities with dedicated supervision for both male and female students.",
        },
      },
    ],
  };
}

/**
 * Returns JSON-LD BreadcrumbList
 */
export function getBreadcrumbJsonLd(items: { name: string; url: string }[], baseUrl = "https://almuminun.sch.ng") {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url.startsWith("http") ? item.url : `${baseUrl}${item.url}`,
    })),
  };
}
