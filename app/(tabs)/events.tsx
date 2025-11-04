import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Modal,
  Image,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import { Clock, MapPin, Users, Calendar, Shield, LogIn, Check, X, UserCircle2 } from "lucide-react-native";
import { useSupabaseEvents, SupabaseEvent } from "@/hooks/supabase-events-context";
import { useSupabaseMember } from "@/hooks/supabase-member-context";
import { useSupabaseUsers } from "@/hooks/supabase-users-context";
import { useSettings } from "@/hooks/settings-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";

export default function ScheduleScreen() {
  const insets = useSafeAreaInsets();
  const { events, setRsvpResponse, currentUserId, isLoading, error, loadEvents } = useSupabaseEvents();
  const { member } = useSupabaseMember();
  const { users } = useSupabaseUsers();
  const { settings } = useSettings();
  const router = useRouter();
  const [selectedEvent, setSelectedEvent] = useState<SupabaseEvent | null>(null);
  const [showAttendeesModal, setShowAttendeesModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Check if user wants event notifications
  const shouldShowNotifications = settings.eventNotifications ?? true;

  const upcomingEvents = useMemo(() => {
    if (!member) return [];
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    return events
      .filter(event => {
        const eventDate = new Date(event.date);
        eventDate.setHours(0, 0, 0, 0);
        return eventDate >= today;
      })
      .sort((a, b) => {
        const dateA = new Date(`${a.date} ${a.time}`);
        const dateB = new Date(`${b.date} ${b.time}`);
        return dateA.getTime() - dateB.getTime();
      });
  }, [events, member]);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />
        <View style={styles.contentContainer}>
          <View style={styles.loginPrompt}>
            <Text style={styles.loginTitle}>Loading Events...</Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />
        <View style={styles.contentContainer}>
          <View style={styles.loginPrompt}>
            <Text style={styles.loginTitle}>Error Loading Events</Text>
            <Text style={styles.loginSubtitle}>{error}</Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (!member) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />
        <View style={styles.contentContainer}>
        <View style={styles.loginPrompt}>
          <LinearGradient
            colors={["#2563eb", "#3b82f6"]}
            style={styles.loginIcon}
          >
            <Shield color="#ffffff" size={32} />
          </LinearGradient>
          <Text style={styles.loginTitle}>Login Required</Text>
          <Text style={styles.loginSubtitle}>
            Please login to view church schedule and RSVP to events
          </Text>
          <TouchableOpacity 
            style={styles.loginButton}
            onPress={() => router.replace("/setup")}
          >
            <LogIn color="#2563eb" size={20} />
            <Text style={styles.loginButtonText}>Go to Login</Text>
          </TouchableOpacity>
        </View>
        </View>
      </SafeAreaView>
    );
  }

  const formatDate = (dateStr: string) => {

    const date = new Date(dateStr);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    
    today.setHours(0, 0, 0, 0);
    tomorrow.setHours(0, 0, 0, 0);
    date.setHours(0, 0, 0, 0);
    
    if (date.getTime() === today.getTime()) {
      return 'Today';
    } else if (date.getTime() === tomorrow.getTime()) {
      return 'Tomorrow';
    } else {
      return date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Mass': return '#dc2626';
      case 'Special': return '#7c3aed';
      case 'Prayer': return '#059669';
      case 'Youth': return '#ea580c';
      case 'Ministry': return '#0284c7';
      default: return '#64748b';
    }
  };

  const getCategoryBgColor = (category: string) => {
    switch (category) {
      case 'Mass': return '#fef2f2';
      case 'Special': return '#f3e8ff';
      case 'Prayer': return '#ecfdf5';
      case 'Youth': return '#fff7ed';
      case 'Ministry': return '#eff6ff';
      default: return '#f8fafc';
    }
  };

  const handleAttendingPress = (event: SupabaseEvent) => {
    if (member?.isExecom && event.attendees.length > 0) {
      setSelectedEvent(event);
      setShowAttendeesModal(true);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadEvents();
    setTimeout(() => setRefreshing(false), 1000);
  };

  const getAttendeeDetails = () => {
    if (!selectedEvent) return [];
    
    return selectedEvent.attendees
      .map(userId => users.find(u => u.userId === userId))
      .filter(Boolean)
      .sort((a, b) => {
        const nameA = `${a?.firstName} ${a?.lastName}`.toLowerCase();
        const nameB = `${b?.firstName} ${b?.lastName}`.toLowerCase();
        return nameA.localeCompare(nameB);
      });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView 
        style={styles.scrollContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Schedule</Text>
        <Text style={styles.headerSubtitle}>RSVP to upcoming events and masses</Text>
      </View>

      {upcomingEvents.length === 0 ? (
        <View style={styles.noEventsContainer}>
          <Calendar color="#64748b" size={48} />
          <Text style={styles.noEventsText}>No upcoming schedule</Text>
          <Text style={styles.noEventsSubtext}>Check back later for new masses and events</Text>
        </View>
      ) : (
        <View style={styles.eventsContainer}>
          {upcomingEvents.map((event) => (
            <View key={event.id} style={styles.eventCard}>
              <View style={styles.eventHeader}>
                <View style={styles.eventTitleContainer}>
                  <Text style={styles.eventTitle}>{event.title}</Text>
                  <View style={[
                    styles.eventBadge,
                    { backgroundColor: getCategoryBgColor(event.category || 'Event') }
                  ]}>
                    <Text style={[
                      styles.eventBadgeText,
                      { color: getCategoryColor(event.category || 'Event') }
                    ]}>
                      {event.category || 'Event'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.eventDate}>{formatDate(event.date)}</Text>
              </View>

              <Text style={styles.eventDescription}>{event.description}</Text>

              <View style={styles.eventDetails}>
                <View style={styles.eventDetail}>
                  <Clock color="#64748b" size={16} />
                  <Text style={styles.eventDetailText}>{event.time}</Text>
                </View>
                
                <View style={styles.eventDetail}>
                  <MapPin color="#64748b" size={16} />
                  <Text style={styles.eventDetailText}>{event.location}</Text>
                </View>
                
                <TouchableOpacity 
                  style={styles.eventDetail}
                  onPress={() => handleAttendingPress(event)}
                  disabled={!member?.isExecom || event.attendees.length === 0}
                >
                  <Users color={member?.isExecom && event.attendees.length > 0 ? "#2563eb" : "#64748b"} size={16} />
                  <Text style={[
                    styles.eventDetailText,
                    member?.isExecom && event.attendees.length > 0 && styles.eventDetailTextClickable
                  ]}>
                    {event.attendees.length} attending
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.rsvpContainer}>
                <Text style={styles.rsvpLabel}>RSVP:</Text>
                <View style={styles.rsvpButtons}>
                  <TouchableOpacity
                    style={[
                      styles.rsvpButton,
                      styles.rsvpButtonYes,
                      currentUserId && event.rsvpResponses[currentUserId] === 'yes' && styles.rsvpButtonYesActive,
                    ]}
                    onPress={() => currentUserId && setRsvpResponse(event.id, event.rsvpResponses[currentUserId] === 'yes' ? null : 'yes')}
                  >
                    <Check 
                      color={currentUserId && event.rsvpResponses[currentUserId] === 'yes' ? "#ffffff" : "#059669"} 
                      size={16} 
                    />
                    <Text
                      style={[
                        styles.rsvpButtonText,
                        styles.rsvpButtonTextYes,
                        currentUserId && event.rsvpResponses[currentUserId] === 'yes' && styles.rsvpButtonTextYesActive,
                      ]}
                    >
                      Yes
                    </Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={[
                      styles.rsvpButton,
                      styles.rsvpButtonNo,
                      currentUserId && event.rsvpResponses[currentUserId] === 'no' && styles.rsvpButtonNoActive,
                    ]}
                    onPress={() => currentUserId && setRsvpResponse(event.id, event.rsvpResponses[currentUserId] === 'no' ? null : 'no')}
                  >
                    <X 
                      color={currentUserId && event.rsvpResponses[currentUserId] === 'no' ? "#ffffff" : "#dc2626"} 
                      size={16} 
                    />
                    <Text
                      style={[
                        styles.rsvpButtonText,
                        styles.rsvpButtonTextNo,
                        currentUserId && event.rsvpResponses[currentUserId] === 'no' && styles.rsvpButtonTextNoActive,
                      ]}
                    >
                      No
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
              
              {currentUserId && event.rsvpResponses[currentUserId] && (
                <View style={styles.rsvpStatus}>
                  <Text style={styles.rsvpStatusText}>
                    {event.rsvpResponses[currentUserId] === 'yes' 
                      ? "✓ You're attending this event" 
                      : "✗ You're not attending this event"
                    }
                  </Text>
                </View>
              )}
            </View>
          ))}
        </View>
      )}
      </ScrollView>

      <Modal
        visible={showAttendeesModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowAttendeesModal(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>Event Attendees</Text>
              {selectedEvent && (
                <Text style={styles.modalSubtitle}>{selectedEvent.title}</Text>
              )}
            </View>
            <TouchableOpacity
              onPress={() => setShowAttendeesModal(false)}
              style={styles.closeButton}
            >
              <X color="#64748b" size={24} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            <View style={styles.attendeesStats}>
              <LinearGradient
                colors={["#2563eb", "#3b82f6"]}
                style={styles.statsCard}
              >
                <Users color="#ffffff" size={28} />
                <Text style={styles.statsNumber}>{selectedEvent?.attendees.length || 0}</Text>
                <Text style={styles.statsLabel}>Total Attending</Text>
              </LinearGradient>
            </View>

            <View style={styles.attendeesList}>
              {getAttendeeDetails().map((attendee, index) => (
                <View key={attendee?.userId || index} style={styles.attendeeCard}>
                  <View style={styles.attendeeAvatar}>
                    {attendee?.photoUri ? (
                      <Image 
                        source={{ uri: attendee.photoUri }} 
                        style={styles.attendeeAvatarImage}
                      />
                    ) : (
                      <View style={styles.attendeeAvatarPlaceholder}>
                        <UserCircle2 color="#94a3b8" size={32} />
                      </View>
                    )}
                  </View>
                  
                  <View style={styles.attendeeInfo}>
                    <Text style={styles.attendeeName}>
                      {attendee?.firstName} {attendee?.lastName}
                    </Text>
                    <Text style={styles.attendeeMemberId}>ID: {attendee?.memberId}</Text>
                    {attendee?.phone && (
                      <Text style={styles.attendeeContact}>{attendee.phone}</Text>
                    )}
                  </View>

                  {attendee?.verified && (
                    <View style={styles.verifiedBadge}>
                      <Check color="#059669" size={14} />
                    </View>
                  )}
                </View>
              ))}

              {getAttendeeDetails().length === 0 && (
                <View style={styles.noAttendeesContainer}>
                  <Users color="#94a3b8" size={48} />
                  <Text style={styles.noAttendeesText}>No attendees yet</Text>
                  <Text style={styles.noAttendeesSubtext}>
                    Members who RSVP &quot;Yes&quot; will appear here
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  contentContainer: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingVertical: 20,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#1e293b",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: "#64748b",
  },
  noEventsContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 80,
    paddingHorizontal: 24,
  },
  noEventsText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#374151",
    textAlign: "center",
    marginTop: 16,
    marginBottom: 8,
  },
  noEventsSubtext: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
  },
  eventsContainer: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  eventCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  eventHeader: {
    marginBottom: 8,
  },
  eventTitleContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 4,
  },
  eventTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1e293b",
    flex: 1,
    marginRight: 12,
  },
  eventDate: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2563eb",
  },
  eventBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  eventBadgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  eventDescription: {
    fontSize: 14,
    color: "#64748b",
    lineHeight: 20,
    marginBottom: 16,
  },
  eventDetails: {
    marginBottom: 16,
  },
  eventDetail: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  eventDetailText: {
    marginLeft: 8,
    fontSize: 14,
    color: "#374151",
  },
  rsvpContainer: {
    marginTop: 4,
  },
  rsvpLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  rsvpButtons: {
    flexDirection: "row",
    gap: 12,
  },
  rsvpButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    gap: 6,
  },
  rsvpButtonYes: {
    backgroundColor: "#f0fdf4",
    borderColor: "#059669",
  },
  rsvpButtonYesActive: {
    backgroundColor: "#059669",
    borderColor: "#059669",
  },
  rsvpButtonNo: {
    backgroundColor: "#fef2f2",
    borderColor: "#dc2626",
  },
  rsvpButtonNoActive: {
    backgroundColor: "#dc2626",
    borderColor: "#dc2626",
  },
  rsvpButtonText: {
    fontSize: 14,
    fontWeight: "600",
  },
  rsvpButtonTextYes: {
    color: "#059669",
  },
  rsvpButtonTextYesActive: {
    color: "#ffffff",
  },
  rsvpButtonTextNo: {
    color: "#dc2626",
  },
  rsvpButtonTextNoActive: {
    color: "#ffffff",
  },
  rsvpStatus: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: "#f8fafc",
    borderRadius: 6,
    alignItems: "center",
  },
  rsvpStatusText: {
    fontSize: 12,
    fontWeight: "500",
    color: "#64748b",
  },
  loginPrompt: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  loginIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },
  loginTitle: {
    fontSize: 24,
    fontWeight: "bold" as const,
    color: "#1e293b",
    marginBottom: 8,
  },
  loginSubtitle: {
    fontSize: 16,
    color: "#64748b",
    textAlign: "center",
    marginBottom: 32,
  },
  loginButton: {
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
  loginButtonText: {
    color: "#2563eb",
    fontSize: 16,
    fontWeight: "600" as const,
  },
  eventDetailTextClickable: {
    color: "#2563eb",
    fontWeight: "600" as const,
    textDecorationLine: "underline" as const,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 20,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "bold" as const,
    color: "#1e293b",
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 14,
    color: "#64748b",
  },
  closeButton: {
    padding: 8,
  },
  modalContent: {
    flex: 1,
  },
  attendeesStats: {
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  statsCard: {
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  statsNumber: {
    fontSize: 48,
    fontWeight: "bold" as const,
    color: "#ffffff",
    marginTop: 12,
    marginBottom: 4,
  },
  statsLabel: {
    fontSize: 16,
    color: "#ffffff",
    opacity: 0.9,
  },
  attendeesList: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  attendeeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  attendeeAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginRight: 16,
    overflow: "hidden",
  },
  attendeeAvatarImage: {
    width: 56,
    height: 56,
  },
  attendeeAvatarPlaceholder: {
    width: 56,
    height: 56,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
  },
  attendeeInfo: {
    flex: 1,
  },
  attendeeName: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#1e293b",
    marginBottom: 4,
  },
  attendeeMemberId: {
    fontSize: 12,
    color: "#64748b",
    marginBottom: 2,
  },
  attendeeContact: {
    fontSize: 13,
    color: "#64748b",
  },
  verifiedBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#f0fdf4",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  noAttendeesContainer: {
    alignItems: "center",
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  noAttendeesText: {
    fontSize: 18,
    fontWeight: "600" as const,
    color: "#374151",
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  noAttendeesSubtext: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
  },
});