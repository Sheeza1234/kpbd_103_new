import createContextHook from '@nkzw/create-context-hook';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { Platform } from 'react-native';
import { supabase } from '@/constants/supabase';
import { Session, User, AuthError } from '@supabase/supabase-js';

export const [AuthProvider, useAuth] = createContextHook(() => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    console.log('Auth context initializing...');
    console.log('Platform:', Platform.OS);
    
    // On web SSR, don't try to access supabase during hydration
    if (Platform.OS === 'web' && typeof window === 'undefined') {
      setIsLoading(false);
      return;
    }
    
    if (!supabase) {
      console.error('Supabase client not initialized');
      setError('Supabase credentials not configured');
      setIsLoading(false);
      return;
    }
    
    let mounted = true;
    let isClearing = false;
    
    const clearInvalidSession = async () => {
      if (isClearing) {
        console.log('Clear already in progress, skipping...');
        return;
      }
      
      isClearing = true;
      console.log('Clearing invalid session and storage...');
      setSession(null);
      setUser(null);
      setError(null);
      
      try {
        // On Android, also clear AsyncStorage keys related to Supabase auth
        if (Platform.OS === 'android') {
          console.log('Android: Clearing Supabase auth keys from AsyncStorage...');
          const AsyncStorage = require('@react-native-async-storage/async-storage').default;
          const keys = await AsyncStorage.getAllKeys();
          const supabaseKeys = keys.filter((key: string) => 
            key.includes('supabase') || 
            key.includes('auth') || 
            key.includes('sb-')
          );
          if (supabaseKeys.length > 0) {
            console.log('Android: Removing keys:', supabaseKeys);
            await AsyncStorage.multiRemove(supabaseKeys);
          }
        }
        await supabase.auth.signOut({ scope: 'local' });
      } catch (signOutError) {
        console.log('Local sign out completed with error (ignored):', signOutError);
      }
      
      isClearing = false;
    };

    const initAuth = async () => {
      try {
        console.log('Getting initial session...');
        
        // Add a try-catch around getSession specifically
        let sessionResult;
        try {
          sessionResult = await supabase.auth.getSession();
        } catch (sessionError: any) {
          console.error('Exception calling getSession:', sessionError);
          const errorMsg = sessionError?.message || String(sessionError);
          
          // Check for refresh token errors
          if (errorMsg.includes('Invalid Refresh Token') || 
              errorMsg.includes('Refresh Token Not Found') ||
              errorMsg.includes('refresh_token_not_found') ||
              errorMsg.includes('AuthApiError')) {
            console.log('Refresh token error detected in exception, clearing session silently...');
          }
          
          // If getSession itself throws, clear and continue
          if (mounted) {
            await clearInvalidSession();
            setIsLoading(false);
          }
          return;
        }
        
        const { data: { session }, error } = sessionResult;
        
        if (!mounted) return;
        
        if (error) {
          if (error.message.includes('Invalid Refresh Token') || 
              error.message.includes('Refresh Token Not Found') ||
              error.message.includes('refresh_token_not_found')) {
            console.log('Invalid/missing refresh token detected, clearing session silently...');
            await clearInvalidSession();
          } else {
            console.error('Error getting session:', error);
            // Don't set error for now, just log it
            console.log('Continuing without session due to error');
          }
        } else {
          console.log('Initial session:', session ? 'Found' : 'None');
          if (session) {
            console.log('Session user:', session.user.email);
            console.log('Session expires at:', new Date(session.expires_at! * 1000).toISOString());
          }
          setSession(session);
          setUser(session?.user ?? null);
        }
      } catch (err) {
        if (!mounted) return;
        const errorMessage = err instanceof Error ? err.message : 'Unknown error';
        
        console.error('Exception in initAuth:', err);
        
        if (errorMessage.includes('Invalid Refresh Token') || 
            errorMessage.includes('Refresh Token Not Found') ||
            errorMessage.includes('refresh_token_not_found')) {
          console.log('Invalid/missing refresh token in catch block, clearing session silently...');
          await clearInvalidSession();
        } else {
          console.error('Error initializing auth:', err);
          // Don't set error, just continue
          console.log('Continuing without session due to exception');
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };
    
    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event: any, session: Session | null) => {
      if (!mounted) return;
      console.log('Auth state changed:', _event, session ? 'Session exists' : 'No session');
      
      if (_event === 'TOKEN_REFRESHED') {
        console.log('Token refreshed successfully');
      }
      
      if (_event === 'SIGNED_OUT') {
        console.log('User signed out');
        setSession(null);
        setUser(null);
        setError(null);
        setIsLoading(false);
        return;
      }
      
      if (_event === 'TOKEN_REFRESH_FAILED') {
        console.log('Token refresh failed, clearing session silently...');
        await clearInvalidSession();
        setIsLoading(false);
        return;
      }
      
      if (session) {
        console.log('New session user:', session.user.email);
      }
      setSession(session);
      setUser(session?.user ?? null);
      setError(null);
      setIsLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signUp = useCallback(async (email: string, password: string, metadata?: { [key: string]: any }) => {
    try {
      setError(null);
      setIsLoading(true);
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: metadata,
          emailRedirectTo: undefined,
        },
      });

      if (error) {
        setError(error.message);
        throw error;
      }

      console.log('Sign up successful:', data.user?.email);
      console.log('Session available:', !!data.session);
      console.log('User confirmed:', data.user?.confirmed_at ? 'Yes' : 'No');
      
      return { data, error: null };
    } catch (err) {
      const error = err as AuthError;
      console.error('Sign up error:', error);
      setError(error.message);
      return { data: null, error };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      setError(null);
      setIsLoading(true);
      
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setError(error.message);
        throw error;
      }

      console.log('Sign in successful:', data.user?.email);
      return { data, error: null };
    } catch (err) {
      const error = err as AuthError;
      console.error('Sign in error:', error);
      setError(error.message);
      return { data: null, error };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      setError(null);
      setIsLoading(true);
      
      const { error } = await supabase.auth.signOut();

      if (error) {
        if (error.message.includes('Auth session missing')) {
          console.log('No active session to sign out from, clearing local state');
          setSession(null);
          setUser(null);
          return { error: null };
        }
        setError(error.message);
        throw error;
      }

      console.log('Sign out successful');
      return { error: null };
    } catch (err) {
      const error = err as AuthError;
      console.error('Sign out error:', error);
      
      if (error.message.includes('Auth session missing')) {
        console.log('Handling missing session error gracefully');
        setSession(null);
        setUser(null);
        return { error: null };
      }
      
      setError(error.message);
      return { error };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    try {
      setError(null);
      setIsLoading(true);
      
      const redirectUrl = Platform.select({
        web: typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : 'https://rork.com/reset-password',
        default: __DEV__ ? 'exp://localhost:8081/--/reset-password' : 'myapp://reset-password',
      });
      
      console.log('Sending password reset email with redirect:', redirectUrl);
      console.log('Environment:', __DEV__ ? 'Development' : 'Production');
      console.log('Email:', email);
      
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: redirectUrl,
      });

      if (error) {
        console.error('Password reset error from Supabase:', error);
        setError(error.message);
        throw error;
      }

      console.log('✅ Password reset email sent successfully to:', email);
      return { error: null };
    } catch (err) {
      const error = err as AuthError;
      console.error('Password reset error:', error);
      setError(error.message);
      return { error };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    try {
      setError(null);
      setIsLoading(true);
      
      console.log('Updating password for user:', user?.email);
      
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        console.error('Password update error from Supabase:', error);
        setError(error.message);
        throw error;
      }

      console.log('✅ Password updated successfully');
      return { error: null };
    } catch (err) {
      const error = err as AuthError;
      console.error('Password update error:', error);
      setError(error.message);
      return { error };
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const updateProfile = useCallback(async (updates: { [key: string]: any }) => {
    try {
      setError(null);
      
      const { error } = await supabase.auth.updateUser({
        data: updates,
      });

      if (error) {
        setError(error.message);
        throw error;
      }

      console.log('Profile updated successfully');
      return { error: null };
    } catch (err) {
      const error = err as AuthError;
      console.error('Profile update error:', error);
      setError(error.message);
      return { error };
    }
  }, []);

  return useMemo(() => ({
    session,
    user,
    isLoading,
    error,
    signUp,
    signIn,
    signOut,
    resetPassword,
    updatePassword,
    updateProfile,
    isAuthenticated: !!session,
  }), [session, user, isLoading, error, signUp, signIn, signOut, resetPassword, updatePassword, updateProfile]);
});
