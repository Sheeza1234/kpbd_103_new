import createContextHook from "@nkzw/create-context-hook";
import { useState, useMemo, useCallback, useEffect } from "react";
import { Platform } from "react-native";

export interface Member {
  id: string;
  memberId?: string;
  username: string;
  password?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  buildingName: string;
  blockNumber: string;
  areaCity: string;
  birthday: string;
  sex?: string;
  maritalStatus?: string;
  joinDate: string;
  role?: string;
  verified?: boolean;
  verifiedValidUntil?: string;
  isAdmin?: boolean;
  isExecom?: boolean;
  execomValidUntil?: string;
  photoUri?: string;
}

export const [MemberProvider, useMemberInternal] = createContextHook(() => {
  const [member, setMember] = useState<Member | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  console.log('Member context initialized with member:', member ? `${member.firstName} ${member.lastName}` : 'null');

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
      console.error('JSON parse error in member context:', error);
      console.error('Problematic text (first 100 chars):', text?.substring(0, 100));
      console.error('Text length:', text?.length);
      console.error('Error message:', (error as Error)?.message);
      return fallback;
    }
  };

  const loadMember = useCallback(async () => {
    try {
      if (Platform.OS === 'web') {
        // For web, check if we're in browser environment
        if (typeof window === 'undefined') {
          setIsLoading(false);
          return;
        }
        
        const stored = localStorage.getItem("member");
        if (stored && stored.trim()) {
          // More aggressive pre-validation before parsing
          const trimmed = stored.trim();
          
          // Immediate corruption detection patterns
          const corruptionIndicators = [
            trimmed.startsWith('o') && !trimmed.startsWith('{'),
            trimmed.includes('object Object'),
            trimmed.includes('[object Object]'),
            trimmed.includes('undefined'),
            trimmed.includes('NaN'),
            trimmed.includes('function'),
            !trimmed.startsWith('{') && !trimmed.startsWith('[') && !trimmed.startsWith('"'),
            trimmed.match(/^[a-zA-Z][^{\["]/)
          ];
          
          if (corruptionIndicators.some(indicator => indicator)) {
            console.warn('Detected corrupted member data pattern, clearing storage immediately');
            console.warn('Corrupted content:', trimmed.substring(0, 100));
            localStorage.removeItem("member");
            setIsLoading(false);
            return;
          }
          
          // Triple-safe parsing with multiple fallbacks
          let parsed = null;
          try {
            parsed = safeJSONParse(stored, null);
          } catch (parseError) {
            console.error('safeJSONParse failed for member:', parseError);
            localStorage.removeItem("member");
            setIsLoading(false);
            return;
          }
          
          if (parsed && typeof parsed === 'object' && parsed.id) {
            setMember(parsed);
          } else {
            console.warn('Invalid member data structure found, clearing storage');
            localStorage.removeItem("member");
          }
        }
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        const stored = await AsyncStorage.getItem("member");
        if (stored && stored.trim()) {
          // More aggressive pre-validation before parsing
          const trimmed = stored.trim();
          
          // Immediate corruption detection patterns
          const corruptionIndicators = [
            trimmed.startsWith('o') && !trimmed.startsWith('{'),
            trimmed.includes('object Object'),
            trimmed.includes('[object Object]'),
            trimmed.includes('undefined'),
            trimmed.includes('NaN'),
            trimmed.includes('function'),
            !trimmed.startsWith('{') && !trimmed.startsWith('[') && !trimmed.startsWith('"'),
            trimmed.match(/^[a-zA-Z][^{\["]/)
          ];
          
          if (corruptionIndicators.some(indicator => indicator)) {
            console.warn('Detected corrupted member data pattern, clearing storage immediately');
            console.warn('Corrupted content:', trimmed.substring(0, 100));
            await AsyncStorage.removeItem("member");
            setIsLoading(false);
            return;
          }
          
          // Triple-safe parsing with multiple fallbacks
          let parsed = null;
          try {
            parsed = safeJSONParse(stored, null);
          } catch (parseError) {
            console.error('safeJSONParse failed for member:', parseError);
            await AsyncStorage.removeItem("member");
            setIsLoading(false);
            return;
          }
          
          if (parsed && typeof parsed === 'object' && parsed.id) {
            setMember(parsed);
          } else {
            console.warn('Invalid member data structure found, clearing storage');
            await AsyncStorage.removeItem("member");
          }
        }
      }
    } catch (error) {
      console.error("Error loading member:", error);
      // Clear potentially corrupted data
      try {
        if (Platform.OS === 'web') {
          localStorage.removeItem("member");
        } else {
          const AsyncStorage = require('@react-native-async-storage/async-storage').default;
          await AsyncStorage.removeItem("member");
        }
      } catch (clearError) {
        console.error('Error clearing corrupted member data:', clearError);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const updateMember = useCallback(async (memberData: Member) => {
    console.log('updateMember called with:', memberData);
    
    if (!memberData.firstName?.trim() || !memberData.lastName?.trim() || !memberData.email?.trim()) {
      console.error("Invalid member data - missing required fields:", {
        firstName: memberData.firstName,
        lastName: memberData.lastName,
        email: memberData.email
      });
      return;
    }
    
    try {
      const jsonString = JSON.stringify(memberData);
      console.log('Saving member data to storage...');
      
      if (Platform.OS === 'web') {
        localStorage.setItem("member", jsonString);
        console.log('Member data saved to localStorage');
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        await AsyncStorage.setItem("member", jsonString);
        console.log('Member data saved to AsyncStorage');
      }
      
      console.log('Setting member state...');
      setMember(memberData);
      console.log('Member data updated successfully in context:', memberData.firstName, memberData.lastName);
    } catch (error) {
      console.error("Error saving member:", error);
      // Don't update state if save failed
      throw error; // Re-throw to let caller handle the error
    }
  }, []);

  const verifyMember = useCallback(async (memberData: Member, verifiedDate?: string) => {
    if (!memberData.firstName?.trim() || !memberData.lastName?.trim() || !memberData.email?.trim()) {
      console.error("Invalid member data");
      return;
    }
    
    const verificationDate = verifiedDate || new Date().toISOString();
    const validUntilDate = new Date(verificationDate);
    validUntilDate.setFullYear(validUntilDate.getFullYear() + 5); // Add 5 years
    
    const updatedMember: Member = {
      ...memberData,
      verified: true,
      verifiedValidUntil: validUntilDate.toISOString(),
    };
    
    try {
      const jsonString = JSON.stringify(updatedMember);
      if (Platform.OS === 'web') {
        localStorage.setItem("member", jsonString);
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        await AsyncStorage.setItem("member", jsonString);
      }
      setMember(updatedMember);
      console.log(`Member verified until: ${validUntilDate.toLocaleDateString()}`);
    } catch (error) {
      console.error("Error saving verified member:", error);
    }
  }, []);

  const clearMember = useCallback(async () => {
    try {
      console.log('Clearing member data...');
      
      if (Platform.OS === 'web') {
        localStorage.removeItem("member");
        console.log('Member data cleared from localStorage');
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        await AsyncStorage.removeItem("member");
        console.log('Member data cleared from AsyncStorage');
      }
      
      setMember(null);
      console.log('Member state set to null');
      
      // Force a small delay to ensure state propagation
      await new Promise(resolve => setTimeout(resolve, 50));
      
    } catch (error) {
      console.error("Error clearing member:", error);
      // Even if there's an error, still clear the state
      setMember(null);
    }
  }, []);

  useEffect(() => {
    // Only load on client side for web
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') {
        setIsLoading(false);
        return;
      }
      // Immediately load on client side, no setTimeout needed
      loadMember();
    } else {
      // On native, load normally
      loadMember();
    }
  }, [loadMember]);

  return useMemo(() => {
    console.log('Member context returning:', {
      member: member ? `${member.firstName} ${member.lastName} (${member.id})` : null,
      isLoading
    });
    
    return {
      member,
      setMember: updateMember,
      isLoading,
      updateMember,
      verifyMember,
      clearMember,
      loadMember,
    };
  }, [member, isLoading, updateMember, verifyMember, clearMember, loadMember]);
});

// Safe wrapper hook that ensures we always return a valid object
export const useMember = () => {
  try {
    const context = useMemberInternal();
    if (!context) {
      console.warn('useMember called outside of MemberProvider, returning default values');
      return {
        member: null,
        setMember: async () => { console.warn('setMember called outside provider'); },
        isLoading: false,
        updateMember: async () => { console.warn('updateMember called outside provider'); },
        verifyMember: async () => { console.warn('verifyMember called outside provider'); },
        clearMember: async () => { console.warn('clearMember called outside provider'); },
        loadMember: async () => { console.warn('loadMember called outside provider'); },
      };
    }
    return context;
  } catch (error) {
    console.error('Error in useMember hook:', error);
    return {
      member: null,
      setMember: async () => { console.error('setMember error fallback'); },
      isLoading: false,
      updateMember: async () => { console.error('updateMember error fallback'); },
      verifyMember: async () => { console.error('verifyMember error fallback'); },
      clearMember: async () => { console.error('clearMember error fallback'); },
      loadMember: async () => { console.error('loadMember error fallback'); },
    };
  }
};