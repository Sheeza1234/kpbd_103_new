import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Image,
  Alert,
  Linking,
} from "react-native";
import { Stack, useRouter, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Shield,
  Crown,
  IdCard,
  Home,
  Users,
  Lock,
  Eye,
  MessageCircle,
} from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSupabaseUsers } from "@/hooks/supabase-users-context";
import { useMember } from "@/hooks/member-context";
import { BAHRAIN_AREAS } from "@/constants/bahrain-areas";

export default function MemberDetailScreen() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const { users } = useSupabaseUsers();
  const { member: currentMember } = useMember();
  const router = useRouter();

  const memberDetail = users.find((u) => u.memberId === memberId);
  const isExecomUser = currentMember?.isExecom === true;
  const isVerifiedUser = currentMember?.verified === true;
  const isAdminUser = currentMember?.isAdmin === true;

  if (!isVerifiedUser && !isExecomUser) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />
        <View style={styles.errorContainer}>
          <Shield color="#ef4444" size={48} />
          <Text style={styles.errorTitle}>Access Denied</Text>
          <Text style={styles.errorText}>
            This feature is only available for verified members.
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/(tabs)");
              }
            }}
          >
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (!memberDetail) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />
        <View style={styles.errorContainer}>
          <User color="#94a3b8" size={48} />
          <Text style={styles.errorTitle}>Member Not Found</Text>
          <Text style={styles.errorText}>
            The member you&apos;re looking for could not be found.
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/(tabs)");
              }
            }}
          >
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch {
      return dateString;
    }
  };

  const getAreaDisplayName = (areaCode: string) => {
    return BAHRAIN_AREAS.includes(areaCode as any) ? areaCode : areaCode;
  };

  const isPhoneVisible = isAdminUser || memberDetail.phoneVisible !== false;
  const isEmailVisible = isAdminUser || memberDetail.emailVisible !== false;
  const isBirthdayVisible = isAdminUser || memberDetail.birthdayVisible !== false;
  const isAddressVisible = isAdminUser || memberDetail.addressVisible !== false;

  const handlePhoneCall = () => {
    if (!isPhoneVisible && !isAdminUser) {
      Alert.alert("Private Information", "This member has chosen to keep their phone number private.");
      return;
    }
    if (memberDetail.phone) {
      Linking.openURL(`tel:${memberDetail.phone}`);
    } else {
      Alert.alert("No Phone Number", "This member has no phone number on file.");
    }
  };

  const handleSendWhatsApp = () => {
    if (!isPhoneVisible && !isAdminUser) {
      Alert.alert("Private Information", "This member has chosen to keep their phone number private.");
      return;
    }
    if (memberDetail.phone) {
      let cleanPhone = memberDetail.phone.replace(/[^0-9+]/g, '');
      if (!cleanPhone.startsWith('+')) {
        cleanPhone = '+973' + cleanPhone;
      }
      Linking.openURL(`whatsapp://send?phone=${cleanPhone}`);
    } else {
      Alert.alert("No Phone Number", "This member has no phone number on file.");
    }
  };

  const handleSendEmail = () => {
    if (!isEmailVisible && !isAdminUser) {
      Alert.alert("Private Information", "This member has chosen to keep their email address private.");
      return;
    }
    if (memberDetail.email) {
      Linking.openURL(`mailto:${memberDetail.email}`);
    } else {
      Alert.alert("No Email", "This member has no email address on file.");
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
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/(tabs)");
            }
          }}
        >
          <ArrowLeft color="#1e293b" size={24} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Member Profile</Text>

        <View style={styles.headerButton} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.profileHeader}>
          <View style={styles.avatarContainer}>
            {memberDetail.photoUri ? (
              <Image
                source={{ uri: memberDetail.photoUri }}
                style={styles.avatar}
              />
            ) : (
              <LinearGradient
                colors={["#2563eb", "#3b82f6"]}
                style={styles.avatarGradient}
              >
                <User color="#ffffff" size={48} />
              </LinearGradient>
            )}
          </View>

          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>
              {memberDetail.firstName} {memberDetail.lastName}
            </Text>
            <Text style={styles.profileRole}>
              {memberDetail.role || "Parishioner"}
            </Text>

            <View style={styles.badgesContainer}>
              {memberDetail.verified && (
                <View style={styles.verifiedBadge}>
                  <Image 
                    source={{ uri: 'https://r2-pub.rork.com/generated-images/6c33887f-cf32-445c-b49c-f7abb30d1818.png' }} 
                    style={styles.verifiedIcon}
                  />
                  <Text style={styles.badgeText}>Verified</Text>
                </View>
              )}
              {memberDetail.isAdmin && (
                <View style={styles.adminBadge}>
                  <Shield color="#dc2626" size={16} />
                  <Text style={styles.badgeText}>Admin</Text>
                </View>
              )}
              {memberDetail.isExecom && (
                <View style={styles.execomBadge}>
                  <Crown color="#fbbf24" size={16} />
                  <Text style={styles.badgeText}>Execom</Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handlePhoneCall}
            >
              <LinearGradient
                colors={["#10b981", "#059669"]}
                style={styles.actionButtonGradient}
              >
                <Phone color="#ffffff" size={20} />
              </LinearGradient>
              <Text style={styles.actionButtonLabel}>Call</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleSendWhatsApp}
            >
              <LinearGradient
                colors={["#25D366", "#128C7E"]}
                style={styles.actionButtonGradient}
              >
                <MessageCircle color="#ffffff" size={20} />
              </LinearGradient>
              <Text style={styles.actionButtonLabel}>WhatsApp</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleSendEmail}
            >
              <LinearGradient
                colors={["#8b5cf6", "#7c3aed"]}
                style={styles.actionButtonGradient}
              >
                <Mail color="#ffffff" size={20} />
              </LinearGradient>
              <Text style={styles.actionButtonLabel}>Email</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.detailsContainer}>
          <View style={styles.sectionHeader}>
            <IdCard color="#2563eb" size={24} />
            <Text style={styles.sectionTitle}>Member Information</Text>
          </View>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <IdCard color="#64748b" size={20} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Member ID</Text>
                <Text style={styles.infoValue}>{memberDetail.memberId}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <User color="#64748b" size={20} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Username</Text>
                <Text style={styles.infoValue}>
                  {memberDetail.username || "Not set"}
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Users color="#64748b" size={20} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Sex</Text>
                <Text style={styles.infoValue}>
                  {memberDetail.sex || "Not specified"}
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Calendar color="#64748b" size={20} />
              </View>
              <View style={styles.infoContent}>
                <View style={styles.labelRow}>
                  <Text style={styles.infoLabel}>Birthday</Text>
                  {!isBirthdayVisible && (
                    <View style={styles.privateBadge}>
                      <Lock color="#ef4444" size={12} />
                      <Text style={styles.privateBadgeText}>Private</Text>
                    </View>
                  )}
                  {isBirthdayVisible && !isAdminUser && (
                    <View style={styles.publicBadge}>
                      <Eye color="#10b981" size={12} />
                      <Text style={styles.publicBadgeText}>Visible</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.infoValue, !isBirthdayVisible && styles.privateText]}>
                  {isBirthdayVisible
                    ? (memberDetail.birthday ? formatDate(memberDetail.birthday) : "Not specified")
                    : "Hidden by user"}
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Users color="#64748b" size={20} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Marital Status</Text>
                <Text style={styles.infoValue}>
                  {memberDetail.maritalStatus || "Not specified"}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Mail color="#2563eb" size={24} />
            <Text style={styles.sectionTitle}>Contact Information</Text>
          </View>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Mail color="#64748b" size={20} />
              </View>
              <View style={styles.infoContent}>
                <View style={styles.labelRow}>
                  <Text style={styles.infoLabel}>Email</Text>
                  {!isEmailVisible && (
                    <View style={styles.privateBadge}>
                      <Lock color="#ef4444" size={12} />
                      <Text style={styles.privateBadgeText}>Private</Text>
                    </View>
                  )}
                  {isEmailVisible && !isAdminUser && (
                    <View style={styles.publicBadge}>
                      <Eye color="#10b981" size={12} />
                      <Text style={styles.publicBadgeText}>Visible</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.infoValue, isEmailVisible ? styles.linkText : styles.privateText]}>
                  {isEmailVisible ? memberDetail.email : "Hidden by user"}
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Phone color="#64748b" size={20} />
              </View>
              <View style={styles.infoContent}>
                <View style={styles.labelRow}>
                  <Text style={styles.infoLabel}>Phone</Text>
                  {!isPhoneVisible && (
                    <View style={styles.privateBadge}>
                      <Lock color="#ef4444" size={12} />
                      <Text style={styles.privateBadgeText}>Private</Text>
                    </View>
                  )}
                  {isPhoneVisible && !isAdminUser && (
                    <View style={styles.publicBadge}>
                      <Eye color="#10b981" size={12} />
                      <Text style={styles.publicBadgeText}>Visible</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.infoValue, isPhoneVisible ? styles.linkText : styles.privateText]}>
                  {isPhoneVisible ? (memberDetail.phone || "Not specified") : "Hidden by user"}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Home color="#2563eb" size={24} />
            <Text style={styles.sectionTitle}>Address Information</Text>
          </View>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <MapPin color="#64748b" size={20} />
              </View>
              <View style={styles.infoContent}>
                <View style={styles.labelRow}>
                  <Text style={styles.infoLabel}>Address</Text>
                  {!isAddressVisible && (
                    <View style={styles.privateBadge}>
                      <Lock color="#ef4444" size={12} />
                      <Text style={styles.privateBadgeText}>Private</Text>
                    </View>
                  )}
                  {isAddressVisible && !isAdminUser && (
                    <View style={styles.publicBadge}>
                      <Eye color="#10b981" size={12} />
                      <Text style={styles.publicBadgeText}>Visible</Text>
                    </View>
                  )}
                </View>
                {isAddressVisible ? (
                  <View style={styles.addressContainer}>
                    <Text style={styles.infoValue}>
                      {memberDetail.buildingName || "Not specified"}
                    </Text>
                    <Text style={styles.infoValue}>
                      Block {memberDetail.blockNumber || "Not specified"}
                    </Text>
                    <Text style={styles.infoValue}>
                      {memberDetail.areaCity ? getAreaDisplayName(memberDetail.areaCity) : "Not specified"}
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.infoValue, styles.privateText]}>
                    Hidden by user
                  </Text>
                )}
              </View>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Calendar color="#2563eb" size={24} />
            <Text style={styles.sectionTitle}>Account Information</Text>
          </View>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Calendar color="#64748b" size={20} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Member Since</Text>
                <Text style={styles.infoValue}>
                  {memberDetail.joinDate
                    ? formatDate(memberDetail.joinDate)
                    : "Not specified"}
                </Text>
              </View>
            </View>

            {memberDetail.verified && memberDetail.verifiedValidUntil && (
              <>
                <View style={styles.divider} />
                <View style={styles.infoRow}>
                  <View style={styles.infoIcon}>
                    <Image 
                      source={{ uri: 'https://r2-pub.rork.com/generated-images/6c33887f-cf32-445c-b49c-f7abb30d1818.png' }} 
                      style={styles.verifiedIconLarge}
                    />
                  </View>
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>
                      Verification Valid Until
                    </Text>
                    <Text style={styles.infoValue}>
                      {formatDate(memberDetail.verifiedValidUntil)}
                    </Text>
                  </View>
                </View>
              </>
            )}
          </View>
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
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f1f5f9",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600" as const,
    color: "#1e293b",
  },
  content: {
    flex: 1,
  },
  profileHeader: {
    backgroundColor: "#ffffff",
    padding: 24,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  avatarContainer: {
    marginBottom: 16,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  avatarGradient: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: "center",
    alignItems: "center",
  },
  profileInfo: {
    alignItems: "center",
    marginBottom: 24,
  },
  profileName: {
    fontSize: 26,
    fontWeight: "bold" as const,
    color: "#1e293b",
    marginBottom: 4,
  },
  profileRole: {
    fontSize: 16,
    color: "#64748b",
    marginBottom: 12,
  },
  badgesContainer: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ecfdf5",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  adminBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fef2f2",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  execomBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fffbeb",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600" as const,
    color: "#1e293b",
  },
  actionButtons: {
    flexDirection: "row",
    gap: 16,
    width: "100%",
    justifyContent: "center",
  },
  actionButton: {
    alignItems: "center",
    gap: 8,
  },
  actionButtonGradient: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  actionButtonLabel: {
    fontSize: 12,
    fontWeight: "600" as const,
    color: "#64748b",
  },
  detailsContainer: {
    padding: 20,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 8,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600" as const,
    color: "#1e293b",
  },
  infoCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 12,
  },
  infoIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f1f5f9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  infoContent: {
    flex: 1,
    justifyContent: "center",
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: "500" as const,
    color: "#64748b",
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: "500" as const,
    color: "#1e293b",
    lineHeight: 22,
  },
  linkText: {
    color: "#2563eb",
  },
  privateText: {
    color: "#94a3b8",
    fontStyle: "italic" as const,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  privateBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fef2f2",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: "#fecaca",
  },
  privateBadgeText: {
    fontSize: 10,
    fontWeight: "600" as const,
    color: "#ef4444",
  },
  publicBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ecfdf5",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: "#a7f3d0",
  },
  publicBadgeText: {
    fontSize: 10,
    fontWeight: "600" as const,
    color: "#10b981",
  },
  addressContainer: {
    gap: 4,
  },
  divider: {
    height: 1,
    backgroundColor: "#f1f5f9",
    marginVertical: 4,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: "bold" as const,
    color: "#1e293b",
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: "#64748b",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 24,
  },
  backButton: {
    backgroundColor: "#2563eb",
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
  },
  backButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600" as const,
  },
  verifiedIcon: {
    width: 16,
    height: 16,
  },
  verifiedIconLarge: {
    width: 20,
    height: 20,
  },
});
