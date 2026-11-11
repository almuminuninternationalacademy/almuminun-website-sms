# Al-Mu’minun Teacher Mobile App (Phase 9)

Offline-first Flutter mobile application for teachers and form masters at **Al-Mu’minun International Academy**, consuming the centralized Supabase backend built in Phases 1–5.

---

## 🎯 Architectural Purpose & Design (from `PROJECT_CONTEXT.md`)

In low-connectivity environments (such as parts of Kwamba, Suleja), teachers need to record attendance and enter scores without interruption:
1. **Form Masters (`class_teachers`):** Record daily morning attendance registers, manage subject enrollments, and enter term remarks offline.
2. **Subject Teachers (`teacher_subject_assignments`):** Enter CA1 (0–20), CA2 (0–20), and Examination (0–60) marks offline with local draft persistence and validation before submission.
3. **Offline Sync Engine:** Uses **Hive** key-value storage and **connectivity_plus** to queue mutations locally and automatically synchronize with Supabase PostgreSQL RPCs (`submit_subject_scores`, attendance upserts) when network connectivity is re-established.

---

## 📦 Planned Dependencies (`pubspec.yaml`)

| Category | Package | Purpose |
| :--- | :--- | :--- |
| **Backend & Auth** | `supabase_flutter: ^2.8.0` | Supabase client for Postgres, Auth, and RLS policies |
| **Offline Persistence** | `hive: ^2.2.3`, `hive_flutter: ^1.1.0` | Lightweight, fast local NoSQL storage for attendance and scoresheets |
| **Connectivity** | `connectivity_plus: ^6.1.1` | Network state listener for offline-to-online sync queue |
| **Secure Storage** | `flutter_secure_storage: ^9.2.2` | Keychain/Keystore token encryption |
| **State Management** | `flutter_riverpod: ^2.6.1` | Compile-safe reactive state management |
| **Routing** | `go_router: ^14.6.2` | Declarative URL-friendly routing |
| **Typography & UI** | `google_fonts: ^6.2.1` | Plus Jakarta Sans, IBM Plex Sans Arabic, Amiri (Brand tokens) |
| **Icons** | `lucide_icons: ^0.257.0` | Lucide icon set matching the web portal |
| **Localization** | `intl: ^0.19.0` | Bilingual date/time, numbers, and Arabic-Indic support |

---

## 🚀 Setup Instructions

1. **Install Flutter SDK (if not already installed):**
   - Download the official Flutter Windows bundle from [flutter.dev](https://docs.flutter.dev/get-started/install/windows).
   - Extract to `C:\development\flutter` (or a directory of your choice).
   - Add `C:\development\flutter\bin` to your User Environment `PATH`.

2. **Verify Installation:**
   ```bash
   flutter doctor
   ```

3. **Install Dependencies:**
   ```bash
   cd mobile
   flutter pub get
   ```

