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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      access_requests: {
        Row: {
          created_at: string | null
          email: string
          first_name: string
          id: string
          last_name: string
          office: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        Insert: {
          created_at?: string | null
          email: string
          first_name: string
          id?: string
          last_name: string
          office?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string | null
          email?: string
          first_name?: string
          id?: string
          last_name?: string
          office?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: []
      }
      activities: {
        Row: {
          activity_type: string
          content: string
          created_at: string | null
          customer_id: string | null
          id: string
          metadata: Json | null
          project_id: string | null
          user_id: string | null
        }
        Insert: {
          activity_type: string
          content: string
          created_at?: string | null
          customer_id?: string | null
          id?: string
          metadata?: Json | null
          project_id?: string | null
          user_id?: string | null
        }
        Update: {
          activity_type?: string
          content?: string
          created_at?: string | null
          customer_id?: string | null
          id?: string
          metadata?: Json | null
          project_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activities_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      ahj_records: {
        Row: {
          active_biz_lic: string | null
          active_contractor_lic: string | null
          ahj_name: string | null
          ahj_type: string | null
          average_permit_days: number | null
          biz_lic_exp_date: string | null
          biz_lic_required: string | null
          building_permit_required: string | null
          city: string
          compliance_status: string | null
          contact_department: string | null
          contact_email: string | null
          contact_extension: string | null
          contact_name: string | null
          contact_phone: string | null
          contractor_lic_exp_date: string | null
          contractor_lic_required: string | null
          county: string
          created_at: string | null
          electrical_permit_required: string | null
          electrical_stamp: string | null
          final_inspection: string | null
          ibc: string | null
          id: string
          inspection_attendees: string | null
          inspection_contact: string | null
          inspection_requirements: string | null
          licensing_rules: string | null
          nec: string | null
          notes: string | null
          other_permit_requirements: string | null
          plan_set_requirements: string | null
          portal: string | null
          rough_inspection: string | null
          site_map_placard: string | null
          state: string
          structural_stamp: string | null
          timeline: string | null
          updated_at: string | null
        }
        Insert: {
          active_biz_lic?: string | null
          active_contractor_lic?: string | null
          ahj_name?: string | null
          ahj_type?: string | null
          average_permit_days?: number | null
          biz_lic_exp_date?: string | null
          biz_lic_required?: string | null
          building_permit_required?: string | null
          city: string
          compliance_status?: string | null
          contact_department?: string | null
          contact_email?: string | null
          contact_extension?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          contractor_lic_exp_date?: string | null
          contractor_lic_required?: string | null
          county: string
          created_at?: string | null
          electrical_permit_required?: string | null
          electrical_stamp?: string | null
          final_inspection?: string | null
          ibc?: string | null
          id?: string
          inspection_attendees?: string | null
          inspection_contact?: string | null
          inspection_requirements?: string | null
          licensing_rules?: string | null
          nec?: string | null
          notes?: string | null
          other_permit_requirements?: string | null
          plan_set_requirements?: string | null
          portal?: string | null
          rough_inspection?: string | null
          site_map_placard?: string | null
          state?: string
          structural_stamp?: string | null
          timeline?: string | null
          updated_at?: string | null
        }
        Update: {
          active_biz_lic?: string | null
          active_contractor_lic?: string | null
          ahj_name?: string | null
          ahj_type?: string | null
          average_permit_days?: number | null
          biz_lic_exp_date?: string | null
          biz_lic_required?: string | null
          building_permit_required?: string | null
          city?: string
          compliance_status?: string | null
          contact_department?: string | null
          contact_email?: string | null
          contact_extension?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          contractor_lic_exp_date?: string | null
          contractor_lic_required?: string | null
          county?: string
          created_at?: string | null
          electrical_permit_required?: string | null
          electrical_stamp?: string | null
          final_inspection?: string | null
          ibc?: string | null
          id?: string
          inspection_attendees?: string | null
          inspection_contact?: string | null
          inspection_requirements?: string | null
          licensing_rules?: string | null
          nec?: string | null
          notes?: string | null
          other_permit_requirements?: string | null
          plan_set_requirements?: string | null
          portal?: string | null
          rough_inspection?: string | null
          site_map_placard?: string | null
          state?: string
          structural_stamp?: string | null
          timeline?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      appointment_reassignment_log: {
        Row: {
          appointment_id: string
          created_at: string
          from_rep_email: string | null
          id: string
          reason: string | null
          reassigned_by: string
          to_rep_email: string
        }
        Insert: {
          appointment_id: string
          created_at?: string
          from_rep_email?: string | null
          id?: string
          reason?: string | null
          reassigned_by: string
          to_rep_email: string
        }
        Update: {
          appointment_id?: string
          created_at?: string
          from_rep_email?: string | null
          id?: string
          reason?: string | null
          reassigned_by?: string
          to_rep_email?: string
        }
        Relationships: []
      }
      appointment_status_history: {
        Row: {
          changed_at: string
          id: string
          monday_appointment_id: string
          previous_status: string | null
          status: string
        }
        Insert: {
          changed_at?: string
          id?: string
          monday_appointment_id: string
          previous_status?: string | null
          status: string
        }
        Update: {
          changed_at?: string
          id?: string
          monday_appointment_id?: string
          previous_status?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_status_history_monday_appointment_id_fkey"
            columns: ["monday_appointment_id"]
            isOneToOne: false
            referencedRelation: "monday_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          assigned_rep: string | null
          call_center_notes: string | null
          created_at: string | null
          customer_id: string
          duration: number | null
          end_time: string | null
          id: string
          language: string | null
          lead_source: string | null
          location: string | null
          monday_board_id: string | null
          monday_item_id: string | null
          notes: string | null
          raw_monday: Json | null
          rep_notes: string | null
          sales_rep_id: string | null
          scheduled_at: string
          status: string | null
          type: string | null
        }
        Insert: {
          assigned_rep?: string | null
          call_center_notes?: string | null
          created_at?: string | null
          customer_id: string
          duration?: number | null
          end_time?: string | null
          id?: string
          language?: string | null
          lead_source?: string | null
          location?: string | null
          monday_board_id?: string | null
          monday_item_id?: string | null
          notes?: string | null
          raw_monday?: Json | null
          rep_notes?: string | null
          sales_rep_id?: string | null
          scheduled_at: string
          status?: string | null
          type?: string | null
        }
        Update: {
          assigned_rep?: string | null
          call_center_notes?: string | null
          created_at?: string | null
          customer_id?: string
          duration?: number | null
          end_time?: string | null
          id?: string
          language?: string | null
          lead_source?: string | null
          location?: string | null
          monday_board_id?: string | null
          monday_item_id?: string | null
          notes?: string | null
          raw_monday?: Json | null
          rep_notes?: string | null
          sales_rep_id?: string | null
          scheduled_at?: string
          status?: string | null
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      call_logs: {
        Row: {
          call_type: string
          called_at: string | null
          called_by_id: string | null
          created_at: string | null
          customer_id: string
          id: string
          incoming_type: string | null
          notes: string | null
          project_id: string | null
          responses: Json | null
          script_type: string | null
        }
        Insert: {
          call_type: string
          called_at?: string | null
          called_by_id?: string | null
          created_at?: string | null
          customer_id: string
          id?: string
          incoming_type?: string | null
          notes?: string | null
          project_id?: string | null
          responses?: Json | null
          script_type?: string | null
        }
        Update: {
          call_type?: string
          called_at?: string | null
          called_by_id?: string | null
          created_at?: string | null
          customer_id?: string
          id?: string
          incoming_type?: string | null
          notes?: string | null
          project_id?: string | null
          responses?: Json | null
          script_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "call_logs_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_logs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      callback_tasks: {
        Row: {
          assigned_to: string | null
          created_at: string | null
          customer_id: string
          due_at: string
          id: string
          notes: string | null
          related_call_id: string | null
          status: string
          task_type: string
          updated_at: string | null
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string | null
          customer_id: string
          due_at: string
          id?: string
          notes?: string | null
          related_call_id?: string | null
          status?: string
          task_type?: string
          updated_at?: string | null
        }
        Update: {
          assigned_to?: string | null
          created_at?: string | null
          customer_id?: string
          due_at?: string
          id?: string
          notes?: string | null
          related_call_id?: string | null
          status?: string
          task_type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "callback_tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "callback_tasks_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "callback_tasks_related_call_id_fkey"
            columns: ["related_call_id"]
            isOneToOne: false
            referencedRelation: "call_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_signup_tokens: {
        Row: {
          created_at: string
          created_by: string | null
          customer_id: string
          email: string
          expires_at: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_id: string
          email: string
          expires_at?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_id?: string
          email?: string
          expires_at?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_signup_tokens_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string
          assigned_rep_id: string | null
          auth_user_id: string | null
          city: string | null
          created_at: string | null
          email: string | null
          first_name: string
          id: string
          is_lead: boolean | null
          last_contacted_at: string | null
          last_name: string
          lat: number | null
          lead_queue: string
          lead_source_id: string | null
          lead_status: string | null
          lng: number | null
          next_call_needed: string | null
          next_call_notes: string | null
          office: string | null
          open_solar_customer_id: string | null
          phone: string | null
          setter_id: string | null
          state: string | null
          updated_at: string | null
          zip: string | null
        }
        Insert: {
          address: string
          assigned_rep_id?: string | null
          auth_user_id?: string | null
          city?: string | null
          created_at?: string | null
          email?: string | null
          first_name: string
          id?: string
          is_lead?: boolean | null
          last_contacted_at?: string | null
          last_name: string
          lat?: number | null
          lead_queue?: string
          lead_source_id?: string | null
          lead_status?: string | null
          lng?: number | null
          next_call_needed?: string | null
          next_call_notes?: string | null
          office?: string | null
          open_solar_customer_id?: string | null
          phone?: string | null
          setter_id?: string | null
          state?: string | null
          updated_at?: string | null
          zip?: string | null
        }
        Update: {
          address?: string
          assigned_rep_id?: string | null
          auth_user_id?: string | null
          city?: string | null
          created_at?: string | null
          email?: string | null
          first_name?: string
          id?: string
          is_lead?: boolean | null
          last_contacted_at?: string | null
          last_name?: string
          lat?: number | null
          lead_queue?: string
          lead_source_id?: string | null
          lead_status?: string | null
          lng?: number | null
          next_call_needed?: string | null
          next_call_notes?: string | null
          office?: string | null
          open_solar_customer_id?: string | null
          phone?: string | null
          setter_id?: string | null
          state?: string | null
          updated_at?: string | null
          zip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_lead_source_id_fkey"
            columns: ["lead_source_id"]
            isOneToOne: false
            referencedRelation: "lead_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      email_templates: {
        Row: {
          body: string
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          subject: string
          updated_at: string | null
        }
        Insert: {
          body: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          subject: string
          updated_at?: string | null
        }
        Update: {
          body?: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          subject?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      inspection_tasks: {
        Row: {
          created_at: string
          created_inspection_event_id: string | null
          customer_id: string
          id: string
          project_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
          triggering_event_id: string
        }
        Insert: {
          created_at?: string
          created_inspection_event_id?: string | null
          customer_id: string
          id?: string
          project_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          triggering_event_id: string
        }
        Update: {
          created_at?: string
          created_inspection_event_id?: string | null
          customer_id?: string
          id?: string
          project_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          triggering_event_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspection_tasks_created_inspection_event_id_fkey"
            columns: ["created_inspection_event_id"]
            isOneToOne: false
            referencedRelation: "project_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inspection_tasks_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inspection_tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inspection_tasks_triggering_event_id_fkey"
            columns: ["triggering_event_id"]
            isOneToOne: false
            referencedRelation: "project_events"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          config: Json | null
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          type: string
          updated_at: string | null
        }
        Insert: {
          config?: Json | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          type: string
          updated_at?: string | null
        }
        Update: {
          config?: Json | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      lead_sources: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
        }
        Relationships: []
      }
      milestone_notification_log: {
        Row: {
          channels_fired: Json
          created_at: string
          customer_id: string
          id: string
          milestone_key: string
          payload: Json | null
          project_id: string | null
        }
        Insert: {
          channels_fired?: Json
          created_at?: string
          customer_id: string
          id?: string
          milestone_key: string
          payload?: Json | null
          project_id?: string | null
        }
        Update: {
          channels_fired?: Json
          created_at?: string
          customer_id?: string
          id?: string
          milestone_key?: string
          payload?: Json | null
          project_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "milestone_notification_log_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "milestone_notification_log_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      milestone_notification_preferences: {
        Row: {
          created_at: string
          customer_id: string
          email_enabled: boolean
          id: string
          milestone_key: string
          sms_enabled: boolean
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          email_enabled?: boolean
          id?: string
          milestone_key: string
          sms_enabled?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          email_enabled?: boolean
          id?: string
          milestone_key?: string
          sms_enabled?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "milestone_notification_preferences_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      milestone_webhook_config: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          updated_at: string
          webhook_url: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          updated_at?: string
          webhook_url: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          updated_at?: string
          webhook_url?: string
        }
        Relationships: []
      }
      monday_appointments: {
        Row: {
          appointment_date: string | null
          appointment_time: string | null
          assigned_rep: string | null
          call_center_notes: string | null
          created_at: string
          customer_id: string | null
          id: string
          language: string | null
          lead_source: string | null
          location: string | null
          monday_board_id: string
          monday_item_id: string
          name: string | null
          raw_monday: Json | null
          rep_notes: string | null
          status: string | null
          updated_at: string
        }
        Insert: {
          appointment_date?: string | null
          appointment_time?: string | null
          assigned_rep?: string | null
          call_center_notes?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          language?: string | null
          lead_source?: string | null
          location?: string | null
          monday_board_id: string
          monday_item_id: string
          name?: string | null
          raw_monday?: Json | null
          rep_notes?: string | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          appointment_date?: string | null
          appointment_time?: string | null
          assigned_rep?: string | null
          call_center_notes?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          language?: string | null
          lead_source?: string | null
          location?: string | null
          monday_board_id?: string
          monday_item_id?: string
          name?: string | null
          raw_monday?: Json | null
          rep_notes?: string | null
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "monday_appointments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_activities: {
        Row: {
          created_at: string
          description: string
          event_type: string
          id: string
          metadata: Json | null
          subcontractor_id: string
          triggered_by_name: string | null
          triggered_by_user_id: string | null
        }
        Insert: {
          created_at?: string
          description: string
          event_type: string
          id?: string
          metadata?: Json | null
          subcontractor_id: string
          triggered_by_name?: string | null
          triggered_by_user_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          subcontractor_id?: string
          triggered_by_name?: string | null
          triggered_by_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_activities_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "subcontractors"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          notification_type: string
          recipient_user_id: string
          subcontractor_id: string | null
          title: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          notification_type?: string
          recipient_user_id: string
          subcontractor_id?: string | null
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          notification_type?: string
          recipient_user_id?: string
          subcontractor_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_notifications_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "subcontractors"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_proposals: {
        Row: {
          assigned_subcontractor_company_id: string
          created_at: string
          created_by: string | null
          effective_event_id: string | null
          id: string
          line_items: Json | null
          project_id: string
          proposed_amount: number
          rejection_notes: string | null
          status: string
          updated_at: string
        }
        Insert: {
          assigned_subcontractor_company_id: string
          created_at?: string
          created_by?: string | null
          effective_event_id?: string | null
          id?: string
          line_items?: Json | null
          project_id: string
          proposed_amount: number
          rejection_notes?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_subcontractor_company_id?: string
          created_at?: string
          created_by?: string | null
          effective_event_id?: string | null
          id?: string
          line_items?: Json | null
          project_id?: string
          proposed_amount?: number
          rejection_notes?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pay_proposals_assigned_subcontractor_company_id_fkey"
            columns: ["assigned_subcontractor_company_id"]
            isOneToOne: false
            referencedRelation: "subcontractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_proposals_effective_event_id_fkey"
            columns: ["effective_event_id"]
            isOneToOne: false
            referencedRelation: "project_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pay_proposals_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string | null
          email: string
          first_name: string | null
          id: string
          is_active: boolean | null
          last_name: string | null
          must_reset_password: boolean
          office: string | null
          phone: string | null
          subcontractor_company_id: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          email: string
          first_name?: string | null
          id: string
          is_active?: boolean | null
          last_name?: string | null
          must_reset_password?: boolean
          office?: string | null
          phone?: string | null
          subcontractor_company_id?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          first_name?: string | null
          id?: string
          is_active?: boolean | null
          last_name?: string | null
          must_reset_password?: boolean
          office?: string | null
          phone?: string | null
          subcontractor_company_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_subcontractor_company_id_fkey"
            columns: ["subcontractor_company_id"]
            isOneToOne: false
            referencedRelation: "subcontractors"
            referencedColumns: ["id"]
          },
        ]
      }
      project_department_status: {
        Row: {
          created_at: string
          current_status_key: string
          department: string
          id: string
          last_completed_by_role: string | null
          last_completed_by_user_id: string | null
          metadata_json: Json | null
          project_id: string
          status_completed_at: string | null
          status_started_at: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_status_key: string
          department: string
          id?: string
          last_completed_by_role?: string | null
          last_completed_by_user_id?: string | null
          metadata_json?: Json | null
          project_id: string
          status_completed_at?: string | null
          status_started_at?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_status_key?: string
          department?: string
          id?: string
          last_completed_by_role?: string | null
          last_completed_by_user_id?: string | null
          metadata_json?: Json | null
          project_id?: string
          status_completed_at?: string | null
          status_started_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_department_status_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_events: {
        Row: {
          assigned_subcontractor_company_id: string | null
          created_at: string | null
          created_by_id: string | null
          event_type: string
          id: string
          inspection_required: boolean | null
          inspection_result: string | null
          is_sub_completed: boolean
          notes: string | null
          photos_uploaded_at: string | null
          project_id: string
          scheduled_end: string
          scheduled_start: string
          status: string | null
          status_updated_at: string | null
          subcontractor_id: string | null
        }
        Insert: {
          assigned_subcontractor_company_id?: string | null
          created_at?: string | null
          created_by_id?: string | null
          event_type: string
          id?: string
          inspection_required?: boolean | null
          inspection_result?: string | null
          is_sub_completed?: boolean
          notes?: string | null
          photos_uploaded_at?: string | null
          project_id: string
          scheduled_end: string
          scheduled_start: string
          status?: string | null
          status_updated_at?: string | null
          subcontractor_id?: string | null
        }
        Update: {
          assigned_subcontractor_company_id?: string | null
          created_at?: string | null
          created_by_id?: string | null
          event_type?: string
          id?: string
          inspection_required?: boolean | null
          inspection_result?: string | null
          is_sub_completed?: boolean
          notes?: string | null
          photos_uploaded_at?: string | null
          project_id?: string
          scheduled_end?: string
          scheduled_start?: string
          status?: string | null
          status_updated_at?: string | null
          subcontractor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_events_assigned_subcontractor_company_id_fkey"
            columns: ["assigned_subcontractor_company_id"]
            isOneToOne: false
            referencedRelation: "subcontractors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_events_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_events_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "subcontractors"
            referencedColumns: ["id"]
          },
        ]
      }
      project_messages: {
        Row: {
          author_id: string | null
          author_type: string
          content: string
          created_at: string
          event_id: string | null
          id: string
          is_visible_to_subcontractor: boolean
          project_id: string
          updated_at: string
        }
        Insert: {
          author_id?: string | null
          author_type?: string
          content: string
          created_at?: string
          event_id?: string | null
          id?: string
          is_visible_to_subcontractor?: boolean
          project_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          author_type?: string
          content?: string
          created_at?: string
          event_id?: string | null
          id?: string
          is_visible_to_subcontractor?: boolean
          project_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_messages_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "project_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_messages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_milestone_requirements: {
        Row: {
          created_at: string
          department: string
          id: string
          is_complete: boolean
          is_required: boolean
          label: string
          options: Json | null
          project_id: string
          requirement_key: string
          requirement_type: string
          sort_order: number
          status_key: string
          updated_at: string
          value_json: Json | null
        }
        Insert: {
          created_at?: string
          department: string
          id?: string
          is_complete?: boolean
          is_required?: boolean
          label: string
          options?: Json | null
          project_id: string
          requirement_key: string
          requirement_type: string
          sort_order?: number
          status_key: string
          updated_at?: string
          value_json?: Json | null
        }
        Update: {
          created_at?: string
          department?: string
          id?: string
          is_complete?: boolean
          is_required?: boolean
          label?: string
          options?: Json | null
          project_id?: string
          requirement_key?: string
          requirement_type?: string
          sort_order?: number
          status_key?: string
          updated_at?: string
          value_json?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "project_milestone_requirements_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_payments: {
        Row: {
          amount_expected: number | null
          commission_owed: number | null
          created_at: string | null
          id: string
          milestone: string
          paid_date: string | null
          payment_notes: string | null
          payment_status: string | null
          project_id: string
          subcontractor_payment_owed: number | null
          updated_at: string | null
        }
        Insert: {
          amount_expected?: number | null
          commission_owed?: number | null
          created_at?: string | null
          id?: string
          milestone: string
          paid_date?: string | null
          payment_notes?: string | null
          payment_status?: string | null
          project_id: string
          subcontractor_payment_owed?: number | null
          updated_at?: string | null
        }
        Update: {
          amount_expected?: number | null
          commission_owed?: number | null
          created_at?: string | null
          id?: string
          milestone?: string
          paid_date?: string | null
          payment_notes?: string | null
          payment_status?: string | null
          project_id?: string
          subcontractor_payment_owed?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_payments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_status_audit_log: {
        Row: {
          created_at: string
          department: string
          from_status_key: string | null
          id: string
          metadata_json: Json | null
          project_id: string
          reason: string | null
          source: string
          to_status_key: string
          triggered_by_event_id: string | null
          triggered_by_user_id: string | null
        }
        Insert: {
          created_at?: string
          department: string
          from_status_key?: string | null
          id?: string
          metadata_json?: Json | null
          project_id: string
          reason?: string | null
          source: string
          to_status_key: string
          triggered_by_event_id?: string | null
          triggered_by_user_id?: string | null
        }
        Update: {
          created_at?: string
          department?: string
          from_status_key?: string | null
          id?: string
          metadata_json?: Json | null
          project_id?: string
          reason?: string | null
          source?: string
          to_status_key?: string
          triggered_by_event_id?: string | null
          triggered_by_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_status_audit_log_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_tasks: {
        Row: {
          assigned_department: string | null
          assigned_to_id: string | null
          completed_at: string | null
          created_at: string
          created_by_id: string | null
          customer_id: string | null
          department: string | null
          description: string | null
          due_date: string | null
          id: string
          project_id: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_department?: string | null
          assigned_to_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by_id?: string | null
          customer_id?: string | null
          department?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          project_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_department?: string | null
          assigned_to_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by_id?: string | null
          customer_id?: string | null
          department?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          project_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_tasks_assigned_to_id_fkey"
            columns: ["assigned_to_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tasks_created_by_id_fkey"
            columns: ["created_by_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tasks_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          adders: Json | null
          adders_total: number | null
          address: string | null
          ahj_id: string | null
          assigned_crew_id: string | null
          assigned_subcontractor_id: string | null
          battery_count: number | null
          battery_type: string | null
          city: string | null
          clickup_task_id: string | null
          contract_value: number | null
          cost_ppw_base: number | null
          cost_ppw_full: number | null
          cost_ppw_gross: number | null
          cost_ppw_net: number | null
          county: string | null
          created_at: string | null
          customer_estimated_completion: string | null
          customer_id: string
          data_source: string | null
          days_in_status: number | null
          deal_status: string | null
          dealer_fee_percent: number | null
          dealer_fees: number | null
          design_approval_status: string | null
          design_document_url: string | null
          design_rejection_reason: string | null
          discounts: number | null
          drive_folder_url: string | null
          equipment: Json | null
          finance_type: string | null
          financing: Json | null
          funding_milestone: string | null
          gross_cost: number | null
          gross_ppw: number | null
          id: string
          install_status: string | null
          installer: string | null
          inverter_count: number | null
          inverter_name: string | null
          last_status_change: string | null
          lead_source: string | null
          lender: string | null
          monthly_payment_adjusted: number | null
          monthly_payment_initial: number | null
          net_cost: number | null
          net_cost_with_adders: number | null
          net_ppw: number | null
          open_solar_project_id: string | null
          open_solar_proposal_url: string | null
          opensolar_url: string | null
          panel_count: number | null
          panel_name: string | null
          permitting_status: string | null
          project_type: string | null
          rebates: Json | null
          roof_material: string | null
          sales_company: string | null
          sales_rep_email: string | null
          sales_rep_name: string | null
          sales_rep_phone: string | null
          scheduled_install_date: string | null
          scheduled_survey_date: string | null
          sold_date: string | null
          state: string | null
          system_cost_base: number | null
          system_cost_base_adders: number | null
          system_cost_base_gross: number | null
          system_offset: number | null
          system_size: number | null
          term: number | null
          tpo_escalator: number | null
          tpo_rate: number | null
          type: string | null
          updated_at: string | null
          utility_bill_pre: number | null
          utility_company_name: string | null
          utility_status: string | null
          zip: string | null
        }
        Insert: {
          adders?: Json | null
          adders_total?: number | null
          address?: string | null
          ahj_id?: string | null
          assigned_crew_id?: string | null
          assigned_subcontractor_id?: string | null
          battery_count?: number | null
          battery_type?: string | null
          city?: string | null
          clickup_task_id?: string | null
          contract_value?: number | null
          cost_ppw_base?: number | null
          cost_ppw_full?: number | null
          cost_ppw_gross?: number | null
          cost_ppw_net?: number | null
          county?: string | null
          created_at?: string | null
          customer_estimated_completion?: string | null
          customer_id: string
          data_source?: string | null
          days_in_status?: number | null
          deal_status?: string | null
          dealer_fee_percent?: number | null
          dealer_fees?: number | null
          design_approval_status?: string | null
          design_document_url?: string | null
          design_rejection_reason?: string | null
          discounts?: number | null
          drive_folder_url?: string | null
          equipment?: Json | null
          finance_type?: string | null
          financing?: Json | null
          funding_milestone?: string | null
          gross_cost?: number | null
          gross_ppw?: number | null
          id?: string
          install_status?: string | null
          installer?: string | null
          inverter_count?: number | null
          inverter_name?: string | null
          last_status_change?: string | null
          lead_source?: string | null
          lender?: string | null
          monthly_payment_adjusted?: number | null
          monthly_payment_initial?: number | null
          net_cost?: number | null
          net_cost_with_adders?: number | null
          net_ppw?: number | null
          open_solar_project_id?: string | null
          open_solar_proposal_url?: string | null
          opensolar_url?: string | null
          panel_count?: number | null
          panel_name?: string | null
          permitting_status?: string | null
          project_type?: string | null
          rebates?: Json | null
          roof_material?: string | null
          sales_company?: string | null
          sales_rep_email?: string | null
          sales_rep_name?: string | null
          sales_rep_phone?: string | null
          scheduled_install_date?: string | null
          scheduled_survey_date?: string | null
          sold_date?: string | null
          state?: string | null
          system_cost_base?: number | null
          system_cost_base_adders?: number | null
          system_cost_base_gross?: number | null
          system_offset?: number | null
          system_size?: number | null
          term?: number | null
          tpo_escalator?: number | null
          tpo_rate?: number | null
          type?: string | null
          updated_at?: string | null
          utility_bill_pre?: number | null
          utility_company_name?: string | null
          utility_status?: string | null
          zip?: string | null
        }
        Update: {
          adders?: Json | null
          adders_total?: number | null
          address?: string | null
          ahj_id?: string | null
          assigned_crew_id?: string | null
          assigned_subcontractor_id?: string | null
          battery_count?: number | null
          battery_type?: string | null
          city?: string | null
          clickup_task_id?: string | null
          contract_value?: number | null
          cost_ppw_base?: number | null
          cost_ppw_full?: number | null
          cost_ppw_gross?: number | null
          cost_ppw_net?: number | null
          county?: string | null
          created_at?: string | null
          customer_estimated_completion?: string | null
          customer_id?: string
          data_source?: string | null
          days_in_status?: number | null
          deal_status?: string | null
          dealer_fee_percent?: number | null
          dealer_fees?: number | null
          design_approval_status?: string | null
          design_document_url?: string | null
          design_rejection_reason?: string | null
          discounts?: number | null
          drive_folder_url?: string | null
          equipment?: Json | null
          finance_type?: string | null
          financing?: Json | null
          funding_milestone?: string | null
          gross_cost?: number | null
          gross_ppw?: number | null
          id?: string
          install_status?: string | null
          installer?: string | null
          inverter_count?: number | null
          inverter_name?: string | null
          last_status_change?: string | null
          lead_source?: string | null
          lender?: string | null
          monthly_payment_adjusted?: number | null
          monthly_payment_initial?: number | null
          net_cost?: number | null
          net_cost_with_adders?: number | null
          net_ppw?: number | null
          open_solar_project_id?: string | null
          open_solar_proposal_url?: string | null
          opensolar_url?: string | null
          panel_count?: number | null
          panel_name?: string | null
          permitting_status?: string | null
          project_type?: string | null
          rebates?: Json | null
          roof_material?: string | null
          sales_company?: string | null
          sales_rep_email?: string | null
          sales_rep_name?: string | null
          sales_rep_phone?: string | null
          scheduled_install_date?: string | null
          scheduled_survey_date?: string | null
          sold_date?: string | null
          state?: string | null
          system_cost_base?: number | null
          system_cost_base_adders?: number | null
          system_cost_base_gross?: number | null
          system_offset?: number | null
          system_size?: number | null
          term?: number | null
          tpo_escalator?: number | null
          tpo_rate?: number | null
          type?: string | null
          updated_at?: string | null
          utility_bill_pre?: number | null
          utility_company_name?: string | null
          utility_status?: string | null
          zip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_ahj_id_fkey"
            columns: ["ahj_id"]
            isOneToOne: false
            referencedRelation: "ahj_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      rep_manager_assignments: {
        Row: {
          active: boolean
          created_at: string
          id: string
          manager_email: string
          rep_email: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          manager_email: string
          rep_email: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          manager_email?: string
          rep_email?: string
          updated_at?: string
        }
        Relationships: []
      }
      reschedule_requests: {
        Row: {
          appointment_id: string
          created_at: string
          customer_id: string
          id: string
          reason: string
          requested_by: string
          requested_by_email: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          updated_at: string
        }
        Insert: {
          appointment_id: string
          created_at?: string
          customer_id: string
          id?: string
          reason: string
          requested_by: string
          requested_by_email?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          reason?: string
          requested_by?: string
          requested_by_email?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reschedule_requests_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reschedule_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          can_access: boolean | null
          created_at: string | null
          id: string
          page_key: string
          role: string
          updated_at: string | null
        }
        Insert: {
          can_access?: boolean | null
          created_at?: string | null
          id?: string
          page_key: string
          role: string
          updated_at?: string | null
        }
        Update: {
          can_access?: boolean | null
          created_at?: string | null
          id?: string
          page_key?: string
          role?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      sales_orgs: {
        Row: {
          created_at: string | null
          documentation_url: string | null
          id: string
          is_active: boolean | null
          manager_email: string | null
          manager_name: string | null
          manager_phone: string | null
          market: string | null
          name: string
          payment_schedule: string | null
          redline: number | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          documentation_url?: string | null
          id?: string
          is_active?: boolean | null
          manager_email?: string | null
          manager_name?: string | null
          manager_phone?: string | null
          market?: string | null
          name: string
          payment_schedule?: string | null
          redline?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          documentation_url?: string | null
          id?: string
          is_active?: boolean | null
          manager_email?: string | null
          manager_name?: string | null
          manager_phone?: string | null
          market?: string | null
          name?: string
          payment_schedule?: string | null
          redline?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      sales_reps: {
        Row: {
          created_at: string | null
          documentation_url: string | null
          email: string | null
          id: string
          is_active: boolean | null
          market: string | null
          name: string
          phone: string | null
          redline: number | null
          rep_type: string
          sales_org_id: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          documentation_url?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          market?: string | null
          name: string
          phone?: string | null
          redline?: number | null
          rep_type?: string
          sales_org_id?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          documentation_url?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          market?: string | null
          name?: string
          phone?: string | null
          redline?: number | null
          rep_type?: string
          sales_org_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_reps_sales_org_id_fkey"
            columns: ["sales_org_id"]
            isOneToOne: false
            referencedRelation: "sales_orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      service_cases: {
        Row: {
          assigned_to_id: string | null
          case_type: string
          completed_at: string | null
          created_at: string | null
          created_by_user_id: string | null
          customer_id: string
          description: string
          id: string
          last_status_changed_at: string
          priority: string | null
          project_id: string | null
          requested_date: string
          resolution: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          assigned_to_id?: string | null
          case_type: string
          completed_at?: string | null
          created_at?: string | null
          created_by_user_id?: string | null
          customer_id: string
          description: string
          id?: string
          last_status_changed_at?: string
          priority?: string | null
          project_id?: string | null
          requested_date?: string
          resolution?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          assigned_to_id?: string | null
          case_type?: string
          completed_at?: string | null
          created_at?: string | null
          created_by_user_id?: string | null
          customer_id?: string
          description?: string
          id?: string
          last_status_changed_at?: string
          priority?: string | null
          project_id?: string | null
          requested_date?: string
          resolution?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_cases_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_cases_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      service_requests: {
        Row: {
          created_at: string
          customer_id: string
          description: string
          id: string
          preferred_times: string | null
          project_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          description: string
          id?: string
          preferred_times?: string | null
          project_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          description?: string
          id?: string
          preferred_times?: string | null
          project_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      signature_certificates: {
        Row: {
          archived_at: string | null
          company_name: string | null
          consent_ip: string | null
          consent_timestamp: string
          contact_name: string | null
          created_at: string
          document_hash: string
          document_title: string
          document_version: string | null
          id: string
          is_archived: boolean
          original_pdf_path: string | null
          pdf_flattened: boolean
          pre_populated_fields: Json | null
          signed_pdf_path: string | null
          signer_email: string | null
          signer_entity_type: string
          signer_name: string
          signer_title: string
          signing_ip: string | null
          signing_timestamp: string
          subcontractor_id: string
        }
        Insert: {
          archived_at?: string | null
          company_name?: string | null
          consent_ip?: string | null
          consent_timestamp: string
          contact_name?: string | null
          created_at?: string
          document_hash: string
          document_title?: string
          document_version?: string | null
          id?: string
          is_archived?: boolean
          original_pdf_path?: string | null
          pdf_flattened?: boolean
          pre_populated_fields?: Json | null
          signed_pdf_path?: string | null
          signer_email?: string | null
          signer_entity_type: string
          signer_name: string
          signer_title: string
          signing_ip?: string | null
          signing_timestamp: string
          subcontractor_id: string
        }
        Update: {
          archived_at?: string | null
          company_name?: string | null
          consent_ip?: string | null
          consent_timestamp?: string
          contact_name?: string | null
          created_at?: string
          document_hash?: string
          document_title?: string
          document_version?: string | null
          id?: string
          is_archived?: boolean
          original_pdf_path?: string | null
          pdf_flattened?: boolean
          pre_populated_fields?: Json | null
          signed_pdf_path?: string | null
          signer_email?: string | null
          signer_entity_type?: string
          signer_name?: string
          signer_title?: string
          signing_ip?: string | null
          signing_timestamp?: string
          subcontractor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "signature_certificates_subcontractor_id_fkey"
            columns: ["subcontractor_id"]
            isOneToOne: false
            referencedRelation: "subcontractors"
            referencedColumns: ["id"]
          },
        ]
      }
      subcontractor_hub_webhooks: {
        Row: {
          created_at: string
          customer_name: string | null
          event_type: string | null
          id: string
          processed: boolean
          raw_payload: Json
          subhub_id: string | null
          subhub_uuid: string | null
        }
        Insert: {
          created_at?: string
          customer_name?: string | null
          event_type?: string | null
          id?: string
          processed?: boolean
          raw_payload: Json
          subhub_id?: string | null
          subhub_uuid?: string | null
        }
        Update: {
          created_at?: string
          customer_name?: string | null
          event_type?: string | null
          id?: string
          processed?: boolean
          raw_payload?: Json
          subhub_id?: string | null
          subhub_uuid?: string | null
        }
        Relationships: []
      }
      subcontractor_message_reads: {
        Row: {
          id: string
          last_read_at: string
          project_id: string
          user_id: string
        }
        Insert: {
          id?: string
          last_read_at?: string
          project_id: string
          user_id: string
        }
        Update: {
          id?: string
          last_read_at?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subcontractor_message_reads_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      subcontractors: {
        Row: {
          access_override: boolean | null
          access_override_at: string | null
          access_override_by: string | null
          access_override_reason: string | null
          access_role: string | null
          ach_account: string | null
          ach_routing: string | null
          adder_rates: Json | null
          address: string | null
          auto_insurance_exp: string | null
          auto_insurance_url: string | null
          certifications_url: string | null
          company_name: string
          contact_name: string | null
          contract_file_url: string | null
          contract_notes: string | null
          contract_status: string | null
          created_at: string | null
          crew_size: number | null
          ein_tax_id: string | null
          email: string | null
          equipment_experience: string | null
          fully_executed_contract_url: string | null
          general_liability_exp: string | null
          general_liability_url: string | null
          id: string
          install_types: string[] | null
          insurance_verified: boolean | null
          is_active: boolean | null
          license_numbers: string | null
          onboarding_complete: boolean | null
          onboarding_notes: string | null
          onboarding_step1_complete: boolean | null
          onboarding_step2_complete: boolean | null
          onboarding_step3_complete: boolean | null
          onboarding_step4_complete: boolean | null
          onboarding_step5_complete: boolean | null
          payment_method: string | null
          payment_terms_acknowledged: boolean | null
          phone: string | null
          portal_access_granted: boolean | null
          primary_email: string | null
          public_link_only: boolean | null
          public_token: string
          service_area: string | null
          signed_contract_url: string | null
          slug: string
          subcontractor_type: string | null
          w9_url: string | null
          workers_comp_exp: string | null
          workers_comp_url: string | null
        }
        Insert: {
          access_override?: boolean | null
          access_override_at?: string | null
          access_override_by?: string | null
          access_override_reason?: string | null
          access_role?: string | null
          ach_account?: string | null
          ach_routing?: string | null
          adder_rates?: Json | null
          address?: string | null
          auto_insurance_exp?: string | null
          auto_insurance_url?: string | null
          certifications_url?: string | null
          company_name: string
          contact_name?: string | null
          contract_file_url?: string | null
          contract_notes?: string | null
          contract_status?: string | null
          created_at?: string | null
          crew_size?: number | null
          ein_tax_id?: string | null
          email?: string | null
          equipment_experience?: string | null
          fully_executed_contract_url?: string | null
          general_liability_exp?: string | null
          general_liability_url?: string | null
          id?: string
          install_types?: string[] | null
          insurance_verified?: boolean | null
          is_active?: boolean | null
          license_numbers?: string | null
          onboarding_complete?: boolean | null
          onboarding_notes?: string | null
          onboarding_step1_complete?: boolean | null
          onboarding_step2_complete?: boolean | null
          onboarding_step3_complete?: boolean | null
          onboarding_step4_complete?: boolean | null
          onboarding_step5_complete?: boolean | null
          payment_method?: string | null
          payment_terms_acknowledged?: boolean | null
          phone?: string | null
          portal_access_granted?: boolean | null
          primary_email?: string | null
          public_link_only?: boolean | null
          public_token?: string
          service_area?: string | null
          signed_contract_url?: string | null
          slug: string
          subcontractor_type?: string | null
          w9_url?: string | null
          workers_comp_exp?: string | null
          workers_comp_url?: string | null
        }
        Update: {
          access_override?: boolean | null
          access_override_at?: string | null
          access_override_by?: string | null
          access_override_reason?: string | null
          access_role?: string | null
          ach_account?: string | null
          ach_routing?: string | null
          adder_rates?: Json | null
          address?: string | null
          auto_insurance_exp?: string | null
          auto_insurance_url?: string | null
          certifications_url?: string | null
          company_name?: string
          contact_name?: string | null
          contract_file_url?: string | null
          contract_notes?: string | null
          contract_status?: string | null
          created_at?: string | null
          crew_size?: number | null
          ein_tax_id?: string | null
          email?: string | null
          equipment_experience?: string | null
          fully_executed_contract_url?: string | null
          general_liability_exp?: string | null
          general_liability_url?: string | null
          id?: string
          install_types?: string[] | null
          insurance_verified?: boolean | null
          is_active?: boolean | null
          license_numbers?: string | null
          onboarding_complete?: boolean | null
          onboarding_notes?: string | null
          onboarding_step1_complete?: boolean | null
          onboarding_step2_complete?: boolean | null
          onboarding_step3_complete?: boolean | null
          onboarding_step4_complete?: boolean | null
          onboarding_step5_complete?: boolean | null
          payment_method?: string | null
          payment_terms_acknowledged?: boolean | null
          phone?: string | null
          portal_access_granted?: boolean | null
          primary_email?: string | null
          public_link_only?: boolean | null
          public_token?: string
          service_area?: string | null
          signed_contract_url?: string | null
          slug?: string
          subcontractor_type?: string | null
          w9_url?: string | null
          workers_comp_exp?: string | null
          workers_comp_url?: string | null
        }
        Relationships: []
      }
      user_notification_preferences: {
        Row: {
          created_at: string
          email_enabled: boolean
          id: string
          milestone_key: string
          sms_enabled: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email_enabled?: boolean
          id?: string
          milestone_key: string
          sms_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email_enabled?: boolean
          id?: string
          milestone_key?: string
          sms_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_customer_ids_for_auth_user: { Args: never; Returns: string[] }
      get_customer_ids_for_subcontractor: { Args: never; Returns: string[] }
      get_user_office: { Args: never; Returns: string }
      get_user_subcontractor_company_id: { Args: never; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_accounting_or_admin: { Args: never; Returns: boolean }
      is_admin: { Args: never; Returns: boolean }
      is_customer: { Args: never; Returns: boolean }
      is_sales_or_admin: { Args: never; Returns: boolean }
      is_sales_rep_manager: { Args: never; Returns: boolean }
      is_subcontractor: { Args: never; Returns: boolean }
    }
    Enums: {
      app_role:
        | "admin"
        | "sales_rep"
        | "sales_admin"
        | "customer_service"
        | "permitting"
        | "field_ops"
        | "funding"
        | "subcontractor"
        | "accounting"
        | "customer"
        | "sales_rep_manager"
        | "setter"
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
    Enums: {
      app_role: [
        "admin",
        "sales_rep",
        "sales_admin",
        "customer_service",
        "permitting",
        "field_ops",
        "funding",
        "subcontractor",
        "accounting",
        "customer",
        "sales_rep_manager",
        "setter",
      ],
    },
  },
} as const
