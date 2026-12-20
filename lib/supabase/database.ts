/**
 * Supabase database types — generated from project ndkaxmzikmbubnnnkeyp
 * via the Supabase MCP `generate_typescript_types` tool (PostgREST 17.2).
 * Regenerate after schema changes; keep the five table shapes in sync
 * with supabase/migrations/.
 */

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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          byo_key_encrypted: string | null
          byo_provider: string | null
          daily_limit: number
          last_search_day: string | null
          searches_today: number
          tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          byo_key_encrypted?: string | null
          byo_provider?: string | null
          daily_limit?: number
          last_search_day?: string | null
          searches_today?: number
          tier?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          byo_key_encrypted?: string | null
          byo_provider?: string | null
          daily_limit?: number
          last_search_day?: string | null
          searches_today?: number
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_picks: {
        Row: {
          created_at: string
          id: string
          pick_date: string
          position: number
          product: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          pick_date?: string
          position: number
          product: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          pick_date?: string
          position?: number
          product?: NonNullable<Json>
        }
        Relationships: []
      }
      playbooks: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          result_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string
          result_id: string
          updated_at?: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          result_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "playbooks_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: true
            referencedRelation: "search_results"
            referencedColumns: ["id"]
          },
        ]
      }
      search_results: {
        Row: {
          comparable_url: string
          competition_score: number
          created_at: string
          id: string
          image_url: string
          margin_pct: number
          name: string
          net_profit_per_unit: number
          opportunity_score: number
          position: number
          run_id: string
          suggested_price: number
          supplier: string
          supplier_url: string
          trend: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          comparable_url?: string
          competition_score: number
          created_at?: string
          id?: string
          image_url?: string
          margin_pct: number
          name: string
          net_profit_per_unit: number
          opportunity_score: number
          position: number
          run_id: string
          suggested_price: number
          supplier: string
          supplier_url?: string
          trend?: NonNullable<Json>
        }
        Update: {
          comparable_url?: string
          competition_score?: number
          created_at?: string
          id?: string
          image_url?: string
          margin_pct?: number
          name?: string
          net_profit_per_unit?: number
          opportunity_score?: number
          position?: number
          run_id?: string
          suggested_price?: number
          supplier?: string
          supplier_url?: string
          trend?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "search_results_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "search_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      search_runs: {
        Row: {
          created_at: string
          current_step: number
          id: string
          query: string
          results_count: number | null
          status: string
          step_detail: string | null
          top_product: string | null
          top_product_image: string | null
          top_score: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_step?: number
          id?: string
          query: string
          results_count?: number | null
          status?: string
          step_detail?: string | null
          top_product?: string | null
          top_product_image?: string | null
          top_score?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_step?: number
          id?: string
          query?: string
          results_count?: number | null
          status?: string
          step_detail?: string | null
          top_product?: string | null
          top_product_image?: string | null
          top_score?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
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
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
          DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Enums"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["CompositeTypes"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaTableNameOrOptions]
    : never

export type CompositeTypes<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["CompositeTypes"] & DefaultSchema["Enums"])
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["CompositeTypes"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Enums"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["CompositeTypes"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Enums"])[CompositeTypeName]
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["CompositeTypes"] &
          DefaultSchema["Enums"])
    ? (DefaultSchema["CompositeTypes"] & DefaultSchema["Enums"])[DefaultSchemaTableNameOrOptions]
    : never
