import createContextHook from '@nkzw/create-context-hook';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase, Database } from '@/constants/supabase';
import { useAuth } from './auth-context';


type MemberRow = Database['public']['Tables']['members']['Row'];
type MemberInsert = Database['public']['Tables']['members']['Insert'];
type MemberUpdate = Database['public']['Tables']['members']['Update'];

export interface SupabaseMember extends Omit<MemberRow, 'user_id' | 'member_id' | 'first_name' | 'last_name' | 'building_name' | 'block_number' | 'area_city' | 'join_date' | 'marital_status' | 'verified_valid_until' | 'is_admin' | 'is_execom' | 'execom_valid_until' | 'photo_uri' | 'email_visible' | 'phone_visible' | 'address_visible' | 'birthday_visible' | 'created_at' | 'updated_at'> {
  userId: string;
  memberId: string;
  firstName: string;
  lastName: string;
  buildingName: string;
  blockNumber: string;
  areaCity: string;
  joinDate: string;
  maritalStatus?: string;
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

const convertToSupabaseMember = (row: MemberRow): SupabaseMember => ({
  id: row.id,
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
  isAdmin: row.is_admin,
  isExecom: row.is_execom,
  execomValidUntil: row.execom_valid_until,
  photoUri: row.photo_uri,
  emailVisible: row.email_visible,
  phoneVisible: row.phone_visible,
  addressVisible: row.address_visible,
  birthdayVisible: row.birthday_visible,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const convertToMemberInsert = (member: Partial<SupabaseMember> & { userId: string }): MemberInsert => ({
  user_id: member.userId,
  username: member.username || '',
  first_name: member.firstName || '',
  last_name: member.lastName || '',
  email: member.email || '',
  phone: member.phone || '',
  building_name: member.buildingName || '',
  block_number: member.blockNumber || '',
  area_city: member.areaCity || '',
  birthday: member.birthday || '',
  sex: member.sex,
  marital_status: member.maritalStatus,
  join_date: member.joinDate || new Date().toISOString(),
  role: member.role,
  verified: member.verified,
  verified_valid_until: member.verifiedValidUntil,
  is_admin: member.isAdmin,
  is_execom: member.isExecom,
  execom_valid_until: member.execomValidUntil,
  photo_uri: member.photoUri,
  email_visible: member.emailVisible !== undefined ? member.emailVisible : true,
  phone_visible: member.phoneVisible !== undefined ? member.phoneVisible : true,
  address_visible: member.addressVisible !== undefined ? member.addressVisible : true,
  birthday_visible: member.birthdayVisible !== undefined ? member.birthdayVisible : true,
});

export const [SupabaseMemberProvider, useSupabaseMember] = createContextHook(() => {
  const { user, isAuthenticated } = useAuth();
  const [member, setMember] = useState<SupabaseMember | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);


  const loadMember = useCallback(async () => {
    if (!user) {
      setMember(null);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const { data, error } = await supabase
        .from('members')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          console.log('No member profile found for user:', user.id);
          setMember(null);
        } else {
          console.error('Error loading member:', error);
          setError(error.message);
        }
      } else if (data) {
        console.log('Member loaded:', data.first_name, data.last_name);
        setMember(convertToSupabaseMember(data));
      }
    } catch (err) {
      console.error('Error loading member:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    // Defer member loading slightly to avoid blocking hydration
    const timer = setTimeout(() => {
      if (isAuthenticated && user) {
        loadMember();
      } else {
        setMember(null);
        setIsLoading(false);
      }
    }, 0);
    
    return () => clearTimeout(timer);
  }, [isAuthenticated, user, loadMember]);

  useEffect(() => {
    if (!user || !member) return;

    console.log('Setting up realtime subscription for member:', member.id);

    const channel = supabase
      .channel(`member:${member.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'members',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          console.log('Member realtime update:', payload);
          if (payload.eventType === 'UPDATE' && payload.new) {
            setMember(convertToSupabaseMember(payload.new as MemberRow));
          } else if (payload.eventType === 'DELETE') {
            setMember(null);
          }
        }
      )
      .subscribe();

    return () => {
      console.log('Cleaning up realtime subscription');
      channel.unsubscribe();
    };
  }, [user, member?.id]);

  const createMember = useCallback(async (memberData: Partial<SupabaseMember> & { userId?: string }) => {
    const targetUserId = memberData.userId || user?.id;
    
    console.log('createMember called with userId:', targetUserId);
    console.log('Current auth user:', user?.id);
    console.log('Supabase auth state:', await supabase.auth.getSession());
    
    if (!targetUserId) {
      const error = 'User ID is required to create member profile';
      setError(error);
      console.error(error);
      return { data: null, error };
    }

    try {
      setError(null);
      const insertData = convertToMemberInsert({ ...memberData, userId: targetUserId });
      
      console.log('Insert data prepared:', insertData);

      const { data, error } = await supabase
        .from('members')
        .insert(insertData)
        .select()
        .single();

      if (error) {
        console.error('Supabase error creating member:', error);
        console.error('Error code:', error.code);
        console.error('Error message:', error.message);
        console.error('Error details:', error.details);
        console.error('Error hint:', error.hint);
        setError(error.message);
        return { data: null, error: error.message };
      }

      console.log('Member created successfully:', data.first_name, data.last_name);
      console.log('Member ID assigned:', data.member_id);
      setMember(convertToSupabaseMember(data));
      return { data: convertToSupabaseMember(data), error: null };
    } catch (err) {
      console.error('Exception creating member:', err);
      const errorMessage = err instanceof Error ? err.message : JSON.stringify(err);
      setError(errorMessage);
      return { data: null, error: errorMessage };
    }
  }, [user]);

  const updateMember = useCallback(async (updates: Partial<SupabaseMember>) => {
    if (!member) {
      const error = 'No member profile to update';
      setError(error);
      throw new Error(error);
    }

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

      const { data, error } = await supabase
        .from('members')
        .update(updateData)
        .eq('id', member.id)
        .select()
        .single();

      if (error) {
        console.error('Error updating member:', error);
        setError(error.message);
        throw error;
      }

      console.log('Member updated:', data.first_name, data.last_name);
      setMember(convertToSupabaseMember(data));
      return { data: convertToSupabaseMember(data), error: null };
    } catch (err) {
      console.error('Error updating member:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { data: null, error: errorMessage };
    }
  }, [member]);

  const verifyMember = useCallback(async (verifiedDate?: string) => {
    const verificationDate = verifiedDate || new Date().toISOString();
    const validUntilDate = new Date(verificationDate);
    validUntilDate.setFullYear(validUntilDate.getFullYear() + 5);

    return updateMember({
      verified: true,
      verifiedValidUntil: validUntilDate.toISOString(),
    });
  }, [updateMember]);

  const deleteMember = useCallback(async () => {
    if (!member) {
      const error = 'No member profile to delete';
      setError(error);
      throw new Error(error);
    }

    try {
      setError(null);

      const { error } = await supabase
        .from('members')
        .delete()
        .eq('id', member.id);

      if (error) {
        console.error('Error deleting member:', error);
        setError(error.message);
        throw error;
      }

      console.log('Member deleted');
      setMember(null);
      return { error: null };
    } catch (err) {
      console.error('Error deleting member:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { error: errorMessage };
    }
  }, [member]);

  return useMemo(() => ({
    member,
    isLoading,
    error,
    loadMember,
    createMember,
    updateMember,
    verifyMember,
    deleteMember,
  }), [member, isLoading, error, loadMember, createMember, updateMember, verifyMember, deleteMember]);
});
