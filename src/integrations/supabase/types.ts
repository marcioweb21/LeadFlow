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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      activities: {
        Row: {
          actor_id: string | null
          client_id: string | null
          created_at: string
          description: string | null
          id: string
          lead_id: string | null
          organization_id: string
          project_id: string | null
          title: string
          type: string
        }
        Insert: {
          actor_id?: string | null
          client_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          lead_id?: string | null
          organization_id: string
          project_id?: string | null
          title: string
          type: string
        }
        Update: {
          actor_id?: string | null
          client_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          lead_id?: string | null
          organization_id?: string
          project_id?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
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
      appointment_events: {
        Row: {
          appointment_id: string | null
          calendar_id: string | null
          created_at: string
          id: string
          lead_id: string | null
          name: string
          organization_id: string
          payload: Json
          session_id: string | null
        }
        Insert: {
          appointment_id?: string | null
          calendar_id?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          name: string
          organization_id: string
          payload?: Json
          session_id?: string | null
        }
        Update: {
          appointment_id?: string | null
          calendar_id?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          name?: string
          organization_id?: string
          payload?: Json
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointment_events_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_events_calendar_id_fkey"
            columns: ["calendar_id"]
            isOneToOne: false
            referencedRelation: "calendars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      appointment_reschedules: {
        Row: {
          appointment_id: string
          changed_by: string | null
          changed_by_lead: boolean
          created_at: string
          id: string
          lead_id: string | null
          new_starts_at: string
          organization_id: string
          previous_starts_at: string
          reason: string | null
        }
        Insert: {
          appointment_id: string
          changed_by?: string | null
          changed_by_lead?: boolean
          created_at?: string
          id?: string
          lead_id?: string | null
          new_starts_at: string
          organization_id: string
          previous_starts_at: string
          reason?: string | null
        }
        Update: {
          appointment_id?: string
          changed_by?: string | null
          changed_by_lead?: boolean
          created_at?: string
          id?: string
          lead_id?: string | null
          new_starts_at?: string
          organization_id?: string
          previous_starts_at?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointment_reschedules_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_reschedules_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_reschedules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          attended_at: string | null
          calendar_id: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          created_at: string
          ends_at: string
          funnel_id: string | null
          id: string
          is_demo: boolean
          lead_id: string | null
          manage_token: string | null
          meeting_url: string | null
          notes: string | null
          opportunity_value: number | null
          organization_id: string
          owner_id: string | null
          quiz_id: string | null
          reschedule_count: number
          rescheduled_from: string | null
          result_notes: string | null
          result_status: string | null
          source: string | null
          starts_at: string
          status: string
          timezone: string
          updated_at: string
        }
        Insert: {
          attended_at?: string | null
          calendar_id?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          ends_at: string
          funnel_id?: string | null
          id?: string
          is_demo?: boolean
          lead_id?: string | null
          manage_token?: string | null
          meeting_url?: string | null
          notes?: string | null
          opportunity_value?: number | null
          organization_id: string
          owner_id?: string | null
          quiz_id?: string | null
          reschedule_count?: number
          rescheduled_from?: string | null
          result_notes?: string | null
          result_status?: string | null
          source?: string | null
          starts_at: string
          status?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          attended_at?: string | null
          calendar_id?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          ends_at?: string
          funnel_id?: string | null
          id?: string
          is_demo?: boolean
          lead_id?: string | null
          manage_token?: string | null
          meeting_url?: string | null
          notes?: string | null
          opportunity_value?: number | null
          organization_id?: string
          owner_id?: string | null
          quiz_id?: string | null
          reschedule_count?: number
          rescheduled_from?: string | null
          result_notes?: string | null
          result_status?: string | null
          source?: string | null
          starts_at?: string
          status?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_calendar_id_fkey"
            columns: ["calendar_id"]
            isOneToOne: false
            referencedRelation: "calendars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          created_at: string
          description: string | null
          entity_id: string | null
          entity_type: string
          event_type: string
          id: string
          metadata: Json
          organization_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          entity_id?: string | null
          entity_type: string
          event_type: string
          id?: string
          metadata?: Json
          organization_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          entity_id?: string | null
          entity_type?: string
          event_type?: string
          id?: string
          metadata?: Json
          organization_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_enrollments: {
        Row: {
          automation_id: string
          canceled_at: string | null
          completed_at: string | null
          created_at: string | null
          current_step_id: string | null
          id: string
          lead_id: string
          next_execution_at: string | null
          organization_id: string
          started_at: string | null
          status: string
          updated_at: string | null
        }
        Insert: {
          automation_id: string
          canceled_at?: string | null
          completed_at?: string | null
          created_at?: string | null
          current_step_id?: string | null
          id?: string
          lead_id: string
          next_execution_at?: string | null
          organization_id: string
          started_at?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          automation_id?: string
          canceled_at?: string | null
          completed_at?: string | null
          created_at?: string | null
          current_step_id?: string | null
          id?: string
          lead_id?: string
          next_execution_at?: string | null
          organization_id?: string
          started_at?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automation_enrollments_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automation_flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_enrollments_current_step_id_fkey"
            columns: ["current_step_id"]
            isOneToOne: false
            referencedRelation: "automation_steps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_enrollments_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_enrollments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_executions: {
        Row: {
          automation_id: string
          completed_at: string | null
          created_at: string | null
          enrollment_id: string
          error_message: string | null
          failed_at: string | null
          id: string
          lead_id: string
          organization_id: string
          result: Json | null
          scheduled_at: string
          started_at: string | null
          status: string
          step_id: string | null
          updated_at: string | null
        }
        Insert: {
          automation_id: string
          completed_at?: string | null
          created_at?: string | null
          enrollment_id: string
          error_message?: string | null
          failed_at?: string | null
          id?: string
          lead_id: string
          organization_id: string
          result?: Json | null
          scheduled_at: string
          started_at?: string | null
          status?: string
          step_id?: string | null
          updated_at?: string | null
        }
        Update: {
          automation_id?: string
          completed_at?: string | null
          created_at?: string | null
          enrollment_id?: string
          error_message?: string | null
          failed_at?: string | null
          id?: string
          lead_id?: string
          organization_id?: string
          result?: Json | null
          scheduled_at?: string
          started_at?: string | null
          status?: string
          step_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automation_executions_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automation_flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_executions_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "automation_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_executions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_executions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_executions_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "automation_steps"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_flows: {
        Row: {
          allow_reentry: boolean
          business_hours: Json
          category: string | null
          config: Json
          created_at: string
          created_by: string | null
          description: string | null
          graph: Json
          id: string
          is_active: boolean
          kind: string
          messages: Json
          name: string
          organization_id: string
          pipeline_id: string | null
          rules: Json
          scope: string
          stage_id: string | null
          status: string | null
          stop_on_reply: boolean
          trigger_config: Json
          trigger_type: string
          updated_at: string
        }
        Insert: {
          allow_reentry?: boolean
          business_hours?: Json
          category?: string | null
          config?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          graph?: Json
          id?: string
          is_active?: boolean
          kind?: string
          messages?: Json
          name: string
          organization_id: string
          pipeline_id?: string | null
          rules?: Json
          scope?: string
          stage_id?: string | null
          status?: string | null
          stop_on_reply?: boolean
          trigger_config?: Json
          trigger_type?: string
          updated_at?: string
        }
        Update: {
          allow_reentry?: boolean
          business_hours?: Json
          category?: string | null
          config?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          graph?: Json
          id?: string
          is_active?: boolean
          kind?: string
          messages?: Json
          name?: string
          organization_id?: string
          pipeline_id?: string | null
          rules?: Json
          scope?: string
          stage_id?: string | null
          status?: string | null
          stop_on_reply?: boolean
          trigger_config?: Json
          trigger_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_flows_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_flows_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_flows_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_jobs: {
        Row: {
          attempts: number
          created_at: string
          executed_at: string | null
          flow_id: string
          id: string
          idempotency_key: string
          kind: string
          last_error: string | null
          lead_id: string
          max_attempts: number
          node_id: string
          organization_id: string
          payload: Json
          provider_message_id: string | null
          run_id: string
          scheduled_at: string
          status: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          executed_at?: string | null
          flow_id: string
          id?: string
          idempotency_key: string
          kind: string
          last_error?: string | null
          lead_id: string
          max_attempts?: number
          node_id: string
          organization_id: string
          payload?: Json
          provider_message_id?: string | null
          run_id: string
          scheduled_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          executed_at?: string | null
          flow_id?: string
          id?: string
          idempotency_key?: string
          kind?: string
          last_error?: string | null
          lead_id?: string
          max_attempts?: number
          node_id?: string
          organization_id?: string
          payload?: Json
          provider_message_id?: string | null
          run_id?: string
          scheduled_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_jobs_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "automation_flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_jobs_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_jobs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_jobs_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "automation_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_logs: {
        Row: {
          action: string
          created_at: string
          flow_id: string | null
          id: string
          lead_id: string | null
          message: string | null
          node_id: string | null
          organization_id: string
          payload: Json
          run_id: string | null
          status: string
        }
        Insert: {
          action: string
          created_at?: string
          flow_id?: string | null
          id?: string
          lead_id?: string | null
          message?: string | null
          node_id?: string | null
          organization_id: string
          payload?: Json
          run_id?: string | null
          status?: string
        }
        Update: {
          action?: string
          created_at?: string
          flow_id?: string | null
          id?: string
          lead_id?: string | null
          message?: string | null
          node_id?: string | null
          organization_id?: string
          payload?: Json
          run_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_logs_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "automation_flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_logs_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_logs_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "automation_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_runs: {
        Row: {
          appointment_id: string | null
          context: Json
          created_at: string
          current_node_id: string | null
          dedupe_key: string
          end_reason: string | null
          ended_at: string | null
          ended_by: string | null
          flow_id: string
          id: string
          last_action: string | null
          last_action_at: string | null
          lead_id: string
          organization_id: string
          pause_reason: string | null
          paused_at: string | null
          paused_by: string | null
          started_at: string
          status: string
          updated_at: string
        }
        Insert: {
          appointment_id?: string | null
          context?: Json
          created_at?: string
          current_node_id?: string | null
          dedupe_key?: string
          end_reason?: string | null
          ended_at?: string | null
          ended_by?: string | null
          flow_id: string
          id?: string
          last_action?: string | null
          last_action_at?: string | null
          lead_id: string
          organization_id: string
          pause_reason?: string | null
          paused_at?: string | null
          paused_by?: string | null
          started_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          context?: Json
          created_at?: string
          current_node_id?: string | null
          dedupe_key?: string
          end_reason?: string | null
          ended_at?: string | null
          ended_by?: string | null
          flow_id?: string
          id?: string
          last_action?: string | null
          last_action_at?: string | null
          lead_id?: string
          organization_id?: string
          pause_reason?: string | null
          paused_at?: string | null
          paused_by?: string | null
          started_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_runs_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_runs_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "automation_flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_runs_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_steps: {
        Row: {
          automation_id: string
          configuration: Json | null
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          position: number
          step_type: string
          template_id: string | null
          updated_at: string | null
        }
        Insert: {
          automation_id: string
          configuration?: Json | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          position: number
          step_type: string
          template_id?: string | null
          updated_at?: string | null
        }
        Update: {
          automation_id?: string
          configuration?: Json | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          position?: number
          step_type?: string
          template_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automation_steps_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automation_flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_steps_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_triggers: {
        Row: {
          config: Json
          created_at: string
          created_by: string | null
          delay_seconds: number
          event: string
          flow_id: string
          id: string
          is_active: boolean
          name: string
          organization_id: string
          pipeline_id: string | null
          stage_id: string | null
          updated_at: string
        }
        Insert: {
          config?: Json
          created_at?: string
          created_by?: string | null
          delay_seconds?: number
          event?: string
          flow_id: string
          id?: string
          is_active?: boolean
          name?: string
          organization_id: string
          pipeline_id?: string | null
          stage_id?: string | null
          updated_at?: string
        }
        Update: {
          config?: Json
          created_at?: string
          created_by?: string | null
          delay_seconds?: number
          event?: string
          flow_id?: string
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          pipeline_id?: string | null
          stage_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_triggers_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "automation_flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_triggers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_triggers_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_triggers_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      automations: {
        Row: {
          actions: Json
          conditions: Json
          created_at: string
          id: string
          is_active: boolean
          name: string
          organization_id: string
          trigger_type: string
          trigger_value: string | null
          updated_at: string
        }
        Insert: {
          actions?: Json
          conditions?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          organization_id: string
          trigger_type?: string
          trigger_value?: string | null
          updated_at?: string
        }
        Update: {
          actions?: Json
          conditions?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          trigger_type?: string
          trigger_value?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_audit_log: {
        Row: {
          action: string
          admin_user_id: string | null
          created_at: string
          data_after: Json | null
          data_before: Json | null
          id: string
          resource: string
          resource_id: string | null
        }
        Insert: {
          action: string
          admin_user_id?: string | null
          created_at?: string
          data_after?: Json | null
          data_before?: Json | null
          id?: string
          resource: string
          resource_id?: string | null
        }
        Update: {
          action?: string
          admin_user_id?: string | null
          created_at?: string
          data_after?: Json | null
          data_before?: Json | null
          id?: string
          resource?: string
          resource_id?: string | null
        }
        Relationships: []
      }
      billing_events: {
        Row: {
          created_at: string
          error_message: string | null
          event_id: string
          event_type: string
          id: string
          normalized_type: string | null
          organization_id: string | null
          payload: Json
          payment_id: string | null
          processed: boolean
          processed_at: string | null
          provider: string
          received_at: string
          subscription_id: string | null
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          event_id: string
          event_type: string
          id?: string
          normalized_type?: string | null
          organization_id?: string | null
          payload?: Json
          payment_id?: string | null
          processed?: boolean
          processed_at?: string | null
          provider?: string
          received_at?: string
          subscription_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          event_id?: string
          event_type?: string
          id?: string
          normalized_type?: string | null
          organization_id?: string | null
          payload?: Json
          payment_id?: string | null
          processed?: boolean
          processed_at?: string | null
          provider?: string
          received_at?: string
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "billing_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_events_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_payments: {
        Row: {
          amount: number
          created_at: string
          due_date: string | null
          id: string
          organization_id: string
          overdue_at: string | null
          paid_at: string | null
          payment_method: string
          plan_id: string | null
          provider: string
          provider_payment_id: string | null
          status: string
          subscription_id: string | null
          updated_at: string
        }
        Insert: {
          amount?: number
          created_at?: string
          due_date?: string | null
          id?: string
          organization_id: string
          overdue_at?: string | null
          paid_at?: string | null
          payment_method?: string
          plan_id?: string | null
          provider?: string
          provider_payment_id?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          due_date?: string | null
          id?: string
          organization_id?: string
          overdue_at?: string | null
          paid_at?: string | null
          payment_method?: string
          plan_id?: string | null
          provider?: string
          provider_payment_id?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_payments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_settings: {
        Row: {
          allow_read_when_restricted: boolean
          allow_write_when_restricted: boolean
          created_at: string
          grace_period_days: number
          id: boolean
          provider: string
          provider_connected: boolean
          suspend_after_days: number
          updated_at: string
        }
        Insert: {
          allow_read_when_restricted?: boolean
          allow_write_when_restricted?: boolean
          created_at?: string
          grace_period_days?: number
          id?: boolean
          provider?: string
          provider_connected?: boolean
          suspend_after_days?: number
          updated_at?: string
        }
        Update: {
          allow_read_when_restricted?: boolean
          allow_write_when_restricted?: boolean
          created_at?: string
          grace_period_days?: number
          id?: boolean
          provider?: string
          provider_connected?: boolean
          suspend_after_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      calendar_availability: {
        Row: {
          calendar_id: string
          created_at: string
          end_time: string
          id: string
          organization_id: string
          start_time: string
          weekday: number
        }
        Insert: {
          calendar_id: string
          created_at?: string
          end_time?: string
          id?: string
          organization_id: string
          start_time?: string
          weekday: number
        }
        Update: {
          calendar_id?: string
          created_at?: string
          end_time?: string
          id?: string
          organization_id?: string
          start_time?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "calendar_availability_calendar_id_fkey"
            columns: ["calendar_id"]
            isOneToOne: false
            referencedRelation: "calendars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_availability_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_blocks: {
        Row: {
          calendar_id: string
          created_at: string
          ends_at: string
          id: string
          organization_id: string
          reason: string | null
          starts_at: string
        }
        Insert: {
          calendar_id: string
          created_at?: string
          ends_at: string
          id?: string
          organization_id: string
          reason?: string | null
          starts_at: string
        }
        Update: {
          calendar_id?: string
          created_at?: string
          ends_at?: string
          id?: string
          organization_id?: string
          reason?: string | null
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_blocks_calendar_id_fkey"
            columns: ["calendar_id"]
            isOneToOne: false
            referencedRelation: "calendars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_blocks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      calendars: {
        Row: {
          allow_same_day: boolean
          auto_expand: boolean
          buffer_minutes: number
          created_at: string
          daily_limit: number
          description: string | null
          duration_minutes: number
          expand_step: number
          expand_threshold: number
          id: string
          is_active: boolean
          is_default: boolean
          max_window_days: number
          min_notice_minutes: number
          name: string
          organization_id: string
          owner_id: string | null
          slug: string
          subtitle: string | null
          timezone: string
          updated_at: string
          window_days: number
        }
        Insert: {
          allow_same_day?: boolean
          auto_expand?: boolean
          buffer_minutes?: number
          created_at?: string
          daily_limit?: number
          description?: string | null
          duration_minutes?: number
          expand_step?: number
          expand_threshold?: number
          id?: string
          is_active?: boolean
          is_default?: boolean
          max_window_days?: number
          min_notice_minutes?: number
          name: string
          organization_id: string
          owner_id?: string | null
          slug: string
          subtitle?: string | null
          timezone?: string
          updated_at?: string
          window_days?: number
        }
        Update: {
          allow_same_day?: boolean
          auto_expand?: boolean
          buffer_minutes?: number
          created_at?: string
          daily_limit?: number
          description?: string | null
          duration_minutes?: number
          expand_step?: number
          expand_threshold?: number
          id?: string
          is_active?: boolean
          is_default?: boolean
          max_window_days?: number
          min_notice_minutes?: number
          name?: string
          organization_id?: string
          owner_id?: string | null
          slug?: string
          subtitle?: string | null
          timezone?: string
          updated_at?: string
          window_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "calendars_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      client_custom_fields: {
        Row: {
          client_id: string
          config: Json
          created_at: string
          created_by: string | null
          id: string
          name: string
          organization_id: string
          type: string
          updated_at: string
        }
        Insert: {
          client_id: string
          config?: Json
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          organization_id: string
          type?: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          config?: Json
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          organization_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_custom_fields_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_custom_fields_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      client_list_columns: {
        Row: {
          created_at: string
          custom_field_id: string | null
          field_key: string | null
          id: string
          organization_id: string
          pipeline_id: string
          position: number
          updated_at: string
          visible: boolean
          width: number | null
        }
        Insert: {
          created_at?: string
          custom_field_id?: string | null
          field_key?: string | null
          id?: string
          organization_id: string
          pipeline_id: string
          position?: number
          updated_at?: string
          visible?: boolean
          width?: number | null
        }
        Update: {
          created_at?: string
          custom_field_id?: string | null
          field_key?: string | null
          id?: string
          organization_id?: string
          pipeline_id?: string
          position?: number
          updated_at?: string
          visible?: boolean
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "client_list_columns_custom_field_id_fkey"
            columns: ["custom_field_id"]
            isOneToOne: false
            referencedRelation: "client_custom_fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_list_columns_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_list_columns_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "client_pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      client_pipeline_columns: {
        Row: {
          archived_at: string | null
          color: string
          created_at: string
          id: string
          name: string
          organization_id: string
          pipeline_id: string
          position: number
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          color?: string
          created_at?: string
          id?: string
          name: string
          organization_id: string
          pipeline_id: string
          position?: number
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          color?: string
          created_at?: string
          id?: string
          name?: string
          organization_id?: string
          pipeline_id?: string
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_pipeline_columns_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_pipeline_columns_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "client_pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      client_pipelines: {
        Row: {
          archived_at: string | null
          client_id: string
          color: string
          created_at: string
          created_by: string | null
          description: string | null
          icon: string
          id: string
          name: string
          organization_id: string
          position: number
          updated_at: string
          view_mode: string
        }
        Insert: {
          archived_at?: string | null
          client_id: string
          color?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          icon?: string
          id?: string
          name: string
          organization_id: string
          position?: number
          updated_at?: string
          view_mode?: string
        }
        Update: {
          archived_at?: string | null
          client_id?: string
          color?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          icon?: string
          id?: string
          name?: string
          organization_id?: string
          position?: number
          updated_at?: string
          view_mode?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_pipelines_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_pipelines_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      client_services: {
        Row: {
          billing_type: string
          client_id: string
          created_at: string
          description: string | null
          ended_at: string | null
          id: string
          name: string
          organization_id: string
          status: string
          updated_at: string
          value: number | null
        }
        Insert: {
          billing_type?: string
          client_id: string
          created_at?: string
          description?: string | null
          ended_at?: string | null
          id?: string
          name: string
          organization_id: string
          status?: string
          updated_at?: string
          value?: number | null
        }
        Update: {
          billing_type?: string
          client_id?: string
          created_at?: string
          description?: string | null
          ended_at?: string | null
          id?: string
          name?: string
          organization_id?: string
          status?: string
          updated_at?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "client_services_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_services_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      client_task_activity: {
        Row: {
          client_id: string
          created_at: string
          description: string
          id: string
          organization_id: string
          task_id: string | null
          user_id: string | null
        }
        Insert: {
          client_id: string
          created_at?: string
          description: string
          id?: string
          organization_id: string
          task_id?: string | null
          user_id?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          description?: string
          id?: string
          organization_id?: string
          task_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_task_activity_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_task_activity_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_task_activity_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      client_task_attachments: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          name: string
          organization_id: string
          task_id: string
          url: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          name: string
          organization_id: string
          task_id: string
          url: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          name?: string
          organization_id?: string
          task_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_task_attachments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_task_attachments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      client_task_checklist: {
        Row: {
          created_at: string
          done: boolean
          id: string
          organization_id: string
          position: number
          task_id: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          done?: boolean
          id?: string
          organization_id: string
          position?: number
          task_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          done?: boolean
          id?: string
          organization_id?: string
          position?: number
          task_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_task_checklist_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_task_checklist_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      client_task_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          organization_id: string
          task_id: string
          user_id: string | null
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          organization_id: string
          task_id: string
          user_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          organization_id?: string
          task_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_task_comments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_task_comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      client_task_field_values: {
        Row: {
          created_at: string
          custom_field_id: string
          id: string
          organization_id: string
          task_id: string
          updated_at: string
          updated_by: string | null
          value: Json | null
        }
        Insert: {
          created_at?: string
          custom_field_id: string
          id?: string
          organization_id: string
          task_id: string
          updated_at?: string
          updated_by?: string | null
          value?: Json | null
        }
        Update: {
          created_at?: string
          custom_field_id?: string
          id?: string
          organization_id?: string
          task_id?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "client_task_field_values_custom_field_id_fkey"
            columns: ["custom_field_id"]
            isOneToOne: false
            referencedRelation: "client_custom_fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_task_field_values_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_task_field_values_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "client_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      client_tasks: {
        Row: {
          archived_at: string | null
          assignee_id: string | null
          briefing: string | null
          client_id: string
          column_id: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          drive_url: string | null
          due_date: string | null
          id: string
          internal_notes: string | null
          labels: string[]
          organization_id: string
          pipeline_id: string
          position: number
          priority: string
          references_text: string | null
          subtitle: string | null
          title: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          assignee_id?: string | null
          briefing?: string | null
          client_id: string
          column_id: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          drive_url?: string | null
          due_date?: string | null
          id?: string
          internal_notes?: string | null
          labels?: string[]
          organization_id: string
          pipeline_id: string
          position?: number
          priority?: string
          references_text?: string | null
          subtitle?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          assignee_id?: string | null
          briefing?: string | null
          client_id?: string
          column_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          drive_url?: string | null
          due_date?: string | null
          id?: string
          internal_notes?: string | null
          labels?: string[]
          organization_id?: string
          pipeline_id?: string
          position?: number
          priority?: string
          references_text?: string | null
          subtitle?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_tasks_column_id_fkey"
            columns: ["column_id"]
            isOneToOne: false
            referencedRelation: "client_pipeline_columns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_tasks_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "client_pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          archived_at: string | null
          churn_notes: string | null
          churn_reason: string | null
          company: string | null
          created_at: string
          document: string | null
          email: string | null
          end_type: string | null
          ended_at: string | null
          id: string
          lead_id: string | null
          name: string
          notes: string | null
          organization_id: string
          owner_id: string | null
          phone: string | null
          started_at: string
          status: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          churn_notes?: string | null
          churn_reason?: string | null
          company?: string | null
          created_at?: string
          document?: string | null
          email?: string | null
          end_type?: string | null
          ended_at?: string | null
          id?: string
          lead_id?: string | null
          name: string
          notes?: string | null
          organization_id: string
          owner_id?: string | null
          phone?: string | null
          started_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          churn_notes?: string | null
          churn_reason?: string | null
          company?: string | null
          created_at?: string
          document?: string | null
          email?: string | null
          end_type?: string | null
          ended_at?: string | null
          id?: string
          lead_id?: string | null
          name?: string
          notes?: string | null
          organization_id?: string
          owner_id?: string | null
          phone?: string | null
          started_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          amount: number
          billing_day: number
          billing_type: string
          cancel_reason: string | null
          cancelled_at: string | null
          client_id: string
          contract_number: string | null
          created_at: string
          end_date: string | null
          id: string
          is_recurring: boolean
          notes: string | null
          organization_id: string
          owner_id: string | null
          payment_method: string | null
          service_id: string | null
          start_date: string
          status: string
          updated_at: string
        }
        Insert: {
          amount?: number
          billing_day?: number
          billing_type?: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          client_id: string
          contract_number?: string | null
          created_at?: string
          end_date?: string | null
          id?: string
          is_recurring?: boolean
          notes?: string | null
          organization_id: string
          owner_id?: string | null
          payment_method?: string | null
          service_id?: string | null
          start_date?: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          billing_day?: number
          billing_type?: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          client_id?: string
          contract_number?: string | null
          created_at?: string
          end_date?: string | null
          id?: string
          is_recurring?: boolean
          notes?: string | null
          organization_id?: string
          owner_id?: string | null
          payment_method?: string | null
          service_id?: string | null
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      conversions: {
        Row: {
          created_at: string
          currency: string
          fbclid: string | null
          funnel_id: string | null
          funnel_name: string | null
          id: string
          lead_id: string
          meta_sent_at: string | null
          meta_status: string | null
          occurred_at: string
          organization_id: string
          owner_id: string | null
          pipeline_id: string | null
          pixel_id: string | null
          previous_stage_id: string | null
          quiz_id: string | null
          revert_reason: string | null
          revert_stage_id: string | null
          reverted_at: string | null
          segment: string | null
          source: string | null
          stage_id: string | null
          status: string
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          value: number | null
        }
        Insert: {
          created_at?: string
          currency?: string
          fbclid?: string | null
          funnel_id?: string | null
          funnel_name?: string | null
          id?: string
          lead_id: string
          meta_sent_at?: string | null
          meta_status?: string | null
          occurred_at?: string
          organization_id: string
          owner_id?: string | null
          pipeline_id?: string | null
          pixel_id?: string | null
          previous_stage_id?: string | null
          quiz_id?: string | null
          revert_reason?: string | null
          revert_stage_id?: string | null
          reverted_at?: string | null
          segment?: string | null
          source?: string | null
          stage_id?: string | null
          status?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          value?: number | null
        }
        Update: {
          created_at?: string
          currency?: string
          fbclid?: string | null
          funnel_id?: string | null
          funnel_name?: string | null
          id?: string
          lead_id?: string
          meta_sent_at?: string | null
          meta_status?: string | null
          occurred_at?: string
          organization_id?: string
          owner_id?: string | null
          pipeline_id?: string | null
          pixel_id?: string | null
          previous_stage_id?: string | null
          quiz_id?: string | null
          revert_reason?: string | null
          revert_stage_id?: string | null
          reverted_at?: string | null
          segment?: string | null
          source?: string | null
          stage_id?: string | null
          status?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "conversions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversions_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversions_previous_stage_id_fkey"
            columns: ["previous_stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversions_revert_stage_id_fkey"
            columns: ["revert_stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversions_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_centers: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          id: string
          name: string
          organization_id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cost_centers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_custom_fields: {
        Row: {
          config: Json
          created_at: string
          hidden: boolean
          id: string
          name: string
          organization_id: string
          position: number
          required: boolean
          type: string
          updated_at: string
        }
        Insert: {
          config?: Json
          created_at?: string
          hidden?: boolean
          id?: string
          name: string
          organization_id: string
          position?: number
          required?: boolean
          type?: string
          updated_at?: string
        }
        Update: {
          config?: Json
          created_at?: string
          hidden?: boolean
          id?: string
          name?: string
          organization_id?: string
          position?: number
          required?: boolean
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_custom_fields_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_field_values: {
        Row: {
          created_at: string
          field_id: string
          id: string
          lead_id: string
          organization_id: string
          updated_at: string
          value: Json | null
        }
        Insert: {
          created_at?: string
          field_id: string
          id?: string
          lead_id: string
          organization_id: string
          updated_at?: string
          value?: Json | null
        }
        Update: {
          created_at?: string
          field_id?: string
          id?: string
          lead_id?: string
          organization_id?: string
          updated_at?: string
          value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_field_values_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "crm_custom_fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_field_values_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_field_values_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          created_at: string
          error: string | null
          event_id: string
          id: string
          lead_id: string | null
          name: string
          organization_id: string
          payload: Json
          platform: string
          status: string
        }
        Insert: {
          created_at?: string
          error?: string | null
          event_id: string
          id?: string
          lead_id?: string | null
          name: string
          organization_id: string
          payload?: Json
          platform?: string
          status?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          event_id?: string
          id?: string
          lead_id?: string | null
          name?: string
          organization_id?: string
          payload?: Json
          platform?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      fc_checklist_stages: {
        Row: {
          created_at: string
          id: string
          name: string
          organization_id: string
          position: number
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          organization_id: string
          position?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          organization_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "fc_checklist_stages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      fc_checklist_template_items: {
        Row: {
          created_at: string
          id: string
          label: string
          organization_id: string
          position: number
          required: boolean
          stage_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          label: string
          organization_id: string
          position?: number
          required?: boolean
          stage_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          organization_id?: string
          position?: number
          required?: boolean
          stage_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fc_checklist_template_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fc_checklist_template_items_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "fc_checklist_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      fc_cleaners: {
        Row: {
          address: string | null
          birth_date: string | null
          created_at: string
          created_by: string | null
          email: string | null
          full_name: string
          id: string
          notes: string | null
          organization_id: string
          phone: string | null
          photo_path: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          address?: string | null
          birth_date?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name: string
          id?: string
          notes?: string | null
          organization_id: string
          phone?: string | null
          photo_path?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          birth_date?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name?: string
          id?: string
          notes?: string | null
          organization_id?: string
          phone?: string | null
          photo_path?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fc_cleaners_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      fc_customers: {
        Row: {
          address: string | null
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          maps_url: string | null
          name: string
          notes: string | null
          organization_id: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          maps_url?: string | null
          name: string
          notes?: string | null
          organization_id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          maps_url?: string | null
          name?: string
          notes?: string | null
          organization_id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fc_customers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      fc_members: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          organization_id: string
          role: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          organization_id: string
          role: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          organization_id?: string
          role?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fc_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      fc_service_checklist_items: {
        Row: {
          created_at: string
          done: boolean
          done_at: string | null
          done_by: string | null
          id: string
          label: string
          organization_id: string
          position: number
          required: boolean
          service_id: string
          stage_name: string
          stage_position: number
        }
        Insert: {
          created_at?: string
          done?: boolean
          done_at?: string | null
          done_by?: string | null
          id?: string
          label: string
          organization_id: string
          position?: number
          required?: boolean
          service_id: string
          stage_name: string
          stage_position?: number
        }
        Update: {
          created_at?: string
          done?: boolean
          done_at?: string | null
          done_by?: string | null
          id?: string
          label?: string
          organization_id?: string
          position?: number
          required?: boolean
          service_id?: string
          stage_name?: string
          stage_position?: number
        }
        Relationships: [
          {
            foreignKeyName: "fc_service_checklist_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fc_service_checklist_items_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "fc_services"
            referencedColumns: ["id"]
          },
        ]
      }
      fc_service_events: {
        Row: {
          created_at: string
          details: Json
          event_type: string
          from_value: string | null
          id: string
          organization_id: string
          service_id: string
          to_value: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          details?: Json
          event_type: string
          from_value?: string | null
          id?: string
          organization_id: string
          service_id: string
          to_value?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          details?: Json
          event_type?: string
          from_value?: string | null
          id?: string
          organization_id?: string
          service_id?: string
          to_value?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fc_service_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fc_service_events_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "fc_services"
            referencedColumns: ["id"]
          },
        ]
      }
      fc_service_notes: {
        Row: {
          author_id: string | null
          author_role: string
          body: string
          created_at: string
          id: string
          organization_id: string
          service_id: string
        }
        Insert: {
          author_id?: string | null
          author_role: string
          body: string
          created_at?: string
          id?: string
          organization_id: string
          service_id: string
        }
        Update: {
          author_id?: string | null
          author_role?: string
          body?: string
          created_at?: string
          id?: string
          organization_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fc_service_notes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fc_service_notes_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "fc_services"
            referencedColumns: ["id"]
          },
        ]
      }
      fc_service_photos: {
        Row: {
          created_at: string
          id: string
          kind: string
          organization_id: string
          service_id: string
          storage_path: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          organization_id: string
          service_id: string
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          organization_id?: string
          service_id?: string
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fc_service_photos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fc_service_photos_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "fc_services"
            referencedColumns: ["id"]
          },
        ]
      }
      fc_service_types: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          organization_id: string
          position: number
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          organization_id: string
          position?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          organization_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "fc_service_types_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      fc_services: {
        Row: {
          address: string
          cleaner_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          customer_phone: string | null
          description: string | null
          finished_at: string | null
          id: string
          internal_notes: string | null
          maps_url: string | null
          organization_id: string
          postponed_without_date: boolean
          price: number | null
          scheduled_end: string
          scheduled_start: string
          service_items: Json
          service_type_id: string | null
          service_type_name: string
          started_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          address: string
          cleaner_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          customer_phone?: string | null
          description?: string | null
          finished_at?: string | null
          id?: string
          internal_notes?: string | null
          maps_url?: string | null
          organization_id: string
          postponed_without_date?: boolean
          price?: number | null
          scheduled_end: string
          scheduled_start: string
          service_items?: Json
          service_type_id?: string | null
          service_type_name: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          address?: string
          cleaner_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          customer_phone?: string | null
          description?: string | null
          finished_at?: string | null
          id?: string
          internal_notes?: string | null
          maps_url?: string | null
          organization_id?: string
          postponed_without_date?: boolean
          price?: number | null
          scheduled_end?: string
          scheduled_start?: string
          service_items?: Json
          service_type_id?: string | null
          service_type_name?: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fc_services_cleaner_id_fkey"
            columns: ["cleaner_id"]
            isOneToOne: false
            referencedRelation: "fc_cleaners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fc_services_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "fc_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fc_services_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fc_services_service_type_id_fkey"
            columns: ["service_type_id"]
            isOneToOne: false
            referencedRelation: "fc_service_types"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_categories: {
        Row: {
          color: string
          created_at: string
          id: string
          is_system: boolean
          kind: string
          name: string
          organization_id: string
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          is_system?: boolean
          kind?: string
          name: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          is_system?: boolean
          kind?: string
          name?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_categories_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_entries: {
        Row: {
          account_id: string | null
          amount: number
          approved_at: string | null
          approved_by: string | null
          attachment_url: string | null
          cancelled_at: string | null
          category_id: string | null
          client_id: string | null
          competence_date: string
          contract_id: string | null
          cost_center_id: string | null
          created_at: string
          created_by: string | null
          description: string
          discount: number
          due_date: string | null
          fine: number
          id: string
          interest: number
          is_recurring: boolean
          notes: string | null
          organization_id: string
          owner_id: string | null
          paid_amount: number | null
          paid_at: string | null
          payment_method: string | null
          project_id: string | null
          recurrence: string | null
          recurrence_ended_at: string | null
          recurrence_group_id: string | null
          service_id: string | null
          status: string
          supplier: string | null
          type: string
          updated_at: string
        }
        Insert: {
          account_id?: string | null
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          attachment_url?: string | null
          cancelled_at?: string | null
          category_id?: string | null
          client_id?: string | null
          competence_date?: string
          contract_id?: string | null
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          description: string
          discount?: number
          due_date?: string | null
          fine?: number
          id?: string
          interest?: number
          is_recurring?: boolean
          notes?: string | null
          organization_id: string
          owner_id?: string | null
          paid_amount?: number | null
          paid_at?: string | null
          payment_method?: string | null
          project_id?: string | null
          recurrence?: string | null
          recurrence_ended_at?: string | null
          recurrence_group_id?: string | null
          service_id?: string | null
          status?: string
          supplier?: string | null
          type?: string
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          attachment_url?: string | null
          cancelled_at?: string | null
          category_id?: string | null
          client_id?: string | null
          competence_date?: string
          contract_id?: string | null
          cost_center_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          discount?: number
          due_date?: string | null
          fine?: number
          id?: string
          interest?: number
          is_recurring?: boolean
          notes?: string | null
          organization_id?: string
          owner_id?: string | null
          paid_amount?: number | null
          paid_at?: string | null
          payment_method?: string | null
          project_id?: string | null
          recurrence?: string | null
          recurrence_ended_at?: string | null
          recurrence_group_id?: string | null
          service_id?: string | null
          status?: string
          supplier?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_entries_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_entries_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_entries_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_entries_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_entries_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_entries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_entries_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "client_services"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_goals: {
        Row: {
          created_at: string
          id: string
          margin_goal: number | null
          month: string
          mrr_goal: number | null
          new_clients_goal: number | null
          organization_id: string
          profit_goal: number | null
          revenue_goal: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          margin_goal?: number | null
          month: string
          mrr_goal?: number | null
          new_clients_goal?: number | null
          organization_id: string
          profit_goal?: number | null
          revenue_goal?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          margin_goal?: number | null
          month?: string
          mrr_goal?: number | null
          new_clients_goal?: number | null
          organization_id?: string
          profit_goal?: number | null
          revenue_goal?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_goals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_payments: {
        Row: {
          account_id: string | null
          amount: number
          attachment_url: string | null
          created_at: string
          created_by: string | null
          discount: number
          entry_id: string
          fine: number
          id: string
          interest: number
          method: string | null
          notes: string | null
          organization_id: string
          paid_at: string
        }
        Insert: {
          account_id?: string | null
          amount: number
          attachment_url?: string | null
          created_at?: string
          created_by?: string | null
          discount?: number
          entry_id: string
          fine?: number
          id?: string
          interest?: number
          method?: string | null
          notes?: string | null
          organization_id: string
          paid_at?: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          attachment_url?: string | null
          created_at?: string
          created_by?: string | null
          discount?: number
          entry_id?: string
          fine?: number
          id?: string
          interest?: number
          method?: string | null
          notes?: string | null
          organization_id?: string
          paid_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_payments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_payments_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "finance_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_payments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_accounts: {
        Row: {
          active: boolean
          created_at: string
          id: string
          initial_balance: number
          institution: string | null
          name: string
          organization_id: string
          type: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          initial_balance?: number
          institution?: string | null
          name: string
          organization_id: string
          type?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          initial_balance?: number
          institution?: string | null
          name?: string
          organization_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_accounts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      form_analytics_events: {
        Row: {
          created_at: string
          event_name: string
          fbclid: string | null
          form_id: string
          form_name: string | null
          id: string
          landing_page: string | null
          lead_id: string | null
          metadata: Json
          occurred_at: string
          organization_id: string
          referrer: string | null
          segment: string | null
          session_id: string
          step_id: string | null
          step_name: string | null
          step_number: number | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        Insert: {
          created_at?: string
          event_name: string
          fbclid?: string | null
          form_id: string
          form_name?: string | null
          id?: string
          landing_page?: string | null
          lead_id?: string | null
          metadata?: Json
          occurred_at?: string
          organization_id: string
          referrer?: string | null
          segment?: string | null
          session_id: string
          step_id?: string | null
          step_name?: string | null
          step_number?: number | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          created_at?: string
          event_name?: string
          fbclid?: string | null
          form_id?: string
          form_name?: string | null
          id?: string
          landing_page?: string | null
          lead_id?: string | null
          metadata?: Json
          occurred_at?: string
          organization_id?: string
          referrer?: string | null
          segment?: string | null
          session_id?: string
          step_id?: string | null
          step_name?: string | null
          step_number?: number | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "form_analytics_events_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_analytics_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_analytics_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          config: Json
          created_at: string
          id: string
          is_active: boolean
          organization_id: string
          provider: string
          updated_at: string
        }
        Insert: {
          config?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          organization_id: string
          provider: string
          updated_at?: string
        }
        Update: {
          config?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          organization_id?: string
          provider?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integrations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      intelligence_settings: {
        Row: {
          alert_rules: Json
          cac_category_ids: string[]
          contract_warning_days: number
          cost_category_ids: string[]
          created_at: string
          critical_churn_pct: number
          critical_delinquency_amount: number
          expense_growth_alert_pct: number
          high_margin_pct: number
          low_margin_pct: number
          ltv_cac_excellent: number
          ltv_cac_healthy: number
          ltv_cac_warning: number
          max_concentration_pct: number
          min_margin_pct: number
          mrr_drop_alert_pct: number
          organization_id: string
          updated_at: string
        }
        Insert: {
          alert_rules?: Json
          cac_category_ids?: string[]
          contract_warning_days?: number
          cost_category_ids?: string[]
          created_at?: string
          critical_churn_pct?: number
          critical_delinquency_amount?: number
          expense_growth_alert_pct?: number
          high_margin_pct?: number
          low_margin_pct?: number
          ltv_cac_excellent?: number
          ltv_cac_healthy?: number
          ltv_cac_warning?: number
          max_concentration_pct?: number
          min_margin_pct?: number
          mrr_drop_alert_pct?: number
          organization_id: string
          updated_at?: string
        }
        Update: {
          alert_rules?: Json
          cac_category_ids?: string[]
          contract_warning_days?: number
          cost_category_ids?: string[]
          created_at?: string
          critical_churn_pct?: number
          critical_delinquency_amount?: number
          expense_growth_alert_pct?: number
          high_margin_pct?: number
          low_margin_pct?: number
          ltv_cac_excellent?: number
          ltv_cac_healthy?: number
          ltv_cac_warning?: number
          max_concentration_pct?: number
          min_margin_pct?: number
          mrr_drop_alert_pct?: number
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "intelligence_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          ad: string | null
          adset: string | null
          classification: string | null
          company: string | null
          created_at: string
          deal_value: number | null
          email: string | null
          fbclid: string | null
          first_conversion_at: string | null
          first_touch_utm_campaign: string | null
          first_touch_utm_content: string | null
          first_touch_utm_medium: string | null
          first_touch_utm_source: string | null
          first_touch_utm_term: string | null
          funnel_id: string | null
          funnel_name: string | null
          gclid: string | null
          id: string
          instagram: string | null
          is_demo: boolean
          landing_page: string | null
          loss_notes: string | null
          loss_reason_id: string | null
          meeting_at: string | null
          name: string
          next_action: string | null
          next_action_at: string | null
          organization_id: string
          owner_id: string | null
          phone_normalized: string | null
          pipeline_id: string | null
          pixel_id: string | null
          probability: number | null
          qualified_at: string | null
          quiz_id: string | null
          referrer: string | null
          scheduled_at: string | null
          score: number
          segment: string | null
          session_id: string | null
          source: string | null
          stage_id: string | null
          status: string
          takeover_at: string | null
          takeover_by: string | null
          ttclid: string | null
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          whatsapp: string | null
        }
        Insert: {
          ad?: string | null
          adset?: string | null
          classification?: string | null
          company?: string | null
          created_at?: string
          deal_value?: number | null
          email?: string | null
          fbclid?: string | null
          first_conversion_at?: string | null
          first_touch_utm_campaign?: string | null
          first_touch_utm_content?: string | null
          first_touch_utm_medium?: string | null
          first_touch_utm_source?: string | null
          first_touch_utm_term?: string | null
          funnel_id?: string | null
          funnel_name?: string | null
          gclid?: string | null
          id?: string
          instagram?: string | null
          is_demo?: boolean
          landing_page?: string | null
          loss_notes?: string | null
          loss_reason_id?: string | null
          meeting_at?: string | null
          name: string
          next_action?: string | null
          next_action_at?: string | null
          organization_id: string
          owner_id?: string | null
          phone_normalized?: string | null
          pipeline_id?: string | null
          pixel_id?: string | null
          probability?: number | null
          qualified_at?: string | null
          quiz_id?: string | null
          referrer?: string | null
          scheduled_at?: string | null
          score?: number
          segment?: string | null
          session_id?: string | null
          source?: string | null
          stage_id?: string | null
          status?: string
          takeover_at?: string | null
          takeover_by?: string | null
          ttclid?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          whatsapp?: string | null
        }
        Update: {
          ad?: string | null
          adset?: string | null
          classification?: string | null
          company?: string | null
          created_at?: string
          deal_value?: number | null
          email?: string | null
          fbclid?: string | null
          first_conversion_at?: string | null
          first_touch_utm_campaign?: string | null
          first_touch_utm_content?: string | null
          first_touch_utm_medium?: string | null
          first_touch_utm_source?: string | null
          first_touch_utm_term?: string | null
          funnel_id?: string | null
          funnel_name?: string | null
          gclid?: string | null
          id?: string
          instagram?: string | null
          is_demo?: boolean
          landing_page?: string | null
          loss_notes?: string | null
          loss_reason_id?: string | null
          meeting_at?: string | null
          name?: string
          next_action?: string | null
          next_action_at?: string | null
          organization_id?: string
          owner_id?: string | null
          phone_normalized?: string | null
          pipeline_id?: string | null
          pixel_id?: string | null
          probability?: number | null
          qualified_at?: string | null
          quiz_id?: string | null
          referrer?: string | null
          scheduled_at?: string | null
          score?: number
          segment?: string | null
          session_id?: string | null
          source?: string | null
          stage_id?: string | null
          status?: string
          takeover_at?: string | null
          takeover_by?: string | null
          ttclid?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_loss_reason_id_fkey"
            columns: ["loss_reason_id"]
            isOneToOne: false
            referencedRelation: "loss_reasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      loss_reasons: {
        Row: {
          created_at: string
          id: string
          name: string
          organization_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          organization_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loss_reasons_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          channel: string
          content: string | null
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          media_url: string | null
          message_type: string
          name: string
          organization_id: string
          updated_at: string
          variables: Json | null
        }
        Insert: {
          channel: string
          content?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          media_url?: string | null
          message_type?: string
          name: string
          organization_id: string
          updated_at?: string
          variables?: Json | null
        }
        Update: {
          channel?: string
          content?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          media_url?: string | null
          message_type?: string
          name?: string
          organization_id?: string
          updated_at?: string
          variables?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_conversion_log: {
        Row: {
          created_at: string
          currency: string | null
          error: string | null
          event_id: string
          event_name: string
          id: string
          lead_id: string
          organization_id: string
          stage_id: string | null
          status: string
          value: number | null
        }
        Insert: {
          created_at?: string
          currency?: string | null
          error?: string | null
          event_id: string
          event_name: string
          id?: string
          lead_id: string
          organization_id: string
          stage_id?: string | null
          status?: string
          value?: number | null
        }
        Update: {
          created_at?: string
          currency?: string | null
          error?: string | null
          event_id?: string
          event_name?: string
          id?: string
          lead_id?: string
          organization_id?: string
          stage_id?: string | null
          status?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "meta_conversion_log_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_conversion_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_conversion_log_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_groups: {
        Row: {
          closed_at: string | null
          count: number
          created_at: string
          first_event_at: string
          group_key: string
          id: string
          last_event_at: string
          notification_id: string | null
          notification_type: string
          organization_id: string
          user_id: string
        }
        Insert: {
          closed_at?: string | null
          count?: number
          created_at?: string
          first_event_at?: string
          group_key: string
          id?: string
          last_event_at?: string
          notification_id?: string | null
          notification_type: string
          organization_id: string
          user_id: string
        }
        Update: {
          closed_at?: string | null
          count?: number
          created_at?: string
          first_event_at?: string
          group_key?: string
          id?: string
          last_event_at?: string
          notification_id?: string | null
          notification_type?: string
          organization_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_groups_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_groups_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          cooldown_minutes: number
          created_at: string
          email_enabled: boolean
          enabled: boolean
          id: string
          in_app_enabled: boolean
          notification_type: string
          organization_id: string
          push_enabled: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          cooldown_minutes?: number
          created_at?: string
          email_enabled?: boolean
          enabled?: boolean
          id?: string
          in_app_enabled?: boolean
          notification_type: string
          organization_id: string
          push_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          cooldown_minutes?: number
          created_at?: string
          email_enabled?: boolean
          enabled?: boolean
          id?: string
          in_app_enabled?: boolean
          notification_type?: string
          organization_id?: string
          push_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_settings: {
        Row: {
          allow_critical_outside_hours: boolean
          created_at: string
          daily_digest: boolean
          email_enabled: boolean
          group_window_minutes: number
          grouping_enabled: boolean
          in_app_enabled: boolean
          max_per_day: number
          max_per_hour: number
          min_gap_minutes: number
          organization_id: string
          push_enabled: boolean
          quiet_end: string
          quiet_start: string
          smart_mode: boolean
          timezone: string
          updated_at: string
          user_id: string
        }
        Insert: {
          allow_critical_outside_hours?: boolean
          created_at?: string
          daily_digest?: boolean
          email_enabled?: boolean
          group_window_minutes?: number
          grouping_enabled?: boolean
          in_app_enabled?: boolean
          max_per_day?: number
          max_per_hour?: number
          min_gap_minutes?: number
          organization_id: string
          push_enabled?: boolean
          quiet_end?: string
          quiet_start?: string
          smart_mode?: boolean
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          allow_critical_outside_hours?: boolean
          created_at?: string
          daily_digest?: boolean
          email_enabled?: boolean
          group_window_minutes?: number
          grouping_enabled?: boolean
          in_app_enabled?: boolean
          max_per_day?: number
          max_per_hour?: number
          min_gap_minutes?: number
          organization_id?: string
          push_enabled?: boolean
          quiet_end?: string
          quiet_start?: string
          smart_mode?: boolean
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_label: string | null
          action_url: string | null
          body: string | null
          category: string
          created_at: string
          dedupe_key: string | null
          delivered_push: boolean
          entity_id: string | null
          entity_type: string | null
          group_key: string | null
          grouped_count: number
          id: string
          lead_id: string | null
          organization_id: string
          priority: string
          read_at: string | null
          source: string
          title: string
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          action_label?: string | null
          action_url?: string | null
          body?: string | null
          category?: string
          created_at?: string
          dedupe_key?: string | null
          delivered_push?: boolean
          entity_id?: string | null
          entity_type?: string | null
          group_key?: string | null
          grouped_count?: number
          id?: string
          lead_id?: string | null
          organization_id: string
          priority?: string
          read_at?: string | null
          source?: string
          title: string
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          action_label?: string | null
          action_url?: string | null
          body?: string | null
          category?: string
          created_at?: string
          dedupe_key?: string | null
          delivered_push?: boolean
          entity_id?: string | null
          entity_type?: string | null
          group_key?: string | null
          grouped_count?: number
          id?: string
          lead_id?: string | null
          organization_id?: string
          priority?: string
          read_at?: string | null
          source?: string
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          account_type: string
          created_at: string
          created_by: string | null
          currency: string
          date_format: string
          document: string | null
          fiscal_month_start_day: number
          id: string
          is_veazzy_client: boolean
          legal_name: string | null
          logo_url: string | null
          name: string
          onboarding_completed_at: string | null
          segment: string | null
          slug: string
          status: string
          timezone: string
          trial_expires_at: string | null
          trial_invite_id: string | null
          trial_started_at: string | null
          trial_status: string | null
          updated_at: string
          veazzy_access_expires_at: string | null
          veazzy_access_started_at: string | null
          veazzy_notes: string | null
          workspace_type: string
        }
        Insert: {
          account_type?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          date_format?: string
          document?: string | null
          fiscal_month_start_day?: number
          id?: string
          is_veazzy_client?: boolean
          legal_name?: string | null
          logo_url?: string | null
          name: string
          onboarding_completed_at?: string | null
          segment?: string | null
          slug: string
          status?: string
          timezone?: string
          trial_expires_at?: string | null
          trial_invite_id?: string | null
          trial_started_at?: string | null
          trial_status?: string | null
          updated_at?: string
          veazzy_access_expires_at?: string | null
          veazzy_access_started_at?: string | null
          veazzy_notes?: string | null
          workspace_type?: string
        }
        Update: {
          account_type?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          date_format?: string
          document?: string | null
          fiscal_month_start_day?: number
          id?: string
          is_veazzy_client?: boolean
          legal_name?: string | null
          logo_url?: string | null
          name?: string
          onboarding_completed_at?: string | null
          segment?: string | null
          slug?: string
          status?: string
          timezone?: string
          trial_expires_at?: string | null
          trial_invite_id?: string | null
          trial_started_at?: string | null
          trial_status?: string | null
          updated_at?: string
          veazzy_access_expires_at?: string | null
          veazzy_access_started_at?: string | null
          veazzy_notes?: string | null
          workspace_type?: string
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          organization_id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_methods_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_provider_credentials: {
        Row: {
          api_key: string | null
          created_at: string
          environment: string
          extra: Json
          id: string
          provider_id: string
          updated_at: string
          webhook_token: string | null
        }
        Insert: {
          api_key?: string | null
          created_at?: string
          environment: string
          extra?: Json
          id?: string
          provider_id: string
          updated_at?: string
          webhook_token?: string | null
        }
        Update: {
          api_key?: string | null
          created_at?: string
          environment?: string
          extra?: Json
          id?: string
          provider_id?: string
          updated_at?: string
          webhook_token?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_provider_credentials_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "payment_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_provider_history: {
        Row: {
          admin_id: string | null
          created_at: string
          id: string
          new_provider: string
          old_provider: string | null
          reason: string | null
        }
        Insert: {
          admin_id?: string | null
          created_at?: string
          id?: string
          new_provider: string
          old_provider?: string | null
          reason?: string | null
        }
        Update: {
          admin_id?: string | null
          created_at?: string
          id?: string
          new_provider?: string
          old_provider?: string | null
          reason?: string | null
        }
        Relationships: []
      }
      payment_providers: {
        Row: {
          active: boolean
          configured: boolean
          connected: boolean
          created_at: string
          display_order: number
          environment: string
          id: string
          is_default: boolean
          last_event_at: string | null
          last_event_type: string | null
          last_test_at: string | null
          last_test_message: string | null
          last_test_ok: boolean | null
          masked_identifier: string | null
          name: string
          slug: string
          type: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          configured?: boolean
          connected?: boolean
          created_at?: string
          display_order?: number
          environment?: string
          id?: string
          is_default?: boolean
          last_event_at?: string | null
          last_event_type?: string | null
          last_test_at?: string | null
          last_test_message?: string | null
          last_test_ok?: boolean | null
          masked_identifier?: string | null
          name: string
          slug: string
          type?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          configured?: boolean
          connected?: boolean
          created_at?: string
          display_order?: number
          environment?: string
          id?: string
          is_default?: boolean
          last_event_at?: string | null
          last_event_type?: string | null
          last_test_at?: string | null
          last_test_message?: string | null
          last_test_ok?: boolean | null
          masked_identifier?: string | null
          name?: string
          slug?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      people: {
        Row: {
          admission_date: string | null
          birth_date: string | null
          created_at: string
          department: string | null
          email: string | null
          employment_type: string
          id: string
          manager_id: string | null
          name: string
          organization_id: string
          phone: string | null
          role: string | null
          status: string
          termination_date: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          admission_date?: string | null
          birth_date?: string | null
          created_at?: string
          department?: string | null
          email?: string | null
          employment_type?: string
          id?: string
          manager_id?: string | null
          name: string
          organization_id: string
          phone?: string | null
          role?: string | null
          status?: string
          termination_date?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admission_date?: string | null
          birth_date?: string | null
          created_at?: string
          department?: string | null
          email?: string | null
          employment_type?: string
          id?: string
          manager_id?: string | null
          name?: string
          organization_id?: string
          phone?: string | null
          role?: string | null
          status?: string
          termination_date?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "people_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "people_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "people_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      people_compensation: {
        Row: {
          benefits: number
          commission: number
          created_at: string
          effective_from: string
          id: string
          organization_id: string
          person_id: string
          salary: number
          updated_at: string
        }
        Insert: {
          benefits?: number
          commission?: number
          created_at?: string
          effective_from?: string
          id?: string
          organization_id: string
          person_id: string
          salary?: number
          updated_at?: string
        }
        Update: {
          benefits?: number
          commission?: number
          created_at?: string
          effective_from?: string
          id?: string
          organization_id?: string
          person_id?: string
          salary?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "people_compensation_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "people_compensation_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_meta_events: {
        Row: {
          created_at: string
          currency: string
          event_name: string
          fixed_value: number | null
          id: string
          is_active: boolean
          organization_id: string
          pipeline_id: string
          stage_id: string
          updated_at: string
          value_mode: string
        }
        Insert: {
          created_at?: string
          currency?: string
          event_name: string
          fixed_value?: number | null
          id?: string
          is_active?: boolean
          organization_id: string
          pipeline_id: string
          stage_id: string
          updated_at?: string
          value_mode?: string
        }
        Update: {
          created_at?: string
          currency?: string
          event_name?: string
          fixed_value?: number | null
          id?: string
          is_active?: boolean
          organization_id?: string
          pipeline_id?: string
          stage_id?: string
          updated_at?: string
          value_mode?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_meta_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pipeline_meta_events_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pipeline_meta_events_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_stages: {
        Row: {
          color: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          key: string
          name: string
          organization_id: string
          pipeline_id: string
          position: number
          sla_hours: number | null
          stage_type: string
        }
        Insert: {
          color?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          key: string
          name: string
          organization_id: string
          pipeline_id: string
          position?: number
          sla_hours?: number | null
          stage_type?: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          key?: string
          name?: string
          organization_id?: string
          pipeline_id?: string
          position?: number
          sla_hours?: number | null
          stage_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_stages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pipeline_stages_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      pipelines: {
        Row: {
          created_at: string
          description: string | null
          entry_rules: Json
          id: string
          is_active: boolean
          is_default: boolean
          name: string
          organization_id: string
          position: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          entry_rules?: Json
          id?: string
          is_active?: boolean
          is_default?: boolean
          name: string
          organization_id: string
          position?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          entry_rules?: Json
          id?: string
          is_active?: boolean
          is_default?: boolean
          name?: string
          organization_id?: string
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipelines_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          active: boolean
          billing_cycle: string
          billing_interval: string
          billing_interval_count: number
          created_at: string
          currency: string
          description: string | null
          display_order: number
          features: Json
          id: string
          limits: Json
          name: string
          price: number
          slug: string | null
          status: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          billing_cycle?: string
          billing_interval?: string
          billing_interval_count?: number
          created_at?: string
          currency?: string
          description?: string | null
          display_order?: number
          features?: Json
          id?: string
          limits?: Json
          name: string
          price?: number
          slug?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          billing_cycle?: string
          billing_interval?: string
          billing_interval_count?: number
          created_at?: string
          currency?: string
          description?: string | null
          display_order?: number
          features?: Json
          id?: string
          limits?: Json
          name?: string
          price?: number
          slug?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      platform_admins: {
        Row: {
          created_at: string
          id: string
          role: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          active: boolean
          category: string | null
          code: string | null
          cost: number | null
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          kind: string
          name: string
          organization_id: string
          price: number | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          category?: string | null
          code?: string | null
          cost?: number | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          kind?: string
          name: string
          organization_id: string
          price?: number | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string | null
          code?: string | null
          cost?: number | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          kind?: string
          name?: string
          organization_id?: string
          price?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          fc_organization_id: string | null
          full_name: string | null
          id: string
          organization_id: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          fc_organization_id?: string | null
          full_name?: string | null
          id: string
          organization_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          fc_organization_id?: string | null
          full_name?: string | null
          id?: string
          organization_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_fc_organization_id_fkey"
            columns: ["fc_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      project_members: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          project_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          project_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          archived_at: string | null
          client_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_on: string | null
          id: string
          manual_progress: number | null
          name: string
          organization_id: string
          owner_id: string | null
          service_id: string | null
          starts_on: string | null
          status: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          client_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_on?: string | null
          id?: string
          manual_progress?: number | null
          name: string
          organization_id: string
          owner_id?: string | null
          service_id?: string | null
          starts_on?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          client_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_on?: string | null
          id?: string
          manual_progress?: number | null
          name?: string
          organization_id?: string
          owner_id?: string | null
          service_id?: string | null
          starts_on?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "client_services"
            referencedColumns: ["id"]
          },
        ]
      }
      proposals: {
        Row: {
          created_at: string
          id: string
          lead_id: string
          notes: string | null
          organization_id: string
          probability: number | null
          sent_at: string
          service: string | null
          status: string
          value: number
        }
        Insert: {
          created_at?: string
          id?: string
          lead_id: string
          notes?: string | null
          organization_id: string
          probability?: number | null
          sent_at?: string
          service?: string | null
          status?: string
          value?: number
        }
        Update: {
          created_at?: string
          id?: string
          lead_id?: string
          notes?: string | null
          organization_id?: string
          probability?: number | null
          sent_at?: string
          service?: string | null
          status?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "proposals_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          device_label: string | null
          endpoint: string
          failure_count: number
          id: string
          last_sent_at: string | null
          organization_id: string | null
          p256dh: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          device_label?: string | null
          endpoint: string
          failure_count?: number
          id?: string
          last_sent_at?: string | null
          organization_id?: string | null
          p256dh: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          device_label?: string | null
          endpoint?: string
          failure_count?: number
          id?: string
          last_sent_at?: string | null
          organization_id?: string | null
          p256dh?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_flow_versions: {
        Row: {
          created_at: string
          created_by: string | null
          doc: Json
          id: string
          label: string | null
          organization_id: string
          published_at: string | null
          quiz_id: string
          status: string
          updated_at: string
          version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          doc?: Json
          id?: string
          label?: string | null
          organization_id: string
          published_at?: string | null
          quiz_id: string
          status?: string
          updated_at?: string
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          doc?: Json
          id?: string
          label?: string | null
          organization_id?: string
          published_at?: string | null
          quiz_id?: string
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "quiz_flow_versions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_flow_versions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_options: {
        Row: {
          id: string
          label: string
          organization_id: string
          position: number
          question_id: string
          score: number
          value: string
        }
        Insert: {
          id?: string
          label: string
          organization_id: string
          position?: number
          question_id: string
          score?: number
          value: string
        }
        Update: {
          id?: string
          label?: string
          organization_id?: string
          position?: number
          question_id?: string
          score?: number
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_options_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_options_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "quiz_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          config: Json
          created_at: string
          description: string | null
          field_key: string | null
          id: string
          label: string
          logic: Json
          organization_id: string
          placeholder: string | null
          position: number
          quiz_id: string
          required: boolean
          type: string
        }
        Insert: {
          config?: Json
          created_at?: string
          description?: string | null
          field_key?: string | null
          id?: string
          label?: string
          logic?: Json
          organization_id: string
          placeholder?: string | null
          position?: number
          quiz_id: string
          required?: boolean
          type: string
        }
        Update: {
          config?: Json
          created_at?: string
          description?: string | null
          field_key?: string | null
          id?: string
          label?: string
          logic?: Json
          organization_id?: string
          placeholder?: string | null
          position?: number
          quiz_id?: string
          required?: boolean
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_submissions: {
        Row: {
          answers: Json
          classification: string | null
          created_at: string
          id: string
          lead_id: string | null
          organization_id: string
          quiz_id: string
          score: number
          tracking: Json
        }
        Insert: {
          answers?: Json
          classification?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          organization_id: string
          quiz_id: string
          score?: number
          tracking?: Json
        }
        Update: {
          answers?: Json
          classification?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          organization_id?: string
          quiz_id?: string
          score?: number
          tracking?: Json
        }
        Relationships: [
          {
            foreignKeyName: "quiz_submissions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_submissions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_submissions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_demo: boolean
          name: string
          organization_id: string
          pixel_id: string | null
          pixel_mode: string
          score_ranges: Json
          segment: string | null
          settings: Json
          slug: string
          status: Database["public"]["Enums"]["quiz_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_demo?: boolean
          name: string
          organization_id: string
          pixel_id?: string | null
          pixel_mode?: string
          score_ranges?: Json
          segment?: string | null
          settings?: Json
          slug: string
          status?: Database["public"]["Enums"]["quiz_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_demo?: boolean
          name?: string
          organization_id?: string
          pixel_id?: string | null
          pixel_mode?: string
          score_ranges?: Json
          segment?: string | null
          settings?: Json
          slug?: string
          status?: Database["public"]["Enums"]["quiz_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      reminder_rules: {
        Row: {
          calendar_id: string
          created_at: string
          id: string
          is_active: boolean
          message: string | null
          mode: string
          offset_minutes: number
          organization_id: string
        }
        Insert: {
          calendar_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          message?: string | null
          mode?: string
          offset_minutes: number
          organization_id: string
        }
        Update: {
          calendar_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          message?: string | null
          mode?: string
          offset_minutes?: number
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_rules_calendar_id_fkey"
            columns: ["calendar_id"]
            isOneToOne: false
            referencedRelation: "calendars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminder_rules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          created_at: string
          id: string
          organization_id: string | null
          permission: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Insert: {
          created_at?: string
          id?: string
          organization_id?: string | null
          permission: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string | null
          permission?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_actions: {
        Row: {
          action_type: string
          created_at: string | null
          error_message: string | null
          executed_at: string | null
          id: string
          lead_id: string | null
          organization_id: string
          payload: Json
          scheduled_for: string
          status: string
          updated_at: string | null
        }
        Insert: {
          action_type: string
          created_at?: string | null
          error_message?: string | null
          executed_at?: string | null
          id?: string
          lead_id?: string | null
          organization_id: string
          payload?: Json
          scheduled_for: string
          status?: string
          updated_at?: string | null
        }
        Update: {
          action_type?: string
          created_at?: string | null
          error_message?: string | null
          executed_at?: string | null
          id?: string
          lead_id?: string | null
          organization_id?: string
          payload?: Json
          scheduled_for?: string
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_actions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_actions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      segments: {
        Row: {
          created_at: string
          id: string
          name: string
          organization_id: string
          slug: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          organization_id: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          organization_id?: string
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "segments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          active: boolean
          created_at: string
          default_price: number | null
          description: string | null
          id: string
          name: string
          organization_id: string
          type: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          default_price?: number | null
          description?: string | null
          id?: string
          name: string
          organization_id: string
          type?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          default_price?: number | null
          description?: string | null
          id?: string
          name?: string
          organization_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sos_alerts: {
        Row: {
          category: string
          created_at: string
          dedupe_key: string | null
          description: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          impact_value: number | null
          metadata: Json
          organization_id: string
          owner_id: string | null
          reason: string | null
          recommended_action: string | null
          resolved_at: string | null
          severity: string
          source: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          dedupe_key?: string | null
          description?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          impact_value?: number | null
          metadata?: Json
          organization_id: string
          owner_id?: string | null
          reason?: string | null
          recommended_action?: string | null
          resolved_at?: string | null
          severity?: string
          source?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          dedupe_key?: string | null
          description?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          impact_value?: number | null
          metadata?: Json
          organization_id?: string
          owner_id?: string | null
          reason?: string | null
          recommended_action?: string | null
          resolved_at?: string | null
          severity?: string
          source?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sos_alerts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sos_alerts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          amount: number | null
          billing_cycle: string
          billing_interval: string
          canceled_at: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          grace_period_until: string | null
          id: string
          next_billing_date: string | null
          organization_id: string
          plan_id: string | null
          provider: string
          provider_customer_id: string | null
          provider_subscription_id: string | null
          started_at: string
          status: string
          trial_ends_at: string | null
          updated_at: string
        }
        Insert: {
          amount?: number | null
          billing_cycle?: string
          billing_interval?: string
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          grace_period_until?: string | null
          id?: string
          next_billing_date?: string | null
          organization_id: string
          plan_id?: string | null
          provider?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          started_at?: string
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number | null
          billing_cycle?: string
          billing_interval?: string
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          grace_period_until?: string | null
          id?: string
          next_billing_date?: string | null
          organization_id?: string
          plan_id?: string | null
          provider?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          started_at?: string
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      task_events: {
        Row: {
          actor_id: string | null
          created_at: string
          description: string
          id: string
          organization_id: string
          task_id: string
          type: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          description: string
          id?: string
          organization_id: string
          task_id: string
          type: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          description?: string
          id?: string
          organization_id?: string
          task_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_events_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          client_id: string | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          due_at: string | null
          id: string
          is_demo: boolean
          lead_id: string | null
          notes: string | null
          organization_id: string
          pipeline_id: string | null
          priority: string
          project_id: string | null
          recurrence: Json | null
          stage_id: string | null
          status: Database["public"]["Enums"]["task_status"]
          tags: string[]
          title: string
          type: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          assigned_to?: string | null
          client_id?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          is_demo?: boolean
          lead_id?: string | null
          notes?: string | null
          organization_id: string
          pipeline_id?: string | null
          priority?: string
          project_id?: string | null
          recurrence?: Json | null
          stage_id?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          tags?: string[]
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          assigned_to?: string | null
          client_id?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          is_demo?: boolean
          lead_id?: string | null
          notes?: string | null
          organization_id?: string
          pipeline_id?: string | null
          priority?: string
          project_id?: string | null
          recurrence?: Json | null
          stage_id?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          tags?: string[]
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      test_account_events: {
        Row: {
          action: string
          created_at: string
          created_by: string | null
          id: string
          new_value: string | null
          old_value: string | null
          organization_id: string | null
          request_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          created_by?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
          organization_id?: string | null
          request_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          created_by?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
          organization_id?: string | null
          request_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "test_account_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_account_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "test_account_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      test_account_requests: {
        Row: {
          company: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          email: string
          full_name: string
          id: string
          invite_id: string | null
          last_activity_at: string | null
          organization_id: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          company: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          email: string
          full_name: string
          id?: string
          invite_id?: string | null
          last_activity_at?: string | null
          organization_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          company?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          email?: string
          full_name?: string
          id?: string
          invite_id?: string | null
          last_activity_at?: string | null
          organization_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "test_account_requests_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "test_invites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_account_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      test_account_settings: {
        Row: {
          allow_multiple_per_email: boolean
          allow_new_invite: boolean
          created_at: string
          default_trial_days: number
          id: boolean
          max_accounts: number
          require_approval: boolean
          updated_at: string
        }
        Insert: {
          allow_multiple_per_email?: boolean
          allow_new_invite?: boolean
          created_at?: string
          default_trial_days?: number
          id?: boolean
          max_accounts?: number
          require_approval?: boolean
          updated_at?: string
        }
        Update: {
          allow_multiple_per_email?: boolean
          allow_new_invite?: boolean
          created_at?: string
          default_trial_days?: number
          id?: boolean
          max_accounts?: number
          require_approval?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      test_invites: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          max_signups: number
          revoked_at: string | null
          signup_count: number
          status: string
          token_hash: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          max_signups?: number
          revoked_at?: string | null
          signup_count?: number
          status?: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          max_signups?: number
          revoked_at?: string | null
          signup_count?: number
          status?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_module_access: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          module: string
          organization_id: string
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          enabled: boolean
          id?: string
          module: string
          organization_id: string
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          module?: string
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_module_access_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      veazzy_clients: {
        Row: {
          access_type: string
          company_name: string
          contact_name: string | null
          created_at: string
          created_by: string | null
          email: string | null
          expires_at: string | null
          id: string
          notes: string | null
          organization_id: string | null
          phone: string | null
          segment: string | null
          started_at: string
          status: string
          updated_at: string
        }
        Insert: {
          access_type?: string
          company_name: string
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          expires_at?: string | null
          id?: string
          notes?: string | null
          organization_id?: string | null
          phone?: string | null
          segment?: string | null
          started_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          access_type?: string
          company_name?: string
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          expires_at?: string | null
          id?: string
          notes?: string | null
          organization_id?: string | null
          phone?: string | null
          segment?: string | null
          started_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "veazzy_clients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_connection_secrets: {
        Row: {
          connection_id: string
          created_at: string
          credentials: Json
          organization_id: string
          updated_at: string
        }
        Insert: {
          connection_id: string
          created_at?: string
          credentials?: Json
          organization_id: string
          updated_at?: string
        }
        Update: {
          connection_id?: string
          created_at?: string
          credentials?: Json
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_connection_secrets_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: true
            referencedRelation: "whatsapp_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_connection_secrets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_connections: {
        Row: {
          connected_at: string | null
          created_at: string
          created_by: string | null
          device_info: string | null
          display_name: string | null
          external_instance_id: string | null
          follow_up_hours: number
          id: string
          last_seen: string | null
          last_sync_at: string | null
          organization_id: string
          phone_number: string | null
          provider: string
          session_metadata: Json
          session_status: string
          status: string
          updated_at: string
        }
        Insert: {
          connected_at?: string | null
          created_at?: string
          created_by?: string | null
          device_info?: string | null
          display_name?: string | null
          external_instance_id?: string | null
          follow_up_hours?: number
          id?: string
          last_seen?: string | null
          last_sync_at?: string | null
          organization_id: string
          phone_number?: string | null
          provider?: string
          session_metadata?: Json
          session_status?: string
          status?: string
          updated_at?: string
        }
        Update: {
          connected_at?: string | null
          created_at?: string
          created_by?: string | null
          device_info?: string | null
          display_name?: string | null
          external_instance_id?: string | null
          follow_up_hours?: number
          id?: string
          last_seen?: string | null
          last_sync_at?: string | null
          organization_id?: string
          phone_number?: string | null
          provider?: string
          session_metadata?: Json
          session_status?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_contacts: {
        Row: {
          avatar_url: string | null
          connection_id: string | null
          created_at: string
          id: string
          lead_id: string | null
          name: string | null
          organization_id: string
          phone_display: string | null
          phone_normalized: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          connection_id?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          name?: string | null
          organization_id: string
          phone_display?: string | null
          phone_normalized: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          connection_id?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          name?: string | null
          organization_id?: string
          phone_display?: string | null
          phone_normalized?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_contacts_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_contacts_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_contacts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_conversations: {
        Row: {
          assigned_to: string | null
          closed_at: string | null
          connection_id: string | null
          contact_id: string
          created_at: string
          first_contact_at: string | null
          id: string
          last_inbound_at: string | null
          last_message_at: string | null
          last_message_preview: string | null
          last_outbound_at: string | null
          lead_id: string | null
          organization_id: string
          status: string
          unread_count: number
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          closed_at?: string | null
          connection_id?: string | null
          contact_id: string
          created_at?: string
          first_contact_at?: string | null
          id?: string
          last_inbound_at?: string | null
          last_message_at?: string | null
          last_message_preview?: string | null
          last_outbound_at?: string | null
          lead_id?: string | null
          organization_id: string
          status?: string
          unread_count?: number
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          closed_at?: string | null
          connection_id?: string | null
          contact_id?: string
          created_at?: string
          first_contact_at?: string | null
          id?: string
          last_inbound_at?: string | null
          last_message_at?: string | null
          last_message_preview?: string | null
          last_outbound_at?: string | null
          lead_id?: string | null
          organization_id?: string
          status?: string
          unread_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_conversations_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_conversations_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_conversations_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_conversations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_events: {
        Row: {
          connection_id: string | null
          conversation_id: string | null
          created_at: string
          event_type: string
          id: string
          message: string | null
          organization_id: string
          payload: Json
          provider_event_id: string | null
          status: string
        }
        Insert: {
          connection_id?: string | null
          conversation_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          message?: string | null
          organization_id: string
          payload?: Json
          provider_event_id?: string | null
          status?: string
        }
        Update: {
          connection_id?: string | null
          conversation_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          message?: string | null
          organization_id?: string
          payload?: Json
          provider_event_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_events_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_events_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_messages: {
        Row: {
          contact_id: string | null
          content: string | null
          conversation_id: string
          created_at: string
          direction: string
          file_name: string | null
          file_size: number | null
          id: string
          lead_id: string | null
          media_url: string | null
          message_type: string
          mime_type: string | null
          organization_id: string
          provider_message_id: string | null
          sender_name: string | null
          sent_at: string
          sent_by: string | null
          status: string
        }
        Insert: {
          contact_id?: string | null
          content?: string | null
          conversation_id: string
          created_at?: string
          direction: string
          file_name?: string | null
          file_size?: number | null
          id?: string
          lead_id?: string | null
          media_url?: string | null
          message_type?: string
          mime_type?: string | null
          organization_id: string
          provider_message_id?: string | null
          sender_name?: string | null
          sent_at?: string
          sent_by?: string | null
          status?: string
        }
        Update: {
          contact_id?: string | null
          content?: string | null
          conversation_id?: string
          created_at?: string
          direction?: string
          file_name?: string | null
          file_size?: number | null
          id?: string
          lead_id?: string | null
          media_url?: string | null
          message_type?: string
          mime_type?: string | null
          organization_id?: string
          provider_message_id?: string | null
          sender_name?: string | null
          sent_at?: string
          sent_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_messages_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_messages_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_messages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_quick_replies: {
        Row: {
          category: string | null
          content: string
          created_at: string
          id: string
          organization_id: string
          shortcut: string
          title: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          content: string
          created_at?: string
          id?: string
          organization_id: string
          shortcut: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          content?: string
          created_at?: string
          id?: string
          organization_id?: string
          shortcut?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_quick_replies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_invitations: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          organization_id: string
          role: string
          status: string
          token: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          organization_id: string
          role?: string
          status?: string
          token?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          organization_id?: string
          role?: string
          status?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          joined_at: string
          organization_id: string
          role: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          joined_at?: string
          organization_id: string
          role?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          joined_at?: string
          organization_id?: string
          role?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_hard_delete: { Args: { _org_id: string }; Returns: boolean }
      current_org_id: { Args: never; Returns: string }
      has_permission: {
        Args: { _org_id?: string; _permission: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_platform_admin: { Args: { _user_id?: string }; Returns: boolean }
      is_workspace_member: { Args: { _org_id: string }; Returns: boolean }
      mark_overdue_entries: { Args: { _org_id: string }; Returns: number }
      permission_module: { Args: { _permission: string }; Returns: string }
      workspace_can_operate: { Args: { _org_id?: string }; Returns: boolean }
      workspace_role: { Args: { _org_id: string }; Returns: string }
      workspace_role_permissions: {
        Args: { _org_id: string }
        Returns: {
          permission: string
          role: Database["public"]["Enums"]["app_role"]
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "manager" | "sdr" | "viewer" | "closer" | "ceo"
      quiz_status: "draft" | "published"
      task_status: "pending" | "done" | "cancelled" | "in_progress" | "archived"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["admin", "manager", "sdr", "viewer", "closer", "ceo"],
      quiz_status: ["draft", "published"],
      task_status: ["pending", "done", "cancelled", "in_progress", "archived"],
    },
  },
} as const
