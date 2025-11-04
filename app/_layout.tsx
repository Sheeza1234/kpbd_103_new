import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, Component, ReactNode } from "react";
import { StyleSheet, View, Text, Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { DirectoryProvider } from "@/hooks/directory-context";
import { SettingsProvider } from "@/hooks/settings-context";
import { NotificationsProvider } from "@/hooks/notifications-context";
import { AuthProvider } from "@/hooks/auth-context";
import { MemberProvider } from "@/hooks/member-context";
import { UsersProvider } from "@/hooks/users-context";
import { EventsProvider } from "@/hooks/events-context";
import { SupabaseMemberProvider } from "@/hooks/supabase-member-context";
import { SupabaseEventsProvider } from "@/hooks/supabase-events-context";
import { SupabaseAnnouncementsProvider } from "@/hooks/supabase-announcements-context";
import { SupabaseUsersProvider } from "@/hooks/supabase-users-context";
import { SupabasePushNotificationsProvider } from "@/hooks/supabase-push-notifications-context";
import { HelpSettingsProvider } from "@/hooks/supabase-help-settings-context";
import { SupabaseAboutAppProvider } from "@/hooks/supabase-about-app-context";
import { initializeStorageCleanup, emergencyCorruptionCleanup } from "@/constants/storage-utils";

// Prevent auto hide only on native platforms to avoid web hydration issues
if (Platform.OS !== 'web') {
  try {
    SplashScreen.preventAutoHideAsync();
  } catch (error) {
    console.warn('Error preventing splash screen auto hide:', error);
  }
}

const queryClient = new QueryClient();

// Ultra-safe JSON parsing utility with comprehensive error handling
const ultraSafeJSONParse = (text: string, fallback: any = null, context: string = 'unknown') => {
  try {
    // Input validation
    if (text === null || text === undefined) {
      console.warn(`[${context}] Null/undefined input to ultraSafeJSONParse`);
      return fallback;
    }
    
    if (typeof text !== 'string') {
      console.warn(`[${context}] Non-string input to ultraSafeJSONParse:`, typeof text, text);
      return fallback;
    }
    
    const trimmed = text.trim();
    if (!trimmed) {
      console.warn(`[${context}] Empty string provided to ultraSafeJSONParse`);
      return fallback;
    }
    
    // Comprehensive corruption pattern detection
    const corruptionPatterns = [
      'undefined',
      'NaN',
      'function',
      'object Object',
      '[object Object]',
      'object HTMLElement',
      'object Window',
      'object Document',
      '[object HTMLElement]',
      '[object Window]',
      '[object Document]'
    ];
    
    // Check for corruption patterns
    const hasCorruption = corruptionPatterns.some(pattern => trimmed.includes(pattern));
    
    // Check for invalid starting characters (specific to the "o" error)
    const startsWithInvalidChar = trimmed.startsWith('o') && !trimmed.startsWith('{') && !trimmed.startsWith('[');
    
    // Check for valid JSON format
    const hasValidJSONStart = trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('"');
    
    // Check for obvious non-JSON patterns
    const hasInvalidPattern = /^[a-zA-Z][^{\[":]/.test(trimmed);
    
    if (hasCorruption || startsWithInvalidChar || !hasValidJSONStart || hasInvalidPattern) {
      console.warn(`[${context}] Corrupted data pattern detected:`);
      console.warn(`  - Has corruption patterns: ${hasCorruption}`);
      console.warn(`  - Starts with invalid char: ${startsWithInvalidChar}`);
      console.warn(`  - Has valid JSON start: ${hasValidJSONStart}`);
      console.warn(`  - Has invalid pattern: ${hasInvalidPattern}`);
      console.warn(`  - Content (first 100 chars): ${trimmed.substring(0, 100)}`);
      return fallback;
    }
    
    // Attempt to parse with detailed error logging
    const parsed = JSON.parse(trimmed);
    
    // Additional validation for parsed result
    if (parsed === null || parsed === undefined) {
      console.warn(`[${context}] Parsed result is null/undefined`);
      return fallback;
    }
    
    return parsed;
  } catch (error) {
    console.error(`[${context}] JSON parse error:`, error);
    console.error(`[${context}] Error message:`, (error as Error)?.message);
    console.error(`[${context}] Problematic text (first 200 chars):`, text?.substring(0, 200));
    console.error(`[${context}] Text length:`, text?.length);
    console.error(`[${context}] Text type:`, typeof text);
    return fallback;
  }
};

// Make the utility available globally for debugging
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  (window as any).ultraSafeJSONParse = ultraSafeJSONParse;
}

// Utility to clear corrupted storage data (can be called manually if needed)
const clearAllStorage = async () => {
  try {
    if (Platform.OS === 'web') {
      // Clear all known storage keys (keeping only settings which is still used)
      const keysToRemove = ['member', 'allUsers', 'announcements', 'readAnnouncements'];
      keysToRemove.forEach(key => {
        try {
          localStorage.removeItem(key);
        } catch (error) {
          console.warn(`Failed to remove ${key} from localStorage:`, error);
        }
      });
      console.log('Cleared web storage');
    } else {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      const keysToRemove = ['member', 'allUsers', 'announcements', 'readAnnouncements'];
      await AsyncStorage.multiRemove(keysToRemove);
      console.log('Cleared AsyncStorage');
    }
  } catch (error) {
    console.error('Error clearing storage:', error);
  }
};

// Enhanced storage validation and cleanup with more aggressive corruption detection
const validateAndCleanStorage = async () => {
  try {
    console.log('Starting storage validation and cleanup...');
    
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const keysToCheck = ['member', 'allUsers', 'settings', 'announcements', 'readAnnouncements'];
      
      for (const key of keysToCheck) {
        try {
          const stored = localStorage.getItem(key);
          console.log(`Checking key '${key}':`, stored ? `${stored.length} chars` : 'null');
          
          if (stored && stored.trim()) {
            const trimmed = stored.trim();
            console.log(`Key '${key}' first 50 chars:`, trimmed.substring(0, 50));
            
            // More aggressive corruption pattern detection
            const corruptionPatterns = [
              'undefined',
              'NaN', 
              'function',
              'object Object',
              '[object Object]',
              'object HTMLElement',
              'object Window'
            ];
            
            const hasCorruption = corruptionPatterns.some(pattern => trimmed.includes(pattern)) ||
                                 trimmed.startsWith('o') || // Specific pattern from error
                                 trimmed.match(/^[a-zA-Z][^{\["]/); // Starts with letter but not valid JSON
            
            if (hasCorruption || (!trimmed.startsWith('{') && !trimmed.startsWith('[') && !trimmed.startsWith('"'))) {
              console.warn(`Corrupted data pattern detected for key '${key}', content:`, trimmed.substring(0, 100));
              localStorage.removeItem(key);
              continue;
            }
            
            // Try to parse the stored data with enhanced error handling
            let parsed;
            try {
              parsed = JSON.parse(stored);
            } catch (parseError) {
              console.error(`JSON parse error for key '${key}':`, parseError);
              console.error(`Problematic content:`, stored.substring(0, 200));
              localStorage.removeItem(key);
              continue;
            }
            
            // Enhanced validation for specific data types
            let isValid = true;
            if (key === 'allUsers') {
              if (!Array.isArray(parsed)) {
                console.warn(`Invalid users data structure for key '${key}': not an array`);
                isValid = false;
              }
            } else if (key === 'announcements') {
              if (!Array.isArray(parsed)) {
                console.warn(`Invalid announcements data structure for key '${key}': not an array`);
                isValid = false;
              }
            } else if (key === 'readAnnouncements') {
              if (!Array.isArray(parsed)) {
                console.warn(`Invalid readAnnouncements data structure for key '${key}': not an array`);
                isValid = false;
              }
            } else if (key === 'member') {
              if (typeof parsed !== 'object' || parsed === null) {
                console.warn(`Invalid member data structure for key '${key}': not an object`);
                isValid = false;
              }
            } else if (key === 'settings') {
              if (typeof parsed !== 'object' || parsed === null) {
                console.warn(`Invalid settings data structure for key '${key}': not an object`);
                isValid = false;
              }
            }
            
            if (!isValid) {
              localStorage.removeItem(key);
            } else {
              console.log(`Key '${key}' validated successfully`);
            }
          }
        } catch (error) {
          console.warn(`Error processing key '${key}':`, error);
          try {
            localStorage.removeItem(key);
          } catch (removeError) {
            console.error(`Failed to remove corrupted key '${key}':`, removeError);
          }
        }
      }
    } else if (Platform.OS !== 'web') {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      const keysToCheck = ['member', 'allUsers', 'settings', 'announcements', 'readAnnouncements'];
      
      for (const key of keysToCheck) {
        try {
          const stored = await AsyncStorage.getItem(key);
          console.log(`Checking key '${key}':`, stored ? `${stored.length} chars` : 'null');
          
          if (stored && stored.trim()) {
            const trimmed = stored.trim();
            console.log(`Key '${key}' first 50 chars:`, trimmed.substring(0, 50));
            
            // More aggressive corruption pattern detection
            const corruptionPatterns = [
              'undefined',
              'NaN', 
              'function',
              'object Object',
              '[object Object]',
              'object HTMLElement',
              'object Window'
            ];
            
            const hasCorruption = corruptionPatterns.some(pattern => trimmed.includes(pattern)) ||
                                 trimmed.startsWith('o') || // Specific pattern from error
                                 trimmed.match(/^[a-zA-Z][^{\["]/); // Starts with letter but not valid JSON
            
            if (hasCorruption || (!trimmed.startsWith('{') && !trimmed.startsWith('[') && !trimmed.startsWith('"'))) {
              console.warn(`Corrupted data pattern detected for key '${key}', content:`, trimmed.substring(0, 100));
              await AsyncStorage.removeItem(key);
              continue;
            }
            
            // Try to parse the stored data with enhanced error handling
            let parsed;
            try {
              parsed = JSON.parse(stored);
            } catch (parseError) {
              console.error(`JSON parse error for key '${key}':`, parseError);
              console.error(`Problematic content:`, stored.substring(0, 200));
              await AsyncStorage.removeItem(key);
              continue;
            }
            
            // Enhanced validation for specific data types
            let isValid = true;
            if (key === 'allUsers') {
              if (!Array.isArray(parsed)) {
                console.warn(`Invalid users data structure for key '${key}': not an array`);
                isValid = false;
              }
            } else if (key === 'announcements') {
              if (!Array.isArray(parsed)) {
                console.warn(`Invalid announcements data structure for key '${key}': not an array`);
                isValid = false;
              }
            } else if (key === 'readAnnouncements') {
              if (!Array.isArray(parsed)) {
                console.warn(`Invalid readAnnouncements data structure for key '${key}': not an array`);
                isValid = false;
              }
            } else if (key === 'member') {
              if (typeof parsed !== 'object' || parsed === null) {
                console.warn(`Invalid member data structure for key '${key}': not an object`);
                isValid = false;
              }
            } else if (key === 'settings') {
              if (typeof parsed !== 'object' || parsed === null) {
                console.warn(`Invalid settings data structure for key '${key}': not an object`);
                isValid = false;
              }
            }
            
            if (!isValid) {
              await AsyncStorage.removeItem(key);
            } else {
              console.log(`Key '${key}' validated successfully`);
            }
          }
        } catch (error) {
          console.warn(`Error processing key '${key}':`, error);
          try {
            await AsyncStorage.removeItem(key);
          } catch (removeError) {
            console.error(`Failed to remove corrupted key '${key}':`, removeError);
          }
        }
      }
    }
    
    console.log('Storage validation and cleanup completed');
  } catch (error) {
    console.error('Error validating storage:', error);
    // If validation itself fails, clear all storage as a last resort
    try {
      console.log('Attempting emergency storage clear...');
      await clearAllStorage();
    } catch (clearError) {
      console.error('Failed to clear storage as fallback:', clearError);
    }
  }
};

// Enhanced global error handler for JSON parsing errors
const handleGlobalError = (error: any) => {
  const errorMessage = error?.message || error?.toString() || '';
  const errorStack = error?.stack || '';
  
  // More comprehensive JSON error detection
  const jsonErrorPatterns = [
    'JSON Parse error',
    'Unexpected character',
    'Unexpected token',
    'JSON.parse',
    'SyntaxError',
    'Unexpected character: o', // Specific pattern from the error
    'Unexpected end of JSON input',
    'Invalid JSON',
    'JSON syntax error',
    'Parse error',
    'Hydration timeout' // Add hydration timeout as it can be related to storage issues
  ];
  
  const isJSONError = jsonErrorPatterns.some(pattern => 
    errorMessage.toLowerCase().includes(pattern.toLowerCase()) ||
    errorStack.toLowerCase().includes(pattern.toLowerCase())
  );
  
  if (isJSONError) {
    console.error('=== JSON/HYDRATION ERROR DETECTED ===');
    console.error('Error message:', errorMessage);
    console.error('Error type:', typeof error);
    console.error('Error constructor:', error?.constructor?.name);
    console.error('Error details:', error);
    console.error('Stack trace:', errorStack);
    console.error('Timestamp:', new Date().toISOString());
    console.error('Platform:', Platform.OS);
    
    // Log current storage state before clearing
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        const storageKeys = ['member', 'allUsers', 'settings', 'announcements', 'readAnnouncements'];
        console.error('Current localStorage state:');
        storageKeys.forEach(key => {
          try {
            const value = localStorage.getItem(key);
            console.error(`  ${key}:`, value ? `${value.length} chars, starts with: ${value.substring(0, 20)}` : 'null');
          } catch (e) {
            console.error(`  ${key}: Error reading - ${e}`);
          }
        });
      } catch (logError) {
        console.error('Error logging storage state:', logError);
      }
    }
    
    console.error('Initiating emergency storage cleanup...');
    
    // Immediate storage cleanup with enhanced error handling
    clearAllStorage().then(() => {
      console.log('✅ Emergency storage cleared successfully');
      
      // Force reload the page on web to ensure clean state
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        console.log('Scheduling page reload in 500ms...');
        setTimeout(() => {
          try {
            console.log('🔄 Reloading page to recover from JSON/hydration error');
            window.location.reload();
          } catch (reloadError) {
            console.error('❌ Could not reload page:', reloadError);
          }
        }, 500); // Shorter timeout for faster recovery
      }
    }).catch((clearError) => {
      console.error('❌ Failed to clear storage:', clearError);
      // Still try to reload on web even if clearing failed
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        console.log('Attempting page reload despite storage clear failure...');
        setTimeout(() => {
          try {
            console.log('🔄 Reloading page despite storage clear failure');
            window.location.reload();
          } catch (reloadError) {
            console.error('❌ Could not reload page:', reloadError);
          }
        }, 500);
      }
    });
  } else {
    // Log non-JSON errors for debugging
    console.warn('Non-JSON error detected:', errorMessage);
  }
};

// Set up global error handler only after component mounts
const setupGlobalErrorHandlers = () => {
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && window && typeof window.addEventListener === 'function') {
        // Handle JavaScript errors
        window.addEventListener('error', (event) => {
          console.log('Global error event:', event.error?.message);
          handleGlobalError(event.error);
        });
        
        // Handle promise rejections
        window.addEventListener('unhandledrejection', (event) => {
          console.log('Unhandled rejection:', event.reason?.message || event.reason);
          handleGlobalError(event.reason);
          event.preventDefault(); // Prevent the default browser behavior
        });
        
        // Override console.error to catch JSON parsing errors that might not trigger other handlers
        const originalConsoleError = console.error;
        console.error = (...args) => {
          const message = args.join(' ');
          if (message.includes('JSON Parse error') || message.includes('Unexpected character: o')) {
            console.log('Console error detected JSON parsing issue:', message);
            handleGlobalError(new Error(message));
          }
          originalConsoleError.apply(console, args);
        };
        
        console.log('✅ Global error handlers set up successfully');
      }
    } catch (error) {
      console.warn('Could not set up global error handlers:', error);
    }
  }
};

class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; error?: Error }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    console.error('Error name:', error?.name);
    console.error('Error message:', error?.message);
    console.error('Error stack:', error?.stack);
    console.error('Component stack:', errorInfo?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={errorStyles.container}>
          <Text style={errorStyles.title}>Something went wrong</Text>
          <Text style={errorStyles.message}>
            The app encountered an error. Please restart the app.
          </Text>
          {this.state.error && (
            <Text style={errorStyles.errorDetails}>
              {this.state.error.message || String(this.state.error)}
            </Text>
          )}
        </View>
      );
    }

    return this.props.children;
  }
}

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerBackTitle: "Back" }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen 
        name="setup" 
        options={{ 
          presentation: "modal",
          headerShown: false,
        }} 
      />
      <Stack.Screen 
        name="reset-password" 
        options={{ 
          presentation: "modal",
          headerShown: false,
        }} 
      />
      <Stack.Screen 
        name="admin" 
        options={{ 
          title: "Admin Panel",
          presentation: "modal",
          headerStyle: { backgroundColor: '#1a1a1a' },
          headerTintColor: '#fff'
        }} 
      />
    </Stack>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

