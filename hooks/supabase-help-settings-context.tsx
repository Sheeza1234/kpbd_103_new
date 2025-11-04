import createContextHook from '@nkzw/create-context-hook';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase, Database } from '@/constants/supabase';

type HelpSettingsRow = Database['public']['Tables']['help_settings']['Row'];
type HelpSettingsUpdate = Database['public']['Tables']['help_settings']['Update'];

export interface HelpSettings {
  id: string;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string;
  phoneSupportHours: string;
  emailSupportHours: string;
  whatsappSupportHours: string;
  emergencyContact: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

const convertToHelpSettings = (row: HelpSettingsRow): HelpSettings => ({
  id: row.id,
  supportEmail: row.support_email,
  supportPhone: row.support_phone,
  whatsappNumber: row.whatsapp_number,
  phoneSupportHours: row.phone_support_hours,
  emailSupportHours: row.email_support_hours,
  whatsappSupportHours: row.whatsapp_support_hours,
  emergencyContact: row.emergency_contact,
  updatedBy: row.updated_by || undefined,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const [HelpSettingsProvider, useHelpSettings] = createContextHook(() => {
  const [settings, setSettings] = useState<HelpSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const { data, error } = await supabase
        .from('help_settings')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error) {
        console.error('Error loading help settings:', error);
        setError(error.message);
      } else if (data) {
        console.log('Help settings loaded');
        setSettings(convertToHelpSettings(data));
      }
    } catch (err) {
      console.error('Error loading help settings:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    console.log('Setting up realtime subscription for help settings');

    const channel = supabase
      .channel('help_settings')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'help_settings',
        },
        (payload) => {
          console.log('Help settings realtime update:', payload);
          if (payload.eventType === 'UPDATE' && payload.new) {
            setSettings(convertToHelpSettings(payload.new as HelpSettingsRow));
          } else if (payload.eventType === 'INSERT' && payload.new) {
            setSettings(convertToHelpSettings(payload.new as HelpSettingsRow));
          }
        }
      )
      .subscribe();

    return () => {
      console.log('Cleaning up realtime subscription');
      channel.unsubscribe();
    };
  }, []);

  const updateSettings = useCallback(async (updates: Partial<HelpSettings>, userId: string) => {
    if (!settings) {
      const error = 'No settings to update';
      setError(error);
      throw new Error(error);
    }

    try {
      setError(null);
      const updateData: HelpSettingsUpdate = {
        updated_by: userId,
      };

      if (updates.supportEmail !== undefined) updateData.support_email = updates.supportEmail;
      if (updates.supportPhone !== undefined) updateData.support_phone = updates.supportPhone;
      if (updates.whatsappNumber !== undefined) updateData.whatsapp_number = updates.whatsappNumber;
      if (updates.phoneSupportHours !== undefined) updateData.phone_support_hours = updates.phoneSupportHours;
      if (updates.emailSupportHours !== undefined) updateData.email_support_hours = updates.emailSupportHours;
      if (updates.whatsappSupportHours !== undefined) updateData.whatsapp_support_hours = updates.whatsappSupportHours;
      if (updates.emergencyContact !== undefined) updateData.emergency_contact = updates.emergencyContact;

      const { data, error } = await supabase
        .from('help_settings')
        .update(updateData)
        .eq('id', settings.id)
        .select()
        .single();

      if (error) {
        console.error('Error updating help settings:', error);
        setError(error.message);
        throw error;
      }

      console.log('Help settings updated');
      setSettings(convertToHelpSettings(data));
      return { data: convertToHelpSettings(data), error: null };
    } catch (err) {
      console.error('Error updating help settings:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { data: null, error: errorMessage };
    }
  }, [settings]);

  return useMemo(() => ({
    settings,
    isLoading,
    error,
    loadSettings,
    updateSettings,
  }), [settings, isLoading, error, loadSettings, updateSettings]);
});
