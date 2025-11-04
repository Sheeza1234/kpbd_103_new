import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, Users, Shield, Plus, Edit2, Trash2, Check, X, LogOut, Search, Eye, EyeOff, Key, AtSign, Crown, BarChart3, MapPin, UserCheck, UserX, Bell, Clock, User, Heart } from 'lucide-react-native';
import { useSupabaseEvents } from '@/hooks/supabase-events-context';
import { useSupabaseAnnouncements } from '@/hooks/supabase-announcements-context';
import type { SupabaseAnnouncement } from '@/hooks/supabase-announcements-context';
import { useMember, type Member } from '@/hooks/member-context';
import { useUsers } from '@/hooks/users-context';
import { useSupabaseUsers } from '@/hooks/supabase-users-context';
import { useAuth } from '@/hooks/auth-context';
import { useRouter } from 'expo-router';
import { formatDateToYYYYMMDD } from '@/constants/storage-utils';

type TabType = 'statistics' | 'events' | 'notices' | 'members' | 'verification';

interface EventForm {
  id?: string;
  title: string;
  date: string;
  time: string;
  location: string;
  description: string;
  category: 'Event' | 'Mass';
}

interface AnnouncementForm {
  id?: string;
  title: string;
  description: string;
  date: string;
  time?: string;
  location?: string;
  type: 'general' | 'event' | 'urgent' | 'info' | 'birthday';
}

type Announcement = SupabaseAnnouncement;

interface MemberForm {
  id?: string;
  name: string;
  role: string;
  ministry: string;
  email: string;
  phone: string;
}

