import { Platform } from 'react-native';

// Enhanced safe JSON parsing utility with comprehensive corruption detection
export const safeJSONParse = (text: string, fallback: any = null) => {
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
    
    // Enhanced corruption detection patterns
    const corruptionPatterns = [
      /^o(?!bject\s*\{)/i, // Starts with 'o' but not 'object {'
      /^\[?object\s+Object\]?/i, // Contains [object Object]
      /undefined/i,
      /\bNaN\b/,
      /function\s*\(/,
      /^[a-zA-Z][^{\[":]/, // Starts with letter but not valid JSON
      /^\s*[^{\["\d\-tfn]/, // Doesn't start with valid JSON characters
    ];
    
    // Check for corruption patterns
    if (corruptionPatterns.some(pattern => pattern.test(trimmed))) {
      console.warn('Detected corrupted data pattern:', trimmed.substring(0, 50));
      return fallback;
    }
    
    // Validate JSON structure
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[') && !trimmed.startsWith('"') && 
        !trimmed.startsWith('true') && !trimmed.startsWith('false') && 
        !trimmed.startsWith('null') && !/^-?\d/.test(trimmed)) {
      console.warn('Text does not appear to be valid JSON:', trimmed.substring(0, 50));
      return fallback;
    }
    
    // Attempt to parse
    const parsed = JSON.parse(trimmed);
    
    // Additional validation for parsed result
    if (parsed === null || parsed === undefined) {
      return fallback;
    }
    
    return parsed;
  } catch (error) {
    console.error('JSON parse error:', error);
    console.error('Problematic text (first 100 chars):', text?.substring(0, 100));
    console.error('Text length:', text?.length);
    console.error('Error message:', (error as Error)?.message);
    return fallback;
  }
};

// Global storage cleanup utility
export const cleanupCorruptedStorage = async (keysToCheck: string[] = []) => {
  try {
    const defaultKeys = ['announcements', 'readAnnouncements', 'member', 'allUsers'];
    const allKeys = [...defaultKeys, ...keysToCheck];
    
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        allKeys.forEach(key => {
          try {
            const value = localStorage.getItem(key);
            if (value && isCorruptedData(value)) {
              console.warn(`Cleaning up corrupted ${key} from localStorage`);
              localStorage.removeItem(key);
            }
          } catch (e) {
            console.warn(`Error checking ${key} in localStorage:`, e);
            try {
              localStorage.removeItem(key);
            } catch (removeError) {
              console.warn(`Error removing ${key} from localStorage:`, removeError);
            }
          }
        });
      }
    } else {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      for (const key of allKeys) {
        try {
          const value = await AsyncStorage.getItem(key);
          if (value && isCorruptedData(value)) {
            console.warn(`Cleaning up corrupted ${key} from AsyncStorage`);
            await AsyncStorage.removeItem(key);
          }
        } catch (e) {
          console.warn(`Error checking ${key} in AsyncStorage:`, e);
          try {
            await AsyncStorage.removeItem(key);
          } catch (removeError) {
            console.warn(`Error removing ${key} from AsyncStorage:`, removeError);
          }
        }
      }
    }
  } catch (error) {
    console.error('Error during global storage cleanup:', error);
  }
};

// Check if data is corrupted
const isCorruptedData = (value: string): boolean => {
  if (!value || typeof value !== 'string') return true;
  
  const trimmed = value.trim();
  if (!trimmed) return true;
  
  // Common corruption patterns
  const corruptionIndicators = [
    trimmed.startsWith('o') && !trimmed.startsWith('{') && !trimmed.startsWith('"object'),
    trimmed.includes('object Object'),
    trimmed.includes('[object Object]'),
    trimmed.includes('undefined'),
    trimmed.includes('NaN'),
    trimmed.includes('function'),
    !trimmed.startsWith('{') && !trimmed.startsWith('[') && !trimmed.startsWith('"') && 
    !trimmed.startsWith('true') && !trimmed.startsWith('false') && 
    !trimmed.startsWith('null') && !/^-?\d/.test(trimmed),
    trimmed.match(/^[a-zA-Z][^{\["]/)
  ];
  
  return corruptionIndicators.some(indicator => indicator);
};

// Safe storage setter
export const safeStorageSet = async (key: string, value: any) => {
  try {
    if (!key || typeof key !== 'string') {
      console.error('Invalid storage key provided');
      return false;
    }
    
    if (value === undefined) {
      console.warn('Attempting to store undefined value, skipping');
      return false;
    }
    
    const jsonString = JSON.stringify(value);
    
    // Validate the JSON string before storing
    if (isCorruptedData(jsonString)) {
      console.error('Generated JSON string appears corrupted, not storing');
      return false;
    }
    
    if (Platform.OS === 'web') {
      localStorage.setItem(key, jsonString);
    } else {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      await AsyncStorage.setItem(key, jsonString);
    }
    
    return true;
  } catch (error) {
    console.error(`Error storing ${key}:`, error);
    return false;
  }
};

// Safe storage getter
export const safeStorageGet = async (key: string, fallback: any = null) => {
  try {
    if (!key || typeof key !== 'string') {
      console.error('Invalid storage key provided');
      return fallback;
    }
    
    let stored: string | null = null;
    
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') {
        return fallback;
      }
      stored = localStorage.getItem(key);
    } else {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      stored = await AsyncStorage.getItem(key);
    }
    
    if (!stored || !stored.trim()) {
      return fallback;
    }
    
    // Check for corruption before parsing
    if (isCorruptedData(stored)) {
      console.warn(`Corrupted data detected for key ${key}, removing and returning fallback`);
      await safeStorageRemove(key);
      return fallback;
    }
    
    return safeJSONParse(stored, fallback);
  } catch (error) {
    console.error(`Error getting ${key}:`, error);
    // Try to clean up potentially corrupted data
    await safeStorageRemove(key);
    return fallback;
  }
};

// Safe storage remover
export const safeStorageRemove = async (key: string) => {
  try {
    if (!key || typeof key !== 'string') {
      console.error('Invalid storage key provided');
      return false;
    }
    
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(key);
      }
    } else {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      await AsyncStorage.removeItem(key);
    }
    
    return true;
  } catch (error) {
    console.error(`Error removing ${key}:`, error);
    return false;
  }
};

// Emergency corruption removal - specifically targets "o" character errors
export const emergencyCorruptionCleanup = async () => {
  console.log('🚨 EMERGENCY: Removing all potentially corrupted storage data...');
  console.log('Platform:', Platform.OS);
  
  try {
    const allKeys = ['announcements', 'readAnnouncements', 'member', 'allUsers'];
    
    // On Android, also include Supabase auth keys
    if (Platform.OS === 'android') {
      console.log('Android detected - will also clean Supabase auth keys');
    }
    
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        // Force remove all storage keys without validation
        allKeys.forEach(key => {
          try {
            const value = localStorage.getItem(key);
            if (value) {
              console.log(`Removing ${key}: ${value.substring(0, 30)}...`);
            }
            localStorage.removeItem(key);
          } catch (e) {
            console.warn(`Force removing ${key}:`, e);
            try {
              localStorage.removeItem(key);
            } catch (e2) {
              console.error(`Could not remove ${key}:`, e2);
            }
          }
        });
        
        // Clear any other potential corruption
        try {
          const storageLength = localStorage.length;
          const keysToRemove = [];
          for (let i = 0; i < storageLength; i++) {
            const key = localStorage.key(i);
            if (key) {
              const value = localStorage.getItem(key);
              if (value && (value.startsWith('o') || value.includes('object Object'))) {
                keysToRemove.push(key);
              }
            }
          }
          keysToRemove.forEach(key => {
            console.log(`Removing corrupted key: ${key}`);
            localStorage.removeItem(key);
          });
        } catch (scanError) {
          console.warn('Could not scan localStorage for corruption:', scanError);
        }
      }
    } else {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      
      // Force remove all storage keys without validation
      for (const key of allKeys) {
        try {
          const value = await AsyncStorage.getItem(key);
          if (value) {
            console.log(`Removing ${key}: ${value.substring(0, 30)}...`);
          }
          await AsyncStorage.removeItem(key);
        } catch (e) {
          console.warn(`Force removing ${key}:`, e);
          try {
            await AsyncStorage.removeItem(key);
          } catch (e2) {
            console.error(`Could not remove ${key}:`, e2);
          }
        }
      }
      
      // Try to get all keys and remove any that look corrupted
      try {
        const allStorageKeys = await AsyncStorage.getAllKeys();
        console.log(`Found ${allStorageKeys.length} keys in AsyncStorage`);
        
        for (const key of allStorageKeys) {
          try {
            const value = await AsyncStorage.getItem(key);
            
            // Remove corrupted data
            if (value && (value.startsWith('o') || value.includes('object Object'))) {
              console.log(`Removing corrupted key: ${key}`);
              await AsyncStorage.removeItem(key);
              continue;
            }
            
            // On Android, also remove old/invalid Supabase auth tokens
            if (Platform.OS === 'android' && (key.includes('supabase') || key.includes('sb-'))) {
              console.log(`Android: Checking Supabase key: ${key}`);
              if (value) {
                // Try to parse and validate the auth token
                try {
                  const parsed = JSON.parse(value);
                  // If it's an auth token with no session or expired, remove it
                  if (parsed && typeof parsed === 'object') {
                    if (parsed.error || (parsed.expires_at && parsed.expires_at * 1000 < Date.now())) {
                      console.log(`Android: Removing expired/invalid auth key: ${key}`);
                      await AsyncStorage.removeItem(key);
                    }
                  }
                } catch (parseError) {
                  console.log(`Android: Removing unparseable auth key: ${key}`);
                  await AsyncStorage.removeItem(key);
                }
              }
            }
          } catch (e) {
            console.warn(`Error checking key ${key}:`, e);
            // If we can't read it, try to remove it
            try {
              await AsyncStorage.removeItem(key);
            } catch (removeError) {
              console.error(`Could not remove problematic key ${key}:`, removeError);
            }
          }
        }
      } catch (scanError) {
        console.warn('Could not scan AsyncStorage for corruption:', scanError);
      }
    }
    
    console.log('✅ Emergency corruption cleanup completed');
    return true;
  } catch (error) {
    console.error('❌ Emergency corruption cleanup failed:', error);
    return false;
  }
};

// Initialize storage cleanup on app start
export const initializeStorageCleanup = async () => {
  console.log('Initializing storage cleanup...');
  
  // First run emergency cleanup to remove any obvious corruption
  await emergencyCorruptionCleanup();
  
  // Then run the regular cleanup
  await cleanupCorruptedStorage();
  
  console.log('Storage cleanup completed');
};

// Date formatting utility for yyyy-mm-dd format
export const formatDateToYYYYMMDD = (dateInput: string | Date): string => {
  try {
    const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    
    if (isNaN(date.getTime())) {
      console.warn('Invalid date provided to formatDateToYYYYMMDD:', dateInput);
      return '';
    }
    
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    
    return `${year}-${month}-${day}`;
  } catch (error) {
    console.error('Error formatting date:', error);
    return '';
  }
};