import createContextHook from '@nkzw/create-context-hook';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase, Database } from '@/constants/supabase';
import { useAuth } from './auth-context';

type MemberRow = Database['public']['Tables']['members']['Row'];
type MemberUpdate = Database['public']['Tables']['members']['Update'];

export interface SupabaseUser {
  id: string;
  userId: string;
  memberId: string;
  username: string;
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
  emailVisible?: boolean;
  phoneVisible?: boolean;
  addressVisible?: boolean;
  birthdayVisible?: boolean;
  createdAt: string;
  updatedAt: string;
}

const convertToSupabaseUser = (row: MemberRow): SupabaseUser => ({
  id: row.member_id,
  userId: row.user_id,
  memberId: row.member_id,
  username: row.username,
  firstName: row.first_name,
  lastName: row.last_name,
  email: row.email,
  phone: row.phone,
  buildingName: row.building_name,
  blockNumber: row.block_number,
  areaCity: row.area_city,
  birthday: row.birthday,
  sex: row.sex,
  maritalStatus: row.marital_status,
  joinDate: row.join_date,
  role: row.role,
  verified: row.verified,
  verifiedValidUntil: row.verified_valid_until,
  isAdmin: row.is_admin || false,
  isExecom: row.is_execom || false,
  execomValidUntil: row.execom_valid_until,
  photoUri: row.photo_uri,
  emailVisible: row.email_visible,
  phoneVisible: row.phone_visible,
  addressVisible: row.address_visible,
  birthdayVisible: row.birthday_visible,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const [SupabaseUsersProvider, useSupabaseUsers] = createContextHook(() => {
  const { isAuthenticated } = useAuth();
  const [users, setUsers] = useState<SupabaseUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    if (!isAuthenticated) {
      setUsers([]);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      console.log('Loading all members from Supabase...');
      const { data, error } = await supabase
        .from('members')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading users:', error);
        setError(error.message);
        setUsers([]);
      } else if (data) {
        console.log(`Loaded ${data.length} members from Supabase`);
        const convertedUsers = data.map(convertToSupabaseUser);
        setUsers(convertedUsers);
      }
    } catch (err) {
      console.error('Error loading users:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (!isAuthenticated) return;

    console.log('Setting up realtime subscription for all members');

    const channel = supabase
      .channel('all-members')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'members',
        },
        (payload) => {
          console.log('Members realtime update:', payload.eventType);
          
          if (payload.eventType === 'INSERT' && payload.new) {
            const newUser = convertToSupabaseUser(payload.new as MemberRow);
            setUsers(prev => [newUser, ...prev]);
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const updatedUser = convertToSupabaseUser(payload.new as MemberRow);
            setUsers(prev => prev.map(u => u.id === updatedUser.id ? updatedUser : u));
          } else if (payload.eventType === 'DELETE' && payload.old) {
            const deletedId = (payload.old as MemberRow).member_id;
            setUsers(prev => prev.filter(u => u.id !== deletedId));
          }
        }
      )
      .subscribe();

    return () => {
      console.log('Cleaning up realtime subscription for all members');
      channel.unsubscribe();
    };
  }, [isAuthenticated]);

  const updateUser = useCallback(async (memberId: string, updates: Partial<SupabaseUser>) => {
    try {
      setError(null);
      
      const updateData: MemberUpdate = {};
      
      if (updates.username !== undefined) updateData.username = updates.username;
      if (updates.firstName !== undefined) updateData.first_name = updates.firstName;
      if (updates.lastName !== undefined) updateData.last_name = updates.lastName;
      if (updates.email !== undefined) updateData.email = updates.email;
      if (updates.phone !== undefined) updateData.phone = updates.phone;
      if (updates.buildingName !== undefined) updateData.building_name = updates.buildingName;
      if (updates.blockNumber !== undefined) updateData.block_number = updates.blockNumber;
      if (updates.areaCity !== undefined) updateData.area_city = updates.areaCity;
      if (updates.birthday !== undefined) updateData.birthday = updates.birthday;
      if (updates.sex !== undefined) updateData.sex = updates.sex;
      if (updates.maritalStatus !== undefined) updateData.marital_status = updates.maritalStatus;
      if (updates.role !== undefined) updateData.role = updates.role;
      if (updates.verified !== undefined) updateData.verified = updates.verified;
      if (updates.verifiedValidUntil !== undefined) updateData.verified_valid_until = updates.verifiedValidUntil;
      if (updates.isAdmin !== undefined) updateData.is_admin = updates.isAdmin;
      if (updates.isExecom !== undefined) updateData.is_execom = updates.isExecom;
      if (updates.execomValidUntil !== undefined) updateData.execom_valid_until = updates.execomValidUntil;
      if (updates.photoUri !== undefined) updateData.photo_uri = updates.photoUri;
      if (updates.emailVisible !== undefined) updateData.email_visible = updates.emailVisible;
      if (updates.phoneVisible !== undefined) updateData.phone_visible = updates.phoneVisible;
      if (updates.addressVisible !== undefined) updateData.address_visible = updates.addressVisible;
      if (updates.birthdayVisible !== undefined) updateData.birthday_visible = updates.birthdayVisible;

      console.log('Updating member:', memberId, updateData);

      const { data, error } = await supabase
        .from('members')
        .update(updateData)
        .eq('member_id', memberId)
        .select()
        .single();

      if (error) {
        console.error('Error updating user:', error);
        setError(error.message);
        throw error;
      }

      console.log('User updated successfully:', data);
      
      const updatedUser = convertToSupabaseUser(data);
      setUsers(prev => prev.map(u => u.id === memberId ? updatedUser : u));
      
      return { data: updatedUser, error: null };
    } catch (err) {
      console.error('Error updating user:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { data: null, error: errorMessage };
    }
  }, []);

  const deleteUser = useCallback(async (memberId: string) => {
    try {
      setError(null);

      console.log('Deleting member:', memberId);

      const { error } = await supabase
        .from('members')
        .delete()
        .eq('member_id', memberId);

      if (error) {
        console.error('Error deleting user:', error);
        setError(error.message);
        throw error;
      }

      console.log('User deleted successfully');
      return { error: null };
    } catch (err) {
      console.error('Error deleting user:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { error: errorMessage };
    }
  }, []);

  const verifyMember = useCallback(async (user: SupabaseUser, verifiedDate?: string) => {
    const verificationDate = verifiedDate || new Date().toISOString();
    const validUntilDate = new Date(verificationDate);
    validUntilDate.setFullYear(validUntilDate.getFullYear() + 5);

    return updateUser(user.id, {
      verified: true,
      verifiedValidUntil: validUntilDate.toISOString(),
    });
  }, [updateUser]);

  return useMemo(() => ({
    users,
    isLoading,
    error,
    loadUsers,
    updateUser,
    deleteUser,
    verifyMember,
  }), [users, isLoading, error, loadUsers, updateUser, deleteUser, verifyMember]);
});