export default function AdminPanel() {
  const { member, clearMember, verifyMember } = useMember();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabType>('statistics');
  const [showEventModal, setShowEventModal] = useState(false);
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [showMemberDetails, setShowMemberDetails] = useState(false);
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [editingEvent, setEditingEvent] = useState<EventForm | null>(null);
  const [editingAnnouncement, setEditingAnnouncement] = useState<AnnouncementForm | null>(null);
  const [editingMember, setEditingMember] = useState<MemberForm | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [showValidityModal, setShowValidityModal] = useState(false);
  const [validityForm, setValidityForm] = useState({
    userId: '',
    type: 'verified' as 'verified' | 'execom',
    validUntil: '',
  });
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);

  
  const { events, addEvent, updateEvent, deleteEvent } = useSupabaseEvents();
  const { announcements, addAnnouncement, updateAnnouncement, deleteAnnouncement } = useSupabaseAnnouncements();
  const { users: localUsers, addUser: addLocalUser, updateUser: updateLocalUser, deleteUser: deleteLocalUser } = useUsers();
  const { users: supabaseUsers, updateUser: updateSupabaseUser, deleteUser: deleteSupabaseUser, verifyMember: verifySupabaseMember, isLoading: isLoadingSupabaseUsers } = useSupabaseUsers();
  const { resetPassword } = useAuth();
  
  const users = supabaseUsers.length > 0 ? supabaseUsers : localUsers;
  const updateUser = supabaseUsers.length > 0 ? updateSupabaseUser : updateLocalUser;
  const deleteUser = supabaseUsers.length > 0 ? deleteSupabaseUser : deleteLocalUser;
  const addUser = addLocalUser;

  const filteredUsers = useMemo(() => {
    if (!searchQuery) return users;
    const query = searchQuery.toLowerCase();
    return users.filter(user => 
      user.firstName.toLowerCase().includes(query) ||
      user.lastName.toLowerCase().includes(query) ||
      user.username.toLowerCase().includes(query) ||
      user.email.toLowerCase().includes(query) ||
      user.id.toLowerCase().includes(query)
    );
  }, [users, searchQuery]);

  const memberStats = useMemo(() => {
    const total = users.length;
    const verified = users.filter(u => u.verified).length;
    const notVerified = total - verified;
    const execom = users.filter(u => u.isExecom).length;
    const admin = users.filter(u => u.isAdmin).length;
    
    const areaStats = users.reduce((acc, user) => {
      const area = user.areaCity || 'Unknown';
      acc[area] = (acc[area] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const genderStats = users.reduce((acc, user) => {
      const gender = user.sex || 'Not Specified';
      acc[gender] = (acc[gender] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const maritalStats = users.reduce((acc, user) => {
      const status = user.maritalStatus || 'Not Specified';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const male = genderStats['Male'] || 0;
    const female = genderStats['Female'] || 0;
    const genderNotSpecified = genderStats['Not Specified'] || 0;
    
    return {
      total,
      verified,
      notVerified,
      execom,
      admin,
      areaStats,
      genderStats,
      maritalStats,
      male,
      female,
      genderNotSpecified,
    };
  }, [users]);

  const filteredUsersForVerification = useMemo(() => {
    if (!searchQuery) return users;
    const query = searchQuery.toLowerCase();
    return users.filter(user => 
      user.firstName.toLowerCase().includes(query) ||
      user.lastName.toLowerCase().includes(query) ||
      user.username.toLowerCase().includes(query) ||
      (user.role || '').toLowerCase().includes(query) ||
      user.id.toLowerCase().includes(query)
    );
  }, [users, searchQuery]);



  const [eventForm, setEventForm] = useState<EventForm>({
    title: '',
    date: '',
    time: '',
    location: '',
    description: '',
    category: 'Event',
  });

  const [announcementForm, setAnnouncementForm] = useState<AnnouncementForm>({
    title: '',
    description: '',
    date: '',
    time: '',
    location: '',
    type: 'general',
  });

  const [memberForm, setMemberForm] = useState<MemberForm>({
    name: '',
    role: '',
    ministry: '',
    email: '',
    phone: '',
  });

  const isAdmin = member?.isAdmin || member?.role === 'Administrator' || member?.role === 'admin' || member?.role === 'priest';

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.unauthorizedContainer}>
          <Shield size={64} color="#ef4444" />
          <Text style={styles.unauthorizedTitle}>Access Denied</Text>
          <Text style={styles.unauthorizedMessage}>
            You don&apos;t have permission to access the admin panel. Only administrators and clergy members can manage events, members, and verification.
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.replace('/(tabs)')}
          >
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleSaveEvent = async () => {
    if (!eventForm.title || !eventForm.date || !eventForm.time) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    try {
      if (editingEvent?.id) {
        await updateEvent(editingEvent.id, eventForm);
      } else {
        await addEvent({
          ...eventForm,
        });
      }

      setShowEventModal(false);
      setEventForm({
        title: '',
        date: '',
        time: '',
        location: '',
        description: '',
        category: 'Event',
      });
      setEditingEvent(null);
      Alert.alert('Success', 'Event saved successfully!');
    } catch (error) {
      console.error('Error saving event:', error);
      Alert.alert('Error', 'Failed to save event. Please try again.');
    }
  };

  const handleSaveAnnouncement = async () => {
    if (!announcementForm.title || !announcementForm.description || !announcementForm.date) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    try {
      if (editingAnnouncement?.id) {
        await updateAnnouncement(editingAnnouncement.id, announcementForm);
      } else {
        await addAnnouncement(announcementForm);
      }

      setShowAnnouncementModal(false);
      setAnnouncementForm({
        title: '',
        description: '',
        date: '',
        time: '',
        location: '',
        type: 'general',
      });
      setEditingAnnouncement(null);
      Alert.alert('Success', 'Announcement saved successfully!');
    } catch (error) {
      console.error('Error saving announcement:', error);
      Alert.alert('Error', 'Failed to save announcement. Please try again.');
    }
  };

  const handleSaveMember = async () => {
    if (!memberForm.name || !memberForm.role) {
      Alert.alert('Error', 'Please fill in name and role');
      return;
    }

    try {
      if (editingMember?.id) {
        // Update existing member
        const updates: Partial<Member> = {
          firstName: memberForm.name.split(' ')[0] || memberForm.name,
          lastName: memberForm.name.split(' ').slice(1).join(' ') || '',
          role: memberForm.role,
          email: memberForm.email || '',
          phone: memberForm.phone || '',
        };
        await updateUser(editingMember.id, updates);
        Alert.alert('Success', 'Member updated successfully!');
      } else {
        // Create new member
        const nameParts = memberForm.name.trim().split(' ');
        const firstName = nameParts[0] || memberForm.name;
        const lastName = nameParts.slice(1).join(' ') || '';
        
        // Generate username from name
        const baseUsername = (firstName + lastName).toLowerCase().replace(/[^a-z0-9]/g, '');
        let username = baseUsername;
        let counter = 1;
        
        // Ensure username is unique
        while (users.some(u => u.username === username)) {
          username = `${baseUsername}${counter}`;
          counter++;
        }
        
        // Generate a temporary password
        const tempPassword = 'temp' + Math.random().toString(36).substring(2, 8);
        
        const newMember: Member = {
          id: '', // Will be generated by addUser
          username,
          password: tempPassword,
          firstName,
          lastName,
          email: memberForm.email || `${username}@church.com`,
          phone: memberForm.phone || '',
          buildingName: '',
          blockNumber: '',
          areaCity: '',
          birthday: '',
          role: memberForm.role,
          joinDate: new Date().toISOString().split('T')[0],
          verified: false,
          isAdmin: memberForm.role === 'Administrator' || memberForm.role === 'admin' || memberForm.role === 'priest',
          isExecom: false,
        };
        
        const createdMember = await addUser(newMember);
        console.log('New member created:', createdMember);
        
        Alert.alert(
          'Success', 
          `Member created successfully!\n\nUsername: ${username}\nTemporary Password: ${tempPassword}\n\nPlease share these credentials with the new member.`,
          [{ text: 'OK' }]
        );
      }

      setShowMemberModal(false);
      setMemberForm({
        name: '',
        role: '',
        ministry: '',
        email: '',
        phone: '',
      });
      setEditingMember(null);
    } catch (error) {
      console.error('Error saving member:', error);
      Alert.alert('Error', 'Failed to save member. Please try again.');
    }
  };

  const handleEditEvent = (event: any) => {
    setEditingEvent(event);
    setEventForm({
      title: event.title,
      date: event.date,
      time: event.time,
      location: event.location,
      description: event.description,
      category: event.category || 'Event',
    });
    setShowEventModal(true);
  };

  const handleEditAnnouncement = (announcement: Announcement) => {
    setEditingAnnouncement(announcement);
    setAnnouncementForm({
      title: announcement.title,
      description: announcement.description,
      date: announcement.date,
      time: announcement.time || '',
      location: announcement.location || '',
      type: announcement.type,
    });
    setShowAnnouncementModal(true);
  };

  const handleEditMember = (member: any) => {
    setEditingMember(member);
    setMemberForm({
      name: member.name,
      role: member.role,
      ministry: member.ministry || '',
      email: member.email || '',
      phone: member.phone || '',
    });
    setShowMemberModal(true);
  };

  const handleDeleteEvent = (id: string) => {
    Alert.alert(
      'Delete Event',
      'Are you sure you want to delete this event?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive', 
          onPress: async () => {
            try {
              await deleteEvent(id);
              Alert.alert('Success', 'Event deleted successfully!');
            } catch (error) {
              console.error('Error deleting event:', error);
              Alert.alert('Error', 'Failed to delete event. Please try again.');
            }
          }
        },
      ]
    );
  };

  const handleDeleteAnnouncement = (id: string) => {
    Alert.alert(
      'Delete Announcement',
      'Are you sure you want to delete this announcement?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive', 
          onPress: async () => {
            try {
              await deleteAnnouncement(id);
              Alert.alert('Success', 'Announcement deleted successfully!');
            } catch (error) {
              console.error('Error deleting announcement:', error);
              Alert.alert('Error', 'Failed to delete announcement. Please try again.');
            }
          }
        },
      ]
    );
  };

  const handleDeleteMember = (id: string) => {
    Alert.alert(
      'Delete Member',
      'Are you sure you want to permanently delete this member? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteUser(id) },
      ]
    );
  };

  const renderEventsTab = () => (
    <View style={styles.tabContent}>
      <TouchableOpacity
        style={styles.addButton}
        onPress={() => {
          setEditingEvent(null);
          setEventForm({
            title: '',
            date: '',
            time: '',
            location: '',
            description: '',
            category: 'Event',
          });
          setShowEventModal(true);
        }}
      >
        <Plus size={20} color="#fff" />
        <Text style={styles.addButtonText}>Add New Event</Text>
      </TouchableOpacity>

      <ScrollView style={styles.list}>
        {events.map((event) => (
          <View key={event.id} style={styles.listItem}>
            <View style={styles.listItemContent}>
              <Text style={styles.listItemTitle}>{event.title}</Text>
              <Text style={styles.listItemSubtitle}>
                {event.date} at {event.time}
              </Text>
              <Text style={styles.listItemDetail}>{event.location}</Text>
              <View style={styles.eventMeta}>
                <View style={[styles.categoryBadge, event.category === 'Mass' ? styles.massBadge : styles.eventBadge]}>
                  <Text style={[styles.categoryText, event.category === 'Mass' ? styles.massText : styles.eventText]}>
                    {event.category || 'Event'}
                  </Text>
                </View>
                <Text style={styles.attendeeCount}>
                  {event.attendees.length} attending
                </Text>
              </View>
            </View>
            <View style={styles.listItemActions}>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => handleEditEvent(event)}
              >
                <Edit2 size={18} color="#007AFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => handleDeleteEvent(event.id)}
              >
                <Trash2 size={18} color="#FF3B30" />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );

  const renderNoticesTab = () => (
    <View style={styles.tabContent}>
      <TouchableOpacity
        style={styles.addButton}
        onPress={() => {
          setEditingAnnouncement(null);
          setAnnouncementForm({
            title: '',
            description: '',
            date: '',
            time: '',
            location: '',
            type: 'general',
          });
          setShowAnnouncementModal(true);
        }}
      >
        <Plus size={20} color="#fff" />
        <Text style={styles.addButtonText}>Add New Notice</Text>
      </TouchableOpacity>

      <ScrollView style={styles.list}>
        {announcements.map((announcement) => (
          <View key={announcement.id} style={styles.listItem}>
            <View style={styles.listItemContent}>
              <Text style={styles.listItemTitle}>{announcement.title}</Text>
              <Text style={styles.listItemSubtitle}>
                {announcement.date}{announcement.time && ` at ${announcement.time}`}
              </Text>
              {announcement.location && (
                <Text style={styles.listItemDetail}>{announcement.location}</Text>
              )}
              <View style={styles.eventMeta}>
                <View style={[styles.categoryBadge, { backgroundColor: getAnnouncementTypeColor(announcement.type) }]}>
                  <Text style={styles.categoryText}>
                    {announcement.type.charAt(0).toUpperCase() + announcement.type.slice(1)}
                  </Text>
                </View>
                <Text style={[styles.attendeeCount, { color: announcement.isRead ? '#10b981' : '#f59e0b' }]}>
                  {announcement.isRead ? 'Read' : 'Unread'}
                </Text>
              </View>
            </View>
            <View style={styles.listItemActions}>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => handleEditAnnouncement(announcement)}
              >
                <Edit2 size={18} color="#007AFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => handleDeleteAnnouncement(announcement.id)}
              >
                <Trash2 size={18} color="#FF3B30" />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );

  const getAnnouncementTypeColor = (type: Announcement['type']) => {
    switch (type) {
      case 'urgent':
        return '#dc2626';
      case 'event':
        return '#2563eb';
      case 'info':
        return '#16a34a';
      default:
        return '#64748b';
    }
  };

  const handleViewMemberDetails = (user: any) => {
    // Always get the latest user data from the users array
    const latestUser = users.find(u => u.id === user.id) || user;
    console.log('Viewing member details:', latestUser);
    setSelectedMember(latestUser);
    setShowMemberDetails(true);
  };

  const handleToggleExecom = async (userId: string, currentStatus: boolean) => {
    console.log('Toggle execom called:', { userId, currentStatus });
    
    // Get the actual current user state from the users array
    const actualUser = users.find(u => u.id === userId);
    if (!actualUser) {
      console.error('User not found:', userId);
      Alert.alert('Error', 'User not found. Please refresh and try again.');
      return;
    }
    
    const actualCurrentStatus = actualUser.isExecom || false;
    console.log('Actual current execom status:', actualCurrentStatus);
    
    const newStatus = !actualCurrentStatus;
    const actionText = newStatus ? 'enable' : 'remove';
    const actionTitle = newStatus ? 'Enable Execom' : 'Remove Execom';
    
    Alert.alert(
      actionTitle,
      `Are you sure you want to ${actionText} execom membership for ${actualUser.firstName} ${actualUser.lastName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: newStatus ? 'Enable' : 'Remove', 
          style: newStatus ? 'default' : 'destructive', 
          onPress: async () => {
            console.log(`${newStatus ? 'Enabling' : 'Removing'} execom for user:`, userId);
            try {
              const updates: Partial<Member> = { isExecom: newStatus };
              if (!newStatus) {
                updates.execomValidUntil = undefined;
              } else if (!actualUser.execomValidUntil) {
                // Set default validity to 1 year from now if enabling execom and no validity set
                const oneYearFromNow = new Date();
                oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);
                updates.execomValidUntil = oneYearFromNow.toISOString().split('T')[0];
              }
              
              await updateUser(userId, updates);
              console.log(`Execom ${newStatus ? 'enabled' : 'removed'} successfully`);
              
              // Update the selected member immediately to reflect the change
              if (selectedMember?.id === userId) {
                const updatedMember = { ...selectedMember, ...updates };
                setSelectedMember(updatedMember);
              }
              
              Alert.alert('Success', `Execom membership ${newStatus ? 'enabled' : 'removed'} successfully.`);
            } catch (error) {
              console.error(`Error ${newStatus ? 'enabling' : 'removing'} execom:`, error);
              Alert.alert('Error', `Failed to ${actionText} execom membership. Please try again.`);
            }
          }
        },
      ]
    );
  };



  const handleToggleVerification = async (userId: string, currentStatus: boolean) => {
    console.log('Toggle verification called:', { userId, currentStatus });
    
    // Get the actual current user state from the users array
    const actualUser = users.find(u => u.id === userId);
    if (!actualUser) {
      console.error('User not found:', userId);
      Alert.alert('Error', 'User not found. Please refresh and try again.');
      return;
    }
    
    const actualCurrentStatus = actualUser.verified || false;
    const newStatus = !actualCurrentStatus;
    const actionText = newStatus ? 'verify' : 'unverify';
    const actionTitle = newStatus ? 'Verify Member' : 'Remove Verification';
    
    Alert.alert(
      actionTitle,
      `Are you sure you want to ${actionText} ${actualUser.firstName} ${actualUser.lastName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: newStatus ? 'Verify' : 'Remove', 
          style: newStatus ? 'default' : 'destructive', 
          onPress: async () => {
            try {
              if (newStatus) {
                // Calculate 5-year validity
                const validUntilDate = new Date();
                validUntilDate.setFullYear(validUntilDate.getFullYear() + 5);
                
                // Use updateUser which works with both Supabase and local storage
                const updates: Partial<Member> = { 
                  verified: true,
                  verifiedValidUntil: validUntilDate.toISOString()
                };
                await updateUser(userId, updates);
                
                // Update the selected member immediately to reflect the change
                if (selectedMember?.id === userId) {
                  const updatedMember = { 
                    ...selectedMember, 
                    ...updates
                  };
                  setSelectedMember(updatedMember);
                }
              } else {
                // Unverify the member
                const updates: Partial<Member> = { 
                  verified: false,
                  verifiedValidUntil: undefined 
                };
                await updateUser(userId, updates);
                
                // Update the selected member immediately to reflect the change
                if (selectedMember?.id === userId) {
                  const updatedMember = { ...selectedMember, ...updates };
                  setSelectedMember(updatedMember);
                }
              }
              
              Alert.alert('Success', `Member ${newStatus ? 'verified' : 'unverified'} successfully.`);
            } catch (error) {
              console.error(`Error ${newStatus ? 'verifying' : 'unverifying'} member:`, error);
              Alert.alert('Error', `Failed to ${actionText} member. Please try again.`);
            }
          }
        },
      ]
    );
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    const isAdminRole = newRole === 'Administrator' || newRole === 'admin' || newRole === 'priest';
    await updateUser(userId, { 
      role: newRole,
      isAdmin: isAdminRole
    });
    if (selectedMember?.id === userId) {
      setSelectedMember({ ...selectedMember, role: newRole, isAdmin: isAdminRole });
    }
  };

  const renderMembersTab = () => (
    <View style={styles.tabContent}>
      <View style={styles.searchContainer}>
        <View style={styles.searchIcon}>
          <Search size={20} color="#64748b" />
        </View>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, username, email, or ID..."
          placeholderTextColor="#94a3b8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <TouchableOpacity
        style={styles.addButton}
        onPress={() => {
          setEditingMember(null);
          setMemberForm({
            name: '',
            role: '',
            ministry: '',
            email: '',
            phone: '',
          });
          setShowMemberModal(true);
        }}
      >
        <Plus size={20} color="#fff" />
        <Text style={styles.addButtonText}>Add New Member</Text>
      </TouchableOpacity>

      <ScrollView style={styles.list}>
        {filteredUsers.map((user) => (
          <TouchableOpacity
            key={user.id}
            style={styles.listItem}
            onPress={() => handleViewMemberDetails(user)}
          >
            <View style={styles.listItemContent}>
              <View style={styles.memberHeader}>
                <Text style={styles.listItemTitle}>
                  {user.firstName} {user.lastName}
                </Text>
                <View style={styles.memberBadges}>
                  {user.isExecom && (
                    <View style={styles.execomBadge}>
                      <Crown size={12} color="#f59e0b" />
                    </View>
                  )}
                  {user.verified && (
                    <View style={styles.verifiedBadge}>
                      <Check size={12} color="#fff" />
                    </View>
                  )}
                  {user.isAdmin && (
                    <View style={styles.adminBadge}>
                      <Shield size={12} color="#fff" />
                    </View>
                  )}
                </View>
              </View>
              <Text style={styles.listItemSubtitle}>@{user.username}</Text>
              <Text style={styles.listItemDetail}>{user.role}</Text>
              <Text style={styles.listItemId}>ID: {user.id}</Text>
            </View>
            <View style={styles.listItemActions}>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => handleDeleteMember(user.id)}
              >
                <Trash2 size={18} color="#FF3B30" />
              </TouchableOpacity>
              <Eye size={20} color="#007AFF" />
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const renderStatisticsTab = () => (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Member Statistics</Text>
      
      <ScrollView style={styles.list}>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Users size={24} color="#007AFF" />
            </View>
            <Text style={styles.statNumber}>{memberStats.total}</Text>
            <Text style={styles.statLabel}>Total Members</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <UserCheck size={24} color="#10b981" />
            </View>
            <Text style={styles.statNumber}>{memberStats.verified}</Text>
            <Text style={styles.statLabel}>Verified</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <UserX size={24} color="#ef4444" />
            </View>
            <Text style={styles.statNumber}>{memberStats.notVerified}</Text>
            <Text style={styles.statLabel}>Not Verified</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Crown size={24} color="#f59e0b" />
            </View>
            <Text style={styles.statNumber}>{memberStats.execom}</Text>
            <Text style={styles.statLabel}>Execom Users</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Shield size={24} color="#8b5cf6" />
            </View>
            <Text style={styles.statNumber}>{memberStats.admin}</Text>
            <Text style={styles.statLabel}>Administrators</Text>
          </View>
        </View>
        
        <View style={styles.demographicsSection}>
          <Text style={styles.demographicsSectionTitle}>Demographics Overview</Text>
          
          <View style={styles.demographicsGrid}>
            <View style={styles.demographicCard}>
              <View style={styles.demographicCardHeader}>
                <View style={styles.demographicIconContainer}>
                  <User size={20} color="#3b82f6" />
                </View>
                <Text style={styles.demographicCardTitle}>Gender Distribution</Text>
              </View>
              
              <View style={styles.genderStatsContainer}>
                <View style={styles.genderStatRow}>
                  <View style={styles.genderStatLeft}>
                    <View style={[styles.genderDot, { backgroundColor: '#3b82f6' }]} />
                    <Text style={styles.genderStatLabel}>Male</Text>
                  </View>
                  <View style={styles.genderStatRight}>
                    <Text style={styles.genderStatCount}>{memberStats.male}</Text>
                    <Text style={styles.genderStatPercentage}>
                      {memberStats.total > 0 ? ((memberStats.male / memberStats.total) * 100).toFixed(1) : '0.0'}%
                    </Text>
                  </View>
                </View>
                
                <View style={styles.genderProgressBar}>
                  <View style={[styles.genderProgressFill, { 
                    width: `${memberStats.total > 0 ? (memberStats.male / memberStats.total) * 100 : 0}%`,
                    backgroundColor: '#3b82f6'
                  }]} />
                </View>
                
                <View style={styles.genderStatRow}>
                  <View style={styles.genderStatLeft}>
                    <View style={[styles.genderDot, { backgroundColor: '#ec4899' }]} />
                    <Text style={styles.genderStatLabel}>Female</Text>
                  </View>
                  <View style={styles.genderStatRight}>
                    <Text style={styles.genderStatCount}>{memberStats.female}</Text>
                    <Text style={styles.genderStatPercentage}>
                      {memberStats.total > 0 ? ((memberStats.female / memberStats.total) * 100).toFixed(1) : '0.0'}%
                    </Text>
                  </View>
                </View>
                
                <View style={styles.genderProgressBar}>
                  <View style={[styles.genderProgressFill, { 
                    width: `${memberStats.total > 0 ? (memberStats.female / memberStats.total) * 100 : 0}%`,
                    backgroundColor: '#ec4899'
                  }]} />
                </View>
                
                {memberStats.genderNotSpecified > 0 && (
                  <>
                    <View style={styles.genderStatRow}>
                      <View style={styles.genderStatLeft}>
                        <View style={[styles.genderDot, { backgroundColor: '#94a3b8' }]} />
                        <Text style={styles.genderStatLabel}>Not Specified</Text>
                      </View>
                      <View style={styles.genderStatRight}>
                        <Text style={styles.genderStatCount}>{memberStats.genderNotSpecified}</Text>
                        <Text style={styles.genderStatPercentage}>
                          {memberStats.total > 0 ? ((memberStats.genderNotSpecified / memberStats.total) * 100).toFixed(1) : '0.0'}%
                        </Text>
                      </View>
                    </View>
                    
                    <View style={styles.genderProgressBar}>
                      <View style={[styles.genderProgressFill, { 
                        width: `${memberStats.total > 0 ? (memberStats.genderNotSpecified / memberStats.total) * 100 : 0}%`,
                        backgroundColor: '#94a3b8'
                      }]} />
                    </View>
                  </>
                )}
              </View>
              
              <View style={styles.genderSummary}>
                <View style={styles.genderSummaryItem}>
                  <Text style={styles.genderSummaryLabel}>Male Ratio</Text>
                  <Text style={[styles.genderSummaryValue, { color: '#3b82f6' }]}>
                    {memberStats.male + memberStats.female > 0 
                      ? (memberStats.male / (memberStats.male + memberStats.female)).toFixed(2)
                      : '0.00'}
                  </Text>
                </View>
                <View style={styles.genderSummaryDivider} />
                <View style={styles.genderSummaryItem}>
                  <Text style={styles.genderSummaryLabel}>Female Ratio</Text>
                  <Text style={[styles.genderSummaryValue, { color: '#ec4899' }]}>
                    {memberStats.male + memberStats.female > 0 
                      ? (memberStats.female / (memberStats.male + memberStats.female)).toFixed(2)
                      : '0.00'}
                  </Text>
                </View>
              </View>
            </View>
            
            <View style={styles.demographicCard}>
              <View style={styles.demographicCardHeader}>
                <View style={styles.demographicIconContainer}>
                  <Heart size={20} color="#f59e0b" />
                </View>
                <Text style={styles.demographicCardTitle}>Marital Status</Text>
              </View>
              
              <View style={styles.maritalStatsContainer}>
                {Object.entries(memberStats.maritalStats)
                  .sort(([, a], [, b]) => b - a)
                  .map(([status, count]) => {
                    const colors: Record<string, string> = {
                      'Single': '#10b981',
                      'Married': '#f59e0b',
                      'Widowed': '#6366f1',
                      'Divorced': '#ef4444',
                      'Not Specified': '#94a3b8',
                    };
                    const color = colors[status] || '#64748b';
                    
                    return (
                      <View key={status}>
                        <View style={styles.maritalStatRow}>
                          <View style={styles.maritalStatLeft}>
                            <View style={[styles.maritalDot, { backgroundColor: color }]} />
                            <Text style={styles.maritalStatLabel}>{status}</Text>
                          </View>
                          <View style={styles.maritalStatRight}>
                            <Text style={styles.maritalStatCount}>{count}</Text>
                            <Text style={styles.maritalStatPercentage}>
                              {memberStats.total > 0 ? ((count / memberStats.total) * 100).toFixed(1) : '0.0'}%
                            </Text>
                          </View>
                        </View>
                        
                        <View style={styles.maritalProgressBar}>
                          <View style={[styles.maritalProgressFill, { 
                            width: `${memberStats.total > 0 ? (count / memberStats.total) * 100 : 0}%`,
                            backgroundColor: color
                          }]} />
                        </View>
                      </View>
                    );
                  })}
              </View>
            </View>
          </View>
        </View>
        
        <View style={styles.areaStatsSection}>
          <Text style={styles.areaStatsTitle}>Population by Area</Text>
          {Object.entries(memberStats.areaStats)
            .sort(([, a], [, b]) => b - a)
            .map(([area, count]) => (
            <View key={area} style={styles.areaStatItem}>
              <View style={styles.areaStatLeft}>
                <MapPin size={16} color="#64748b" />
                <Text style={styles.areaStatName}>{area}</Text>
              </View>
              <View style={styles.areaStatRight}>
                <Text style={styles.areaStatCount}>{count}</Text>
                <Text style={styles.areaStatPercentage}>
                  {((count / memberStats.total) * 100).toFixed(1)}%
                </Text>
              </View>
            </View>
          ))}
        </View>
        
        <View style={styles.quickActionsSection}>
          <Text style={styles.quickActionsTitle}>Quick Actions</Text>
          
          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => setActiveTab('members')}
          >
            <Users size={20} color="#007AFF" />
            <Text style={styles.quickActionText}>Manage Members</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => setActiveTab('verification')}
          >
            <Shield size={20} color="#10b981" />
            <Text style={styles.quickActionText}>Manage Verification</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => setActiveTab('events')}
          >
            <Calendar size={20} color="#f59e0b" />
            <Text style={styles.quickActionText}>Manage Events</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => setActiveTab('notices')}
          >
            <Bell size={20} color="#8b5cf6" />
            <Text style={styles.quickActionText}>Manage Notices</Text>
          </TouchableOpacity>
          

        </View>
      </ScrollView>
    </View>
  );



  const renderVerificationTab = () => (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Manage Verification Badges</Text>
      
      <View style={styles.searchContainer}>
        <View style={styles.searchIcon}>
          <Search size={20} color="#64748b" />
        </View>
        <TextInput
          style={styles.searchInput}
          placeholder="Search members for verification..."
          placeholderTextColor="#94a3b8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>
      
      <ScrollView style={styles.list}>
        {filteredUsersForVerification.map((user: any) => (
          <View key={user.id} style={styles.verificationItem}>
            <View style={styles.verificationContent}>
              <Text style={styles.listItemTitle}>{user.firstName} {user.lastName}</Text>
              <Text style={styles.listItemSubtitle}>{user.role}</Text>
              <Text style={styles.listItemId}>ID: {user.id}</Text>
            </View>
            <View style={styles.verificationToggle}>
              <Text style={styles.verificationLabel}>
                {user.verified ? 'Verified' : 'Not Verified'}
              </Text>
              <Switch
                value={user.verified || false}
                onValueChange={() => {
                  console.log('Verification toggle in verification tab for user:', user.id);
                  handleToggleVerification(user.id, user.verified || false);
                }}
                trackColor={{ false: '#767577', true: '#007AFF' }}
                thumbColor={user.verified ? '#fff' : '#f4f3f4'}
              />
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );



  const handleSetValidity = (userId: string, type: 'verified' | 'execom') => {
    console.log('Setting validity for user:', userId, 'type:', type);
    const user = users.find(u => u.id === userId);
    if (!user) {
      console.error('User not found for validity setting:', userId);
      Alert.alert('Error', 'User not found. Please refresh and try again.');
      return;
    }
    
    const currentDate = type === 'verified' ? user.verifiedValidUntil : user.execomValidUntil;
    const today = new Date().toISOString().split('T')[0];
    
    console.log('Current validity date:', currentDate);
    console.log('Opening validity modal for user:', user.firstName, user.lastName);
    
    setValidityForm({
      userId,
      type,
      validUntil: currentDate || today,
    });
    setSelectedPreset(null);
    setShowValidityModal(true);
    
    // Force a small delay to ensure state is updated
    setTimeout(() => {
      console.log('Validity modal should be visible now. Modal state:', showValidityModal);
    }, 100);
  };

  const getValidityPresets = () => {
    const today = new Date();
    const presets = [
      {
        label: '1 Month',
        value: new Date(today.getFullYear(), today.getMonth() + 1, today.getDate()).toISOString().split('T')[0],
        description: '1 month from today',
        icon: '📅',
        color: '#f59e0b'
      },
      {
        label: '3 Months',
        value: new Date(today.getFullYear(), today.getMonth() + 3, today.getDate()).toISOString().split('T')[0],
        description: '3 months from today',
        icon: '🗓️',
        color: '#10b981'
      },
      {
        label: '6 Months',
        value: new Date(today.getFullYear(), today.getMonth() + 6, today.getDate()).toISOString().split('T')[0],
        description: '6 months from today',
        icon: '📆',
        color: '#3b82f6'
      },
      {
        label: '1 Year',
        value: new Date(today.getFullYear() + 1, today.getMonth(), today.getDate()).toISOString().split('T')[0],
        description: '1 year from today',
        icon: '🎯',
        color: '#8b5cf6'
      },
      {
        label: '2 Years',
        value: new Date(today.getFullYear() + 2, today.getMonth(), today.getDate()).toISOString().split('T')[0],
        description: '2 years from today',
        icon: '⭐',
        color: '#ef4444'
      },
      {
        label: '5 Years',
        value: new Date(today.getFullYear() + 5, today.getMonth(), today.getDate()).toISOString().split('T')[0],
        description: '5 years from today',
        icon: '💎',
        color: '#06b6d4'
      },
    ];
    return presets;
  };

  const handlePresetSelect = (preset: { label: string; value: string; description: string; icon: string; color: string }) => {
    if (!preset?.value?.trim()) {
      console.warn('Invalid preset selected:', preset);
      return;
    }
    console.log('Preset selected:', preset.label, 'Date:', preset.value);
    setValidityForm({ ...validityForm, validUntil: preset.value });
    setSelectedPreset(preset.label);
  };

  const handleCustomDateChange = (date: string) => {
    console.log('Custom date changed:', date);
    setValidityForm({ ...validityForm, validUntil: date });
    setSelectedPreset(null);
  };

  const getValidityStatus = (dateString: string) => {
    if (!dateString) return { status: 'none', daysLeft: 0, color: '#94a3b8' };
    
    const date = new Date(dateString);
    const now = new Date();
    const daysLeft = Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysLeft < 0) {
      return { status: 'expired', daysLeft: Math.abs(daysLeft), color: '#ef4444' };
    } else if (daysLeft <= 30) {
      return { status: 'expiring', daysLeft, color: '#f59e0b' };
    } else {
      return { status: 'valid', daysLeft, color: '#10b981' };
    }
  };

  const handleSaveValidity = async () => {
    console.log('Save validity called with form:', validityForm);
    
    if (!validityForm.validUntil) {
      Alert.alert('Error', 'Please select a validity date');
      return;
    }

    // Validate the date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(validityForm.validUntil)) {
      Alert.alert('Error', 'Please enter a valid date in YYYY-MM-DD format');
      return;
    }

    // Validate that the date is not in the past
    const selectedDate = new Date(validityForm.validUntil);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    if (selectedDate < today) {
      Alert.alert('Warning', 'The selected date is in the past. Are you sure you want to continue?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Continue', onPress: () => saveValidityData() }
      ]);
      return;
    }

    await saveValidityData();
  };

  const saveValidityData = async () => {
    try {
      console.log('Saving validity data:', validityForm);
      
      if (!validityForm.userId || !validityForm.validUntil) {
        console.error('Missing required data:', { userId: validityForm.userId, validUntil: validityForm.validUntil });
        Alert.alert('Error', 'Missing required data. Please try again.');
        return;
      }
      
      const updates: Partial<Member> = {};
      if (validityForm.type === 'verified') {
        updates.verifiedValidUntil = validityForm.validUntil;
        // Ensure the user is verified when setting validity
        updates.verified = true;
      } else {
        updates.execomValidUntil = validityForm.validUntil;
        // Ensure the user is execom when setting validity
        updates.isExecom = true;
      }

      console.log('Updating user validity:', { userId: validityForm.userId, updates });
      
      // Call updateUser and wait for it to complete
      await updateUser(validityForm.userId, updates);
      console.log('User update completed successfully');
      
      // Give a small delay to ensure the update is processed
      await new Promise(resolve => setTimeout(resolve, 200));
      
      // Update the selected member immediately to reflect the change
      if (selectedMember?.id === validityForm.userId) {
        const updatedMember = { ...selectedMember, ...updates };
        setSelectedMember(updatedMember);
        console.log('Updated selected member:', updatedMember);
      }
      
      const validityType = validityForm.type === 'verified' ? 'ID verification' : 'Execom membership';
      const formattedDate = new Date(validityForm.validUntil).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      
      // Reset form and close modal
      setShowValidityModal(false);
      setValidityForm({ userId: '', type: 'verified', validUntil: '' });
      setSelectedPreset(null);
      
      Alert.alert('Success', `${validityType} validity updated successfully until ${formattedDate}.`);
    } catch (error) {
      console.error('Error updating validity:', error);
      Alert.alert('Error', 'Failed to update validity. Please try again.');
    }
  };

  const formatValidityDate = (dateString?: string) => {
    if (!dateString) return 'Not set';
    const date = new Date(dateString);
    const now = new Date();
    const isExpired = date < now;
    const formatted = date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
    return isExpired ? `${formatted} (Expired)` : formatted;
  };

  const getValidityColor = (dateString?: string) => {
    if (!dateString) return '#94a3b8';
    const date = new Date(dateString);
    const now = new Date();
    const daysUntilExpiry = Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysUntilExpiry < 0) return '#ef4444'; // Expired - red
    if (daysUntilExpiry <= 30) return '#f59e0b'; // Expiring soon - amber
    return '#10b981'; // Valid - green
  };



  const handleSignOut = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Sign Out', 
          style: 'destructive', 
          onPress: async () => {
            try {
              console.log('Starting sign out process...');
              
              // Clear member data
              await clearMember();
              console.log('Member data cleared successfully');
              
              // Add a small delay to ensure storage is cleared
              await new Promise(resolve => setTimeout(resolve, 100));
              
              // Navigate to setup screen instead of tabs to force re-authentication
              router.replace('/setup');
              console.log('Navigation to setup completed');
            } catch (error) {
              console.error('Error during sign out:', error);
              // Still try to navigate even if there's an error
              router.replace('/setup');
            }
          }
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Admin Panel</Text>
        <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
          <LogOut size={20} color="#ef4444" />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
      
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'statistics' && styles.activeTab]}
          onPress={() => setActiveTab('statistics')}
        >
          <BarChart3 size={24} color={activeTab === 'statistics' ? '#007AFF' : '#666'} />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.tab, activeTab === 'events' && styles.activeTab]}
          onPress={() => setActiveTab('events')}
        >
          <Calendar size={24} color={activeTab === 'events' ? '#007AFF' : '#666'} />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.tab, activeTab === 'notices' && styles.activeTab]}
          onPress={() => setActiveTab('notices')}
        >
          <Bell size={24} color={activeTab === 'notices' ? '#007AFF' : '#666'} />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.tab, activeTab === 'members' && styles.activeTab]}
          onPress={() => setActiveTab('members')}
        >
          <Users size={24} color={activeTab === 'members' ? '#007AFF' : '#666'} />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.tab, activeTab === 'verification' && styles.activeTab]}
          onPress={() => setActiveTab('verification')}
        >
          <Shield size={24} color={activeTab === 'verification' ? '#007AFF' : '#666'} />
        </TouchableOpacity>
        

      </View>

      {activeTab === 'statistics' && renderStatisticsTab()}
      {activeTab === 'events' && renderEventsTab()}
      {activeTab === 'notices' && renderNoticesTab()}
      {activeTab === 'members' && renderMembersTab()}
      {activeTab === 'verification' && renderVerificationTab()}

      <Modal
        visible={showEventModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowEventModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalContainer}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingEvent ? 'Edit Event' : 'Add New Event'}
              </Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setShowEventModal(false)}
              >
                <X size={20} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <Text style={styles.inputLabel}>Title *</Text>
              <TextInput
                style={styles.input}
                value={eventForm.title}
                onChangeText={(text) => setEventForm({ ...eventForm, title: text })}
                placeholder="Event title"
              />

              <Text style={styles.inputLabel}>Date *</Text>
              <TextInput
                style={styles.input}
                value={eventForm.date}
                onChangeText={(text) => setEventForm({ ...eventForm, date: text })}
                placeholder="YYYY-MM-DD"
              />

              <Text style={styles.inputLabel}>Time *</Text>
              <TextInput
                style={styles.input}
                value={eventForm.time}
                onChangeText={(text) => setEventForm({ ...eventForm, time: text })}
                placeholder="HH:MM AM/PM"
              />

              <Text style={styles.inputLabel}>Location</Text>
              <TextInput
                style={styles.input}
                value={eventForm.location}
                onChangeText={(text) => setEventForm({ ...eventForm, location: text })}
                placeholder="Event location"
              />

              <Text style={styles.inputLabel}>Type *</Text>
              <View style={styles.categorySelector}>
                <TouchableOpacity
                  style={[styles.categoryOption, eventForm.category === 'Event' && styles.selectedCategory]}
                  onPress={() => setEventForm({ ...eventForm, category: 'Event' })}
                >
                  <Text style={[styles.categoryOptionText, eventForm.category === 'Event' && styles.selectedCategoryText]}>Event</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.categoryOption, eventForm.category === 'Mass' && styles.selectedCategory]}
                  onPress={() => setEventForm({ ...eventForm, category: 'Mass' })}
                >
                  <Text style={[styles.categoryOptionText, eventForm.category === 'Mass' && styles.selectedCategoryText]}>Mass</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.inputLabel}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={eventForm.description}
                onChangeText={(text) => setEventForm({ ...eventForm, description: text })}
                placeholder="Event description"
                multiline
                numberOfLines={4}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowEventModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleSaveEvent}
              >
                <Text style={styles.saveButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={showMemberModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowMemberModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalContainer}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingMember ? 'Edit Member' : 'Add New Member'}
              </Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setShowMemberModal(false)}
              >
                <X size={20} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <Text style={styles.inputLabel}>Name *</Text>
              <TextInput
                style={styles.input}
                value={memberForm.name}
                onChangeText={(text) => setMemberForm({ ...memberForm, name: text })}
                placeholder="Full name"
              />

              <Text style={styles.inputLabel}>Role/Ministry *</Text>
              <View style={styles.roleSelectionContainer}>
                <View style={styles.roleGrid}>
                  {[
                    { id: 'parishioner', label: 'Parishioner', icon: '👤', color: '#64748b' },
                    { id: 'lector', label: 'Lector', icon: '📖', color: '#059669' },
                    { id: 'eucharistic', label: 'Eucharistic Minister', icon: '🍞', color: '#dc2626' },
                    { id: 'choir', label: 'Choir Member', icon: '🎵', color: '#7c3aed' },
                    { id: 'coordinator', label: 'Coordinator', icon: '👥', color: '#ea580c' },
                    { id: 'publicity', label: 'Publicity & Information', icon: '📢', color: '#0891b2' },
                    { id: 'administrator', label: 'Administrator', icon: '⚙️', color: '#dc2626' },
                    { id: 'priest', label: 'Priest', icon: '✝️', color: '#7c2d12' },
                  ].map((role) => (
                    <TouchableOpacity
                      key={role.id}
                      style={[
                        styles.roleCard,
                        memberForm.role.toLowerCase() === role.label.toLowerCase() && {
                          backgroundColor: role.color,
                          borderColor: role.color,
                          transform: [{ scale: 1.02 }],
                        }
                      ]}
                      onPress={() => setMemberForm({ ...memberForm, role: role.label })}
                      activeOpacity={0.7}
                    >
                      <View style={[
                        styles.roleCardIcon,
                        memberForm.role.toLowerCase() === role.label.toLowerCase() && {
                          backgroundColor: 'rgba(255,255,255,0.2)'
                        }
                      ]}>
                        <Text style={[
                          styles.roleCardEmoji,
                          memberForm.role.toLowerCase() === role.label.toLowerCase() && {
                            transform: [{ scale: 1.1 }]
                          }
                        ]}>
                          {role.icon}
                        </Text>
                      </View>
                      <Text style={[
                        styles.roleCardLabel,
                        memberForm.role.toLowerCase() === role.label.toLowerCase() && {
                          color: '#fff',
                          fontWeight: '700'
                        }
                      ]}>
                        {role.label}
                      </Text>
                      {memberForm.role.toLowerCase() === role.label.toLowerCase() && (
                        <View style={styles.roleCardSelected}>
                          <Check size={14} color="#fff" />
                        </View>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
                
                {/* Custom Role Input */}
                <View style={styles.customRoleContainer}>
                  <Text style={styles.customRoleLabel}>Or enter a custom role:</Text>
                  <TextInput
                    style={styles.customRoleInput}
                    value={memberForm.role}
                    onChangeText={(text) => setMemberForm({ ...memberForm, role: text })}
                    placeholder="Enter custom role/ministry"
                    placeholderTextColor="#9ca3af"
                  />
                </View>
              </View>

              <Text style={styles.inputLabel}>Ministry</Text>
              <TextInput
                style={styles.input}
                value={memberForm.ministry}
                onChangeText={(text) => setMemberForm({ ...memberForm, ministry: text })}
                placeholder="e.g., Youth Ministry, Music Ministry"
              />

              <Text style={styles.inputLabel}>Email</Text>
              <TextInput
                style={styles.input}
                value={memberForm.email}
                onChangeText={(text) => setMemberForm({ ...memberForm, email: text })}
                placeholder="email@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Text style={styles.inputLabel}>Phone</Text>
              <TextInput
                style={styles.input}
                value={memberForm.phone}
                onChangeText={(text) => setMemberForm({ ...memberForm, phone: text })}
                placeholder="Phone number"
                keyboardType="phone-pad"
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowMemberModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleSaveMember}
              >
                <Text style={styles.saveButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={showMemberDetails}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowMemberDetails(false)}
      >
        <View style={styles.modalContainer}>
          <View style={[styles.modalContent, { maxHeight: '90%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Member Details</Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setShowMemberDetails(false)}
              >
                <X size={20} color="#666" />
              </TouchableOpacity>
            </View>

            {selectedMember && (
              <ScrollView style={styles.modalBody}>
                <View style={styles.detailSection}>
                  <Text style={styles.detailSectionTitle}>Account Information</Text>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Member ID</Text>
                    <Text style={styles.detailValue}>{selectedMember.id}</Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <View style={styles.detailLabelRow}>
                      <AtSign size={16} color="#64748b" />
                      <Text style={styles.detailLabel}>Username</Text>
                    </View>
                    <Text style={styles.detailValue}>{selectedMember.username}</Text>
                  </View>
                  
                  {'password' in selectedMember && (
                    <View style={styles.detailRow}>
                      <View style={styles.detailLabelRow}>
                        <Key size={16} color="#64748b" />
                        <Text style={styles.detailLabel}>Password</Text>
                      </View>
                      <View style={styles.passwordRow}>
                        <Text style={styles.detailValue}>
                          {showPasswords ? selectedMember.password : '••••••••'}
                        </Text>
                        <TouchableOpacity
                          onPress={() => setShowPasswords(!showPasswords)}
                        >
                          {showPasswords ? (
                            <EyeOff size={18} color="#64748b" />
                          ) : (
                            <Eye size={18} color="#64748b" />
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailSectionTitle}>Personal Information</Text>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Name</Text>
                    <Text style={styles.detailValue}>
                      {selectedMember.firstName} {selectedMember.lastName}
                    </Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Email</Text>
                    <Text style={styles.detailValue}>{selectedMember.email}</Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Phone</Text>
                    <Text style={styles.detailValue}>{selectedMember.phone}</Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Birthday</Text>
                    <Text style={styles.detailValue}>{selectedMember.birthday}</Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Role</Text>
                    <View style={styles.roleContainer}>
                      <Text style={styles.detailValue}>{selectedMember.role}</Text>
                      <TouchableOpacity
                        style={styles.editRoleButton}
                        onPress={() => {
                          const roles = ['Parishioner', 'Eucharistic', 'Lector', 'Choir', 'Coordinator', 'Publicity & Information', 'Administrator', 'Priest'];
                          const currentIndex = roles.findIndex(r => r.toLowerCase() === selectedMember.role.toLowerCase());
                          const nextIndex = (currentIndex + 1) % roles.length;
                          handleRoleChange(selectedMember.id, roles[nextIndex]);
                        }}
                      >
                        <Edit2 size={14} color="#007AFF" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailSectionTitle}>Address</Text>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Building</Text>
                    <Text style={styles.detailValue}>{selectedMember.buildingName}</Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Block</Text>
                    <Text style={styles.detailValue}>{selectedMember.blockNumber}</Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Area/City</Text>
                    <Text style={styles.detailValue}>{selectedMember.areaCity}</Text>
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailSectionTitle}>Account Status</Text>
                  
                  <View style={styles.statusRow}>
                    <Text style={styles.detailLabel}>Verified</Text>
                    <Switch
                      value={selectedMember.verified || false}
                      onValueChange={() => {
                        console.log('Verification switch toggled for user:', selectedMember.id);
                        const actualUser = users.find(u => u.id === selectedMember.id);
                        const actualCurrentStatus = actualUser?.verified || false;
                        
                        console.log('Current verification status:', actualCurrentStatus);
                        handleToggleVerification(selectedMember.id, actualCurrentStatus);
                      }}
                      trackColor={{ false: '#767577', true: '#007AFF' }}
                      thumbColor={selectedMember.verified ? '#fff' : '#f4f3f4'}
                    />
                  </View>
                  
                  <View style={styles.statusRow}>
                    <Text style={styles.detailLabel}>Execom</Text>
                    <Switch
                      value={selectedMember.isExecom || false}
                      onValueChange={() => {
                        console.log('Execom switch toggled for user:', selectedMember.id);
                        // Get the actual current user state from the users array to ensure accuracy
                        const actualUser = users.find(u => u.id === selectedMember.id);
                        const actualCurrentStatus = actualUser?.isExecom || false;
                        
                        console.log('Current execom status:', actualCurrentStatus);
                        handleToggleExecom(selectedMember.id, actualCurrentStatus);
                      }}
                      trackColor={{ false: '#767577', true: '#f59e0b' }}
                      thumbColor={selectedMember.isExecom ? '#fff' : '#f4f3f4'}
                    />
                  </View>
                  

                  
                  <View style={styles.statusRow}>
                    <Text style={styles.detailLabel}>Admin</Text>
                    <Switch
                      value={selectedMember.isAdmin}
                      disabled
                      trackColor={{ false: '#767577', true: '#ef4444' }}
                      thumbColor={selectedMember.isAdmin ? '#fff' : '#f4f3f4'}
                    />
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailSectionTitle}>Membership</Text>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Join Date</Text>
                    <Text style={styles.detailValue}>{formatDateToYYYYMMDD(selectedMember.joinDate)}</Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Membership Status</Text>
                    <Text style={[styles.detailValue, { 
                      color: !selectedMember.verified ? '#ef4444' : selectedMember.isExecom ? '#f59e0b' : '#64748b' 
                    }]}>
                      {!selectedMember.verified ? 'Unverified' : selectedMember.isExecom ? 'Execom Member' : 'Regular Member'}
                    </Text>
                  </View>
                  
                  {selectedMember.verified && (
                    <View style={styles.detailRow}>
                      <View style={styles.validityLabelContainer}>
                        <Text style={styles.detailLabel}>ID Validity</Text>
                        <TouchableOpacity
                          style={styles.setValidityButton}
                          onPress={() => {
                            console.log('Set ID validity button pressed for user:', selectedMember.id);
                            handleSetValidity(selectedMember.id, 'verified');
                          }}
                          activeOpacity={0.7}
                        >
                          <Clock size={14} color="#007AFF" />
                          <Text style={styles.setValidityText}>Set</Text>
                        </TouchableOpacity>
                      </View>
                      <Text style={[styles.detailValue, { 
                        color: getValidityColor(selectedMember.verifiedValidUntil) 
                      }]}>
                        {formatValidityDate(selectedMember.verifiedValidUntil)}
                      </Text>
                    </View>
                  )}
                  

                  
                  {selectedMember.isExecom && (
                    <View style={styles.detailRow}>
                      <View style={styles.validityLabelContainer}>
                        <Text style={styles.detailLabel}>Execom Validity</Text>
                        <TouchableOpacity
                          style={styles.setValidityButton}
                          onPress={() => {
                            console.log('Set execom validity button pressed for user:', selectedMember.id);
                            handleSetValidity(selectedMember.id, 'execom');
                          }}
                          activeOpacity={0.7}
                        >
                          <Clock size={14} color="#007AFF" />
                          <Text style={styles.setValidityText}>Set</Text>
                        </TouchableOpacity>
                      </View>
                      <Text style={[styles.detailValue, { 
                        color: getValidityColor(selectedMember.execomValidUntil) 
                      }]}>
                        {formatValidityDate(selectedMember.execomValidUntil)}
                      </Text>
                    </View>
                  )}

                </View>
              </ScrollView>
            )}

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => {
                  if (selectedMember) {
                    handleDeleteMember(selectedMember.id);
                    setShowMemberDetails(false);
                  }
                }}
              >
                <Text style={styles.cancelButtonText}>Delete Member</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.closeButton]}
                onPress={() => setShowMemberDetails(false)}
              >
                <X size={16} color="#fff" />
                <Text style={styles.closeButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showAnnouncementModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAnnouncementModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalContainer}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingAnnouncement ? 'Edit Notice' : 'Add New Notice'}
              </Text>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setShowAnnouncementModal(false)}
              >
                <X size={20} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <Text style={styles.inputLabel}>Title *</Text>
              <TextInput
                style={styles.input}
                value={announcementForm.title}
                onChangeText={(text) => setAnnouncementForm({ ...announcementForm, title: text })}
                placeholder="Announcement title"
              />

              <Text style={styles.inputLabel}>Description *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={announcementForm.description}
                onChangeText={(text) => setAnnouncementForm({ ...announcementForm, description: text })}
                placeholder="Announcement description"
                multiline
                numberOfLines={4}
              />

              <Text style={styles.inputLabel}>Date *</Text>
              <TextInput
                style={styles.input}
                value={announcementForm.date}
                onChangeText={(text) => setAnnouncementForm({ ...announcementForm, date: text })}
                placeholder="e.g., December 25, 2024 or November 2026"
              />

              <Text style={styles.inputLabel}>Time (Optional)</Text>
              <TextInput
                style={styles.input}
                value={announcementForm.time}
                onChangeText={(text) => setAnnouncementForm({ ...announcementForm, time: text })}
                placeholder="e.g., 6:00 PM"
              />

              <Text style={styles.inputLabel}>Location (Optional)</Text>
              <TextInput
                style={styles.input}
                value={announcementForm.location}
                onChangeText={(text) => setAnnouncementForm({ ...announcementForm, location: text })}
                placeholder="Event location"
              />

              <Text style={styles.inputLabel}>Type *</Text>
              <View style={styles.categorySelector}>
                <TouchableOpacity
                  style={[styles.categoryOption, announcementForm.type === 'general' && styles.selectedCategory]}
                  onPress={() => setAnnouncementForm({ ...announcementForm, type: 'general' })}
                >
                  <Text style={[styles.categoryOptionText, announcementForm.type === 'general' && styles.selectedCategoryText]}>General</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.categoryOption, announcementForm.type === 'event' && styles.selectedCategory]}
                  onPress={() => setAnnouncementForm({ ...announcementForm, type: 'event' })}
                >
                  <Text style={[styles.categoryOptionText, announcementForm.type === 'event' && styles.selectedCategoryText]}>Event</Text>
                </TouchableOpacity>
              </View>
              
              <View style={styles.categorySelector}>
                <TouchableOpacity
                  style={[styles.categoryOption, announcementForm.type === 'info' && styles.selectedCategory]}
                  onPress={() => setAnnouncementForm({ ...announcementForm, type: 'info' })}
                >
                  <Text style={[styles.categoryOptionText, announcementForm.type === 'info' && styles.selectedCategoryText]}>Info</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.categoryOption, announcementForm.type === 'urgent' && styles.selectedCategory]}
                  onPress={() => setAnnouncementForm({ ...announcementForm, type: 'urgent' })}
                >
                  <Text style={[styles.categoryOptionText, announcementForm.type === 'urgent' && styles.selectedCategoryText]}>Urgent</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowAnnouncementModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleSaveAnnouncement}
              >
                <Text style={styles.saveButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={showValidityModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowValidityModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalContainer}
        >
          <View style={[styles.modalContent, { maxHeight: '85%' }]}>
            <View style={styles.modalHeader}>
              <View style={styles.validityModalTitleContainer}>
                <View style={[styles.validityTypeIcon, {
                  backgroundColor: validityForm.type === 'verified' ? '#dbeafe' : '#fef3c7'
                }]}>
                  {validityForm.type === 'verified' ? (
                    <Shield size={20} color="#2563eb" />
                  ) : (
                    <Crown size={20} color="#f59e0b" />
                  )}
                </View>
                <View>
                  <Text style={styles.modalTitle}>
                    Set {validityForm.type === 'verified' ? 'ID' : 'Execom'} Validity
                  </Text>
                  <Text style={styles.validityModalSubtitle}>
                    {users.find(u => u.id === validityForm.userId)?.firstName} {users.find(u => u.id === validityForm.userId)?.lastName}
                  </Text>
                </View>
              </View>
              <TouchableOpacity 
                style={styles.modalCloseButton}
                onPress={() => setShowValidityModal(false)}
              >
                <X size={20} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {/* Current Status */}
              {validityForm.validUntil && (
                <View style={styles.currentStatusContainer}>
                  <Text style={styles.currentStatusTitle}>Current Status</Text>
                  <View style={[styles.statusIndicator, {
                    backgroundColor: getValidityStatus(validityForm.validUntil).color + '20',
                    borderColor: getValidityStatus(validityForm.validUntil).color,
                  }]}>
                    <View style={[styles.statusDot, {
                      backgroundColor: getValidityStatus(validityForm.validUntil).color
                    }]} />
                    <Text style={[styles.statusText, {
                      color: getValidityStatus(validityForm.validUntil).color
                    }]}>
                      {getValidityStatus(validityForm.validUntil).status === 'expired' 
                        ? `Expired ${getValidityStatus(validityForm.validUntil).daysLeft} days ago`
                        : getValidityStatus(validityForm.validUntil).status === 'expiring'
                        ? `Expires in ${getValidityStatus(validityForm.validUntil).daysLeft} days`
                        : `Valid for ${getValidityStatus(validityForm.validUntil).daysLeft} days`
                      }
                    </Text>
                  </View>
                </View>
              )}

              {/* Quick Presets */}
              <View style={styles.presetsSection}>
                <Text style={styles.presetsSectionTitle}>⚡ Quick Presets</Text>
                <Text style={styles.presetsSectionSubtitle}>Choose a common validity period</Text>
                
                <View style={styles.presetsGrid}>
                  {getValidityPresets().map((preset) => (
                    <TouchableOpacity
                      key={preset.label}
                      style={[styles.presetCard, {
                        backgroundColor: selectedPreset === preset.label ? preset.color : '#fff',
                        borderColor: selectedPreset === preset.label ? preset.color : '#e5e7eb',
                        shadowColor: selectedPreset === preset.label ? preset.color : '#000',
                        shadowOpacity: selectedPreset === preset.label ? 0.3 : 0.1,
                        transform: [{ scale: selectedPreset === preset.label ? 1.02 : 1 }],
                      }]}
                      onPress={() => handlePresetSelect(preset)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.presetCardHeader}>
                        <Text style={[styles.presetIcon, {
                          opacity: selectedPreset === preset.label ? 1 : 0.8,
                        }]}>
                          {preset.icon}
                        </Text>
                        {selectedPreset === preset.label && (
                          <View style={styles.selectedIndicator}>
                            <Check size={14} color="#fff" />
                          </View>
                        )}
                      </View>
                      
                      <Text style={[styles.presetCardTitle, {
                        color: selectedPreset === preset.label ? '#fff' : '#1f2937',
                        fontWeight: selectedPreset === preset.label ? '700' : '600',
                      }]}>
                        {preset.label}
                      </Text>
                      
                      <Text style={[styles.presetCardDescription, {
                        color: selectedPreset === preset.label ? 'rgba(255,255,255,0.9)' : '#6b7280',
                      }]}>
                        {preset.description}
                      </Text>
                      
                      <View style={[styles.presetCardDate, {
                        backgroundColor: selectedPreset === preset.label ? 'rgba(255,255,255,0.2)' : '#f9fafb',
                      }]}>
                        <Text style={[styles.presetCardDateText, {
                          color: selectedPreset === preset.label ? '#fff' : '#374151',
                        }]}>
                          {new Date(preset.value).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric'
                          })}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Custom Date Input */}
              <View style={styles.customDateSection}>
                <View style={styles.customDateHeader}>
                  <Text style={styles.customDateTitle}>🎯 Custom Date</Text>
                  <Text style={styles.customDateSubtitle}>Set a specific expiration date</Text>
                </View>
                
                <View style={[styles.customDateInputContainer, {
                  borderColor: !selectedPreset ? '#007AFF' : '#e5e7eb',
                  backgroundColor: !selectedPreset ? '#f0f9ff' : '#f9fafb',
                }]}>
                  <View style={styles.customDateInputIcon}>
                    <Calendar size={20} color={!selectedPreset ? '#007AFF' : '#9ca3af'} />
                  </View>
                  <TextInput
                    style={[styles.customDateInput, {
                      color: !selectedPreset ? '#1f2937' : '#6b7280',
                    }]}
                    value={validityForm.validUntil}
                    onChangeText={handleCustomDateChange}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#9ca3af"
                  />
                  {!selectedPreset && validityForm.validUntil && (
                    <View style={styles.customDateCheckIcon}>
                      <Check size={16} color="#10b981" />
                    </View>
                  )}
                </View>
                
                {validityForm.validUntil && !selectedPreset && (
                  <View style={styles.customDatePreviewCard}>
                    <View style={styles.customDatePreviewHeader}>
                      <View style={styles.customDatePreviewIcon}>
                        <Calendar size={16} color="#007AFF" />
                      </View>
                      <Text style={styles.customDatePreviewTitle}>Selected Date</Text>
                    </View>
                    <Text style={styles.customDatePreviewText}>
                      {new Date(validityForm.validUntil).toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </Text>
                    <View style={styles.customDatePreviewMeta}>
                      <Text style={styles.customDatePreviewDays}>
                        {Math.ceil((new Date(validityForm.validUntil).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))} days from now
                      </Text>
                    </View>
                  </View>
                )}
              </View>

              <View style={styles.validityInfoCard}>
                <View style={styles.validityInfoHeader}>
                  <View style={[styles.validityInfoIcon, {
                    backgroundColor: validityForm.type === 'verified' ? '#dbeafe' : '#fef3c7'
                  }]}>
                    {validityForm.type === 'verified' ? (
                      <Shield size={16} color="#2563eb" />
                    ) : (
                      <Crown size={16} color="#f59e0b" />
                    )}
                  </View>
                  <Text style={styles.validityInfoTitle}>Important Information</Text>
                </View>
                
                <View style={styles.validityInfoContent}>
                  <Text style={styles.validityInfoText}>
                    • {validityForm.type === 'verified' ? 'ID verification' : 'Execom membership'} will expire on the selected date
                  </Text>

                  <Text style={styles.validityInfoText}>
                    • Members will receive notifications 30, 7, and 1 day before expiration
                  </Text>
                  <Text style={styles.validityInfoText}>
                    • Expired {validityForm.type === 'verified' ? 'verification' : 'execom'} status will be automatically revoked
                  </Text>
                  <Text style={styles.validityInfoText}>
                    • You can extend the validity period at any time
                  </Text>
                </View>
              </View>
            </ScrollView>

            <View style={styles.validityModalFooter}>
              <TouchableOpacity
                style={styles.validityModalCancelButton}
                onPress={() => setShowValidityModal(false)}
              >
                <X size={16} color="#6b7280" />
                <Text style={styles.validityModalCancelText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.validityModalSaveButton, {
                  opacity: validityForm.validUntil ? 1 : 0.5,
                  backgroundColor: validityForm.type === 'verified' ? '#2563eb' : '#f59e0b',
                }]}
                onPress={() => {
                  console.log('Save validity button pressed');
                  handleSaveValidity();
                }}
                disabled={!validityForm.validUntil}
                activeOpacity={0.8}
              >
                <View style={styles.validityModalSaveIcon}>
                  {validityForm.type === 'verified' ? (
                    <Shield size={16} color="#fff" />
                  ) : (
                    <Crown size={16} color="#fff" />
                  )}
                </View>
                <Text style={styles.validityModalSaveText}>
                  Set {validityForm.type === 'verified' ? 'ID' : 'Execom'} Validity
                </Text>
                <Clock size={14} color="rgba(255,255,255,0.8)" />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>



    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#fef2f2',
    gap: 6,
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#ef4444',
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#007AFF',
  },
  tabText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  activeTabText: {
    color: '#007AFF',
  },
  tabContent: {
    flex: 1,
    padding: 16,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginBottom: 16,
    gap: 8,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  list: {
    flex: 1,
  },
  listItem: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  listItemContent: {
    flex: 1,
  },
  listItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  listItemSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  listItemDetail: {
    fontSize: 13,
    color: '#999',
  },
  attendeeCount: {
    fontSize: 12,
    color: '#007AFF',
    marginTop: 4,
  },
  listItemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconButton: {
    padding: 8,
  },
  memberHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  verifiedBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  verificationItem: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  verificationContent: {
    flex: 1,
  },
  verificationToggle: {
    alignItems: 'flex-end',
  },
  verificationLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalCloseButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  modalBody: {
    padding: 16,
  },
  modalFooter: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#f0f0f0',
  },
  saveButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  closeButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  cancelButtonText: {
    color: '#333',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 16,
    backgroundColor: '#fff',
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  unauthorizedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  unauthorizedTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#ef4444',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  unauthorizedMessage: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  backButton: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: 16,
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: '#333',
  },
  memberBadges: {
    flexDirection: 'row',
    gap: 6,
  },
  execomBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fef3c7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listItemId: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
  },
  detailSection: {
    marginBottom: 24,
  },
  detailSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  detailLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailLabel: {
    fontSize: 14,
    color: '#64748b',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1e293b',
    flex: 1,
    textAlign: 'right',
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    minWidth: '45%',
    flex: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    fontWeight: '500',
  },
  areaStatsSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  areaStatsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  areaStatItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  areaStatLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  areaStatName: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '500',
  },
  areaStatRight: {
    alignItems: 'flex-end',
  },
  areaStatCount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
  },
  areaStatPercentage: {
    fontSize: 12,
    color: '#64748b',
  },
  roleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    justifyContent: 'flex-end',
  },
  editRoleButton: {
    padding: 4,
    borderRadius: 4,
    backgroundColor: '#f0f9ff',
  },
  quickActionsSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  quickActionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  quickActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    marginBottom: 8,
    gap: 12,
  },
  quickActionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#334155',
  },
  eventMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  eventBadge: {
    backgroundColor: '#dbeafe',
  },
  massBadge: {
    backgroundColor: '#dcfce7',
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '600',
  },
  eventText: {
    color: '#1d4ed8',
  },
  massText: {
    color: '#16a34a',
  },
  categorySelector: {
    flexDirection: 'row',
    marginBottom: 16,
    gap: 12,
  },
  categoryOption: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    backgroundColor: '#f8f9fa',
    alignItems: 'center',
  },
  selectedCategory: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  categoryOptionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  selectedCategoryText: {
    color: '#fff',
  },
  helpPreviewCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  helpPreviewTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  helpPreviewItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  helpPreviewLabel: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
    flex: 1,
  },
  helpPreviewValue: {
    fontSize: 14,
    color: '#1e293b',
    flex: 2,
    textAlign: 'right',
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    marginBottom: 8,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    flex: 1,
  },
  validityLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  setValidityButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#f0f9ff',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  setValidityText: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '500',
  },
  validityHint: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 16,
    lineHeight: 18,
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#007AFF',
  },
  validityModalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  validityTypeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  validityModalSubtitle: {
    fontSize: 14,
    color: '#64748b',
    marginTop: 2,
  },
  currentStatusContainer: {
    marginBottom: 24,
  },
  currentStatusTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 8,
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
  },
  presetsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  presetButton: {
    minWidth: '48%',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  presetButtonText: {
    fontSize: 14,
    marginBottom: 2,
  },
  presetButtonDescription: {
    fontSize: 11,
    textAlign: 'center',
  },
  customDateContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  dateInput: {
    paddingRight: 40,
    marginBottom: 0,
  },
  dateInputIcon: {
    position: 'absolute',
    right: 12,
    top: 12,
  },
  customDatePreview: {
    backgroundColor: '#f0f9ff',
    padding: 10,
    borderRadius: 6,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#007AFF',
  },
  customDatePreviewText: {
    fontSize: 13,
    color: '#1e40af',
    fontWeight: '500',
  },
  // Enhanced Validity Modal Styles
  presetsSection: {
    marginBottom: 24,
  },
  presetsSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 4,
  },
  presetsSectionSubtitle: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 16,
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  presetCard: {
    minWidth: '48%',
    flex: 1,
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 4,
    position: 'relative',
  },
  presetCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  presetIcon: {
    fontSize: 20,
  },
  selectedIndicator: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    top: -2,
    right: -2,
  },
  presetCardTitle: {
    fontSize: 15,
    marginBottom: 4,
  },
  presetCardDescription: {
    fontSize: 12,
    marginBottom: 12,
    lineHeight: 16,
  },
  presetCardDate: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  presetCardDateText: {
    fontSize: 11,
    fontWeight: '600',
  },
  customDateSection: {
    marginBottom: 24,
  },
  customDateHeader: {
    marginBottom: 12,
  },
  customDateTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 4,
  },
  customDateSubtitle: {
    fontSize: 13,
    color: '#6b7280',
  },
  customDateInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 12,
  },
  customDateInputIcon: {
    marginRight: 12,
  },
  customDateInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
  },
  customDateCheckIcon: {
    marginLeft: 8,
  },
  customDatePreviewCard: {
    backgroundColor: '#f0f9ff',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#007AFF',
  },
  customDatePreviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  customDatePreviewIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  customDatePreviewTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e40af',
  },
  customDatePreviewMeta: {
    marginTop: 8,
  },
  customDatePreviewDays: {
    fontSize: 12,
    color: '#1e40af',
    opacity: 0.8,
  },
  validityInfoCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  validityInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  validityInfoIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  validityInfoTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
  },
  validityInfoContent: {
    gap: 8,
  },
  validityInfoText: {
    fontSize: 13,
    color: '#6b7280',
    lineHeight: 18,
  },
  validityModalFooter: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    gap: 12,
  },
  validityModalCancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: '#d1d5db',
    gap: 8,
    flex: 1,
  },
  validityModalCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6b7280',
  },
  validityModalSaveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    gap: 8,
    flex: 2,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  validityModalSaveIcon: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  validityModalSaveText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  
  // Enhanced Role Selection Styles
  roleSelectionContainer: {
    marginBottom: 16,
  },
  roleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  roleCard: {
    minWidth: '47%',
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: '#e5e7eb',
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  roleCardIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  roleCardEmoji: {
    fontSize: 24,
  },
  roleCardLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    textAlign: 'center',
    lineHeight: 16,
  },
  roleCardSelected: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customRoleContainer: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderStyle: 'dashed',
  },
  customRoleLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#64748b',
    marginBottom: 8,
  },
  customRoleInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    backgroundColor: '#fff',
    color: '#1f2937',
  },
  
  demographicsSection: {
    marginBottom: 24,
  },
  demographicsSectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 16,
  },
  demographicsGrid: {
    gap: 16,
  },
  demographicCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  demographicCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    gap: 12,
  },
  demographicIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f9ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  demographicCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    flex: 1,
  },
  genderStatsContainer: {
    gap: 12,
  },
  genderStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  genderStatLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  genderDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  genderStatLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  genderStatRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  genderStatCount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    minWidth: 40,
    textAlign: 'right',
  },
  genderStatPercentage: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b',
    minWidth: 50,
    textAlign: 'right',
  },
  genderProgressBar: {
    height: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 16,
  },
  genderProgressFill: {
    height: '100%',
    borderRadius: 4,
  },
  genderSummary: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  genderSummaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  genderSummaryDivider: {
    width: 1,
    backgroundColor: '#e2e8f0',
    marginHorizontal: 16,
  },
  genderSummaryLabel: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 4,
    fontWeight: '500',
  },
  genderSummaryValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  maritalStatsContainer: {
    gap: 12,
  },
  maritalStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  maritalStatLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  maritalDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  maritalStatLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  maritalStatRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  maritalStatCount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    minWidth: 40,
    textAlign: 'right',
  },
  maritalStatPercentage: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b',
    minWidth: 50,
    textAlign: 'right',
  },
  maritalProgressBar: {
    height: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 16,
  },
  maritalProgressFill: {
    height: '100%',
    borderRadius: 4,
  },

});