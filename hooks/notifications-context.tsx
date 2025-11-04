import createContextHook from "@nkzw/create-context-hook";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { useSettings } from "./settings-context";
import { supabase } from "@/constants/supabase";
import { useAuth } from "./auth-context";

export interface NotificationData {
  id: string;
  title: string;
  body: string;
  data?: any;
  timestamp: number;
  read: boolean;
  type: 'event' | 'announcement' | 'general' | 'birthday';
}

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const [NotificationsProvider, useNotifications] = createContextHook(() => {
  const [expoPushToken, setExpoPushToken] = useState<string>("");
  const [notifications, setNotifications] = useState<NotificationData[]>([]);
  const [permissionStatus, setPermissionStatus] = useState<string>("undetermined");
  const [isLoading, setIsLoading] = useState(false);
  const { settings, updateSetting } = useSettings();
  const { user } = useAuth();
  
  const notificationListener = useRef<Notifications.Subscription | null>(null);
  const responseListener = useRef<Notifications.Subscription | null>(null);

  // Register for push notifications
  const registerForPushNotificationsAsync = useCallback(async (): Promise<string | null> => {
    let token = null;
    
    try {
      if (Platform.OS === 'web') {
        console.log('Push notifications are not supported on web platform');
        setPermissionStatus('granted'); // Set as granted for web to avoid UI issues
        return null;
      }

      // SDK 53 limitation: Android push notifications not supported in Expo Go
      if (Platform.OS === 'android') {
        console.warn('⚠️ Android push notifications are not supported in Expo Go SDK 53.');
        console.warn('⚠️ To use push notifications on Android, create a development build.');
        console.warn('⚠️ See: https://docs.expo.dev/develop/development-builds/introduction/');
        setPermissionStatus('unavailable');
        return null;
      }

      if (!Device.isDevice) {
        console.log('Must use physical device for Push Notifications');
        setPermissionStatus('denied');
        return null;
      }

      // Check and request permissions
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync({
          ios: {
            allowAlert: true,
            allowBadge: true,
            allowSound: true,
          },
        });
        finalStatus = status;
      }
      
      setPermissionStatus(finalStatus);
      
      if (finalStatus !== 'granted') {
        console.log('Notification permissions not granted');
        return null;
      }
      
      // Get the push token with retry logic
      try {
        let retries = 3;
        let delay = 1000;
        
        // Get project ID from environment variable
        const projectId = process.env.EXPO_PUBLIC_PROJECT_ID;
        
        // Validate if projectId is a valid UUID (8-4-4-4-12 format)
        const isValidUUID = projectId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId);
        
        if (projectId && !isValidUUID) {
          console.warn('⚠️ EXPO_PUBLIC_PROJECT_ID is not a valid UUID format. When using Expo Go, you need a project UUID from EAS.');
          console.warn('⚠️ For development with Expo Go, the projectId will be inferred from app.json.');
          console.log('📱 Attempting to get push token without explicit projectId...');
        } else if (isValidUUID) {
          console.log('📱 Attempting to get push token with projectId:', projectId);
        } else {
          console.log('📱 Attempting to get push token (projectId will be inferred from app.json)...');
        }
        
        while (retries > 0) {
          try {
            // Only pass projectId if it's a valid UUID, otherwise let Expo infer it
            const tokenData = await Notifications.getExpoPushTokenAsync(
              isValidUUID ? { projectId: projectId! } : undefined
            );
            token = tokenData.data;
            console.log('✅ Push notification token obtained successfully:', token);
            break;
          } catch (tokenError: any) {
            retries--;
            
            const errorMessage = tokenError?.message || String(tokenError);
            const isServiceUnavailable = errorMessage.includes('503') || 
                                        errorMessage.includes('SERVICE_UNAVAILABLE') ||
                                        errorMessage.includes('no healthy upstream');
            
            if (isServiceUnavailable && retries > 0) {
              console.log(`⚠️ Expo push service temporarily unavailable. Retrying in ${delay}ms... (${retries} attempts left)`);
              await new Promise(resolve => setTimeout(resolve, delay));
              delay *= 2;
            } else {
              throw tokenError;
            }
          }
        }
        
        // Store token in Supabase if user is authenticated
        if (token && user?.id) {
          try {
            const deviceType = 'ios' as const;
            const deviceName = Device.deviceName || 'iOS device';
            
            // Upsert the push token
            const { error: upsertError } = await supabase
              .from('push_tokens')
              .upsert({
                user_id: user.id,
                token: token,
                device_type: deviceType,
                device_name: deviceName,
                is_active: true,
                last_used_at: new Date().toISOString(),
              }, {
                onConflict: 'user_id,token',
              });
            
            if (upsertError) {
              console.error('❌ Error storing push token in Supabase:', upsertError);
            } else {
              console.log('✅ Push token stored in Supabase successfully');
            }
          } catch (supabaseError) {
            console.error('❌ Error upserting push token to Supabase:', supabaseError);
          }
        }
      } catch (tokenError: any) {
        const errorMessage = tokenError?.message || String(tokenError);
        const isServiceUnavailable = errorMessage.includes('503') || 
                                    errorMessage.includes('SERVICE_UNAVAILABLE') ||
                                    errorMessage.includes('SERVICE_NOT_AVAILABLE') ||
                                    errorMessage.includes('no healthy upstream');
        
        if (isServiceUnavailable) {
          console.warn('⚠️ Expo push notification service is temporarily unavailable. Push notifications will be registered when the service is back online.');
        } else {
          console.error('❌ Error getting push token:', tokenError);
        }
      }

      return token;
    } catch (error) {
      console.error('Error registering for push notifications:', error);
      setPermissionStatus('denied');
      return null;
    }
  }, [user]);

  // Initialize notifications
  const initializeNotifications = useCallback(async () => {
    if (!settings.notifications) {
      console.log('Notifications disabled in settings');
      return;
    }

    setIsLoading(true);
    try {
      const token = await registerForPushNotificationsAsync();
      if (token) {
        setExpoPushToken(token);
        
        // Store token for backend use
        try {
          if (Platform.OS === 'web') {
            localStorage.setItem('expoPushToken', token);
          } else {
            const AsyncStorage = require('@react-native-async-storage/async-storage').default;
            await AsyncStorage.setItem('expoPushToken', token);
          }
        } catch (storageError) {
          console.error('Error storing push token:', storageError);
        }
      }
    } catch (error) {
      console.error('Error initializing notifications:', error);
    } finally {
      setIsLoading(false);
    }
  }, [settings.notifications, registerForPushNotificationsAsync]);

  // Load stored notifications
  const loadStoredNotifications = useCallback(async () => {
    try {
      let stored: string | null = null;
      
      if (Platform.OS === 'web') {
        stored = localStorage.getItem('notifications');
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        stored = await AsyncStorage.getItem('notifications');
      }
      
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setNotifications(parsed);
        }
      }
    } catch (error) {
      console.error('Error loading stored notifications:', error);
      setNotifications([]); // Reset to empty array on error
    }
  }, []);

  // Save notifications to storage
  const saveNotifications = useCallback(async (notifs: NotificationData[]) => {
    try {
      const serialized = JSON.stringify(notifs);
      
      if (Platform.OS === 'web') {
        localStorage.setItem('notifications', serialized);
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        await AsyncStorage.setItem('notifications', serialized);
      }
    } catch (error) {
      console.error('Error saving notifications:', error);
    }
  }, []);

  // Add a new notification
  const addNotification = useCallback((notification: Omit<NotificationData, 'id' | 'timestamp' | 'read'>) => {
    const newNotification: NotificationData = {
      ...notification,
      id: Date.now().toString(),
      timestamp: Date.now(),
      read: false,
    };
    
    const updatedNotifications = [newNotification, ...notifications].slice(0, 50); // Keep only last 50
    setNotifications(updatedNotifications);
    saveNotifications(updatedNotifications);
  }, [notifications, saveNotifications]);

  // Mark notification as read
  const markAsRead = useCallback((notificationId: string) => {
    const updatedNotifications = notifications.map(notif =>
      notif.id === notificationId ? { ...notif, read: true } : notif
    );
    setNotifications(updatedNotifications);
    saveNotifications(updatedNotifications);
  }, [notifications, saveNotifications]);

  // Mark all notifications as read
  const markAllAsRead = useCallback(() => {
    const updatedNotifications = notifications.map(notif => ({ ...notif, read: true }));
    setNotifications(updatedNotifications);
    saveNotifications(updatedNotifications);
  }, [notifications, saveNotifications]);

  // Clear all notifications
  const clearAllNotifications = useCallback(() => {
    setNotifications([]);
    saveNotifications([]);
  }, [saveNotifications]);

  // Send a local notification (for testing)
  const sendLocalNotification = useCallback(async (title: string, body: string, data?: any) => {
    if (!settings.notifications) {
      console.log('Notifications disabled, not sending local notification');
      return;
    }

    if (Platform.OS === 'web') {
      console.log('Local notifications not supported on web, adding to list only');
      addNotification({
        title,
        body,
        data,
        type: 'general',
      });
      return;
    }

    try {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data: {
            ...data,
            id: Date.now().toString(),
          },
          sound: true,
        },
        trigger: null, // Send immediately
      });
      
      console.log('Local notification scheduled with ID:', notificationId);
      
      // Also add to local notifications list
      addNotification({
        title,
        body,
        data,
        type: 'general',
      });
    } catch (error) {
      console.error('Error sending local notification:', error);
      // Still add to local list even if notification fails
      addNotification({
        title,
        body,
        data,
        type: 'general',
      });
    }
  }, [settings.notifications, addNotification]);

  // Toggle notifications on/off
  const toggleNotifications = useCallback(async (enabled: boolean) => {
    try {
      await updateSetting('notifications', enabled);
      
      if (enabled) {
        await initializeNotifications();
      } else {
        // Clear the stored token when disabled
        try {
          if (Platform.OS === 'web') {
            localStorage.removeItem('expoPushToken');
          } else {
            const AsyncStorage = require('@react-native-async-storage/async-storage').default;
            await AsyncStorage.removeItem('expoPushToken');
          }
          
          // Deactivate push tokens in Supabase
          if (user?.id && expoPushToken) {
            try {
              const { error: deactivateError } = await supabase
                .from('push_tokens')
                .update({ is_active: false })
                .eq('user_id', user.id)
                .eq('token', expoPushToken);
              
              if (deactivateError) {
                console.error('Error deactivating push token in Supabase:', deactivateError);
              } else {
                console.log('✅ Push token deactivated in Supabase');
              }
            } catch (supabaseError) {
              console.error('Error deactivating push token:', supabaseError);
            }
          }
        } catch (storageError) {
          console.error('Error clearing stored token:', storageError);
        }
        setExpoPushToken("");
      }
    } catch (error) {
      console.error('Error toggling notifications:', error);
    }
  }, [updateSetting, initializeNotifications, user, expoPushToken]);

  // Check permission status
  const checkPermissionStatus = useCallback(async () => {
    if (Platform.OS === 'web') {
      setPermissionStatus('granted'); // Web doesn't need explicit permission for local notifications
      return;
    }

    try {
      const { status } = await Notifications.getPermissionsAsync();
      setPermissionStatus(status);
    } catch (error) {
      console.error('Error checking notification permissions:', error);
      setPermissionStatus('undetermined');
    }
  }, []);

  // Request permissions
  const requestPermissions = useCallback(async () => {
    if (Platform.OS === 'web') {
      setPermissionStatus('granted');
      return 'granted';
    }

    try {
      const { status } = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
        },
      });
      setPermissionStatus(status);
      return status;
    } catch (error) {
      console.error('Error requesting notification permissions:', error);
      setPermissionStatus('denied');
      return 'denied';
    }
  }, []);

  // Initialize on mount
  useEffect(() => {
    loadStoredNotifications();
    checkPermissionStatus();
    
    if (settings.notifications) {
      initializeNotifications();
    }
  }, [loadStoredNotifications, checkPermissionStatus, initializeNotifications, settings.notifications]);

  // Set up notification listeners
  useEffect(() => {
    if (Platform.OS === 'web') return;

    try {
      // Listen for notifications received while app is running
      notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
        console.log('Notification received:', notification);
        
        try {
          const { title, body, data } = notification.request.content;
          addNotification({
            title: title || 'New Notification',
            body: body || '',
            data,
            type: (data?.type as 'event' | 'announcement' | 'general' | 'birthday') || 'general',
          });
        } catch (error) {
          console.error('Error processing received notification:', error);
        }
      });

      // Listen for user interactions with notifications
      responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
        console.log('Notification response:', response);
        
        try {
          const notificationId = response.notification.request.content.data?.id;
          if (notificationId && typeof notificationId === 'string') {
            markAsRead(notificationId);
          }
        } catch (error) {
          console.error('Error processing notification response:', error);
        }
      });
    } catch (error) {
      console.error('Error setting up notification listeners:', error);
    }

    return () => {
      try {
        if (notificationListener.current) {
          Notifications.removeNotificationSubscription(notificationListener.current);
        }
        if (responseListener.current) {
          Notifications.removeNotificationSubscription(responseListener.current);
        }
      } catch (error) {
        console.error('Error cleaning up notification listeners:', error);
      }
    };
  }, [addNotification, markAsRead]);

  // Get unread count
  const unreadCount = notifications.filter(notif => !notif.read).length;

  return useMemo(() => ({
    expoPushToken,
    notifications,
    unreadCount,
    permissionStatus,
    isLoading,
    addNotification,
    markAsRead,
    markAllAsRead,
    clearAllNotifications,
    sendLocalNotification,
    toggleNotifications,
    requestPermissions,
    checkPermissionStatus,
  }), [
    expoPushToken,
    notifications,
    unreadCount,
    permissionStatus,
    isLoading,
    addNotification,
    markAsRead,
    markAllAsRead,
    clearAllNotifications,
    sendLocalNotification,
    toggleNotifications,
    requestPermissions,
    checkPermissionStatus,
  ]);
});