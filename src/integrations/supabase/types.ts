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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      bot_sessions: {
        Row: {
          chat_id: number
          created_at: string
          data: Json | null
          id: string
          state: string
          telegram_user_id: number
          updated_at: string
        }
        Insert: {
          chat_id: number
          created_at?: string
          data?: Json | null
          id?: string
          state?: string
          telegram_user_id: number
          updated_at?: string
        }
        Update: {
          chat_id?: number
          created_at?: string
          data?: Json | null
          id?: string
          state?: string
          telegram_user_id?: number
          updated_at?: string
        }
        Relationships: []
      }
      bot_tokens: {
        Row: {
          bot_name: string
          bot_username: string | null
          created_at: string
          id: string
          is_active: boolean
          token: string
        }
        Insert: {
          bot_name?: string
          bot_username?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          token: string
        }
        Update: {
          bot_name?: string
          bot_username?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          token?: string
        }
        Relationships: []
      }
      contestants: {
        Row: {
          channel_message_id: number | null
          contest_id: string
          created_at: string
          description: string | null
          id: string
          name: string
          telegram_user_id: number | null
        }
        Insert: {
          channel_message_id?: number | null
          contest_id: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          telegram_user_id?: number | null
        }
        Update: {
          channel_message_id?: number | null
          contest_id?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          telegram_user_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "contestants_contest_id_fkey"
            columns: ["contest_id"]
            isOneToOne: false
            referencedRelation: "contests"
            referencedColumns: ["id"]
          },
        ]
      }
      contests: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          multi_vote_detection: boolean
          name: string
          required_channel: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          multi_vote_detection?: boolean
          name: string
          required_channel?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          multi_vote_detection?: boolean
          name?: string
          required_channel?: string | null
        }
        Relationships: []
      }
      ip_logs: {
        Row: {
          contest_id: string | null
          created_at: string
          fingerprint: string | null
          id: string
          ip_address: string
          language: string | null
          platform: string | null
          screen_resolution: string | null
          telegram_user_id: number
          timezone: string | null
          user_agent: string | null
        }
        Insert: {
          contest_id?: string | null
          created_at?: string
          fingerprint?: string | null
          id?: string
          ip_address: string
          language?: string | null
          platform?: string | null
          screen_resolution?: string | null
          telegram_user_id: number
          timezone?: string | null
          user_agent?: string | null
        }
        Update: {
          contest_id?: string | null
          created_at?: string
          fingerprint?: string | null
          id?: string
          ip_address?: string
          language?: string | null
          platform?: string | null
          screen_resolution?: string | null
          telegram_user_id?: number
          timezone?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ip_logs_contest_id_fkey"
            columns: ["contest_id"]
            isOneToOne: false
            referencedRelation: "contests"
            referencedColumns: ["id"]
          },
        ]
      }
      required_channels: {
        Row: {
          channel_id: string
          channel_name: string
          channel_type: string
          created_at: string
          id: string
          invite_link: string | null
        }
        Insert: {
          channel_id: string
          channel_name: string
          channel_type?: string
          created_at?: string
          id?: string
          invite_link?: string | null
        }
        Update: {
          channel_id?: string
          channel_name?: string
          channel_type?: string
          created_at?: string
          id?: string
          invite_link?: string | null
        }
        Relationships: []
      }
      votes: {
        Row: {
          contest_id: string
          contestant_id: string
          created_at: string
          fingerprint: string | null
          flag_reason: string | null
          id: string
          ip_address: string | null
          is_flagged: boolean
          telegram_first_name: string | null
          telegram_user_id: number
          telegram_username: string | null
          user_agent: string | null
        }
        Insert: {
          contest_id: string
          contestant_id: string
          created_at?: string
          fingerprint?: string | null
          flag_reason?: string | null
          id?: string
          ip_address?: string | null
          is_flagged?: boolean
          telegram_first_name?: string | null
          telegram_user_id: number
          telegram_username?: string | null
          user_agent?: string | null
        }
        Update: {
          contest_id?: string
          contestant_id?: string
          created_at?: string
          fingerprint?: string | null
          flag_reason?: string | null
          id?: string
          ip_address?: string | null
          is_flagged?: boolean
          telegram_first_name?: string | null
          telegram_user_id?: number
          telegram_username?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "votes_contest_id_fkey"
            columns: ["contest_id"]
            isOneToOne: false
            referencedRelation: "contests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "votes_contestant_id_fkey"
            columns: ["contestant_id"]
            isOneToOne: false
            referencedRelation: "contestants"
            referencedColumns: ["id"]
          },
        ]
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
