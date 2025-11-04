import createContextHook from "@nkzw/create-context-hook";
import { useState, useEffect, useMemo, useCallback } from "react";
import { Platform } from "react-native";

// Safe JSON parsing utility
const safeJSONParse = (text: string, fallback: any = null) => {
  try {
    if (!text || typeof text !== 'string') {
      console.warn('Invalid input to safeJSONParse:', typeof text, text);
      return fallback;
    }
    const trimmed = text.trim();
    if (!trimmed) {
      console.warn('Empty string provided to safeJSONParse');
      return fallback;
    }
    
    // More strict validation for JSON format
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[') && !trimmed.startsWith('"')) {
      console.warn('Text does not appear to be JSON:', trimmed.substring(0, 50));
      return fallback;
    }
    
    // Additional check for common corruption patterns
    if (trimmed.includes('undefined') || 
        trimmed.includes('NaN') || 
        trimmed.includes('function') ||
        trimmed.startsWith('o') || // Specific pattern from the error
        trimmed.includes('object Object') ||
        /^[a-zA-Z]/.test(trimmed) && !trimmed.startsWith('"') && !trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      console.warn('Text contains invalid JSON values or corruption patterns:', trimmed.substring(0, 50));
      return fallback;
    }
    
    return JSON.parse(trimmed);
  } catch (error) {
    console.error('JSON parse error in settings context:', error);
    console.error('Problematic text (first 100 chars):', text?.substring(0, 100));
    console.error('Text length:', text?.length);
    console.error('Error message:', (error as Error)?.message);
    return fallback;
  }
};

export interface Settings {
  notifications: boolean;
  privacy: boolean;
  profileVisible: boolean;
  emailVisible: boolean;
  phoneVisible: boolean;
  addressVisible: boolean;
  birthdayVisible: boolean;
  directoryListing: boolean;
  allowDirectMessages: boolean;
  showOnlineStatus: boolean;
  eventNotifications: boolean;
  announcementNotifications: boolean;
}

export const [SettingsProvider, useSettings] = createContextHook(() => {
  const [settings, setSettings] = useState<Settings>({
    notifications: true,
    privacy: false,
    profileVisible: true,
    emailVisible: false,
    phoneVisible: false,
    addressVisible: false,
    birthdayVisible: true,
    directoryListing: true,
    allowDirectMessages: true,
    showOnlineStatus: false,
    eventNotifications: true,
    announcementNotifications: true,
  });

  const loadSettings = useCallback(async () => {
    try {
      const defaultSettings = {
        notifications: true,
        privacy: false,
        profileVisible: true,
        emailVisible: false,
        phoneVisible: false,
        addressVisible: false,
        birthdayVisible: true,
        directoryListing: true,
        allowDirectMessages: true,
        showOnlineStatus: false,
        eventNotifications: true,
        announcementNotifications: true,
      };
      
      if (Platform.OS === 'web') {
        if (typeof window === 'undefined') {
          setSettings(defaultSettings);
          return;
        }
        
        const stored = localStorage.getItem("settings");
        if (stored && stored.trim()) {
          // Additional pre-validation before parsing
          const trimmed = stored.trim();
          if (trimmed.startsWith('o') || trimmed.includes('object Object') || !trimmed.startsWith('{')) {
            console.warn('Detected corrupted settings data pattern, using defaults');
            localStorage.removeItem("settings");
            setSettings(defaultSettings);
            return;
          }
          
          const parsed = safeJSONParse(stored, null);
          if (parsed && typeof parsed === 'object') {
            setSettings({ ...defaultSettings, ...parsed });
          } else {
            console.warn('Invalid settings data found, using defaults');
            localStorage.removeItem("settings");
            setSettings(defaultSettings);
          }
        } else {
          setSettings(defaultSettings);
        }
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        const stored = await AsyncStorage.getItem("settings");
        if (stored && stored.trim()) {
          // Additional pre-validation before parsing
          const trimmed = stored.trim();
          if (trimmed.startsWith('o') || trimmed.includes('object Object') || !trimmed.startsWith('{')) {
            console.warn('Detected corrupted settings data pattern, using defaults');
            await AsyncStorage.removeItem("settings");
            setSettings(defaultSettings);
            return;
          }
          
          const parsed = safeJSONParse(stored, null);
          if (parsed && typeof parsed === 'object') {
            setSettings({ ...defaultSettings, ...parsed });
          } else {
            console.warn('Invalid settings data found, using defaults');
            await AsyncStorage.removeItem("settings");
            setSettings(defaultSettings);
          }
        } else {
          setSettings(defaultSettings);
        }
      }
    } catch (error) {
      console.error("Error loading settings:", error);
      // Clear potentially corrupted data
      try {
        if (Platform.OS === 'web') {
          localStorage.removeItem("settings");
        } else {
          const AsyncStorage = require('@react-native-async-storage/async-storage').default;
          await AsyncStorage.removeItem("settings");
        }
      } catch (clearError) {
        console.error('Error clearing corrupted settings data:', clearError);
      }
      setSettings({
        notifications: true,
        privacy: false,
        profileVisible: true,
        emailVisible: false,
        phoneVisible: false,
        addressVisible: false,
        birthdayVisible: true,
        directoryListing: true,
        allowDirectMessages: true,
        showOnlineStatus: false,
        eventNotifications: true,
        announcementNotifications: true,
      });
    }
  }, []);

  useEffect(() => {
    // Only load on client side for web
    if (Platform.OS === 'web' && typeof window === 'undefined') {
      return;
    }
    
    // Defer loading to avoid hydration issues
    const timer = setTimeout(() => {
      loadSettings();
    }, 100);
    return () => clearTimeout(timer);
  }, [loadSettings]);

  const updateSetting = useCallback(async (key: keyof Settings, value: boolean | string) => {
    try {
      const newSettings = { ...settings, [key]: value };
      if (Platform.OS === 'web') {
        localStorage.setItem("settings", JSON.stringify(newSettings));
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        await AsyncStorage.setItem("settings", JSON.stringify(newSettings));
      }
      setSettings(newSettings);
    } catch (error) {
      console.error("Error updating setting:", error);
    }
  }, [settings]);

  // Helper function to check if a specific privacy setting allows visibility
  const canShowInfo = useCallback((settingKey: keyof Settings, viewerRole?: string, targetRole?: string) => {
    // Admin and clergy can always see information for community management
    if (viewerRole === 'Administrator' || 
        viewerRole === 'Parish Priest' || 
        viewerRole === 'Assistant Parish Priest' ||
        viewerRole === 'Associate Priest') {
      return true;
    }
    
    // Check the specific privacy setting
    return settings[settingKey] === true;
  }, [settings]);

  return useMemo(() => ({
    settings,
    updateSetting,
    canShowInfo,
  }), [settings, updateSetting, canShowInfo]);
});