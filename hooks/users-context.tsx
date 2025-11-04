import createContextHook from "@nkzw/create-context-hook";
import { useState, useMemo, useCallback, useEffect } from "react";
import { Platform } from "react-native";
import { Member } from "./member-context";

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
    console.error('JSON parse error in users context:', error);
    console.error('Problematic text (first 100 chars):', text?.substring(0, 100));
    console.error('Text length:', text?.length);
    console.error('Error message:', (error as Error)?.message);
    return fallback;
  }
};

export const [UsersProvider, useUsers] = createContextHook(() => {
  const [users, setUsers] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Ensure we always have a valid return value during initialization
  const [isInitialized, setIsInitialized] = useState(false);

  const getDemoUsers = (): Member[] => [];

  const initializeDemoUsers = () => {
    const demoUsers = getDemoUsers();
    setUsers(demoUsers);
    localStorage.setItem("allUsers", JSON.stringify(demoUsers));
  };

  const initializeDemoUsersAsync = async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    const demoUsers = getDemoUsers();
    setUsers(demoUsers);
    await AsyncStorage.setItem("allUsers", JSON.stringify(demoUsers));
  };

  const loadUsers = useCallback(async () => {
    try {
      if (Platform.OS === 'web') {
        // For web, check if we're in browser environment
        if (typeof window === 'undefined') {
          setIsLoading(false);
          return;
        }
        
        const stored = localStorage.getItem("allUsers");
        if (stored && stored.trim()) {
          // Additional pre-validation before parsing
          const trimmed = stored.trim();
          if (trimmed.startsWith('o') || trimmed.includes('object Object') || !trimmed.startsWith('[')) {
            console.warn('Detected corrupted users data pattern, reinitializing');
            localStorage.removeItem("allUsers");
            initializeDemoUsers();
            return;
          }
          
          const parsed = safeJSONParse(stored, null);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setUsers(parsed);
          } else {
            console.warn('Invalid users data found, initializing with demo data');
            initializeDemoUsers();
          }
        } else {
          initializeDemoUsers();
        }
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        const stored = await AsyncStorage.getItem("allUsers");
        if (stored && stored.trim()) {
          // Additional pre-validation before parsing
          const trimmed = stored.trim();
          if (trimmed.startsWith('o') || trimmed.includes('object Object') || !trimmed.startsWith('[')) {
            console.warn('Detected corrupted users data pattern, reinitializing');
            await AsyncStorage.removeItem("allUsers");
            await initializeDemoUsersAsync();
            return;
          }
          
          const parsed = safeJSONParse(stored, null);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setUsers(parsed);
          } else {
            console.warn('Invalid users data found, initializing with demo data');
            await initializeDemoUsersAsync();
          }
        } else {
          await initializeDemoUsersAsync();
        }
      }
    } catch (error) {
      console.error("Error loading users:", error);
      // Clear potentially corrupted data and reinitialize
      try {
        if (Platform.OS === 'web') {
          localStorage.removeItem("allUsers");
          initializeDemoUsers();
        } else {
          const AsyncStorage = require('@react-native-async-storage/async-storage').default;
          await AsyncStorage.removeItem("allUsers");
          await initializeDemoUsersAsync();
        }
      } catch (clearError) {
        console.error('Error clearing corrupted users data:', clearError);
      }
    } finally {
      setIsLoading(false);
      setIsInitialized(true);
    }
  }, []);

  const saveUsers = useCallback(async (updatedUsers: Member[]) => {
    if (!Array.isArray(updatedUsers)) {
      console.error("Invalid users data provided");
      return;
    }
    
    try {
      if (Platform.OS === 'web') {
        localStorage.setItem("allUsers", JSON.stringify(updatedUsers));
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        await AsyncStorage.setItem("allUsers", JSON.stringify(updatedUsers));
      }
      setUsers(updatedUsers);
    } catch (error) {
      console.error("Error saving users:", error);
    }
  }, []);

  const addUser = useCallback(async (user: Member) => {
    // Generate KPB ID for new users
    const existingKPBIds = users
      .filter(u => u.id && u.id.startsWith('KPB-'))
      .map(u => parseInt(u.id.replace('KPB-', ''), 10))
      .filter(n => !isNaN(n));
    
    const nextNumber = existingKPBIds.length > 0 
      ? Math.max(...existingKPBIds) + 1 
      : users.length + 1;
    
    const userWithKPBId = {
      ...user,
      id: `KPB-${String(nextNumber).padStart(4, '0')}`
    };
    const updatedUsers = [...users, userWithKPBId];
    await saveUsers(updatedUsers);
    return userWithKPBId;
  }, [users, saveUsers]);

  const updateUser = useCallback(async (userId: string, updates: Partial<Member>) => {
    const updatedUsers = users.map(u => 
      u.id === userId ? { ...u, ...updates } : u
    );
    await saveUsers(updatedUsers);
  }, [users, saveUsers]);

  const deleteUser = useCallback(async (userId: string) => {
    const updatedUsers = users.filter(u => u.id !== userId);
    await saveUsers(updatedUsers);
  }, [users, saveUsers]);

  const checkUsernameExists = useCallback((username: string) => {
    return users.some(u => u.username.toLowerCase() === username.toLowerCase());
  }, [users]);

  const authenticateUser = useCallback((username: string, password: string) => {
    return users.find(u => 
      u.username.toLowerCase() === username.toLowerCase() && 
      u.password === password
    );
  }, [users]);

  useEffect(() => {
    // Only load on client side for web
    if (Platform.OS === 'web' && typeof window === 'undefined') {
      setIsLoading(false);
      return;
    }
    
    // Defer loading to avoid hydration issues
    const timer = setTimeout(() => {
      loadUsers();
    }, 100);
    return () => clearTimeout(timer);
  }, [loadUsers]);

  const contextValue = useMemo(() => ({
    users,
    isLoading,
    isInitialized,
    addUser,
    updateUser,
    deleteUser,
    checkUsernameExists,
    authenticateUser,
    loadUsers,
  }), [users, isLoading, isInitialized, addUser, updateUser, deleteUser, checkUsernameExists, authenticateUser, loadUsers]);

  return contextValue;
});