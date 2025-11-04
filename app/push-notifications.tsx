import React, { useState, useCallback, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  TextInput,
  Platform,
  ActivityIndicator,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import {
  Bell,
  Send,
  Users,
  Calendar,
  MessageSquare,
  Cake,
  ChevronLeft,
  CheckCircle,
  AlertCircle,
  Info,
  Settings,
  History,
  RefreshCw,
} from "lucide-react-native";

import { useMember } from "@/hooks/member-context";
import { useNotifications } from "@/hooks/notifications-context";
import { useSupabasePushNotifications } from "@/hooks/supabase-push-notifications-context";
import { LinearGradient } from "expo-linear-gradient";

type NotificationType = 'all' | 'events' | 'announcements' | 'birthdays' | 'general';

interface NotificationTemplate {
  id: string;
  name: string;
  title: string;
  body: string;
  type: NotificationType;
  icon: any;
  color: string;
}

const notificationTemplates: NotificationTemplate[] = [
  {
    id: 'event_reminder',
    name: 'Event Reminder',
    title: 'Upcoming Event: {eventName}',
    body: 'Don\'t forget about {eventName} happening on {eventDate}. See you there!',
    type: 'events',
    icon: Calendar,
    color: '#2563eb',
  },
  {
    id: 'new_announcement',
    name: 'New Announcement',
    title: 'Important Announcement',
    body: 'A new announcement has been posted. Check the app for details.',
    type: 'announcements',
    icon: MessageSquare,
    color: '#dc2626',
  },
  {
    id: 'birthday_greeting',
    name: 'Birthday Greeting',
    title: 'Birthday Celebration! 🎉',
    body: 'Let\'s greet our birthday celebrants today! Join us in celebrating.',
    type: 'birthdays',
    icon: Cake,
    color: '#059669',
  },
  {
    id: 'general_notice',
    name: 'General Notice',
    title: 'KPB Community Update',
    body: 'We have an important update for our community members.',
    type: 'general',
    icon: Bell,
    color: '#7c3aed',
  },
];

export default function PushNotificationsScreen() {
  const { member } = useMember();
  const { expoPushToken, permissionStatus } = useNotifications();
  const { 
    isSending: isSupabaseSending, 
    sendPushNotification, 
    fetchNotificationLogs, 
    notificationLogs,
    getNotificationStats 
  } = useSupabasePushNotifications();
  const router = useRouter();
  
  const [selectedTemplate, setSelectedTemplate] = useState<NotificationTemplate | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const [customBody, setCustomBody] = useState("");
  const [targetAudience, setTargetAudience] = useState<'all' | 'verified' | 'execom'>('all');

  const [stats, setStats] = useState({
    totalMembers: 0,
    verifiedMembers: 0,
    execomMembers: 0,
    activePushTokens: 0,
  });
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  // Check if user is admin
  const isAdmin = member?.isAdmin === true || member?.role === 'Administrator';

  const audienceOptions = [
    { value: 'all', label: 'All Members', icon: Users, description: 'Send to all registered members' },
    { value: 'verified', label: 'Verified Members', icon: CheckCircle, description: 'Send only to verified members' },
    { value: 'execom', label: 'Execom Members', icon: Settings, description: 'Send only to executive committee' },
  ];

  const formatTimeAgo = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (days > 0) return `${days} day${days > 1 ? 's' : ''} ago`;
    if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    if (minutes > 0) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    return 'Just now';
  };

  const notificationStats = useMemo(() => {
    const totalSent = notificationLogs.reduce((sum, log) => sum + (log.recipient_count || 0), 0);
    const totalSuccess = notificationLogs.reduce((sum, log) => sum + (log.success_count || 0), 0);
    const avgDeliveryRate = totalSent > 0 ? Math.round((totalSuccess / totalSent) * 100) : 0;
    
    return {
      totalMembers: stats.totalMembers,
      verifiedMembers: stats.verifiedMembers,
      execomMembers: stats.execomMembers,
      activePushTokens: stats.activePushTokens,
      totalSent,
      lastSent: notificationLogs.length > 0 ? formatTimeAgo(new Date(notificationLogs[0].created_at).getTime()) : 'Never',
      deliveryRate: `${avgDeliveryRate}%`,
    };
  }, [notificationLogs, stats]);

  const handleTemplateSelect = useCallback((template: NotificationTemplate) => {
    if (!template?.title?.trim() || !template?.body?.trim()) {
      console.warn('Invalid template provided');
      return;
    }
    setSelectedTemplate(template);
    setCustomTitle(template.title);
    setCustomBody(template.body);
  }, []);

  const loadNotificationData = useCallback(async () => {
    setIsLoadingStats(true);
    try {
      await fetchNotificationLogs(20);
      const statsData = await getNotificationStats();
      setStats(statsData);
    } catch (error) {
      console.error('Error loading notification data:', error);
    } finally {
      setIsLoadingStats(false);
      setLastRefresh(new Date());
    }
  }, [fetchNotificationLogs, getNotificationStats]);

  const refreshStats = useCallback(async () => {
    await loadNotificationData();
  }, [loadNotificationData]);

  const handleSendNotification = useCallback(async () => {
    if (!customTitle.trim() || !customBody.trim()) {
      Alert.alert('Error', 'Please enter both title and body for the notification.');
      return;
    }

    if (!isAdmin) {
      Alert.alert('Access Denied', 'Only administrators can send push notifications.');
      return;
    }

    const audienceCount = targetAudience === 'all' ? notificationStats.totalMembers : 
                        targetAudience === 'verified' ? notificationStats.verifiedMembers : 
                        notificationStats.execomMembers;

    Alert.alert(
      'Send Notification',
      `Send "${customTitle}" to ${audienceCount} ${targetAudience === 'all' ? 'members' : targetAudience === 'verified' ? 'verified members' : 'execom members'}?\n\nThis action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send Now',
          style: 'default',
          onPress: async () => {
            try {
              const result = await sendPushNotification({
                title: customTitle,
                body: customBody,
                data: {
                  type: selectedTemplate?.type || 'general',
                },
                targetAudience: targetAudience,
              });

              Alert.alert(
                'Notification Sent! ✅',
                `Successfully sent to ${result.successCount} of ${result.totalSent} recipients.\n\nDelivery Rate: ${Math.round((result.successCount / result.totalSent) * 100)}%`,
                [
                  {
                    text: 'Send Another',
                    onPress: () => {
                      setCustomTitle('');
                      setCustomBody('');
                      setSelectedTemplate(null);
                    }
                  },
                  {
                    text: 'OK',
                  }
                ]
              );
              
              await refreshStats();
            } catch (error) {
              console.error('Error sending notification:', error);
              Alert.alert('Operation Failed ❌', 'Failed to send notification. Please check your connection and try again.');
            }
          }
        }
      ]
    );
  }, [customTitle, customBody, targetAudience, isAdmin, selectedTemplate, sendPushNotification, notificationStats, refreshStats]);

  useEffect(() => {
    loadNotificationData();
  }, []);

  if (!member) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />
        <View style={styles.errorContainer}>
          <AlertCircle color="#ef4444" size={48} />
          <Text style={styles.errorTitle}>Access Required</Text>
          <Text style={styles.errorText}>Please login to access this feature.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />
        <View style={styles.errorContainer}>
          <AlertCircle color="#ef4444" size={48} />
          <Text style={styles.errorTitle}>Admin Access Required</Text>
          <Text style={styles.errorText}>
            This feature is only available to administrators.
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <ChevronLeft color="#2563eb" size={20} />
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerBackButton}
          onPress={() => router.back()}
        >
          <ChevronLeft color="#2563eb" size={24} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Push Notifications</Text>
          <Text style={styles.headerSubtitle}>Send notifications to community members</Text>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Stats Overview */}
        <View style={styles.statsContainer}>
          <LinearGradient
            colors={["#2563eb", "#3b82f6"]}
            style={styles.statsGradient}
          >
            <View style={styles.statsHeader}>
              <Bell color="#ffffff" size={24} />
              <Text style={styles.statsTitle}>Notification Stats</Text>
            </View>
            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{notificationStats.totalMembers}</Text>
                <Text style={styles.statLabel}>Total Members</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{notificationStats.verifiedMembers}</Text>
                <Text style={styles.statLabel}>Verified</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{notificationStats.totalSent}</Text>
                <Text style={styles.statLabel}>Total Sent</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{notificationStats.deliveryRate}</Text>
                <Text style={styles.statLabel}>Delivery Rate</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.refreshButton} onPress={refreshStats}>
              <RefreshCw color="#ffffff" size={16} />
              <Text style={styles.refreshButtonText}>Last updated: {formatTimeAgo(lastRefresh.getTime())}</Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>

        {/* System Status */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>System Status</Text>
          <View style={styles.statusContainer}>
            <View style={styles.statusItem}>
              <View style={[styles.statusIndicator, { backgroundColor: permissionStatus === 'granted' ? '#059669' : permissionStatus === 'unavailable' ? '#f59e0b' : '#ef4444' }]} />
              <Text style={styles.statusText}>
                Permissions: {permissionStatus === 'granted' ? 'Granted' : permissionStatus === 'unavailable' ? 'Platform Unavailable' : 'Not Granted'}
              </Text>
            </View>
            <View style={styles.statusItem}>
              <View style={[styles.statusIndicator, { backgroundColor: expoPushToken ? '#059669' : '#f59e0b' }]} />
              <Text style={styles.statusText}>
                Push Token: {expoPushToken ? 'Active' : 'Not Available'}
              </Text>
            </View>
            <View style={styles.statusItem}>
              <View style={[styles.statusIndicator, { backgroundColor: Platform.OS === 'ios' ? '#059669' : '#f59e0b' }]} />
              <Text style={styles.statusText}>
                Platform: {Platform.OS === 'ios' ? 'iOS (Full Support)' : Platform.OS === 'android' ? 'Android (Expo Go Limited)' : 'Web (Limited)'}
              </Text>
            </View>
          </View>
          
          {Platform.OS === 'android' && (
            <View style={styles.androidWarning}>
              <AlertCircle color="#f59e0b" size={20} />
              <View style={styles.androidWarningText}>
                <Text style={styles.androidWarningTitle}>Android Limitation in Expo Go</Text>
                <Text style={styles.androidWarningDescription}>
                  Push notifications are not supported on Android in Expo Go SDK 53. To use push notifications on Android, you need to create a development build.
                </Text>
                <Text style={styles.androidWarningLink}>Learn more: docs.expo.dev/develop/development-builds/</Text>
              </View>
            </View>
          )}
        </View>

        {/* Quick Templates */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Templates</Text>
          <View style={styles.templatesGrid}>
            {notificationTemplates.map((template) => (
              <TouchableOpacity
                key={template.id}
                style={[
                  styles.templateCard,
                  selectedTemplate?.id === template.id && styles.templateCardSelected
                ]}
                onPress={() => handleTemplateSelect(template)}
              >
                <View style={[styles.templateIcon, { backgroundColor: template.color + '20' }]}>
                  <template.icon color={template.color} size={20} />
                </View>
                <Text style={styles.templateName}>{template.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Target Audience */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Target Audience</Text>
          <View style={styles.audienceContainer}>
            {audienceOptions.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.audienceOption,
                  targetAudience === option.value && styles.audienceOptionSelected
                ]}
                onPress={() => setTargetAudience(option.value as any)}
              >
                <View style={styles.audienceOptionContent}>
                  <option.icon 
                    color={targetAudience === option.value ? "#2563eb" : "#64748b"} 
                    size={20} 
                  />
                  <View style={styles.audienceOptionText}>
                    <Text style={[
                      styles.audienceOptionTitle,
                      targetAudience === option.value && styles.audienceOptionTitleSelected
                    ]}>
                      {option.label}
                    </Text>
                    <Text style={styles.audienceOptionDescription}>
                      {option.description}
                    </Text>
                  </View>
                </View>
                <View style={[
                  styles.radioButton,
                  targetAudience === option.value && styles.radioButtonSelected
                ]}>
                  {targetAudience === option.value && (
                    <View style={styles.radioButtonInner} />
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Notification Content */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notification Content</Text>
          
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Title</Text>
            <TextInput
              style={styles.textInput}
              value={customTitle}
              onChangeText={setCustomTitle}
              placeholder="Enter notification title..."
              placeholderTextColor="#94a3b8"
              maxLength={100}
            />
            <Text style={styles.characterCount}>{customTitle.length}/100</Text>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Message</Text>
            <TextInput
              style={[styles.textInput, styles.textArea]}
              value={customBody}
              onChangeText={setCustomBody}
              placeholder="Enter notification message..."
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={4}
              maxLength={300}
            />
            <Text style={styles.characterCount}>{customBody.length}/300</Text>
          </View>


        </View>

        {/* Send Button */}
        <View style={styles.sendContainer}>
          <TouchableOpacity
            style={[
              styles.sendButton,
              (!customTitle.trim() || !customBody.trim() || isSupabaseSending) && styles.sendButtonDisabled
            ]}
            onPress={handleSendNotification}
            disabled={!customTitle.trim() || !customBody.trim() || isSupabaseSending}
          >
            <Send color="#ffffff" size={20} />
            <Text style={styles.sendButtonText}>
              {isSupabaseSending ? 'Sending...' : 'Send Notification'}
            </Text>
          </TouchableOpacity>
        </View>



        {/* Send History */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Notifications</Text>
            <TouchableOpacity style={styles.historyRefreshButton} onPress={refreshStats}>
              <RefreshCw color="#64748b" size={16} />
            </TouchableOpacity>
          </View>
          
          {isLoadingStats ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator color="#2563eb" size="small" />
              <Text style={styles.loadingText}>Loading history...</Text>
            </View>
          ) : notificationLogs.length > 0 ? (
            <View style={styles.historyContainer}>
              {notificationLogs.slice(0, 5).map((log) => {
                const deliveryRate = log.recipient_count > 0 
                  ? Math.round((log.success_count / log.recipient_count) * 100) 
                  : 0;
                const statusColor = log.status === 'completed' ? '#059669' : 
                                   log.status === 'failed' ? '#ef4444' : '#f59e0b';
                const StatusIcon = log.status === 'completed' ? CheckCircle : 
                                  log.status === 'failed' ? AlertCircle : Info;
                
                return (
                  <View key={log.id} style={styles.historyItem}>
                    <View style={styles.historyItemHeader}>
                      <View style={styles.historyItemIcon}>
                        <Bell color="#2563eb" size={16} />
                      </View>
                      <View style={styles.historyItemContent}>
                        <Text style={styles.historyItemTitle} numberOfLines={1}>{log.title}</Text>
                        <Text style={styles.historyItemMeta}>
                          {log.recipient_count} recipients • {deliveryRate}% delivered • {formatTimeAgo(new Date(log.created_at).getTime())}
                        </Text>
                      </View>
                      <View style={[styles.historyItemStatus, { backgroundColor: statusColor + '20' }]}>
                        <StatusIcon color={statusColor} size={12} />
                      </View>
                    </View>
                    <Text style={styles.historyItemBody} numberOfLines={2}>{log.body}</Text>
                  </View>
                );
              })}
              
              {notificationLogs.length > 5 && (
                <TouchableOpacity style={styles.viewAllButton}>
                  <History color="#2563eb" size={16} />
                  <Text style={styles.viewAllButtonText}>View all {notificationLogs.length} notifications</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View style={styles.emptyHistoryContainer}>
              <History color="#94a3b8" size={32} />
              <Text style={styles.emptyHistoryTitle}>No notifications sent yet</Text>
              <Text style={styles.emptyHistoryText}>Your sent notifications will appear here</Text>
            </View>
          )}
        </View>

        {/* Info Note */}
        <View style={styles.infoContainer}>
          <Info color="#2563eb" size={16} />
          <Text style={styles.infoText}>
            Push notifications are sent via Expo Push Service to all active devices. Users must have notifications enabled in their settings to receive them.
          </Text>
        </View>
      </ScrollView>


    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 16,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  headerBackButton: {
    marginRight: 16,
    padding: 4,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1e293b",
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#64748b",
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  statsContainer: {
    marginTop: 16,
    marginBottom: 24,
  },
  statsGradient: {
    borderRadius: 16,
    padding: 20,
  },
  statsHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 8,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#ffffff",
  },
  statsGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  statItem: {
    alignItems: "center",
  },
  statNumber: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#ffffff",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: "#dbeafe",
    textAlign: "center",
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1e293b",
    marginBottom: 12,
  },
  statusContainer: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  statusItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 14,
    color: "#475569",
  },
  templatesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  templateCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    width: "48%",
    borderWidth: 2,
    borderColor: "transparent",
  },
  templateCardSelected: {
    borderColor: "#2563eb",
    backgroundColor: "#eff6ff",
  },
  templateIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  templateName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1e293b",
    textAlign: "center",
  },
  audienceContainer: {
    gap: 8,
  },
  audienceOption: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 2,
    borderColor: "transparent",
  },
  audienceOptionSelected: {
    borderColor: "#2563eb",
    backgroundColor: "#eff6ff",
  },
  audienceOptionContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  },
  audienceOptionText: {
    flex: 1,
  },
  audienceOptionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 2,
  },
  audienceOptionTitleSelected: {
    color: "#2563eb",
  },
  audienceOptionDescription: {
    fontSize: 14,
    color: "#64748b",
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#d1d5db",
    justifyContent: "center",
    alignItems: "center",
  },
  radioButtonSelected: {
    borderColor: "#2563eb",
  },
  radioButtonInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#2563eb",
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: "#1e293b",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  characterCount: {
    fontSize: 12,
    color: "#94a3b8",
    textAlign: "right",
    marginTop: 4,
  },

  sendContainer: {
    marginBottom: 16,
  },
  sendButton: {
    backgroundColor: "#2563eb",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  sendButtonDisabled: {
    backgroundColor: "#94a3b8",
  },
  sendButtonText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#ffffff",
  },
  infoContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#eff6ff",
    borderRadius: 12,
    padding: 16,
    gap: 8,
    marginBottom: 24,
  },
  infoText: {
    fontSize: 14,
    color: "#2563eb",
    flex: 1,
    lineHeight: 20,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1e293b",
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: "#64748b",
    textAlign: "center",
    marginBottom: 24,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2563eb",
    gap: 8,
  },
  backButtonText: {
    color: "#2563eb",
    fontSize: 16,
    fontWeight: "600",
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 6,
  },
  refreshButtonText: {
    color: '#dbeafe',
    fontSize: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyRefreshButton: {
    padding: 4,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 8,
  },
  loadingText: {
    color: '#64748b',
    fontSize: 14,
  },
  historyContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    overflow: 'hidden',
  },
  historyItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  historyItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 12,
  },
  historyItemIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  historyItemContent: {
    flex: 1,
  },
  historyItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 2,
  },
  historyItemMeta: {
    fontSize: 12,
    color: '#64748b',
  },
  historyItemStatus: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  historyItemBody: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
    marginLeft: 44,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#f8fafc',
    gap: 8,
  },
  viewAllButtonText: {
    color: '#2563eb',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyHistoryContainer: {
    alignItems: 'center',
    padding: 32,
    backgroundColor: '#ffffff',
    borderRadius: 12,
  },
  emptyHistoryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginTop: 12,
    marginBottom: 4,
  },
  emptyHistoryText: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
  },
  androidWarning: {
    flexDirection: 'row',
    backgroundColor: '#fffbeb',
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  androidWarningText: {
    flex: 1,
  },
  androidWarningTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#92400e',
    marginBottom: 4,
  },
  androidWarningDescription: {
    fontSize: 13,
    color: '#78350f',
    lineHeight: 18,
    marginBottom: 6,
  },
  androidWarningLink: {
    fontSize: 12,
    color: '#f59e0b',
    fontWeight: '500',
  },

});