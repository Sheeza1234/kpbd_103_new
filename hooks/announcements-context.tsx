import createContextHook from '@nkzw/create-context-hook';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { Platform } from 'react-native';
import { useUsers } from './users-context';
import { Member } from './member-context';

// Enhanced safe JSON parsing utility with better corruption detection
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
    console.error('JSON parse error in announcements context:', error);
    console.error('Problematic text (first 100 chars):', text?.substring(0, 100));
    console.error('Text length:', text?.length);
    console.error('Error message:', (error as Error)?.message);
    return fallback;
  }
};

// Storage cleanup utility
const cleanupCorruptedStorage = async () => {
  try {
    const keysToCheck = ['announcements', 'readAnnouncements'];
    
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        keysToCheck.forEach(key => {
          try {
            const value = localStorage.getItem(key);
            if (value && (value.startsWith('o') || value.includes('object Object'))) {
              console.warn(`Cleaning up corrupted ${key} from localStorage`);
              localStorage.removeItem(key);
            }
          } catch (e) {
            console.warn(`Error checking ${key} in localStorage:`, e);
            localStorage.removeItem(key);
          }
        });
      }
    } else {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      for (const key of keysToCheck) {
        try {
          const value = await AsyncStorage.getItem(key);
          if (value && (value.startsWith('o') || value.includes('object Object'))) {
            console.warn(`Cleaning up corrupted ${key} from AsyncStorage`);
            await AsyncStorage.removeItem(key);
          }
        } catch (e) {
          console.warn(`Error checking ${key} in AsyncStorage:`, e);
          await AsyncStorage.removeItem(key);
        }
      }
    }
  } catch (error) {
    console.error('Error during storage cleanup:', error);
  }
};

