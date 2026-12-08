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
      batches: {
        Row: {
          ai_yield_prediction: string | null
          batch_code: string
          bird_type: string
          created_at: string
          current_bird_count: number
          expected_harvest_date: string
          farmer_id: string
          id: string
          initial_chick_count: number
          start_date: string
          status: string
        }
        ComputedFields: never
        Insert: {
          ai_yield_prediction?: string | null
          batch_code?: string
          bird_type?: string
          created_at?: string
          current_bird_count: number
          expected_harvest_date?: string
          farmer_id: string
          id?: string
          initial_chick_count: number
          start_date?: string
          status?: string
        }
        Update: {
          ai_yield_prediction?: string | null
          batch_code?: string
          bird_type?: string
          created_at?: string
          current_bird_count?: number
          expected_harvest_date?: string
          farmer_id?: string
          id?: string
          initial_chick_count?: number
          start_date?: string
          status?: string
        }
        Relationships: []
      }
      daily_briefing_runs: {
        Row: {
          attempts: number
          briefing_date: string
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          lease_expires_at: string | null
          status: string
          summary: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          briefing_date: string
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          lease_expires_at?: string | null
          status?: string
          summary?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          briefing_date?: string
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          lease_expires_at?: string | null
          status?: string
          summary?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      daily_briefing_state: {
        Row: {
          id: boolean
          pause_kind: string | null
          paused_reason: string | null
          paused_until: string | null
          recipient_email: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          pause_kind?: string | null
          paused_reason?: string | null
          paused_until?: string | null
          recipient_email: string
          updated_at?: string
        }
        Update: {
          id?: boolean
          pause_kind?: string | null
          paused_reason?: string | null
          paused_until?: string | null
          recipient_email?: string
          updated_at?: string
        }
        Relationships: []
      }
      daily_logs: {
        Row: {
          anomaly_flags: string[]
          avg_weight_grams: number | null
          batch_id: string
          created_at: string
          day_number: number
          feed_used_kg: number
          id: string
          log_date: string
          mortality_count: number
          notes: string | null
          water_intake_liters: number | null
        }
        ComputedFields: never
        Insert: {
          anomaly_flags?: string[]
          avg_weight_grams?: number | null
          batch_id: string
          created_at?: string
          day_number: number
          feed_used_kg?: number
          id?: string
          log_date?: string
          mortality_count?: number
          notes?: string | null
          water_intake_liters?: number | null
        }
        Update: {
          anomaly_flags?: string[]
          avg_weight_grams?: number | null
          batch_id?: string
          created_at?: string
          day_number?: number
          feed_used_kg?: number
          id?: string
          log_date?: string
          mortality_count?: number
          notes?: string | null
          water_intake_liters?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_logs_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      financing_accounts: {
        Row: {
          batch_id: string
          created_at: string
          credit_limit_ugx: number
          farmer_id: string
          id: string
          status: string
          total_disbursed_ugx: number
          total_repaid_ugx: number
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          credit_limit_ugx?: number
          farmer_id: string
          id?: string
          status?: string
          total_disbursed_ugx?: number
          total_repaid_ugx?: number
        }
        Update: {
          batch_id?: string
          created_at?: string
          credit_limit_ugx?: number
          farmer_id?: string
          id?: string
          status?: string
          total_disbursed_ugx?: number
          total_repaid_ugx?: number
        }
        Relationships: [
          {
            foreignKeyName: "financing_accounts_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: true
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      input_transactions: {
        Row: {
          created_at: string
          farmer_otp_verified: boolean
          financing_id: string
          id: string
          item_type: string
          quantity: number
          total_cost_ugx: number | null
          unit_cost_ugx: number
          voucher_otp: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          farmer_otp_verified?: boolean
          financing_id: string
          id?: string
          item_type: string
          quantity: number
          total_cost_ugx?: never
          unit_cost_ugx: number
          voucher_otp?: string
        }
        Update: {
          created_at?: string
          farmer_otp_verified?: boolean
          financing_id?: string
          id?: string
          item_type?: string
          quantity?: number
          total_cost_ugx?: never
          unit_cost_ugx?: number
          voucher_otp?: string
        }
        Relationships: [
          {
            foreignKeyName: "input_transactions_financing_id_fkey"
            columns: ["financing_id"]
            isOneToOne: false
            referencedRelation: "financing_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      market_orders: {
        Row: {
          actual_birds_collected: number | null
          agreed_price_per_kg_ugx: number
          batch_id: string
          buyer_id: string
          created_at: string
          gross_payout_ugx: number | null
          id: string
          loan_deduction_ugx: number | null
          momo_transaction_ref: string | null
          net_farmer_payout_ugx: number | null
          pickup_date: string
          settled_at: string | null
          status: string
          total_weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          actual_birds_collected?: number | null
          agreed_price_per_kg_ugx: number
          batch_id: string
          buyer_id: string
          created_at?: string
          gross_payout_ugx?: number | null
          id?: string
          loan_deduction_ugx?: number | null
          momo_transaction_ref?: string | null
          net_farmer_payout_ugx?: number | null
          pickup_date: string
          settled_at?: string | null
          status?: string
          total_weight_kg?: number | null
        }
        Update: {
          actual_birds_collected?: number | null
          agreed_price_per_kg_ugx?: number
          batch_id?: string
          buyer_id?: string
          created_at?: string
          gross_payout_ugx?: number | null
          id?: string
          loan_deduction_ugx?: number | null
          momo_transaction_ref?: string | null
          net_farmer_payout_ugx?: number | null
          pickup_date?: string
          settled_at?: string | null
          status?: string
          total_weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "market_orders_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      problem_tickets: {
        Row: {
          ai_diagnosis_summary: string | null
          ai_first_aid: string | null
          assigned_vet_id: string | null
          batch_id: string
          category: string
          created_at: string
          field_visit_date: string | null
          id: string
          media_urls: NonNullable<Json>
          reported_by: string
          resolved_at: string | null
          severity: string
          status: string
          symptoms: string
          vet_prescription: string | null
        }
        ComputedFields: never
        Insert: {
          ai_diagnosis_summary?: string | null
          ai_first_aid?: string | null
          assigned_vet_id?: string | null
          batch_id: string
          category?: string
          created_at?: string
          field_visit_date?: string | null
          id?: string
          media_urls?: NonNullable<Json>
          reported_by: string
          resolved_at?: string | null
          severity?: string
          status?: string
          symptoms: string
          vet_prescription?: string | null
        }
        Update: {
          ai_diagnosis_summary?: string | null
          ai_first_aid?: string | null
          assigned_vet_id?: string | null
          batch_id?: string
          category?: string
          created_at?: string
          field_visit_date?: string | null
          id?: string
          media_urls?: NonNullable<Json>
          reported_by?: string
          resolved_at?: string | null
          severity?: string
          status?: string
          symptoms?: string
          vet_prescription?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "problem_tickets_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          district: string | null
          full_name: string
          gps_lat: number | null
          gps_lng: number | null
          id: string
          is_verified: boolean
          momo_number: string | null
          momo_provider: string | null
          national_id: string | null
          phone_number: string | null
          village: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          district?: string | null
          full_name?: string
          gps_lat?: number | null
          gps_lng?: number | null
          id: string
          is_verified?: boolean
          momo_number?: string | null
          momo_provider?: string | null
          national_id?: string | null
          phone_number?: string | null
          village?: string | null
        }
        Update: {
          created_at?: string
          district?: string | null
          full_name?: string
          gps_lat?: number | null
          gps_lng?: number | null
          id?: string
          is_verified?: boolean
          momo_number?: string | null
          momo_provider?: string | null
          national_id?: string | null
          phone_number?: string | null
          village?: string | null
        }
        Relationships: []
      }
      supply_orders: {
        Row: {
          created_at: string
          delivery_location: string
          id: string
          item_description: string
          item_type: string
          notes: string | null
          order_code: string
          preferred_date: string | null
          quantity: number
          requester_id: string
          status: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_location: string
          id?: string
          item_description: string
          item_type: string
          notes?: string | null
          order_code?: string
          preferred_date?: string | null
          quantity: number
          requester_id: string
          status?: string
          unit: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          delivery_location?: string
          id?: string
          item_description?: string
          item_type?: string
          notes?: string | null
          order_code?: string
          preferred_date?: string | null
          quantity?: number
          requester_id?: string
          status?: string
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vaccination_schedules: {
        Row: {
          administration_method: string
          batch_id: string
          completed_at: string | null
          id: string
          is_completed: boolean
          scheduled_date: string
          vaccine_name: string
        }
        ComputedFields: never
        Insert: {
          administration_method: string
          batch_id: string
          completed_at?: string | null
          id?: string
          is_completed?: boolean
          scheduled_date: string
          vaccine_name: string
        }
        Update: {
          administration_method?: string
          batch_id?: string
          completed_at?: string | null
          id?: string
          is_completed?: boolean
          scheduled_date?: string
          vaccine_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "vaccination_schedules_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      acquire_daily_briefing: {
        Args: { _briefing_date: string }
        Returns: {
          acquired: boolean
          run_id: string
          run_status: string
        }[]
      }
      can_access_batch: { Args: { _batch_id: string }; Returns: boolean }
      daily_briefing_metrics: {
        Args: { _end: string; _start: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      list_buyer_locations: {
        Args: Record<PropertyKey, never>
        Returns: {
          district: string
          full_name: string
          gps_lat: number
          gps_lng: number
          id: string
        }[]
      }
      list_vets: {
        Args: Record<PropertyKey, never>
        Returns: {
          district: string
          full_name: string
          id: string
        }[]
      }
      redeem_voucher: {
        Args: { _otp: string; _tx_id: string }
        Returns: boolean
      }
      settle_market_order: {
        Args: { _birds: number; _order_id: string; _weight_kg: number }
        Returns: {
          actual_birds_collected: number | null
          agreed_price_per_kg_ugx: number
          batch_id: string
          buyer_id: string
          created_at: string
          gross_payout_ugx: number | null
          id: string
          loan_deduction_ugx: number | null
          momo_transaction_ref: string | null
          net_farmer_payout_ugx: number | null
          pickup_date: string
          settled_at: string | null
          status: string
          total_weight_kg: number | null
        }
        SetofOptions: {
          from: "*"
          to: "market_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role: "farmer" | "vet" | "field_officer" | "buyer" | "admin"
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
      app_role: ["farmer", "vet", "field_officer", "buyer", "admin"],
    },
  },
} as const