const errorStyles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#f8fafc",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold" as const,
    color: "#ef4444",
    marginBottom: 16,
  },
  message: {
    fontSize: 16,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 24,
  },
  errorDetails: {
    fontSize: 12,
    color: "#94a3b8",
    textAlign: "center",
    marginTop: 16,
    paddingHorizontal: 20,
  },
});

export default function RootLayout() {
 useEffect(() => {
  console.log('🚀 RootLayout initializing...');

  const runStartup = async () => {
    try {
      // Keep splash screen until initialization is done
      await SplashScreen.preventAutoHideAsync();

      // ✅ Safe wrapper for storage cleanup
      const safeStorageInit = async () => {
        try {
          console.log('🧹 Running emergencyCorruptionCleanup...');
          await emergencyCorruptionCleanup();
          console.log('✅ emergencyCorruptionCleanup done');

          console.log('🧩 Running initializeStorageCleanup...');
          await initializeStorageCleanup();
          console.log('✅ initializeStorageCleanup done');

          console.log('🔍 Running validateAndCleanStorage...');
          await validateAndCleanStorage();
          console.log('✅ validateAndCleanStorage done');
        } catch (storageError) {
          console.error('🔥 Storage initialization crashed:', storageError);
          Alert.alert('Startup Error', storageError?.message || 'Unknown storage error');
        }
      };

      // 🕓 Delay storage tasks slightly so the app can mount first
      setTimeout(() => {
        safeStorageInit();
      }, 500);

      // ✅ Always set up global error handlers
      setupGlobalErrorHandlers();

      // Hide splash screen safely after 1 second
      setTimeout(async () => {
        try {
          await SplashScreen.hideAsync();
        } catch (err) {
          console.warn('Error hiding splash screen:', err);
        }
      }, 1000);

    } catch (mainError) {
      console.error('💥 RootLayout initialization failed:', mainError);
      try {
        await SplashScreen.hideAsync();
      } catch {}
    }
  };

  runStartup();
}, []);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <GestureHandlerRootView style={styles.container}>
          <AuthProvider>
            <SupabaseMemberProvider>
              <MemberProvider>
                <SupabaseUsersProvider>
                  <UsersProvider>
                    <SupabaseEventsProvider>
                      <EventsProvider>
                        <SupabaseAnnouncementsProvider>
                          <SupabasePushNotificationsProvider>
                            <HelpSettingsProvider>
                              <SupabaseAboutAppProvider>
                                <DirectoryProvider>
                                  <SettingsProvider>
                                    <NotificationsProvider>
                                      <RootLayoutNav />
                                    </NotificationsProvider>
                                  </SettingsProvider>
                                </DirectoryProvider>
                              </SupabaseAboutAppProvider>
                            </HelpSettingsProvider>
                          </SupabasePushNotificationsProvider>
                        </SupabaseAnnouncementsProvider>
                      </EventsProvider>
                    </SupabaseEventsProvider>
                  </UsersProvider>
                </SupabaseUsersProvider>
              </MemberProvider>
            </SupabaseMemberProvider>
          </AuthProvider>
        </GestureHandlerRootView>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}