export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admission_counters: {
        Row: {
          enrollment_year: number
          last_sequence: number
        }
        Insert: {
          enrollment_year: number
          last_sequence?: number
        }
        Update: {
          enrollment_year?: number
          last_sequence?: number
        }
        Relationships: []
      }
      application_counters: {
        Row: {
          application_year: number
          last_sequence: number
        }
        Insert: {
          application_year: number
          last_sequence?: number
        }
        Update: {
          application_year?: number
          last_sequence?: number
        }
        Relationships: []
      }
      applications: {
        Row: {
          admin_notes: string | null
          applying_for_grade: string
          applying_for_section: Database["public"]["Enums"]["academic_section"]
          converted_student_id: string | null
          created_at: string
          date_of_birth: string
          gender: string
          id: string
          parent_email: string | null
          parent_full_name: string
          parent_phone: string
          previous_school: string | null
          reference_number: string
          residential_address: string
          status: string
          student_full_name: string
        }
        Insert: {
          admin_notes?: string | null
          applying_for_grade: string
          applying_for_section: Database["public"]["Enums"]["academic_section"]
          converted_student_id?: string | null
          created_at?: string
          date_of_birth: string
          gender: string
          id?: string
          parent_email?: string | null
          parent_full_name: string
          parent_phone: string
          previous_school?: string | null
          reference_number: string
          residential_address: string
          status?: string
          student_full_name: string
        }
        Update: {
          admin_notes?: string | null
          applying_for_grade?: string
          applying_for_section?: Database["public"]["Enums"]["academic_section"]
          converted_student_id?: string | null
          created_at?: string
          date_of_birth?: string
          gender?: string
          id?: string
          parent_email?: string | null
          parent_full_name?: string
          parent_phone?: string
          previous_school?: string | null
          reference_number?: string
          residential_address?: string
          status?: string
          student_full_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_converted_student_id_fkey"
            columns: ["converted_student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          class_id: string
          date: string
          id: string
          recorded_by: string | null
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          term_id: string
        }
        Insert: {
          class_id: string
          date: string
          id?: string
          recorded_by?: string | null
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          term_id: string
        }
        Update: {
          class_id?: string
          date?: string
          id?: string
          recorded_by?: string | null
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id?: string
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      class_teachers: {
        Row: {
          class_id: string
          id: string
          teacher_id: string
          term_id: string
        }
        Insert: {
          class_id: string
          id?: string
          teacher_id: string
          term_id: string
        }
        Update: {
          class_id?: string
          id?: string
          teacher_id?: string
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_teachers_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_teachers_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_teachers_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      class_term_remarks: {
        Row: {
          admin_comment: string | null
          class_id: string
          form_teacher_remark: string | null
          id: string
          student_id: string
          term_id: string
        }
        Insert: {
          admin_comment?: string | null
          class_id: string
          form_teacher_remark?: string | null
          id?: string
          student_id: string
          term_id: string
        }
        Update: {
          admin_comment?: string | null
          class_id?: string
          form_teacher_remark?: string | null
          id?: string
          student_id?: string
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_term_remarks_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_term_remarks_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_term_remarks_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      class_term_status: {
        Row: {
          class_id: string
          id: string
          next_term_begins: string | null
          published_at: string | null
          published_by: string | null
          status: Database["public"]["Enums"]["term_status"]
          term_id: string
        }
        Insert: {
          class_id: string
          id?: string
          next_term_begins?: string | null
          published_at?: string | null
          published_by?: string | null
          status?: Database["public"]["Enums"]["term_status"]
          term_id: string
        }
        Update: {
          class_id?: string
          id?: string
          next_term_begins?: string | null
          published_at?: string | null
          published_by?: string | null
          status?: Database["public"]["Enums"]["term_status"]
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_term_status_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_term_status_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_term_status_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          academic_section: Database["public"]["Enums"]["academic_section"]
          created_at: string
          id: string
          name: string
          session_id: string
        }
        Insert: {
          academic_section: Database["public"]["Enums"]["academic_section"]
          created_at?: string
          id?: string
          name: string
          session_id: string
        }
        Update: {
          academic_section?: Database["public"]["Enums"]["academic_section"]
          created_at?: string
          id?: string
          name?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      hifz_term_records: {
        Row: {
          adab: string | null
          created_at: string
          fluency: string | null
          hifz_end_rub: number | null
          hifz_remark: string | null
          hifz_start_rub: number | null
          id: string
          muroja_consistency: string | null
          next_term_target_rub: number | null
          next_term_target_surah: number | null
          portion_from: string | null
          portion_to: string | null
          progress_unit: string
          resumption_test_rating: string | null
          resumption_test_result: string | null
          retention: string | null
          revision_from: string | null
          revision_to: string | null
          student_id: string
          submitted_at: string | null
          submitted_by: string | null
          surah_end_count: number | null
          surah_start_count: number | null
          term_id: string
          term_target_rub: number | null
          term_target_surah: number | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          adab?: string | null
          created_at?: string
          fluency?: string | null
          hifz_end_rub?: number | null
          hifz_remark?: string | null
          hifz_start_rub?: number | null
          id?: string
          muroja_consistency?: string | null
          next_term_target_rub?: number | null
          next_term_target_surah?: number | null
          portion_from?: string | null
          portion_to?: string | null
          progress_unit?: string
          resumption_test_rating?: string | null
          resumption_test_result?: string | null
          retention?: string | null
          revision_from?: string | null
          revision_to?: string | null
          student_id: string
          submitted_at?: string | null
          submitted_by?: string | null
          surah_end_count?: number | null
          surah_start_count?: number | null
          term_id: string
          term_target_rub?: number | null
          term_target_surah?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          adab?: string | null
          created_at?: string
          fluency?: string | null
          hifz_end_rub?: number | null
          hifz_remark?: string | null
          hifz_start_rub?: number | null
          id?: string
          muroja_consistency?: string | null
          next_term_target_rub?: number | null
          next_term_target_surah?: number | null
          portion_from?: string | null
          portion_to?: string | null
          progress_unit?: string
          resumption_test_rating?: string | null
          resumption_test_result?: string | null
          retention?: string | null
          revision_from?: string | null
          revision_to?: string | null
          student_id?: string
          submitted_at?: string | null
          submitted_by?: string | null
          surah_end_count?: number | null
          surah_start_count?: number | null
          term_id?: string
          term_target_rub?: number | null
          term_target_surah?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hifz_term_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hifz_term_records_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      school_settings: {
        Row: {
          address: string
          email_primary: string
          email_secondary: string
          id: string
          phone_primary: string
          phone_secondary: string
          school_name_ar: string
          school_name_en: string
          signatures_require_published: boolean
          stamp_fill_sign_and_date: boolean
          subtitle_en: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          address?: string
          email_primary?: string
          email_secondary?: string
          id?: string
          phone_primary?: string
          phone_secondary?: string
          school_name_ar?: string
          school_name_en?: string
          signatures_require_published?: boolean
          stamp_fill_sign_and_date?: boolean
          subtitle_en?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          address?: string
          email_primary?: string
          email_secondary?: string
          id?: string
          phone_primary?: string
          phone_secondary?: string
          school_name_ar?: string
          school_name_en?: string
          signatures_require_published?: boolean
          stamp_fill_sign_and_date?: boolean
          subtitle_en?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      report_signatories: {
        Row: {
          effective_from: string
          effective_to: string | null
          id: string
          is_active: boolean
          label_ar: string
          label_en: string
          role_key: string
          storage_path: string
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          effective_from?: string
          effective_to?: string | null
          id?: string
          is_active?: boolean
          label_ar: string
          label_en: string
          role_key: string
          storage_path: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          effective_from?: string
          effective_to?: string | null
          id?: string
          is_active?: boolean
          label_ar?: string
          label_en?: string
          role_key?: string
          storage_path?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      report_signature_layout: {
        Row: {
          left_role_key: string | null
          right_role_key: string
          section_key: string
          show_stamp: boolean
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          left_role_key?: string | null
          right_role_key?: string
          section_key: string
          show_stamp?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          left_role_key?: string | null
          right_role_key?: string
          section_key?: string
          show_stamp?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      parent_students: {
        Row: {
          created_at: string
          id: string
          linked_by: string | null
          parent_id: string
          relationship: string | null
          student_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          linked_by?: string | null
          parent_id: string
          relationship?: string | null
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          linked_by?: string | null
          parent_id?: string
          relationship?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_students_linked_by_fkey"
            columns: ["linked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_students_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_students_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string | null
          category: string
          content: string
          cover_image: string | null
          created_at: string
          id: string
          is_published: boolean
          published_at: string
          slug: string
          summary: string
          title: string
        }
        Insert: {
          author_id?: string | null
          category?: string
          content: string
          cover_image?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          published_at?: string
          slug: string
          summary: string
          title: string
        }
        Update: {
          author_id?: string | null
          category?: string
          content?: string
          cover_image?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          published_at?: string
          slug?: string
          summary?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      result_restrictions: {
        Row: {
          created_at: string
          id: string
          lift_note: string | null
          lifted_at: string | null
          lifted_by: string | null
          reason: string
          restricted_at: string
          restricted_by: string | null
          source: string
          status: string
          student_id: string
          term_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          lift_note?: string | null
          lifted_at?: string | null
          lifted_by?: string | null
          reason: string
          restricted_at?: string
          restricted_by?: string | null
          source?: string
          status?: string
          student_id: string
          term_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lift_note?: string | null
          lifted_at?: string | null
          lifted_by?: string | null
          reason?: string
          restricted_at?: string
          restricted_by?: string | null
          source?: string
          status?: string
          student_id?: string
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "result_restrictions_lifted_by_fkey"
            columns: ["lifted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "result_restrictions_restricted_by_fkey"
            columns: ["restricted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "result_restrictions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "result_restrictions_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          job_title: string | null
          login_email_is_placeholder: boolean
          must_change_password: boolean
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          section_scope:
            | Database["public"]["Enums"]["admin_section_scope"]
            | null
        }
        Insert: {
          created_at?: string
          full_name: string
          id: string
          job_title?: string | null
          login_email_is_placeholder?: boolean
          must_change_password?: boolean
          phone?: string | null
          role: Database["public"]["Enums"]["user_role"]
          section_scope?:
            | Database["public"]["Enums"]["admin_section_scope"]
            | null
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          job_title?: string | null
          login_email_is_placeholder?: boolean
          must_change_password?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          section_scope?:
            | Database["public"]["Enums"]["admin_section_scope"]
            | null
        }
        Relationships: []
      }
      section_subjects: {
        Row: {
          academic_section: Database["public"]["Enums"]["academic_section"]
          code: string
          created_at: string
          id: string
          is_active: boolean
          selected_by: string | null
          subject_id: string
        }
        Insert: {
          academic_section: Database["public"]["Enums"]["academic_section"]
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          selected_by?: string | null
          subject_id: string
        }
        Update: {
          academic_section?: Database["public"]["Enums"]["academic_section"]
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          selected_by?: string | null
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "section_subjects_selected_by_fkey"
            columns: ["selected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "section_subjects_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          created_at: string
          id: string
          is_current: boolean
          label: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_current?: boolean
          label: string
        }
        Update: {
          created_at?: string
          id?: string
          is_current?: boolean
          label?: string
        }
        Relationships: []
      }
      student_subject_enrollments: {
        Row: {
          class_id: string
          id: string
          is_active: boolean
          section_subject_id: string
          student_id: string
          term_id: string
        }
        Insert: {
          class_id: string
          id?: string
          is_active?: boolean
          section_subject_id: string
          student_id: string
          term_id: string
        }
        Update: {
          class_id?: string
          id?: string
          is_active?: boolean
          section_subject_id?: string
          student_id?: string
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_subject_enrollments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_enrollments_section_subject_id_fkey"
            columns: ["section_subject_id"]
            isOneToOne: false
            referencedRelation: "section_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_enrollments_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      student_status_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          id: string
          new_status: string
          old_status: string
          reason: string
          student_id: string
        }
        Insert: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_status: string
          old_status: string
          reason: string
          student_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_status?: string
          old_status?: string
          reason?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_status_history_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          admission_number: string
          class_id: string | null
          created_at: string
          enrollment_year: number
          full_name: string
          id: string
          status: string
          status_changed_at: string | null
          status_changed_by: string | null
          status_reason: string | null
        }
        Insert: {
          admission_number: string
          class_id?: string | null
          created_at?: string
          enrollment_year: number
          full_name: string
          id?: string
          status?: string
          status_changed_at?: string | null
          status_changed_by?: string | null
          status_reason?: string | null
        }
        Update: {
          admission_number?: string
          class_id?: string | null
          created_at?: string
          enrollment_year?: number
          full_name?: string
          id?: string
          status?: string
          status_changed_at?: string | null
          status_changed_by?: string | null
          status_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_status_changed_by_fkey"
            columns: ["status_changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subject_scores: {
        Row: {
          ca1: number | null
          ca2: number | null
          exam: number | null
          id: string
          recorded_by: string | null
          remark: string | null
          section_subject_id: string
          student_id: string
          term_id: string
          total: number | null
          updated_at: string
        }
        Insert: {
          ca1?: number | null
          ca2?: number | null
          exam?: number | null
          id?: string
          recorded_by?: string | null
          remark?: string | null
          section_subject_id: string
          student_id: string
          term_id: string
          total?: number | null
          updated_at?: string
        }
        Update: {
          ca1?: number | null
          ca2?: number | null
          exam?: number | null
          id?: string
          recorded_by?: string | null
          remark?: string | null
          section_subject_id?: string
          student_id?: string
          term_id?: string
          total?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subject_scores_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_scores_section_subject_id_fkey"
            columns: ["section_subject_id"]
            isOneToOne: false
            referencedRelation: "section_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_scores_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          abbreviation: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          name_ar: string | null
        }
        Insert: {
          abbreviation: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          name_ar?: string | null
        }
        Update: {
          abbreviation?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          name_ar?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subjects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_subject_assignments: {
        Row: {
          class_id: string
          id: string
          is_submitted: boolean
          section_subject_id: string
          submitted_at: string | null
          submitted_by: string | null
          teacher_id: string
          term_id: string
        }
        Insert: {
          class_id: string
          id?: string
          is_submitted?: boolean
          section_subject_id: string
          submitted_at?: string | null
          submitted_by?: string | null
          teacher_id: string
          term_id: string
        }
        Update: {
          class_id?: string
          id?: string
          is_submitted?: boolean
          section_subject_id?: string
          submitted_at?: string | null
          submitted_by?: string | null
          teacher_id?: string
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_subject_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_subject_assignments_section_subject_id_fkey"
            columns: ["section_subject_id"]
            isOneToOne: false
            referencedRelation: "section_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_subject_assignments_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_subject_assignments_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_subject_assignments_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      terms: {
        Row: {
          ends_on: string | null
          id: string
          is_current: boolean
          name: Database["public"]["Enums"]["term_name"]
          next_term_begins: string | null
          session_id: string
          starts_on: string | null
        }
        Insert: {
          ends_on?: string | null
          id?: string
          is_current?: boolean
          name: Database["public"]["Enums"]["term_name"]
          next_term_begins?: string | null
          session_id: string
          starts_on?: string | null
        }
        Update: {
          ends_on?: string | null
          id?: string
          is_current?: boolean
          name?: Database["public"]["Enums"]["term_name"]
          next_term_begins?: string | null
          session_id?: string
          starts_on?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "terms_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      active_students: {
        Row: {
          admission_number: string
          class_id: string | null
          created_at: string
          enrollment_year: number
          full_name: string
          id: string
          status: string
          status_changed_at: string | null
          status_changed_by: string | null
          status_reason: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_can_access_section:
        | {
            Args: {
              p_academic_section: Database["public"]["Enums"]["academic_section"]
            }
            Returns: boolean
          }
        | {
            Args: {
              p_academic_section: Database["public"]["Enums"]["academic_section"]
              p_section_scope: Database["public"]["Enums"]["admin_section_scope"]
            }
            Returns: boolean
          }
      batch_assign_subject_teachers: {
        Args: {
          p_class_id: string
          p_mode: string
          p_section_subject_ids: string[]
          p_teacher_id: string
          p_term_id: string
        }
        Returns: Json
      }
      bulk_enroll_students: {
        Args: { p_students: Json }
        Returns: Json
      }
      bulk_graduate_students: {
        Args: { p_reason: string; p_student_ids: string[] }
        Returns: Json
      }
      can_manage_result_restrictions: { Args: never; Returns: boolean }
      can_manage_student_status: { Args: never; Returns: boolean }
      change_student_status: {
        Args: { p_new_status: string; p_reason: string; p_student_id: string }
        Returns: Json
      }
      class_hifz_is_complete: {
        Args: { p_class_id: string; p_term_id: string }
        Returns: boolean
      }
      reopen_class_hifz_records: {
        Args: { p_class_id: string; p_term_id: string }
        Returns: undefined
      }
      submit_class_hifz_records: {
        Args: { p_class_id: string; p_term_id: string }
        Returns: Json
      }
      generate_admission_number: { Args: { p_year: number }; Returns: string }
      generate_application_reference: {
        Args: { p_year: number }
        Returns: string
      }
      get_application_status: {
        Args: { p_parent_phone: string; p_reference_number: string }
        Returns: Json
      }
      get_parent_student_restrictions: {
        Args: { p_student_id: string }
        Returns: {
          id: string
          reason: string
          restricted_at: string
          student_id: string
          term_id: string
        }[]
      }
      is_admin: { Args: never; Returns: boolean }
      is_initial_setup_required: { Args: never; Returns: boolean }
      is_result_restricted: {
        Args: { p_student_id: string; p_term_id: string }
        Returns: boolean
      }
      publish_class_term_results: {
        Args: {
          p_class_id: string
          p_next_term_begins?: string
          p_term_id: string
        }
        Returns: undefined
      }
      reopen_subject_assignment: {
        Args: { p_assignment_id: string }
        Returns: undefined
      }
      seed_default_catalog_and_offerings: { Args: never; Returns: Json }
      set_active_session_and_term: {
        Args: { p_session_id: string; p_term_id: string }
        Returns: undefined
      }
      submit_subject_scores: {
        Args: { p_assignment_id: string }
        Returns: undefined
      }
      unpublish_class_term_results: {
        Args: { p_class_id: string; p_term_id: string }
        Returns: undefined
      }
    }
    Enums: {
      academic_section: "primary" | "jss" | "sss" | "daarul_quran"
      admin_section_scope: "primary" | "secondary" | "daarul_quran"
      attendance_status: "present" | "absent" | "late" | "excused"
      term_name: "first" | "second" | "third"
      term_status: "scores_pending" | "scores_complete" | "published"
      user_role: "admin" | "teacher" | "parent"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      academic_section: ["primary", "jss", "sss", "daarul_quran"],
      admin_section_scope: ["primary", "secondary", "daarul_quran"],
      attendance_status: ["present", "absent", "late", "excused"],
      term_name: ["first", "second", "third"],
      term_status: ["scores_pending", "scores_complete", "published"],
      user_role: ["admin", "teacher", "parent"],
    },
  },
} as const