export interface Announcement {
  id: string;
  title: string;
  description: string;
  date: string;
  location?: string;
  time?: string;
  type: 'general' | 'event' | 'urgent' | 'info' | 'birthday';
  isRead: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface BirthdayCelebrant {
  id: string;
  name: string;
  birthday: string;
  age?: number;
  photoUri?: string;
}

const defaultAnnouncements: Announcement[] = [];

export const [AnnouncementsProvider, useAnnouncements] = createContextHook(() => {
  const { users } = useUsers();
  const [announcements, setAnnouncements] = useState<Announcement[]>(defaultAnnouncements);
  const [readIds, setReadIds] = useState<string[]>([]);

  const loadAnnouncements = useCallback(async () => {
    try {
      // First, clean up any obviously corrupted storage
      await cleanupCorruptedStorage();
      
      if (Platform.OS === 'web') {
        if (typeof window === 'undefined') {
          setAnnouncements(defaultAnnouncements);
          return;
        }
        
        const stored = localStorage.getItem('announcements');
        if (stored && stored.trim()) {
          const parsed = safeJSONParse(stored, null);
          if (Array.isArray(parsed) && parsed.length > 0 && parsed.every(item => item && typeof item === 'object' && item.id)) {
            setAnnouncements(parsed);
          } else {
            console.warn('Invalid announcements data structure, using defaults');
            localStorage.removeItem('announcements');
            setAnnouncements(defaultAnnouncements);
          }
        } else {
          setAnnouncements(defaultAnnouncements);
        }
        
        const storedReadIds = localStorage.getItem('readAnnouncements');
        if (storedReadIds && storedReadIds.trim()) {
          const parsedReadIds = safeJSONParse(storedReadIds, []);
          if (Array.isArray(parsedReadIds) && parsedReadIds.every(id => typeof id === 'string')) {
            setReadIds(parsedReadIds);
          } else {
            console.warn('Invalid readAnnouncements data structure, clearing');
            localStorage.removeItem('readAnnouncements');
            setReadIds([]);
          }
        }
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        const stored = await AsyncStorage.getItem('announcements');
        if (stored && stored.trim()) {
          const parsed = safeJSONParse(stored, null);
          if (Array.isArray(parsed) && parsed.length > 0 && parsed.every(item => item && typeof item === 'object' && item.id)) {
            setAnnouncements(parsed);
          } else {
            console.warn('Invalid announcements data structure, using defaults');
            await AsyncStorage.removeItem('announcements');
            setAnnouncements(defaultAnnouncements);
          }
        } else {
          setAnnouncements(defaultAnnouncements);
        }
        
        const storedReadIds = await AsyncStorage.getItem('readAnnouncements');
        if (storedReadIds && storedReadIds.trim()) {
          const parsedReadIds = safeJSONParse(storedReadIds, []);
          if (Array.isArray(parsedReadIds) && parsedReadIds.every(id => typeof id === 'string')) {
            setReadIds(parsedReadIds);
          } else {
            console.warn('Invalid readAnnouncements data structure, clearing');
            await AsyncStorage.removeItem('readAnnouncements');
            setReadIds([]);
          }
        }
      }
    } catch (error) {
      console.error('Error loading announcements:', error);
      // Clear all potentially corrupted data and reset to defaults
      try {
        if (Platform.OS === 'web') {
          localStorage.removeItem('announcements');
          localStorage.removeItem('readAnnouncements');
        } else {
          const AsyncStorage = require('@react-native-async-storage/async-storage').default;
          await AsyncStorage.removeItem('announcements');
          await AsyncStorage.removeItem('readAnnouncements');
        }
      } catch (clearError) {
        console.error('Error clearing corrupted announcements data:', clearError);
      }
      setAnnouncements(defaultAnnouncements);
      setReadIds([]);
    }
  }, []);

  const saveAnnouncements = useCallback(async (newAnnouncements: Announcement[]) => {
    try {
      // Validate data before saving
      if (!Array.isArray(newAnnouncements)) {
        console.error('Invalid announcements data: not an array');
        return;
      }
      
      // Ensure all announcements have required fields
      const validAnnouncements = newAnnouncements.filter(ann => 
        ann && typeof ann === 'object' && ann.id && ann.title && ann.description
      );
      
      if (validAnnouncements.length !== newAnnouncements.length) {
        console.warn('Some announcements were filtered out due to invalid structure');
      }
      
      const jsonString = JSON.stringify(validAnnouncements);
      
      if (Platform.OS === 'web') {
        localStorage.setItem('announcements', jsonString);
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        await AsyncStorage.setItem('announcements', jsonString);
      }
    } catch (error) {
      console.error('Error saving announcements:', error);
    }
  }, []);

  const saveReadIds = useCallback(async (ids: string[]) => {
    try {
      // Validate data before saving
      if (!Array.isArray(ids)) {
        console.error('Invalid read IDs data: not an array');
        return;
      }
      
      // Ensure all IDs are strings
      const validIds = ids.filter(id => typeof id === 'string' && id.trim());
      
      if (validIds.length !== ids.length) {
        console.warn('Some read IDs were filtered out due to invalid format');
      }
      
      const jsonString = JSON.stringify(validIds);
      
      if (Platform.OS === 'web') {
        localStorage.setItem('readAnnouncements', jsonString);
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        await AsyncStorage.setItem('readAnnouncements', jsonString);
      }
    } catch (error) {
      console.error('Error saving read IDs:', error);
    }
  }, []);

  useEffect(() => {
    // Only load on client side for web
    if (Platform.OS === 'web' && typeof window === 'undefined') {
      return;
    }
    
    // Defer loading to avoid hydration issues
    const timer = setTimeout(() => {
      loadAnnouncements();
    }, 100);
    return () => clearTimeout(timer);
  }, [loadAnnouncements]);

  const addAnnouncement = useCallback(async (announcement: Omit<Announcement, 'id' | 'createdAt' | 'isRead'>) => {
    const newAnnouncement: Announcement = {
      ...announcement,
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
      isRead: false,
    };
    
    const updated = [newAnnouncement, ...announcements];
    setAnnouncements(updated);
    await saveAnnouncements(updated);
  }, [announcements, saveAnnouncements]);

  const updateAnnouncement = useCallback(async (id: string, updates: Partial<Announcement>) => {
    const updated = announcements.map(ann => 
      ann.id === id 
        ? { ...ann, ...updates, updatedAt: new Date().toISOString() }
        : ann
    );
    setAnnouncements(updated);
    await saveAnnouncements(updated);
  }, [announcements, saveAnnouncements]);

  const deleteAnnouncement = useCallback(async (id: string) => {
    const updated = announcements.filter(ann => ann.id !== id);
    setAnnouncements(updated);
    await saveAnnouncements(updated);
    
    // Also remove from read IDs
    const updatedReadIds = readIds.filter(readId => readId !== id);
    setReadIds(updatedReadIds);
    await saveReadIds(updatedReadIds);
  }, [announcements, readIds, saveAnnouncements, saveReadIds]);

  const markAsRead = useCallback(async (id: string) => {
    if (!readIds.includes(id)) {
      const updatedReadIds = [...readIds, id];
      setReadIds(updatedReadIds);
      await saveReadIds(updatedReadIds);
    }
  }, [readIds, saveReadIds]);

  const announcementsWithReadStatus = useMemo(() => {
    return announcements.map(ann => ({
      ...ann,
      isRead: readIds.includes(ann.id)
    }));
  }, [announcements, readIds]);

  const unreadCount = useMemo(() => {
    return announcementsWithReadStatus.filter(ann => !ann.isRead).length;
  }, [announcementsWithReadStatus]);

  // Birthday celebrants functionality
  const getCurrentMonthBirthdays = useCallback((): BirthdayCelebrant[] => {
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    
    return users
      .filter(user => {
        if (!user.birthday) return false;
        const birthDate = new Date(user.birthday);
        return birthDate.getMonth() === currentMonth;
      })
      .map(user => {
        const birthDate = new Date(user.birthday);
        const age = currentYear - birthDate.getFullYear();
        return {
          id: user.id,
          name: `${user.firstName} ${user.lastName}`,
          birthday: user.birthday,
          age: age > 0 ? age : undefined,
          photoUri: user.photoUri,
        };
      })
      .sort((a, b) => {
        const dateA = new Date(a.birthday).getDate();
        const dateB = new Date(b.birthday).getDate();
        return dateA - dateB;
      });
  }, [users]);

  const createBirthdayAnnouncement = useCallback(async () => {
    const celebrants = getCurrentMonthBirthdays();
    if (celebrants.length === 0) return;

    const currentMonth = new Date().toLocaleString('default', { month: 'long' });
    const currentYear = new Date().getFullYear();
    
    // Remove existing birthday announcement for current month
    const filteredAnnouncements = announcements.filter(ann => 
      !(ann.type === 'birthday' && ann.title.includes(currentMonth))
    );

    const birthdayList = celebrants
      .map(celebrant => {
        const birthDate = new Date(celebrant.birthday);
        const day = birthDate.getDate();
        const suffix = day === 1 || day === 21 || day === 31 ? 'st' : 
                      day === 2 || day === 22 ? 'nd' : 
                      day === 3 || day === 23 ? 'rd' : 'th';
        return `• ${celebrant.name} - ${day}${suffix}`;
      })
      .join('\n');

    const birthdayAnnouncement: Announcement = {
      id: `birthday-${currentMonth.toLowerCase()}-${currentYear}`,
      title: `🎉 ${currentMonth} Birthday Celebrants`,
      description: `Let's greet our parish family members who are celebrating their birthdays this month!\n\n${birthdayList}\n\nMay God bless you with joy, health, and happiness on your special day! 🎂`,
      date: `${currentMonth} ${currentYear}`,
      type: 'birthday',
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    const updatedAnnouncements = [birthdayAnnouncement, ...filteredAnnouncements];
    setAnnouncements(updatedAnnouncements);
    await saveAnnouncements(updatedAnnouncements);
  }, [announcements, getCurrentMonthBirthdays, saveAnnouncements]);

  // Auto-create birthday announcement when users change or month changes
  useEffect(() => {
    if (users.length > 0) {
      const timer = setTimeout(() => {
        createBirthdayAnnouncement();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [users, createBirthdayAnnouncement]);

  return useMemo(() => ({
    announcements: announcementsWithReadStatus,
    unreadCount,
    addAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    markAsRead,
    loadAnnouncements,
    getCurrentMonthBirthdays,
    createBirthdayAnnouncement,
  }), [announcementsWithReadStatus, unreadCount, addAnnouncement, updateAnnouncement, deleteAnnouncement, markAsRead, loadAnnouncements, getCurrentMonthBirthdays, createBirthdayAnnouncement]);
});