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
          published_at: string | null
          published_by: string | null
          status: Database["public"]["Enums"]["term_status"]
          term_id: string
        }
        Insert: {
          class_id: string
          id?: string
          published_at?: string | null
          published_by?: string | null
          status?: Database["public"]["Enums"]["term_status"]
          term_id: string
        }
        Update: {
          class_id?: string
          id?: string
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
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          job_title: string | null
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
      students: {
        Row: {
          admission_number: string
          class_id: string | null
          created_at: string
          enrollment_year: number
          full_name: string
          id: string
        }
        Insert: {
          admission_number: string
          class_id?: string | null
          created_at?: string
          enrollment_year: number
          full_name: string
          id?: string
        }
        Update: {
          admission_number?: string
          class_id?: string | null
          created_at?: string
          enrollment_year?: number
          full_name?: string
          id?: string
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
        }
        Insert: {
          abbreviation: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
        }
        Update: {
          abbreviation?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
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
          section_subject_id: string
          teacher_id: string
          term_id: string
        }
        Insert: {
          class_id: string
          id?: string
          section_subject_id: string
          teacher_id: string
          term_id: string
        }
        Update: {
          class_id?: string
          id?: string
          section_subject_id?: string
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
          name: Database["public"]["Enums"]["term_name"]
          session_id: string
          starts_on: string | null
        }
        Insert: {
          ends_on?: string | null
          id?: string
          name: Database["public"]["Enums"]["term_name"]
          session_id: string
          starts_on?: string | null
        }
        Update: {
          ends_on?: string | null
          id?: string
          name?: Database["public"]["Enums"]["term_name"]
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
      [_ in never]: never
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
      generate_admission_number: { Args: { p_year: number }; Returns: string }
      is_admin: { Args: never; Returns: boolean }
    }
    Enums: {
      academic_section: "primary" | "jss" | "sss"
      admin_section_scope: "primary" | "secondary"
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
      academic_section: ["primary", "jss", "sss"],
      admin_section_scope: ["primary", "secondary"],
      attendance_status: ["present", "absent", "late", "excused"],
      term_name: ["first", "second", "third"],
      term_status: ["scores_pending", "scores_complete", "published"],
      user_role: ["admin", "teacher", "parent"],
    },
  },
} as const
