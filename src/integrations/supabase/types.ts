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
      class_groups: {
        Row: {
          active: boolean
          id: string
          name: string
        }
        Insert: {
          active?: boolean
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          id?: string
          name?: string
        }
        Relationships: []
      }
      inventory: {
        Row: {
          break_id: string
          id: string
          item_id: string
          stock: number
        }
        Insert: {
          break_id: string
          id?: string
          item_id: string
          stock?: number
        }
        Update: {
          break_id?: string
          id?: string
          item_id?: string
          stock?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          active: boolean
          category: string
          created_at: string
          emoji: string
          halal: boolean
          heatable: boolean
          hot_extra: number
          id: string
          name: string
          name_ar: string
          name_fr: string
          price: number
          shop_id: string
          tags: string[]
        }
        Insert: {
          active?: boolean
          category: string
          created_at?: string
          emoji: string
          halal?: boolean
          heatable?: boolean
          hot_extra?: number
          id: string
          name: string
          name_ar: string
          name_fr: string
          price: number
          shop_id: string
          tags?: string[]
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          emoji?: string
          halal?: boolean
          heatable?: boolean
          hot_extra?: number
          id?: string
          name?: string
          name_ar?: string
          name_fr?: string
          price?: number
          shop_id?: string
          tags?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          hot: boolean
          id: string
          item_id: string
          order_id: string
          quantity: number
          shop_id: string
          unit_price: number
        }
        Insert: {
          hot?: boolean
          id?: string
          item_id: string
          order_id: string
          quantity: number
          shop_id: string
          unit_price: number
        }
        Update: {
          hot?: boolean
          id?: string
          item_id?: string
          order_id?: string
          quantity?: number
          shop_id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          break_id: string
          created_at: string
          id: string
          idempotency_key: string
          pickup_code: string
          status: string
          student_id: string
          total: number
        }
        Insert: {
          break_id: string
          created_at?: string
          id?: string
          idempotency_key: string
          pickup_code: string
          status?: string
          student_id: string
          total: number
        }
        Update: {
          break_id?: string
          created_at?: string
          id?: string
          idempotency_key?: string
          pickup_code?: string
          status?: string
          student_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pickup_events: {
        Row: {
          id: string
          method: string
          order_id: string
          picked_at: string
          staff_name: string
        }
        Insert: {
          id?: string
          method: string
          order_id: string
          picked_at?: string
          staff_name: string
        }
        Update: {
          id?: string
          method?: string
          order_id?: string
          picked_at?: string
          staff_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "pickup_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          class_tag: string | null
          created_at: string
          display_name: string | null
          id: string
          phone: string | null
          shop_id: string | null
          student_id: string | null
          updated_at: string
        }
        Insert: {
          class_tag?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          phone?: string | null
          shop_id?: string | null
          student_id?: string | null
          updated_at?: string
        }
        Update: {
          class_tag?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          phone?: string | null
          shop_id?: string | null
          student_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      schedules: {
        Row: {
          active: boolean
          ends_at: string
          group_id: string
          id: string
          label: string
          starts_at: string
          weekday: number
        }
        Insert: {
          active?: boolean
          ends_at: string
          group_id: string
          id?: string
          label: string
          starts_at: string
          weekday: number
        }
        Update: {
          active?: boolean
          ends_at?: string
          group_id?: string
          id?: string
          label?: string
          starts_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "schedules_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "class_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      shops: {
        Row: {
          active: boolean
          contract_approved: boolean
          created_at: string
          cutoff_minutes: number
          halal_approved: boolean
          id: string
          name: string
        }
        Insert: {
          active?: boolean
          contract_approved?: boolean
          created_at?: string
          cutoff_minutes?: number
          halal_approved?: boolean
          id: string
          name: string
        }
        Update: {
          active?: boolean
          contract_approved?: boolean
          created_at?: string
          cutoff_minutes?: number
          halal_approved?: boolean
          id?: string
          name?: string
        }
        Relationships: []
      }
      student_allowlist: {
        Row: {
          class_tag: string | null
          display_name: string | null
          enabled: boolean
          imported_at: string
          student_id: string
        }
        Insert: {
          class_tag?: string | null
          display_name?: string | null
          enabled?: boolean
          imported_at?: string
          student_id: string
        }
        Update: {
          class_tag?: string | null
          display_name?: string | null
          enabled?: boolean
          imported_at?: string
          student_id?: string
        }
        Relationships: []
      }
      suborders: {
        Row: {
          id: string
          order_id: string
          shop_id: string
          status: string
        }
        Insert: {
          id?: string
          order_id: string
          shop_id: string
          status?: string
        }
        Update: {
          id?: string
          order_id?: string
          shop_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "suborders_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suborders_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["breakbite_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["breakbite_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["breakbite_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      upcoming_breaks: {
        Row: {
          active: boolean | null
          ends_at: string | null
          group_id: string | null
          id: string | null
          label: string | null
          starts_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schedules_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "class_groups"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_assign_role: {
        Args: {
          p_role: Database["public"]["Enums"]["breakbite_role"]
          p_shop_id?: string
          p_user_id: string
        }
        Returns: undefined
      }
      admin_import_students: { Args: { p_rows: Json }; Returns: number }
      can_shop_access_order: { Args: { x: string }; Returns: boolean }
      cancel_order: { Args: { p_order_id: string }; Returns: undefined }
      claim_student_account: {
        Args: {
          p_class_tag: string
          p_display_name: string
          p_phone?: string
          p_student_id: string
        }
        Returns: undefined
      }
      confirm_pickup: {
        Args: { p_code: string; p_method?: string }
        Returns: undefined
      }
      create_order: {
        Args: { p_break_id: string; p_idempotency_key: string; p_items: Json }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["breakbite_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_shop_member: { Args: { _shop_id: string }; Returns: boolean }
      mark_order_at_stand: { Args: { p_code: string }; Returns: undefined }
      pickup_queue: {
        Args: never
        Returns: {
          break_label: string
          class_tag: string
          created_at: string
          items: Json
          order_id: string
          pickup_code: string
          status: string
          student_name: string
          total: number
        }[]
      }
      shop_order_queue: {
        Args: { p_shop_id: string }
        Returns: {
          break_label: string
          class_tag: string
          created_at: string
          items: Json
          order_id: string
          order_status: string
          pickup_code: string
          student_name: string
          suborder_id: string
          suborder_status: string
          total: number
        }[]
      }
      update_shop_order: {
        Args: { p_id: string; p_status: string }
        Returns: undefined
      }
    }
    Enums: {
      breakbite_role: "student" | "shop" | "stand" | "admin"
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
      breakbite_role: ["student", "shop", "stand", "admin"],
    },
  },
} as const
