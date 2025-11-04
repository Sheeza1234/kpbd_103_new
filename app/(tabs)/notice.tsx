import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  RefreshControl,
  Platform,
  Alert,
} from 'react-native';
import { Stack } from 'expo-router';
import { Bell, Calendar, MapPin, Clock, ChevronRight, Info, Cake } from 'lucide-react-native';

import { useSupabaseAnnouncements } from '@/hooks/supabase-announcements-context';
import type { SupabaseAnnouncement } from '@/hooks/supabase-announcements-context';
import { useSupabaseMember } from '@/hooks/supabase-member-context';
import { useSupabaseUsers } from '@/hooks/supabase-users-context';

export default function NoticeScreen() {
  const { announcements, unreadCount, markAsRead, loadAnnouncements, isLoading, error, createBirthdayAnnouncement, usersLoading, usersCount } = useSupabaseAnnouncements();
  const { member } = useSupabaseMember();
  const { users } = useSupabaseUsers();
  const [refreshing, setRefreshing] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [creatingBirthday, setCreatingBirthday] = useState(false);



  const handlePress = (announcement: SupabaseAnnouncement) => {
    if (expandedId === announcement.id) {
      setExpandedId(null);
    } else {
      setExpandedId(announcement.id);
      if (!announcement.isRead) {
        markAsRead(announcement.id);
      }
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAnnouncements();
    setTimeout(() => setRefreshing(false), 1000);
  };

  const handleCreateBirthdayAnnouncement = async () => {
    if (usersLoading) {
      const message = 'Please wait, members are still loading...';
      if (Platform.OS === 'web') {
        alert(message);
      } else {
        Alert.alert('Please Wait', message);
      }
      return;
    }

    if (usersCount === 0) {
      const message = 'No members found. Please add members first.';
      if (Platform.OS === 'web') {
        alert(message);
      } else {
        Alert.alert('No Members', message);
      }
      return;
    }

    setCreatingBirthday(true);
    try {
      await createBirthdayAnnouncement();
      if (Platform.OS === 'web') {
        alert('Birthday announcement created/updated successfully!');
      } else {
        Alert.alert('Success', 'Birthday announcement created/updated successfully!');
      }
    } catch (err) {
      console.error('Error creating birthday announcement:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      if (Platform.OS === 'web') {
        alert(`Error: ${errorMessage}`);
      } else {
        Alert.alert('Error', errorMessage);
      }
    } finally {
      setCreatingBirthday(false);
    }
  };

  const getTypeColor = (type: SupabaseAnnouncement['type']) => {
    switch (type) {
      case 'urgent':
        return '#dc2626';
      case 'event':
        return '#2563eb';
      case 'info':
        return '#16a34a';
      case 'birthday':
        return '#f59e0b';
      default:
        return '#64748b';
    }
  };

  const getTypeIcon = (type: SupabaseAnnouncement['type']) => {
    switch (type) {
      case 'event':
        return <Calendar size={16} color="#fff" />;
      case 'info':
        return <Info size={16} color="#fff" />;
      case 'birthday':
        return <Cake size={16} color="#fff" />;
      default:
        return <Bell size={16} color="#fff" />;
    }
  };



  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Announcements</Text>
          {unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount} New</Text>
            </View>
          )}
        </View>
        <Text style={styles.headerSubtitle}>Stay updated with the latest news</Text>
        {member?.isAdmin && (
          <TouchableOpacity
            style={[styles.debugButton, (creatingBirthday || usersLoading) && styles.debugButtonDisabled]}
            onPress={handleCreateBirthdayAnnouncement}
            disabled={creatingBirthday || usersLoading}
          >
            <Cake size={16} color="#fff" />
            <Text style={styles.debugButtonText}>
              {usersLoading ? 'Loading Members...' : creatingBirthday ? 'Creating...' : 'Generate Birthday Announcement'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {isLoading && (
          <View style={styles.emptyState}>
            <Bell size={48} color="#cbd5e1" />
            <Text style={styles.emptyTitle}>Loading Announcements...</Text>
          </View>
        )}

        {error && (
          <View style={styles.emptyState}>
            <Bell size={48} color="#dc2626" />
            <Text style={styles.emptyTitle}>Error Loading Announcements</Text>
            <Text style={styles.emptyText}>{error}</Text>
          </View>
        )}

        {!isLoading && !error && announcements.map((announcement) => (
          <TouchableOpacity
            key={announcement.id}
            style={[
              styles.card,
              !announcement.isRead && styles.unreadCard,
              expandedId === announcement.id && styles.expandedCard,
            ]}
            onPress={() => handlePress(announcement)}
            activeOpacity={0.7}
          >
            <View style={styles.cardHeader}>
              <View style={[styles.typeTag, { backgroundColor: getTypeColor(announcement.type) }]}>
                {getTypeIcon(announcement.type)}
                <Text style={styles.typeText}>
                  {announcement.type.charAt(0).toUpperCase() + announcement.type.slice(1)}
                </Text>
              </View>
              {!announcement.isRead && (
                <View style={styles.newIndicator}>
                  <Text style={styles.newText}>NEW</Text>
                </View>
              )}
            </View>

            <Text style={[styles.title, !announcement.isRead && styles.unreadTitle]}>
              {announcement.title}
            </Text>

            <View style={styles.metaContainer}>
              <View style={styles.metaItem}>
                <Calendar size={14} color="#64748b" />
                <Text style={styles.metaText}>{announcement.date}</Text>
              </View>
              {announcement.time && (
                <View style={styles.metaItem}>
                  <Clock size={14} color="#64748b" />
                  <Text style={styles.metaText}>{announcement.time}</Text>
                </View>
              )}
            </View>

            {announcement.location && (
              <View style={styles.metaItem}>
                <MapPin size={14} color="#64748b" />
                <Text style={styles.metaText}>{announcement.location}</Text>
              </View>
            )}

            {expandedId === announcement.id ? (
              <View style={styles.expandedContent}>
                <Text style={styles.description}>{announcement.description}</Text>
                <View style={styles.expandedFooter}>
                  <Text style={styles.dateText}>
                    Posted: {new Date(announcement.createdAt).toLocaleDateString()}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.previewContainer}>
                <Text style={styles.preview} numberOfLines={2}>
                  {announcement.description}
                </Text>
                <ChevronRight size={20} color="#94a3b8" />
              </View>
            )}
          </TouchableOpacity>
        ))}

        {!isLoading && !error && announcements.length === 0 && (
          <View style={styles.emptyState}>
            <Bell size={48} color="#cbd5e1" />
            <Text style={styles.emptyTitle}>No Announcements</Text>
            <Text style={styles.emptyText}>Check back later for updates</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    position: 'relative',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold' as const,
    color: '#1e293b',
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
  },
  badge: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    position: 'absolute',
    right: 0,
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  unreadCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#2563eb',
  },
  expandedCard: {
    borderColor: '#2563eb',
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  typeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
    gap: 4,
  },
  typeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  newIndicator: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  newText: {
    color: '#f59e0b',
    fontSize: 10,
    fontWeight: 'bold' as const,
  },
  title: {
    fontSize: 18,
    fontWeight: '600' as const,
    color: '#1e293b',
    marginBottom: 8,
  },
  unreadTitle: {
    fontWeight: 'bold' as const,
  },
  metaContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    color: '#64748b',
  },
  previewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  preview: {
    flex: 1,
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
  },
  expandedContent: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  description: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 22,
  },
  expandedFooter: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  dateText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600' as const,
    color: '#64748b',
    marginTop: 16,
  },
  emptyText: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 4,
  },
  debugButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f59e0b',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
  },
  debugButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600' as const,
  },
  debugButtonDisabled: {
    opacity: 0.5,
  },
});