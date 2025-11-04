import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://bouxjzajbtxccsoyezvn.supabase.co';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJvdXhqemFqYnR4Y2Nzb3llenZuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk2MTY5NTYsImV4cCI6MjA3NTE5Mjk1Nn0.gddGQy4NH7WXBhwI6maGidXYGTWLXA6m--JE29Rrw9I';

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Supabase credentials missing');
}

console.log('Supabase credentials loaded:', { 
  url: supabaseUrl ? supabaseUrl.substring(0, 30) + '...' : 'missing', 
  keyLength: supabaseAnonKey ? supabaseAnonKey.length : 0
});

const supabaseStorage = Platform.OS === 'web' 
  ? {
      getItem: (key: string) => {
        if (typeof window !== 'undefined') {
          return Promise.resolve(localStorage.getItem(key));
        }
        return Promise.resolve(null);
      },
      setItem: (key: string, value: string) => {
        if (typeof window !== 'undefined') {
          localStorage.setItem(key, value);
        }
        return Promise.resolve();
      },
      removeItem: (key: string) => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem(key);
        }
        return Promise.resolve();
      },
    }
  : AsyncStorage;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: supabaseStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
    debug: false,
  },
  global: {
    headers: {
      'X-Client-Info': 'katolikong-pinoy-bh',
    },
  },
});

console.log('✅ Supabase client initialized successfully');

export type Database = {
  public: {
    Tables: {
      members: {
        Row: {
          id: string;
          member_id: string;
          user_id: string;
          username: string;
          first_name: string;
          last_name: string;
          email: string;
          phone: string;
          building_name: string;
          block_number: string;
          area_city: string;
          birthday: string;
          sex?: string;
          marital_status?: string;
          join_date: string;
          role?: string;
          verified?: boolean;
          verified_valid_until?: string;
          is_admin?: boolean;
          is_execom?: boolean;
          execom_valid_until?: string;
          photo_uri?: string;
          email_visible?: boolean;
          phone_visible?: boolean;
          address_visible?: boolean;
          birthday_visible?: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['members']['Row'], 'id' | 'member_id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['members']['Insert']>;
      };
      events: {
        Row: {
          id: string;
          title: string;
          description: string;
          date: string;
          time: string;
          location: string;
          category?: 'Mass' | 'Event' | 'Special' | 'Prayer' | 'Youth' | 'Ministry';
          is_recurring?: boolean;
          recurrence_pattern?: 'weekly' | 'daily';
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['events']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['events']['Insert']>;
      };
      event_attendees: {
        Row: {
          id: string;
          event_id: string;
          user_id: string;
          rsvp_response: 'yes' | 'no' | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['event_attendees']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['event_attendees']['Insert']>;
      };
      announcements: {
        Row: {
          id: string;
          title: string;
          description: string;
          date: string;
          location?: string;
          time?: string;
          type: 'general' | 'event' | 'urgent' | 'info' | 'birthday';
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['announcements']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['announcements']['Insert']>;
      };
      announcement_reads: {
        Row: {
          id: string;
          announcement_id: string;
          user_id: string;
          read_at: string;
        };
        Insert: Omit<Database['public']['Tables']['announcement_reads']['Row'], 'id' | 'read_at'>;
        Update: Partial<Database['public']['Tables']['announcement_reads']['Insert']>;
      };
      help_settings: {
        Row: {
          id: string;
          support_email: string;
          support_phone: string;
          whatsapp_number: string;
          phone_support_hours: string;
          email_support_hours: string;
          whatsapp_support_hours: string;
          emergency_contact: string;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['help_settings']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['help_settings']['Insert']>;
      };
      about_app_settings: {
        Row: {
          id: string;
          app_name: string;
          app_version: string;
          app_description: string;
          mission_statement: string;
          contact_email: string;
          contact_phone: string;
          contact_address: string;
          last_updated: string;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['about_app_settings']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['about_app_settings']['Insert']>;
      };
    };
  };
};
