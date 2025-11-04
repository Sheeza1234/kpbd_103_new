import createContextHook from '@nkzw/create-context-hook';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '@/constants/supabase';
import { useAuth } from '@/hooks/auth-context';
import type { RealtimeChannel } from '@supabase/supabase-js';

export interface AboutAppSettings {
  id: string;
  appName: string;
  appVersion: string;
  appDescription: string;
  missionStatement: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  lastUpdated: string;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export const [SupabaseAboutAppProvider, useSupabaseAboutApp] = createContextHook(() => {
  const [settings, setSettings] = useState<AboutAppSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();

  const fetchSettings = useCallback(async () => {
    try {
      console.log('Fetching about app settings from Supabase...');
      setIsLoading(true);
      setError(null);

      const { data, error } = await supabase
        .from('about_app_settings')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error) {
        console.error('Error fetching about app settings:', error);
        setError(error.message);
        return;
      }

      if (data) {
        console.log('About app settings fetched successfully');
        const mappedSettings: AboutAppSettings = {
          id: data.id,
          appName: data.app_name,
          appVersion: data.app_version,
          appDescription: data.app_description,
          missionStatement: data.mission_statement,
          contactEmail: data.contact_email,
          contactPhone: data.contact_phone,
          contactAddress: data.contact_address,
          lastUpdated: data.last_updated,
          updatedBy: data.updated_by,
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        };
        setSettings(mappedSettings);
      }
    } catch (err) {
      console.error('Error in fetchSettings:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();

    let channel: RealtimeChannel | null = null;

    const setupRealtimeSubscription = async () => {
      console.log('Setting up realtime subscription for about_app_settings...');
      
      channel = supabase
        .channel('about_app_settings_changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'about_app_settings',
          },
          (payload) => {
            console.log('About app settings changed:', payload);
            
            if (payload.eventType === 'UPDATE' || payload.eventType === 'INSERT') {
              const data = payload.new;
              const mappedSettings: AboutAppSettings = {
                id: data.id,
                appName: data.app_name,
                appVersion: data.app_version,
                appDescription: data.app_description,
                missionStatement: data.mission_statement,
                contactEmail: data.contact_email,
                contactPhone: data.contact_phone,
                contactAddress: data.contact_address,
                lastUpdated: data.last_updated,
                updatedBy: data.updated_by,
                createdAt: data.created_at,
                updatedAt: data.updated_at,
              };
              setSettings(mappedSettings);
            }
          }
        )
        .subscribe((status) => {
          console.log('About app settings subscription status:', status);
        });
    };

    setupRealtimeSubscription();

    return () => {
      if (channel) {
        console.log('Cleaning up about app settings subscription');
        supabase.removeChannel(channel);
      }
    };
  }, [fetchSettings]);

  const updateSettings = useCallback(async (updates: Partial<Omit<AboutAppSettings, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'>>) => {
    try {
      console.log('Updating about app settings:', updates);
      console.log('Current user:', user?.id, user?.email);
      console.log('Current settings ID:', settings?.id);
      setError(null);

      if (!settings) {
        const errorMsg = 'No settings to update';
        console.error(errorMsg);
        throw new Error(errorMsg);
      }

      if (!user) {
        const errorMsg = 'User must be authenticated to update settings';
        console.error(errorMsg);
        throw new Error(errorMsg);
      }

      // Check if user is admin by querying members table
      console.log('Checking admin status for user:', user.id);
      const { data: memberData, error: memberError } = await supabase
        .from('members')
        .select('is_admin, email')
        .eq('user_id', user.id)
        .single();

      if (memberError) {
        console.error('Error checking admin status:', memberError);
        throw new Error(`Failed to verify admin status: ${memberError.message}`);
      }

      if (!memberData?.is_admin) {
        const errorMsg = 'Only administrators can update About App settings';
        console.error(errorMsg, 'User is_admin:', memberData?.is_admin);
        throw new Error(errorMsg);
      }

      console.log('Admin status verified for:', memberData.email);

      const updateData: any = {
        updated_by: user.id,
      };

      if (updates.appName !== undefined) updateData.app_name = updates.appName;
      if (updates.appVersion !== undefined) updateData.app_version = updates.appVersion;
      if (updates.appDescription !== undefined) updateData.app_description = updates.appDescription;
      if (updates.missionStatement !== undefined) updateData.mission_statement = updates.missionStatement;
      if (updates.contactEmail !== undefined) updateData.contact_email = updates.contactEmail;
      if (updates.contactPhone !== undefined) updateData.contact_phone = updates.contactPhone;
      if (updates.contactAddress !== undefined) updateData.contact_address = updates.contactAddress;
      if (updates.lastUpdated !== undefined) updateData.last_updated = updates.lastUpdated;

      console.log('Sending update to Supabase:', updateData);

      const { data: updatedData, error } = await supabase
        .from('about_app_settings')
        .update(updateData)
        .eq('id', settings.id)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating about app settings:', error);
        console.error('Error code:', error.code);
        console.error('Error message:', error.message);
        console.error('Error details:', error.details);
        console.error('Error hint:', error.hint);
        console.error('Full error object:', JSON.stringify(error, null, 2));
        setError(error.message);
        
        // Provide more helpful error messages
        if (error.code === 'PGRST301' || error.message.includes('RLS')) {
          throw new Error('Permission denied: Unable to update settings. Please ensure you have admin privileges and the RLS policies are correctly configured.');
        }
        
        throw new Error(`Failed to update settings: ${error.message}`);
      }

      if (!updatedData) {
        const errorMsg = 'Update succeeded but no data returned. This might indicate an RLS policy issue with SELECT permissions.';
        console.error('❌', errorMsg);
        console.error('Settings ID:', settings.id);
        console.error('User ID:', user.id);
        throw new Error(errorMsg);
      }
      
      console.log('✅ About app settings updated successfully:', updatedData);

      // Refresh settings to get latest data
      await fetchSettings();

      return { error: null };
    } catch (err) {
      console.error('Error in updateSettings:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { error: errorMessage };
    }
  }, [settings, user, fetchSettings]);

  return useMemo(() => ({
    settings,
    isLoading,
    error,
    updateSettings,
    refetch: fetchSettings,
  }), [settings, isLoading, error, updateSettings, fetchSettings]);
});
