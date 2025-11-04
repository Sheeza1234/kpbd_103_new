import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Image,
  Alert,
  TextInput,
  Modal,
  FlatList,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import {
  ArrowLeft,
  Edit3,
  Save,
  X,
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Shield,
  Crown,
  ChevronDown,
} from "lucide-react-native";
import { useSupabaseMember } from "@/hooks/supabase-member-context";
import { useSupabaseUsers } from "@/hooks/supabase-users-context";
import { LinearGradient } from "expo-linear-gradient";
import { BAHRAIN_AREAS } from "@/constants/bahrain-areas";

export default function ProfileScreen() {
  const { member, updateMember, isLoading: memberLoading } = useSupabaseMember();
  const { users } = useSupabaseUsers();
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [editedMember, setEditedMember] = useState(member);
  const [isLoading, setIsLoading] = useState(false);
  const [showAreaPicker, setShowAreaPicker] = useState(false);
  const [areaSearchQuery, setAreaSearchQuery] = useState("");

  useEffect(() => {
    if (member) {
      setEditedMember(member);
    }
  }, [member]);

  if (memberLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Loading profile...</Text>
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
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>No profile data found</Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/(tabs)');
              }
            }}
          >
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleSave = async () => {
    if (!editedMember || !member) return;

    // Validate required fields
    if (!editedMember.firstName?.trim() || !editedMember.lastName?.trim()) {
      Alert.alert("Error", "Please fill in all required fields (First Name, Last Name)");
      return;
    }

    // Validate email is not blank
    if (!editedMember.email?.trim()) {
      Alert.alert("Error", "Email address cannot be blank");
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(editedMember.email.trim())) {
      Alert.alert("Error", "Please enter a valid email address");
      return;
    }

    // Validate phone is not blank
    if (!editedMember.phone?.trim()) {
      Alert.alert("Error", "Phone number cannot be blank");
      return;
    }

    // Check if email is already used by another user
    if (editedMember.email.trim() !== member.email) {
      const emailExists = users.some(
        (user) => user.email.toLowerCase() === editedMember.email.trim().toLowerCase() && user.id !== member.id
      );
      if (emailExists) {
        Alert.alert("Error", "This email address is already registered to another user. Please use a different email.");
        return;
      }
    }

    // Check if phone number is already used by another user
    if (editedMember.phone.trim() !== member.phone) {
      const phoneExists = users.some(
        (user) => user.phone === editedMember.phone.trim() && user.id !== member.id
      );
      if (phoneExists) {
        Alert.alert("Error", "This phone number is already registered to another user. Please use a different phone number.");
        return;
      }
    }

    setIsLoading(true);
    try {
      console.log('Updating member profile with:', editedMember);
      const { data, error } = await updateMember(editedMember);
      
      if (error) {
        console.error('Error updating profile:', error);
        Alert.alert("Error", `Failed to update profile: ${error}`);
        return;
      }
      
      console.log('Profile updated successfully:', data);
      setIsEditing(false);
      Alert.alert("Success", "Profile updated successfully!");
    } catch (error) {
      console.error("Exception updating profile:", error);
      Alert.alert("Error", "Failed to update profile. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setEditedMember(member);
    setIsEditing(false);
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return dateString;
    }
  };

  const getAreaDisplayName = (areaCode: string) => {
    return BAHRAIN_AREAS.includes(areaCode as any) ? areaCode : areaCode;
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />
      
      {/* Custom Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)');
            }
          }}
        >
          <ArrowLeft color="#1e293b" size={24} />
        </TouchableOpacity>
        
        <Text style={styles.headerTitle}>
          {isEditing ? "Edit Profile" : "Profile"}
        </Text>
        
        <TouchableOpacity
          style={styles.headerButton}
          onPress={isEditing ? (isLoading ? undefined : handleSave) : () => setIsEditing(true)}
          disabled={isLoading}
        >
          {isEditing ? (
            <Save color={isLoading ? "#94a3b8" : "#2563eb"} size={24} />
          ) : (
            <Edit3 color="#2563eb" size={24} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarContainer}>
            {member.photoUri ? (
              <Image source={{ uri: member.photoUri }} style={styles.avatar} />
            ) : (
              <LinearGradient
                colors={["#2563eb", "#3b82f6"]}
                style={styles.avatarGradient}
              >
                <User color="#ffffff" size={40} />
              </LinearGradient>
            )}
          </View>
          
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>
              {member.firstName} {member.lastName}
            </Text>
            <Text style={styles.profileRole}>{member.role || "Parishioner"}</Text>
            
            {/* Status Badges */}
            <View style={styles.badgesContainer}>
              {member.verified && (
                <View style={styles.verifiedBadge}>
                  <Image 
                    source={{ uri: 'https://r2-pub.rork.com/generated-images/6c33887f-cf32-445c-b49c-f7abb30d1818.png' }} 
                    style={styles.verifiedIcon}
                  />
                  <Text style={styles.badgeText}>Verified</Text>
                </View>
              )}
              {member.isAdmin && (
                <View style={styles.adminBadge}>
                  <Shield color="#dc2626" size={16} />
                  <Text style={styles.badgeText}>Admin</Text>
                </View>
              )}
              {member.isExecom && (
                <View style={styles.execomBadge}>
                  <Crown color="#fbbf24" size={16} />
                  <Text style={styles.badgeText}>Execom</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Profile Details */}
        <View style={styles.detailsContainer}>
          <Text style={styles.sectionTitle}>Personal Information</Text>
          
          {/* First Name */}
          <View style={styles.fieldContainer}>
            <View style={styles.fieldHeader}>
              <User color="#64748b" size={20} />
              <Text style={styles.fieldLabel}>First Name</Text>
            </View>
            {isEditing ? (
              <TextInput
                style={styles.textInput}
                value={editedMember?.firstName || ""}
                onChangeText={(text) => setEditedMember(prev => prev ? {...prev, firstName: text} : null)}
                placeholder="Enter first name"
                placeholderTextColor="#94a3b8"
              />
            ) : (
              <Text style={styles.fieldValue}>{member.firstName}</Text>
            )}
          </View>

          {/* Last Name */}
          <View style={styles.fieldContainer}>
            <View style={styles.fieldHeader}>
              <User color="#64748b" size={20} />
              <Text style={styles.fieldLabel}>Last Name</Text>
            </View>
            {isEditing ? (
              <TextInput
                style={styles.textInput}
                value={editedMember?.lastName || ""}
                onChangeText={(text) => setEditedMember(prev => prev ? {...prev, lastName: text} : null)}
                placeholder="Enter last name"
                placeholderTextColor="#94a3b8"
              />
            ) : (
              <Text style={styles.fieldValue}>{member.lastName}</Text>
            )}
          </View>

          {/* Email */}
          <View style={styles.fieldContainer}>
            <View style={styles.fieldHeader}>
              <Mail color="#64748b" size={20} />
              <Text style={styles.fieldLabel}>Email</Text>
            </View>
            {isEditing ? (
              <TextInput
                style={styles.textInput}
                value={editedMember?.email || ""}
                onChangeText={(text) => setEditedMember(prev => prev ? {...prev, email: text} : null)}
                placeholder="Enter email address"
                placeholderTextColor="#94a3b8"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            ) : (
              <Text style={styles.fieldValue}>{member.email}</Text>
            )}
          </View>

          {/* Phone */}
          <View style={styles.fieldContainer}>
            <View style={styles.fieldHeader}>
              <Phone color="#64748b" size={20} />
              <Text style={styles.fieldLabel}>Phone</Text>
            </View>
            {isEditing ? (
              <TextInput
                style={styles.textInput}
                value={editedMember?.phone || ""}
                onChangeText={(text) => setEditedMember(prev => prev ? {...prev, phone: text} : null)}
                placeholder="Enter phone number"
                placeholderTextColor="#94a3b8"
                keyboardType="phone-pad"
              />
            ) : (
              <Text style={styles.fieldValue}>{member.phone}</Text>
            )}
          </View>

          {/* Birthday */}
          <View style={styles.fieldContainer}>
            <View style={styles.fieldHeader}>
              <Calendar color="#64748b" size={20} />
              <Text style={styles.fieldLabel}>Birthday</Text>
            </View>
            {isEditing ? (
              <TextInput
                style={styles.textInput}
                value={editedMember?.birthday || ""}
                onChangeText={(text) => setEditedMember(prev => prev ? {...prev, birthday: text} : null)}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#94a3b8"
              />
            ) : (
              <Text style={styles.fieldValue}>
                {member.birthday ? formatDate(member.birthday) : "Not specified"}
              </Text>
            )}
          </View>

          {/* Address Section */}
          <Text style={styles.sectionTitle}>Address Information</Text>
          
          {/* Building Name */}
          <View style={styles.fieldContainer}>
            <View style={styles.fieldHeader}>
              <MapPin color="#64748b" size={20} />
              <Text style={styles.fieldLabel}>Building Name</Text>
            </View>
            {isEditing ? (
              <TextInput
                style={styles.textInput}
                value={editedMember?.buildingName || ""}
                onChangeText={(text) => setEditedMember(prev => prev ? {...prev, buildingName: text} : null)}
                placeholder="Enter building name"
                placeholderTextColor="#94a3b8"
              />
            ) : (
              <Text style={styles.fieldValue}>{member.buildingName || "Not specified"}</Text>
            )}
          </View>

          {/* Block Number */}
          <View style={styles.fieldContainer}>
            <View style={styles.fieldHeader}>
              <MapPin color="#64748b" size={20} />
              <Text style={styles.fieldLabel}>Block Number</Text>
            </View>
            {isEditing ? (
              <TextInput
                style={styles.textInput}
                value={editedMember?.blockNumber || ""}
                onChangeText={(text) => setEditedMember(prev => prev ? {...prev, blockNumber: text} : null)}
                placeholder="Enter block number"
                placeholderTextColor="#94a3b8"
              />
            ) : (
              <Text style={styles.fieldValue}>{member.blockNumber || "Not specified"}</Text>
            )}
          </View>

          {/* Area/City */}
          <View style={styles.fieldContainer}>
            <View style={styles.fieldHeader}>
              <MapPin color="#64748b" size={20} />
              <Text style={styles.fieldLabel}>Area/City</Text>
            </View>
            {isEditing ? (
              <TouchableOpacity 
                style={styles.areaSelector}
                onPress={() => setShowAreaPicker(true)}
              >
                <Text style={[
                  styles.areaSelectorText,
                  !editedMember?.areaCity && styles.areaSelectorPlaceholder
                ]}>
                  {editedMember?.areaCity || "Select your area"}
                </Text>
                <ChevronDown color="#94a3b8" size={20} />
              </TouchableOpacity>
            ) : (
              <Text style={styles.fieldValue}>
                {member.areaCity ? getAreaDisplayName(member.areaCity) : "Not specified"}
              </Text>
            )}
          </View>

          {/* Account Information */}
          <Text style={styles.sectionTitle}>Account Information</Text>
          
          <View style={styles.fieldContainer}>
            <View style={styles.fieldHeader}>
              <Calendar color="#64748b" size={20} />
              <Text style={styles.fieldLabel}>Member Since</Text>
            </View>
            <Text style={styles.fieldValue}>
              {member.joinDate ? formatDate(member.joinDate) : "Not specified"}
            </Text>
          </View>

          {member.verified && member.verifiedValidUntil && (
            <View style={styles.fieldContainer}>
              <View style={styles.fieldHeader}>
                <Image 
                  source={{ uri: 'https://r2-pub.rork.com/generated-images/6c33887f-cf32-445c-b49c-f7abb30d1818.png' }} 
                  style={styles.verifiedIconLarge}
                />
                <Text style={styles.fieldLabel}>Verification Valid Until</Text>
              </View>
              <Text style={styles.fieldValue}>
                {formatDate(member.verifiedValidUntil)}
              </Text>
            </View>
          )}
        </View>

        {/* Cancel Button (only shown when editing) */}
        {isEditing && (
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleCancel}
            disabled={isLoading}
          >
            <X color="#ef4444" size={20} />
            <Text style={styles.cancelButtonText}>Cancel Changes</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Area Picker Modal */}
      <Modal
        visible={showAreaPicker}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          setShowAreaPicker(false);
          setAreaSearchQuery("");
        }}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Area</Text>
            <TouchableOpacity 
              onPress={() => {
                setShowAreaPicker(false);
                setAreaSearchQuery("");
              }}
              style={styles.modalCloseButton}
            >
              <X color="#64748b" size={24} />
            </TouchableOpacity>
          </View>
          
          <View style={styles.searchContainer}>
            <MapPin color="#94a3b8" size={20} />
            <TextInput
              style={styles.searchInput}
              value={areaSearchQuery}
              onChangeText={setAreaSearchQuery}
              placeholder="Search areas..."
              placeholderTextColor="#94a3b8"
              autoCapitalize="none"
            />
            {areaSearchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setAreaSearchQuery("")}>
                <X color="#94a3b8" size={20} />
              </TouchableOpacity>
            )}
          </View>
          
          <FlatList
            data={BAHRAIN_AREAS.filter(area => 
              area.toLowerCase().includes(areaSearchQuery.toLowerCase())
            )}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.areaOption,
                  editedMember?.areaCity === item && styles.areaOptionSelected
                ]}
                onPress={() => {
                  setEditedMember(prev => prev ? {...prev, areaCity: item} : null);
                  setShowAreaPicker(false);
                  setAreaSearchQuery("");
                }}
              >
                <MapPin 
                  color={editedMember?.areaCity === item ? "#2563eb" : "#94a3b8"} 
                  size={20} 
                />
                <Text style={[
                  styles.areaOptionText,
                  editedMember?.areaCity === item && styles.areaOptionTextSelected
                ]}>
                  {item}
                </Text>
                {editedMember?.areaCity === item && (
                  <View style={styles.selectedIndicator} />
                )}
              </TouchableOpacity>
            )}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.areaListContent}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <MapPin color="#94a3b8" size={48} />
                <Text style={styles.emptyText}>No areas found</Text>
                <Text style={styles.emptySubtext}>Try a different search term</Text>
              </View>
            }
          />
        </View>
      </Modal>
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
    fontWeight: "600",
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
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  avatarGradient: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  profileInfo: {
    alignItems: "center",
  },
  profileName: {
    fontSize: 24,
    fontWeight: "bold",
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
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  adminBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fef2f2",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  execomBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fffbeb",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1e293b",
  },
  detailsContainer: {
    padding: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 16,
    marginTop: 8,
  },
  fieldContainer: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  fieldHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748b",
  },
  fieldValue: {
    fontSize: 16,
    color: "#1e293b",
    lineHeight: 24,
  },
  textInput: {
    fontSize: 16,
    color: "#1e293b",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#f8fafc",
  },
  cancelButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
    marginHorizontal: 24,
    marginBottom: 24,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ef4444",
    gap: 8,
  },
  cancelButtonText: {
    color: "#ef4444",
    fontSize: 16,
    fontWeight: "600",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorText: {
    fontSize: 18,
    color: "#64748b",
    marginBottom: 16,
  },
  backButton: {
    backgroundColor: "#2563eb",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  verifiedIcon: {
    width: 16,
    height: 16,
  },
  verifiedIconLarge: {
    width: 20,
    height: 20,
  },
  areaSelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#f8fafc",
  },
  areaSelectorText: {
    fontSize: 16,
    color: "#1e293b",
    flex: 1,
  },
  areaSelectorPlaceholder: {
    color: "#94a3b8",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1e293b",
  },
  modalCloseButton: {
    padding: 4,
  },
  areaListContent: {
    padding: 16,
  },
  areaOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    gap: 12,
  },
  areaOptionSelected: {
    backgroundColor: "#eff6ff",
    borderColor: "#2563eb",
  },
  areaOptionText: {
    flex: 1,
    fontSize: 16,
    color: "#374151",
  },
  areaOptionTextSelected: {
    color: "#2563eb",
    fontWeight: "500",
  },
  selectedIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#2563eb",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: "#1e293b",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#64748b",
    marginTop: 16,
    marginBottom: 4,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#94a3b8",
    textAlign: "center",
  },
});