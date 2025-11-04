import createContextHook from '@nkzw/create-context-hook';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase, Database } from '@/constants/supabase';
import { useAuth } from './auth-context';
import { useSupabaseUsers } from './supabase-users-context';

type AnnouncementRow = Database['public']['Tables']['announcements']['Row'];
type AnnouncementInsert = Database['public']['Tables']['announcements']['Insert'];
type AnnouncementUpdate = Database['public']['Tables']['announcements']['Update'];
type AnnouncementReadRow = Database['public']['Tables']['announcement_reads']['Row'];

export interface SupabaseAnnouncement extends Omit<AnnouncementRow, 'created_by' | 'created_at' | 'updated_at'> {
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  isRead: boolean;
}

const convertToSupabaseAnnouncement = (row: AnnouncementRow, isRead: boolean): SupabaseAnnouncement => ({
  id: row.id,
  title: row.title,
  description: row.description,
  date: row.date,
  location: row.location,
  time: row.time,
  type: row.type,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  isRead,
});

export const [SupabaseAnnouncementsProvider, useSupabaseAnnouncements] = createContextHook(() => {
  const { user } = useAuth();
  const supabaseUsersContext = useSupabaseUsers();
  const users = useMemo(() => supabaseUsersContext?.users || [], [supabaseUsersContext?.users]);
  const usersLoading = useMemo(() => supabaseUsersContext?.isLoading || false, [supabaseUsersContext?.isLoading]);
  const [announcements, setAnnouncements] = useState<SupabaseAnnouncement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnnouncements = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const { data: announcementsData, error: announcementsError } = await supabase
        .from('announcements')
        .select('*')
        .order('created_at', { ascending: false });

      if (announcementsError) {
        console.error('Error loading announcements:', announcementsError);
        const errorMessage = typeof announcementsError === 'string' 
          ? announcementsError 
          : announcementsError.message || JSON.stringify(announcementsError);
        setError(errorMessage);
        return;
      }

      let readData: AnnouncementReadRow[] = [];
      if (user) {
        const { data, error: readsError } = await supabase
          .from('announcement_reads')
          .select('*')
          .eq('user_id', user.id);

        if (readsError) {
          console.error('Error loading announcement reads:', readsError);
        } else {
          readData = data || [];
        }
      }

      const readIds = new Set(readData.map(r => r.announcement_id));
      const announcementsWithReadStatus = announcementsData.map(announcement => 
        convertToSupabaseAnnouncement(announcement, readIds.has(announcement.id))
      );

      console.log('Announcements loaded:', announcementsWithReadStatus.length);
      setAnnouncements(announcementsWithReadStatus);
    } catch (err) {
      console.error('Error loading announcements:', err);
      const errorMessage = err instanceof Error 
        ? err.message 
        : typeof err === 'string' 
        ? err 
        : 'Failed to load announcements. Please try again.';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  useEffect(() => {
    console.log('Setting up realtime subscription for announcements');

    const announcementsChannel = supabase
      .channel('announcements-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'announcements',
        },
        () => {
          console.log('Announcements table changed, reloading...');
          loadAnnouncements();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'announcement_reads',
        },
        () => {
          console.log('Announcement reads changed, reloading...');
          loadAnnouncements();
        }
      )
      .subscribe();

    return () => {
      console.log('Cleaning up announcements realtime subscription');
      announcementsChannel.unsubscribe();
    };
  }, [loadAnnouncements]);

  const addAnnouncement = useCallback(async (announcementData: Omit<SupabaseAnnouncement, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isRead'>) => {
    if (!user) {
      const error = 'User must be authenticated to create announcements';
      setError(error);
      throw new Error(error);
    }

    try {
      setError(null);
      const insertData: AnnouncementInsert = {
        title: announcementData.title,
        description: announcementData.description,
        date: announcementData.date,
        location: announcementData.location,
        time: announcementData.time,
        type: announcementData.type,
        created_by: user.id,
      };

      const { data, error } = await supabase
        .from('announcements')
        .insert(insertData)
        .select()
        .single();

      if (error) {
        console.error('Error creating announcement:', error);
        setError(error.message);
        throw error;
      }

      console.log('Announcement created:', data.title);
      await loadAnnouncements();
      return { data, error: null };
    } catch (err) {
      console.error('Error creating announcement:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { data: null, error: errorMessage };
    }
  }, [user, loadAnnouncements]);

  const updateAnnouncement = useCallback(async (id: string, updates: Partial<SupabaseAnnouncement>) => {
    try {
      setError(null);
      const updateData: AnnouncementUpdate = {};
      
      if (updates.title !== undefined) updateData.title = updates.title;
      if (updates.description !== undefined) updateData.description = updates.description;
      if (updates.date !== undefined) updateData.date = updates.date;
      if (updates.location !== undefined) updateData.location = updates.location;
      if (updates.time !== undefined) updateData.time = updates.time;
      if (updates.type !== undefined) updateData.type = updates.type;

      const { data, error } = await supabase
        .from('announcements')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        console.error('Error updating announcement:', error);
        setError(error.message);
        throw error;
      }

      console.log('Announcement updated:', data.title);
      await loadAnnouncements();
      return { data, error: null };
    } catch (err) {
      console.error('Error updating announcement:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { data: null, error: errorMessage };
    }
  }, [loadAnnouncements]);

  const deleteAnnouncement = useCallback(async (id: string) => {
    try {
      setError(null);

      const { error } = await supabase
        .from('announcements')
        .delete()
        .eq('id', id);

      if (error) {
        console.error('Error deleting announcement:', error);
        setError(error.message);
        throw error;
      }

      console.log('Announcement deleted');
      await loadAnnouncements();
      return { error: null };
    } catch (err) {
      console.error('Error deleting announcement:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { error: errorMessage };
    }
  }, [loadAnnouncements]);

  const markAsRead = useCallback(async (announcementId: string) => {
    if (!user) return;

    try {
      setError(null);

      const { data: existing } = await supabase
        .from('announcement_reads')
        .select('*')
        .eq('announcement_id', announcementId)
        .eq('user_id', user.id)
        .single();

      if (!existing) {
        const { error } = await supabase
          .from('announcement_reads')
          .insert({
            announcement_id: announcementId,
            user_id: user.id,
          });

        if (error) {
          console.error('Error marking announcement as read:', error);
          setError(error.message);
          throw error;
        }

        console.log('Announcement marked as read');
        await loadAnnouncements();
      }

      return { error: null };
    } catch (err) {
      console.error('Error marking announcement as read:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { error: errorMessage };
    }
  }, [user, loadAnnouncements]);

  const unreadCount = useMemo(() => {
    return announcements.filter(ann => !ann.isRead).length;
  }, [announcements]);

  const createBirthdayAnnouncement = useCallback(async () => {
    console.log('=== Birthday Announcement Debug Start ===');
    console.log('User authenticated:', !!user);
    console.log('Users count:', users.length);
    console.log('Announcements count:', announcements.length);
    console.log('Users context loading state:', supabaseUsersContext?.isLoading);
    
    if (!user) {
      console.log('Birthday announcement: No user authenticated');
      throw new Error('User must be authenticated to create birthday announcements');
    }

    if (supabaseUsersContext?.isLoading) {
      console.log('Birthday announcement: Users still loading');
      throw new Error('Users are still loading. Please wait a moment and try again.');
    }

    if (users.length === 0) {
      console.log('Birthday announcement: No users found in database');
      throw new Error('No members found in the database. Please add members first.');
    }

    try {
      const currentMonth = new Date().getMonth();
      const currentYear = new Date().getFullYear();
      const currentMonthName = new Date().toLocaleString('default', { month: 'long' });

      console.log(`Birthday announcement: Checking for ${currentMonthName} (month ${currentMonth}) birthdays among ${users.length} users`);
      
      users.forEach((u, idx) => {
        if (u.birthday) {
          const birthDate = new Date(u.birthday);
          console.log(`User ${idx}: ${u.firstName} ${u.lastName}, birthday: ${u.birthday}, month: ${birthDate.getMonth()}`);
        } else {
          console.log(`User ${idx}: ${u.firstName} ${u.lastName}, NO BIRTHDAY`);
        }
      });

      const celebrants = users
        .filter(u => {
          if (!u.birthday) {
            console.log(`Filtering out ${u.firstName} ${u.lastName} - no birthday`);
            return false;
          }
          const birthDate = new Date(u.birthday);
          const matches = birthDate.getMonth() === currentMonth;
          console.log(`${u.firstName} ${u.lastName}: birthday month ${birthDate.getMonth()} ${matches ? 'MATCHES' : 'does not match'} current month ${currentMonth}`);
          return matches;
        })
        .map(u => {
          const birthDate = new Date(u.birthday);
          const age = currentYear - birthDate.getFullYear();
          return {
            name: `${u.firstName} ${u.lastName}`,
            day: birthDate.getDate(),
            age: age > 0 ? age : undefined,
          };
        })
        .sort((a, b) => a.day - b.day);

      console.log(`Birthday announcement: Found ${celebrants.length} celebrants for ${currentMonthName}`);
      console.log('Celebrants:', JSON.stringify(celebrants, null, 2));

      if (celebrants.length === 0) {
        console.log('Birthday announcement: No celebrants this month, skipping');
        throw new Error(`No birthdays found for ${currentMonthName}. Please check if members have birthday data.`);
      }

      const existingBirthdayAnnouncement = announcements.find(
        ann => ann.type === 'birthday' && ann.title.includes(currentMonthName)
      );

      const birthdayList = celebrants
        .map(celebrant => {
          const suffix = celebrant.day === 1 || celebrant.day === 21 || celebrant.day === 31 ? 'st' : 
                        celebrant.day === 2 || celebrant.day === 22 ? 'nd' : 
                        celebrant.day === 3 || celebrant.day === 23 ? 'rd' : 'th';
          return `• ${celebrant.name} - ${celebrant.day}${suffix}`;
        })
        .join('\n');

      const announcementData = {
        title: `🎉 ${currentMonthName} Birthday Celebrants`,
        description: `Let's greet our parish family members who are celebrating their birthdays this month!\n\n${birthdayList}\n\nMay God bless you with joy, health, and happiness on your special day! 🎂`,
        date: `${currentMonthName} ${currentYear}`,
        type: 'birthday' as const,
      };

      if (existingBirthdayAnnouncement) {
        console.log('Birthday announcement: Updating existing announcement');
        const result = await updateAnnouncement(existingBirthdayAnnouncement.id, announcementData);
        if (result.error) {
          throw new Error(result.error);
        }
        console.log('Birthday announcement updated successfully');
      } else {
        console.log('Birthday announcement: Creating new announcement');
        const result = await addAnnouncement(announcementData);
        if (result.error) {
          throw new Error(result.error);
        }
        console.log('Birthday announcement created successfully');
      }
    } catch (err) {
      console.error('Error creating birthday announcement:', err);
      throw err;
    }
  }, [user, users, announcements, addAnnouncement, updateAnnouncement, supabaseUsersContext?.isLoading]);

  return useMemo(() => ({
    announcements,
    unreadCount,
    isLoading,
    error,
    loadAnnouncements,
    addAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    markAsRead,
    createBirthdayAnnouncement,
    usersLoading,
    usersCount: users.length,
  }), [announcements, unreadCount, isLoading, error, loadAnnouncements, addAnnouncement, updateAnnouncement, deleteAnnouncement, markAsRead, createBirthdayAnnouncement, usersLoading, users.length]);
});
