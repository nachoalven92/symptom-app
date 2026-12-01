export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      symptom_profiles: {
        Row: {
          user_id: string;
          email: string;
          name: string;
          lang: string;
          meds: Json;
          reminders: Json;
          med_reminders: Json | null;
          pin_enabled: boolean;
          pin_hash: string | null;
          onboarded: boolean;
          data_notice_seen: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          email: string;
          name?: string;
          lang?: string;
          meds?: Json;
          reminders?: Json;
          med_reminders?: Json | null;
          pin_enabled?: boolean;
          pin_hash?: string | null;
          onboarded?: boolean;
          data_notice_seen?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          email?: string;
          name?: string;
          lang?: string;
          meds?: Json;
          reminders?: Json;
          med_reminders?: Json | null;
          pin_enabled?: boolean;
          pin_hash?: string | null;
          onboarded?: boolean;
          data_notice_seen?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      symptom_daily_logs: {
        Row: {
          id: string;
          user_id: string;
          log_date: string;
          wellbeing: number;
          symptoms: Json;
          sleep: string | null;
          stress: string | null;
          meds_taken: Json;
          extra_meds: string | null;
          note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          log_date: string;
          wellbeing: number;
          symptoms?: Json;
          sleep?: string | null;
          stress?: string | null;
          meds_taken?: Json;
          extra_meds?: string | null;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          log_date?: string;
          wellbeing?: number;
          symptoms?: Json;
          sleep?: string | null;
          stress?: string | null;
          meds_taken?: Json;
          extra_meds?: string | null;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
