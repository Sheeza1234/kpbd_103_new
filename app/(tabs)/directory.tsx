import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Linking,
  Alert,
  SafeAreaView,
  Image,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import { Search, Phone, Shield, LogIn, Crown } from "lucide-react-native";
import { useDirectory } from "@/hooks/directory-context";
import { useMember } from "@/hooks/member-context";
import { useSettings } from "@/hooks/settings-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";

export default function DirectoryScreen() {
  const insets = useSafeAreaInsets();
  const { members, isLoading: directoryLoading } = useDirectory();
  const { member } = useMember();
  const { settings } = useSettings();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const isExecomUser = member?.isExecom === true;
  const isAdminUser = member?.isAdmin === true;
  const isVerifiedUser = member?.verified === true;

  // Define parish position hierarchy
  const positionHierarchy: { [key: string]: number } = {
    "Parish Priest": 1,
    "Assistant Parish Priest": 2,
    "Associate Priest": 3,
    "Permanent Deacon": 4,
    "KPB Coordinator": 5,
    "Parish Council Chairperson": 6,
    "Finance Committee Chair": 7,
    "Parish Secretary": 8,
    "Director of Religious Education": 9,
    "Liturgy Coordinator": 10,
    "Music Ministry Director": 11,
    "Youth Ministry Director": 12,
    "Social Justice Coordinator": 13,
    "Grand Knight": 14,
    "Legion President": 15,
    "CWL President": 16,
    "Lector Coordinator": 17,
    "Extraordinary Minister Coordinator": 18,
    "Altar Server Coordinator": 19,
    "Children's Catechesis Coordinator": 20,
    "RCIA Coordinator": 21,
    "Adult Faith Formation Coordinator": 22,
    "Young Adult Ministry Coordinator": 23,
    "Outreach Ministry Coordinator": 24,
    "St. Vincent de Paul President": 25,
    "Prayer Group Coordinator": 26,
    "Rosary Society President": 27,
    "Adoration Coordinator": 28,
    "Marriage Preparation Coordinators": 29,
    "Family Life Coordinator": 30,
    "Hospitality Coordinator": 31,
    "Events Coordinator": 32,
  };

  // Filter members based on user type, privacy settings, and search query
  const filteredMembers = useMemo(() => {
    if (!member) return [];
    
    let membersToShow = members;
    
    // Show all members (both verified and unverified)
    // Apply privacy filtering - only show members who have directory listing enabled
    // Note: We would need to get individual member privacy settings from a user settings store
    // For now, we'll assume all members want to be listed unless they specifically opt out
    
    // Apply search filter
    const searchFiltered = membersToShow.filter(
      (directoryMember) =>
        directoryMember.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (directoryMember.ministry && directoryMember.ministry.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (directoryMember.role && directoryMember.role.toLowerCase().includes(searchQuery.toLowerCase()))
    );
    
    // Sort by verification status first (verified first), then by parish position hierarchy
    return searchFiltered.sort((a, b) => {
      // Verified members come first
      if (a.verified && !b.verified) return -1;
      if (!a.verified && b.verified) return 1;
      
      const aPosition = positionHierarchy[a.role] || 999;
      const bPosition = positionHierarchy[b.role] || 999;
      
      if (aPosition !== bPosition) {
        return aPosition - bPosition;
      }
      
      // If same position level, sort alphabetically by name
      return a.name.localeCompare(b.name);
    });
  }, [member, members, searchQuery, isExecomUser]);

  // Calculate verified and total members count
  const memberCounts = useMemo(() => {
    const verified = members.filter(member => member.verified === true).length;
    const total = members.length;
    return { verified, total };
  }, [members]);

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
            Please login to access the member directory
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

  const handlePhoneCall = (phone: string) => {
    if (!isExecomUser) {
      Alert.alert(
        "Execom Feature",
        "Phone calling is available for Execom members only. Upgrade to Execom to access this feature."
      );
      return;
    }
    if (phone) {
      Linking.openURL(`tel:${phone}`);
    }
  };

  const handleSendWhatsApp = (phone: string) => {
    if (!isExecomUser) {
      Alert.alert(
        "Execom Feature", 
        "WhatsApp messaging is available for Execom members only. Upgrade to Execom to access this feature."
      );
      return;
    }
    if (phone) {
      let cleanPhone = phone.replace(/[^0-9+]/g, '');
      if (!cleanPhone.startsWith('+')) {
        cleanPhone = '+973' + cleanPhone;
      }
      Linking.openURL(`whatsapp://send?phone=${cleanPhone}`);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 1000);
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Member Directory</Text>
        <Text style={styles.headerSubtitle}>Connect with our community</Text>
        <View style={styles.statsContainer}>
          <Text style={styles.statsText}>
            {memberCounts.total} member{memberCounts.total !== 1 ? 's' : ''} ({memberCounts.verified} verified)
          </Text>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <Search color="#64748b" size={20} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search members..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#94a3b8"
          />
        </View>
      </View>

      <ScrollView 
        style={styles.membersList} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {filteredMembers.map((directoryMember) => (
          <TouchableOpacity 
            key={directoryMember.id} 
            style={styles.memberCard}
            onPress={() => {
              if (isVerifiedUser || isExecomUser) {
                router.push(`/member-detail?memberId=${directoryMember.id}`);
              } else {
                Alert.alert(
                  "Verification Required",
                  "Viewing detailed member profiles is available for verified members only."
                );
              }
            }}
            activeOpacity={isVerifiedUser || isExecomUser ? 0.7 : 1}
          >
            <View style={styles.memberInfo}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {directoryMember.name.split(" ").map(n => n[0]).join("")}
                </Text>
              </View>
              
              <View style={styles.memberDetails}>
                <View style={styles.memberNameRow}>
                  <Text style={styles.memberName}>{directoryMember.name}</Text>
                  {directoryMember.verified && (
                    <Image 
                      source={{ uri: 'https://r2-pub.rork.com/generated-images/6c33887f-cf32-445c-b49c-f7abb30d1818.png' }} 
                      style={styles.verifiedIcon}
                    />
                  )}
                  {directoryMember.isExecom && (
                    <Crown color="#f59e0b" size={16} />
                  )}
                </View>
                
                {/* Show role for all users, ministry hidden for verified users */}
                <Text style={styles.memberRole}>{directoryMember.role}</Text>
                
                {isExecomUser && !isVerifiedUser ? (
                  <>
                    <Text style={styles.memberMinistry}>{directoryMember.ministry}</Text>
                  </>
                ) : null}
              </View>
            </View>

            <View style={styles.contactButtons}>
              {isExecomUser ? (
                <>
                  <TouchableOpacity 
                    style={styles.contactButton}
                    onPress={() => handlePhoneCall(directoryMember.phone || '')}
                  >
                    <Phone color="#2563eb" size={18} />
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity 
                  style={[styles.contactButton, styles.disabledButton]}
                  onPress={() => Alert.alert(
                    "Execom Feature",
                    "Contact features are available for Execom members only."
                  )}
                >
                  <Phone color="#94a3b8" size={18} />
                </TouchableOpacity>
              )}
            </View>
          </TouchableOpacity>
        ))}
        
        {directoryLoading && (
          <View style={styles.emptyState}>
            <Shield color="#94a3b8" size={48} />
            <Text style={styles.emptyStateTitle}>Loading Directory...</Text>
            <Text style={styles.emptyStateDescription}>
              Synchronizing with registered accounts
            </Text>
          </View>
        )}
        
        {!directoryLoading && filteredMembers.length === 0 && (
          <View style={styles.emptyState}>
            <Shield color="#94a3b8" size={48} />
            <Text style={styles.emptyStateTitle}>No Members Found</Text>
            <Text style={styles.emptyStateDescription}>
              {searchQuery 
                ? "Try adjusting your search criteria"
                : "No members in the directory yet"
              }
            </Text>
          </View>
        )}
        

      </ScrollView>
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
  searchContainer: {
    paddingHorizontal: 24,
    marginBottom: 20,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: "#374151",
  },
  membersList: {
    flex: 1,
    paddingHorizontal: 24,
  },
  memberCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  memberInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#dbeafe",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  avatarText: {
    color: "#2563eb",
    fontSize: 16,
    fontWeight: "bold",
  },
  memberDetails: {
    flex: 1,
  },
  memberName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 2,
  },
  memberMinistry: {
    fontSize: 14,
    color: "#2563eb",
    marginBottom: 2,
  },
  memberRole: {
    fontSize: 12,
    color: "#64748b",
  },
  contactButtons: {
    flexDirection: "row",
    gap: 8,
  },
  contactButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#f1f5f9",
    justifyContent: "center",
    alignItems: "center",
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
  memberNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 2,
  },
  memberPhone: {
    fontSize: 12,
    color: "#10b981",
    marginTop: 2,
  },
  standardUserNote: {
    fontSize: 12,
    color: "#94a3b8",
    fontStyle: "italic",
  },
  disabledButton: {
    opacity: 0.5,
  },

  emptyState: {
    alignItems: "center",
    paddingVertical: 48,
    paddingHorizontal: 32,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: "600" as const,
    color: "#374151",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateDescription: {
    fontSize: 14,
    color: "#6b7280",
    textAlign: "center",
    lineHeight: 20,
  },
  statsContainer: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 6,
    backgroundColor: "#dbeafe",
    borderRadius: 20,
  },
  statsText: {
    fontSize: 14,
    color: "#2563eb",
    fontWeight: "600" as const,
    textAlign: "center",
  },
  verifiedIcon: {
    width: 16,
    height: 16,
  },
});