import React, { useRef, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Image,
  Alert,
  Platform,
  Modal,
  Linking,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
} from "react-native";
import { Stack } from "expo-router";
import {
  Bell,
  Shield,
  HelpCircle,
  LogOut,
  ChevronRight,
  User,
  Smartphone,
  Settings2,
  LogIn,
  CheckCircle,
  Crown,
  Download,
  X,
  Info,
  Heart,
  Users,
  Calendar,
  ExternalLink,
  QrCode,
  Edit3,
  Save,
} from "lucide-react-native";
import ViewShot from "react-native-view-shot";
import * as MediaLibrary from "expo-media-library";
import { useSettings } from "@/hooks/settings-context";
import { useSupabaseMember } from "@/hooks/supabase-member-context";
import { useMember } from "@/hooks/member-context";
import { useAuth } from "@/hooks/auth-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { formatDateToYYYYMMDD } from "@/constants/storage-utils";
import QRCode from 'react-native-qrcode-svg';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSupabaseUsers } from "@/hooks/supabase-users-context";
import type { SupabaseUser } from "@/hooks/supabase-users-context";
import { useSupabaseAboutApp } from "@/hooks/supabase-about-app-context";

export default function SettingsScreen() {
  const { settings } = useSettings();
  const { signOut } = useAuth();
  const { clearMember } = useMember();
  const { deleteMember } = useSupabaseMember();
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [scannedMember, setScannedMember] = useState<SupabaseUser | null>(null);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [deleteToken, setDeleteToken] = useState('');
  const [isVerifyingToken, setIsVerifyingToken] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const { users } = useSupabaseUsers();
  const { settings: aboutAppSettings, updateSettings: updateAboutAppSettings, isLoading: aboutAppLoading } = useSupabaseAboutApp();
  const [showEditAboutModal, setShowEditAboutModal] = useState(false);
  const [editedAboutSettings, setEditedAboutSettings] = useState({
    appName: '',
    appVersion: '',
    appDescription: '',
    missionStatement: '',
    contactEmail: '',
    contactPhone: '',
    contactAddress: '',
    lastUpdated: '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [activeEditTab, setActiveEditTab] = useState<'basic' | 'content' | 'contact'>('basic');
  const { member } = useSupabaseMember();

  // Calculate privacy score
  const privacyScore = useMemo(() => {
    const privacySettings = [
      member?.emailVisible ?? settings.emailVisible,
      member?.phoneVisible ?? settings.phoneVisible,
      member?.addressVisible ?? settings.addressVisible,
      member?.birthdayVisible ?? settings.birthdayVisible,
    ];
    
    const privateCount = privacySettings.filter(setting => !setting).length;
    return Math.round((privateCount / privacySettings.length) * 100);
  }, [member?.emailVisible, member?.phoneVisible, member?.addressVisible, member?.birthdayVisible, settings.emailVisible, settings.phoneVisible, settings.addressVisible, settings.birthdayVisible]);

  const getPrivacyLevel = (score: number) => {
    if (score >= 75) return { level: 'High', color: '#059669', bgColor: '#ecfdf5' };
    if (score >= 50) return { level: 'Medium', color: '#d97706', bgColor: '#fffbeb' };
    if (score >= 25) return { level: 'Low', color: '#dc2626', bgColor: '#fef2f2' };
    return { level: 'Open', color: '#2563eb', bgColor: '#eff6ff' };
  };

  const privacyLevel = getPrivacyLevel(privacyScore);
  const router = useRouter();
  const idCardRef = useRef<ViewShot>(null);

  const downloadIdCard = async () => {
    try {
      console.log('Download ID card initiated');
      
      if (Platform.OS === 'web') {
        Alert.alert('Not Available', 'Download feature is not available on web platform.');
        return;
      }

      console.log('Requesting media library permissions...');
      const { status } = await MediaLibrary.requestPermissionsAsync();
      console.log('Permission status:', status);
      
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant permission to save images to your gallery.');
        return;
      }

      if (!idCardRef.current) {
        console.error('ID card ref is null');
        Alert.alert('Error', 'Unable to capture ID card. Please try again.');
        return;
      }

      console.log('Capturing ID card...');
      const uri = await idCardRef.current.capture?.();
      console.log('Captured URI:', uri);
      
      if (!uri) {
        console.error('Capture returned null URI');
        Alert.alert('Error', 'Failed to capture ID card image.');
        return;
      }

      console.log('Saving to media library...');
      const asset = await MediaLibrary.saveToLibraryAsync(uri);
      console.log('Saved asset:', asset);
      
      Alert.alert('Success', 'ID card saved to your gallery!');
    } catch (error) {
      console.error('Error saving ID card:', error);
      Alert.alert('Error', `Failed to save ID card: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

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
            Please login to access settings and preferences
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

  const isAdmin = member?.isAdmin === true || member?.role === 'Administrator';
  const isExecom = member?.isExecom === true;

  const handleQRCodeScanned = ({ data }: { data: string }) => {
    console.log('QR Code scanned:', data);
    
    try {
      const parts = data.split('|');
      if (parts.length >= 1) {
        const memberId = parts[0];
        
        const foundMember = users.find(u => u.memberId === memberId);
        
        if (foundMember) {
          setScannedMember(foundMember);
          setShowQRScanner(false);
          setShowMemberModal(true);
        } else {
          Alert.alert('Member Not Found', `No member found with ID: ${memberId}`);
        }
      } else {
        Alert.alert('Invalid QR Code', 'The scanned QR code is not a valid member ID.');
      }
    } catch (error) {
      console.error('Error parsing QR code:', error);
      Alert.alert('Error', 'Failed to parse QR code data.');
    }
  };

  const openQRScanner = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Not Available', 'QR code scanning is not available on web platform.');
      return;
    }

    if (!cameraPermission) {
      Alert.alert('Loading', 'Camera permissions are loading...');
      return;
    }

    if (!cameraPermission.granted) {
      const { granted } = await requestCameraPermission();
      if (!granted) {
        Alert.alert('Permission Required', 'Camera permission is required to scan QR codes.');
        return;
      }
    }

    setShowQRScanner(true);
  };
  
  const getMemberKPBId = () => {
    if (!member?.memberId) return 'KPB-0000';
    return member.memberId;
  };

  const settingsOptions = [
    ...(isAdmin ? [{
      id: "admin",
      title: "Admin Panel",
      subtitle: "Manage events, members, and verification",
      icon: Settings2,
      type: "navigation" as const,
      action: () => router.push("/admin"),
    }, {
      id: "push-notifications",
      title: "Push Notifications",
      subtitle: "Send notifications to community members",
      icon: Bell,
      type: "navigation" as const,
      action: () => router.push("/push-notifications"),
    }] : []),
    ...(isExecom ? [{
      id: "qr-scanner",
      title: "Scan Member QR Code",
      subtitle: "Scan member ID to view profile details",
      icon: QrCode,
      type: "navigation" as const,
      action: openQRScanner,
    }] : []),
    {
      id: "profile",
      title: "View Profile",
      subtitle: "View and edit your personal information",
      icon: User,
      type: "navigation" as const,
      action: () => router.push("/profile"),
    },

    {
      id: "privacy",
      title: "Privacy Settings",
      subtitle: `Privacy Level: ${privacyLevel.level} • ${privacyScore}% Protected`,
      icon: Shield,
      type: "navigation" as const,
      action: () => router.push("/privacy"),
      badge: privacyLevel,
    },
    {
      id: "help",
      title: "Help & Support",
      subtitle: "Get help or contact support",
      icon: HelpCircle,
      type: "navigation" as const,
      action: () => router.push("/help"),
    },
    {
      id: "about",
      title: "About App",
      subtitle: `Version ${aboutAppSettings?.appVersion || '1.0.0'} • Learn more about KPB`,
      icon: Smartphone,
      type: "navigation" as const,
      action: () => setShowAboutModal(true),
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Settings</Text>
        <Text style={styles.headerSubtitle}>Manage your preferences</Text>
      </View>

      {/* Member ID Card */}
      <View style={styles.idCardContainer}>
        <ViewShot ref={idCardRef} options={{ format: "jpg", quality: 0.9 }}>
          <View style={[styles.idCard, member.isExecom && styles.execomCard]}>
          {member.isExecom ? (
            <LinearGradient
              colors={["#1e40af", "#2563eb"]}
              style={styles.idCardGradient}
            >
              <View style={styles.idCardHeaderWhite}>
                <View style={styles.organizationHeaderWhite}>
                  <Image 
                    source={{ uri: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/644nb5wwvlwlxxj0205en' }}
                    style={styles.organizationLogo}
                    resizeMode="contain"
                  />
                  <View style={styles.organizationTextContainer}>
                    <Text style={styles.churchNameWhite}>SACRED HEART CATHOLIC CHURCH</Text>
                    <Text style={styles.organizationNameWhite}>KATOLIKONG PINOY SA BAHRAIN</Text>
                  </View>
                  <Image 
                    source={{ uri: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/m5op5qjdgoh9ekulmqyrx' }}
                    style={styles.organizationLogoRight}
                    resizeMode="contain"
                  />
                </View>
                <View style={styles.idTypeContainer}>
                  <Text style={styles.idCardTypeTextWhite}>OFFICIAL IDENTIFICATION</Text>
                </View>
              </View>
              <View style={styles.idCardMainContent}>
                <View style={styles.idCardContent}>
                  {member.verified ? (
                    <>
                      <Text style={styles.idCardNumber}>{getMemberKPBId()}</Text>
                      <Text style={styles.idCardIssueDate}>
                        Issue Date: {formatDateToYYYYMMDD(member.joinDate)}
                      </Text>
                      {member.verifiedValidUntil && (
                        <Text style={styles.idCardValidUntil}>
                          Valid Until: {formatDateToYYYYMMDD(member.verifiedValidUntil)}
                        </Text>
                      )}
                      <View style={styles.badgesContainer}>
                        <View style={styles.verifiedBadge}>
                          <CheckCircle color="#2563eb" size={12} />
                          <Text style={styles.verifiedText}>Verified</Text>
                        </View>
                        <View style={styles.execomBadge}>
                          <Crown color="#2563eb" size={11} />
                          <Text style={styles.execomText}>Execom</Text>
                        </View>
                      </View>
                    </>
                  ) : (
                    <Text style={styles.unverifiedText}>UNVERIFIED</Text>
                  )}
                </View>
                <View style={styles.standardQrCodeContainer}>
                  <QRCode
                    value={`${getMemberKPBId()}|${member.firstName} ${member.lastName}|${member.role || 'Parishioner'}`}
                    size={60}
                    color="#2563eb"
                    backgroundColor="transparent"
                  />
                </View>
              </View>
              {member.verified && (
                <Text style={styles.idCardFullName}>
                  {(member.firstName + ' ' + member.lastName).toUpperCase()}
                </Text>
              )}
              <Text style={styles.idCardRole}>{member.role || 'Parishioner'}</Text>
            </LinearGradient>
          ) : (
            <View style={styles.standardIdCard}>
              <View style={styles.standardIdCardHeaderWhite}>
                <View style={styles.standardOrganizationHeaderWhite}>
                  <Image 
                    source={{ uri: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/644nb5wwvlwlxxj0205en' }}
                    style={styles.standardOrganizationLogo}
                    resizeMode="contain"
                  />
                  <View style={styles.standardOrganizationTextContainer}>
                    <Text style={styles.standardChurchNameWhite}>SACRED HEART CATHOLIC CHURCH</Text>
                    <Text style={styles.standardOrganizationNameWhite}>KATOLIKONG PINOY SA BAHRAIN</Text>
                  </View>
                  <Image 
                    source={{ uri: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/m5op5qjdgoh9ekulmqyrx' }}
                    style={styles.standardOrganizationLogoRight}
                    resizeMode="contain"
                  />
                </View>
                <View style={styles.standardIdTypeContainer}>
                  <Text style={styles.standardIdCardTypeTextWhite}>OFFICIAL IDENTIFICATION</Text>
                </View>
              </View>
              <View style={styles.standardIdMainContent}>
                <View style={styles.standardIdContent}>
                  {member.verified ? (
                    <>
                      <Text style={styles.standardIdNumber}>{getMemberKPBId()}</Text>
                      <Text style={styles.standardIdIssueDate}>
                        Issue Date: {formatDateToYYYYMMDD(member.joinDate)}
                      </Text>
                      {member.verifiedValidUntil && (
                        <Text style={styles.standardIdValidUntil}>
                          Valid Until: {formatDateToYYYYMMDD(member.verifiedValidUntil)}
                        </Text>
                      )}
                      <View style={styles.standardBadgesContainer}>
                        <View style={styles.standardVerifiedBadge}>
                          <CheckCircle color="#dc2626" size={12} />
                          <Text style={styles.standardVerifiedText}>Verified</Text>
                        </View>
                      </View>
                    </>
                  ) : (
                    <Text style={styles.standardUnverifiedText}>UNVERIFIED</Text>
                  )}
                </View>
                {member.verified && (
                  <View style={styles.standardQrCodeContainer}>
                    <QRCode
                      value={`${getMemberKPBId()}|${member.firstName} ${member.lastName}|${member.role || 'Parishioner'}`}
                      size={60}
                      color="#dc2626"
                      backgroundColor="transparent"
                    />
                  </View>
                )}
              </View>
              {member.verified && (
                <Text style={styles.standardIdFullName}>
                  {(member.firstName + ' ' + member.lastName).toUpperCase()}
                </Text>
              )}
              {member.verified && (
                <Text style={styles.standardIdRole}>
                  {member.role || 'Parishioner'}
                </Text>
              )}
            </View>
          )}
        </View>
        </ViewShot>
        
        {/* Download Button for Verified Users */}
        {member.verified && (
          <TouchableOpacity 
            style={styles.downloadButton}
            onPress={downloadIdCard}
          >
            <Download color="#2563eb" size={20} />
            <Text style={styles.downloadButtonText}>Download ID Card</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView style={styles.settingsList} showsVerticalScrollIndicator={false}>
        {settingsOptions.map((option) => (
          <TouchableOpacity
            key={option.id}
            style={styles.settingItem}
            onPress={option.action}
          >
            <View style={styles.settingIcon}>
              <option.icon color="#2563eb" size={20} />
            </View>
            
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>{option.title}</Text>
              <Text style={styles.settingSubtitle}>{option.subtitle}</Text>
            </View>

            <View style={styles.navigationRight}>
              {option.badge && (
                <View style={[styles.privacyBadge, { backgroundColor: option.badge.bgColor }]}>
                  <Text style={[styles.privacyBadgeText, { color: option.badge.color }]}>
                    {option.badge.level}
                  </Text>
                </View>
              )}
              <ChevronRight color="#94a3b8" size={20} />
            </View>
          </TouchableOpacity>
        ))}

        <TouchableOpacity 
          style={[styles.settingItem, styles.logoutItem]}
          onPress={() => {
            console.log('Sign Out button pressed');
            Alert.alert(
              "Sign Out",
              "Are you sure you want to sign out?",
              [
                {
                  text: "Cancel",
                  style: "cancel",
                  onPress: () => console.log('Sign out cancelled')
                },
                {
                  text: "Sign Out",
                  style: "destructive",
                  onPress: async () => {
                    try {
                      console.log('Signing out...');
                      
                      // Clear local member context first
                      console.log('Clearing local member context...');
                      await clearMember();
                      
                      // Then sign out from Supabase
                      console.log('Signing out from Supabase...');
                      const { error } = await signOut();
                      
                      if (error) {
                        console.error('Sign out error:', error);
                        Alert.alert("Error", "Failed to sign out. Please try again.");
                        return;
                      }
                      
                      console.log('Sign out successful, redirecting to setup');
                      
                      // Small delay to ensure state updates propagate
                      await new Promise(resolve => setTimeout(resolve, 100));
                      
                      // Navigate to setup/login screen
                      router.replace("/setup");
                    } catch (error) {
                      console.error('Error during sign out:', error);
                      Alert.alert("Error", "An error occurred during sign out. Please try again.");
                    }
                  }
                }
              ]
            );
          }}
        >
          <View style={[styles.settingIcon, styles.logoutIcon]}>
            <LogOut color="#ef4444" size={20} />
          </View>
          
          <View style={styles.settingContent}>
            <Text style={[styles.settingTitle, styles.logoutText]}>
              Sign Out
            </Text>
            <Text style={styles.settingSubtitle}>
              Sign out of your account
            </Text>
          </View>

          <ChevronRight color="#94a3b8" size={20} />
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.settingItem, styles.deleteAccountItem]}
          onPress={() => {
            console.log('Delete Account button pressed');
            Alert.alert(
              "Delete Account",
              "Are you sure you want to permanently delete your account? This action cannot be undone.\n\nAll your data including:\n• Profile information\n• Event registrations\n• Announcements\n\nwill be permanently removed.",
              [
                {
                  text: "Cancel",
                  style: "cancel",
                  onPress: () => console.log('Account deletion cancelled')
                },
                {
                  text: "Continue",
                  style: "destructive",
                  onPress: () => {
                    setDeleteToken('');
                    setTokenError('');
                    setShowDeleteConfirmModal(true);
                  }
                }
              ]
            );
          }}
        >
          <View style={[styles.settingIcon, styles.deleteIcon]}>
            <X color="#dc2626" size={20} />
          </View>
          
          <View style={styles.settingContent}>
            <Text style={[styles.settingTitle, styles.deleteText]}>
              Delete Account
            </Text>
            <Text style={styles.settingSubtitle}>
              Permanently delete your account and all data
            </Text>
          </View>

          <ChevronRight color="#94a3b8" size={20} />
        </TouchableOpacity>
      </ScrollView>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Katolikong Pinoy sa Bahrain</Text>
        <Text style={styles.footerSubtext}>
          Connecting our community through faith
        </Text>
      </View>

      {/* QR Scanner Modal */}
      <Modal
        visible={showQRScanner}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setShowQRScanner(false)}
      >
        <SafeAreaView style={styles.scannerContainer}>
          <View style={styles.scannerHeader}>
            <Text style={styles.scannerTitle}>Scan Member QR Code</Text>
            <TouchableOpacity
              style={styles.scannerCloseButton}
              onPress={() => setShowQRScanner(false)}
            >
              <X color="#ffffff" size={28} />
            </TouchableOpacity>
          </View>
          
          <CameraView
            style={styles.camera}
            facing="back"
            onBarcodeScanned={handleQRCodeScanned}
            barcodeScannerSettings={{
              barcodeTypes: ['qr'],
            }}
          >
            <View style={styles.scannerOverlay}>
              <View style={styles.scannerFrame} />
              <Text style={styles.scannerInstructions}>
                Position the QR code within the frame
              </Text>
            </View>
          </CameraView>
        </SafeAreaView>
      </Modal>

      {/* Scanned Member Profile Modal */}
      <Modal
        visible={showMemberModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          setShowMemberModal(false);
          setScannedMember(null);
        }}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Member Profile</Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => {
                setShowMemberModal(false);
                setScannedMember(null);
              }}
            >
              <X color="#64748b" size={24} />
            </TouchableOpacity>
          </View>

          {scannedMember && (
            <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
              {/* Member Header */}
              <View style={styles.memberProfileHeader}>
                <View style={styles.memberAvatarContainer}>
                  {scannedMember.photoUri ? (
                    <Image source={{ uri: scannedMember.photoUri }} style={styles.memberAvatar} />
                  ) : (
                    <LinearGradient
                      colors={["#2563eb", "#3b82f6"]}
                      style={styles.memberAvatarGradient}
                    >
                      <User color="#ffffff" size={40} />
                    </LinearGradient>
                  )}
                </View>
                
                <Text style={styles.memberProfileName}>
                  {scannedMember.firstName} {scannedMember.lastName}
                </Text>
                <Text style={styles.memberProfileId}>{scannedMember.memberId}</Text>
                
                {/* Status Badges */}
                <View style={styles.memberBadgesContainer}>
                  {scannedMember.verified && (
                    <View style={styles.memberVerifiedBadge}>
                      <CheckCircle color="#059669" size={16} />
                      <Text style={styles.memberBadgeText}>Verified</Text>
                    </View>
                  )}
                  {scannedMember.isAdmin && (
                    <View style={styles.memberAdminBadge}>
                      <Shield color="#dc2626" size={16} />
                      <Text style={styles.memberBadgeText}>Admin</Text>
                    </View>
                  )}
                  {scannedMember.isExecom && (
                    <View style={styles.memberExecomBadge}>
                      <Crown color="#fbbf24" size={16} />
                      <Text style={styles.memberBadgeText}>Execom</Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Member Details */}
              <View style={styles.memberDetailsContainer}>
                <View style={styles.memberDetailItem}>
                  <Text style={styles.memberDetailLabel}>Role</Text>
                  <Text style={styles.memberDetailValue}>{scannedMember.role || 'Parishioner'}</Text>
                </View>

                <View style={styles.memberDetailItem}>
                  <Text style={styles.memberDetailLabel}>Status</Text>
                  <Text style={[styles.memberDetailValue, { color: scannedMember.verified ? '#059669' : '#dc2626' }]}>
                    {scannedMember.verified ? 'Verified' : 'Unverified'}
                  </Text>
                </View>

                {scannedMember.verified && scannedMember.verifiedValidUntil && (
                  <View style={styles.memberDetailItem}>
                    <Text style={styles.memberDetailLabel}>Valid Until</Text>
                    <Text style={styles.memberDetailValue}>
                      {formatDateToYYYYMMDD(scannedMember.verifiedValidUntil)}
                    </Text>
                  </View>
                )}

                <View style={styles.memberDetailItem}>
                  <Text style={styles.memberDetailLabel}>Member Since</Text>
                  <Text style={styles.memberDetailValue}>
                    {formatDateToYYYYMMDD(scannedMember.joinDate)}
                  </Text>
                </View>

                {scannedMember.phone && (
                  <View style={styles.memberDetailItem}>
                    <Text style={styles.memberDetailLabel}>Phone</Text>
                    <Text style={styles.memberDetailValue}>{scannedMember.phone}</Text>
                  </View>
                )}

                {scannedMember.birthday && (
                  <View style={styles.memberDetailItem}>
                    <Text style={styles.memberDetailLabel}>Birthday</Text>
                    <Text style={styles.memberDetailValue}>
                      {formatDateToYYYYMMDD(scannedMember.birthday)}
                    </Text>
                  </View>
                )}

                {(scannedMember.buildingName || scannedMember.blockNumber || scannedMember.areaCity) && (
                  <View style={styles.memberDetailItem}>
                    <Text style={styles.memberDetailLabel}>Address</Text>
                    <Text style={styles.memberDetailValue}>
                      {[scannedMember.buildingName, scannedMember.blockNumber, scannedMember.areaCity]
                        .filter(Boolean)
                        .join(', ')}
                    </Text>
                  </View>
                )}
              </View>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>

      {/* About App Modal */}
      <Modal
        visible={showAboutModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowAboutModal(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>About App</Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowAboutModal(false)}
            >
              <X color="#64748b" size={24} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            {/* Admin Edit Button */}
            {isAdmin && (
              <View style={styles.adminActionsContainer}>
                <TouchableOpacity
                  style={styles.editAboutButtonEnhanced}
                  onPress={() => {
                    console.log('Edit About App button pressed');
                    const newSettings = {
                      appName: aboutAppSettings?.appName || 'Katolikong Pinoy sa Bahrain',
                      appVersion: aboutAppSettings?.appVersion || '1.0.0',
                      appDescription: aboutAppSettings?.appDescription || 'The official mobile application for the Katolikong Pinoy sa Bahrain community.',
                      missionStatement: aboutAppSettings?.missionStatement || 'To strengthen the bonds of faith and fellowship among Filipino Catholics in Bahrain.',
                      contactEmail: aboutAppSettings?.contactEmail || 'info@kpbahrain.org',
                      contactPhone: aboutAppSettings?.contactPhone || '+973 1712 3456',
                      contactAddress: aboutAppSettings?.contactAddress || 'Sacred Heart Catholic Church\nManama, Kingdom of Bahrain',
                      lastUpdated: aboutAppSettings?.lastUpdated || 'September 2025',
                    };
                    setEditedAboutSettings(newSettings);
                    setActiveEditTab('basic');
                    setShowAboutModal(false);
                    setTimeout(() => {
                      setShowEditAboutModal(true);
                    }, 300);
                  }}
                  activeOpacity={0.7}
                >
                  <LinearGradient
                    colors={['#2563eb', '#3b82f6']}
                    style={styles.editButtonGradient}
                  >
                    <Edit3 color="#ffffff" size={20} />
                    <Text style={styles.editAboutButtonTextEnhanced}>Edit App Content</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            )}

            {/* App Logo and Name */}
            <View style={styles.appInfoHeader}>
              <Image 
                source={{ uri: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/xm3polat9qr3ivs2yxo5c' }}
                style={styles.appLogo}
                resizeMode="contain"
              />
              <Text style={styles.appName}>{aboutAppSettings?.appName || 'Katolikong Pinoy sa Bahrain'}</Text>
              <Text style={styles.appVersion}>Version {aboutAppSettings?.appVersion || '1.0.0'}</Text>
            </View>

            {/* App Description */}
            <View style={styles.infoSection}>
              <View style={styles.sectionHeader}>
                <Info color="#2563eb" size={20} />
                <Text style={styles.sectionTitle}>About</Text>
              </View>
              <Text style={styles.sectionText}>
                {aboutAppSettings?.appDescription || 'The official mobile application for the Katolikong Pinoy sa Bahrain community. Stay connected with your parish family, discover upcoming events, access the member directory, and receive important announcements - all in one convenient app.'}
              </Text>
            </View>

            {/* Mission */}
            <View style={styles.infoSection}>
              <View style={styles.sectionHeader}>
                <Heart color="#dc2626" size={20} />
                <Text style={styles.sectionTitle}>Our Mission</Text>
              </View>
              <Text style={styles.sectionText}>
                {aboutAppSettings?.missionStatement || 'To strengthen the bonds of faith and fellowship among Filipino Catholics in Bahrain, fostering a vibrant community rooted in Christian values and cultural heritage.'}
              </Text>
            </View>

            {/* Features */}
            <View style={styles.infoSection}>
              <View style={styles.sectionHeader}>
                <Users color="#059669" size={20} />
                <Text style={styles.sectionTitle}>Key Features</Text>
              </View>
              <View style={styles.featuresList}>
                <View style={styles.featureItem}>
                  <Calendar color="#2563eb" size={16} />
                  <Text style={styles.featureText}>Event Calendar & Registration</Text>
                </View>
                <View style={styles.featureItem}>
                  <Users color="#2563eb" size={16} />
                  <Text style={styles.featureText}>Member Directory</Text>
                </View>
                <View style={styles.featureItem}>
                  <Bell color="#2563eb" size={16} />
                  <Text style={styles.featureText}>Community Announcements</Text>
                </View>
                <View style={styles.featureItem}>
                  <Shield color="#2563eb" size={16} />
                  <Text style={styles.featureText}>Secure Member Verification</Text>
                </View>
                <View style={styles.featureItem}>
                  <Smartphone color="#2563eb" size={16} />
                  <Text style={styles.featureText}>Digital ID Cards</Text>
                </View>
              </View>
            </View>

            {/* Contact Information */}
            <View style={styles.infoSection}>
              <View style={styles.sectionHeader}>
                <ExternalLink color="#7c3aed" size={20} />
                <Text style={styles.sectionTitle}>Contact & Support</Text>
              </View>
              <TouchableOpacity 
                style={styles.contactItem}
                onPress={() => Linking.openURL(`mailto:${aboutAppSettings?.contactEmail || 'info@kpbahrain.org'}`)}
              >
                <Text style={styles.contactLabel}>Email:</Text>
                <Text style={styles.contactValue}>{aboutAppSettings?.contactEmail || 'info@kpbahrain.org'}</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.contactItem}
                onPress={() => Linking.openURL(`tel:${aboutAppSettings?.contactPhone || '+97317123456'}`)}
              >
                <Text style={styles.contactLabel}>Phone:</Text>
                <Text style={styles.contactValue}>{aboutAppSettings?.contactPhone || '+973 1712 3456'}</Text>
              </TouchableOpacity>
              <View style={styles.contactItem}>
                <Text style={styles.contactLabel}>Address:</Text>
                <Text style={styles.contactValue}>
                  {aboutAppSettings?.contactAddress || 'Sacred Heart Catholic Church\nManama, Kingdom of Bahrain'}
                </Text>
              </View>
            </View>

            {/* Technical Information */}
            <View style={styles.infoSection}>
              <View style={styles.sectionHeader}>
                <Smartphone color="#64748b" size={20} />
                <Text style={styles.sectionTitle}>Technical Details</Text>
              </View>
              <View style={styles.techInfo}>
                <View style={styles.techItem}>
                  <Text style={styles.techLabel}>Platform:</Text>
                  <Text style={styles.techValue}>React Native with Expo</Text>
                </View>
                <View style={styles.techItem}>
                  <Text style={styles.techLabel}>Version:</Text>
                  <Text style={styles.techValue}>{aboutAppSettings?.appVersion || '1.0.0'}</Text>
                </View>
                <View style={styles.techItem}>
                  <Text style={styles.techLabel}>Build:</Text>
                  <Text style={styles.techValue}>Production</Text>
                </View>
                <View style={styles.techItem}>
                  <Text style={styles.techLabel}>Last Updated:</Text>
                  <Text style={styles.techValue}>{aboutAppSettings?.lastUpdated || 'September 2025'}</Text>
                </View>
              </View>
            </View>

            {/* Copyright */}
            <View style={styles.copyrightSection}>
              <Text style={styles.copyrightText}>
                © 2025 Katolikong Pinoy sa Bahrain{"\n"}
                All rights reserved.
              </Text>
              <Text style={styles.copyrightSubtext}>
                Made with ❤️ for our community
              </Text>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Edit About App Modal - Enhanced */}
      <Modal
        visible={showEditAboutModal}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => {
          if (!isSaving) {
            setShowEditAboutModal(false);
          }
        }}
      >
        <SafeAreaView style={styles.editModalContainer}>
          {/* Enhanced Header */}
          <LinearGradient
            colors={['#2563eb', '#3b82f6']}
            style={styles.editModalHeader}
          >
            <View style={styles.editModalHeaderContent}>
              <View style={styles.editModalTitleContainer}>
                <Edit3 color="#ffffff" size={24} />
                <Text style={styles.editModalTitle}>Edit App Content</Text>
              </View>
              <TouchableOpacity
                style={styles.editModalCloseButton}
                onPress={() => {
                  if (!isSaving) {
                    Alert.alert(
                      'Discard Changes?',
                      'Are you sure you want to discard your changes?',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        { 
                          text: 'Discard', 
                          style: 'destructive',
                          onPress: () => setShowEditAboutModal(false)
                        }
                      ]
                    );
                  }
                }}
                disabled={isSaving}
              >
                <X color="#ffffff" size={28} />
              </TouchableOpacity>
            </View>

            {/* Tab Navigation */}
            <View style={styles.editTabsContainer}>
              <TouchableOpacity
                style={[styles.editTab, activeEditTab === 'basic' && styles.editTabActive]}
                onPress={() => setActiveEditTab('basic')}
              >
                <Smartphone color={activeEditTab === 'basic' ? '#2563eb' : '#ffffff'} size={18} />
                <Text style={[styles.editTabText, activeEditTab === 'basic' && styles.editTabTextActive]}>
                  Basic Info
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.editTab, activeEditTab === 'content' && styles.editTabActive]}
                onPress={() => setActiveEditTab('content')}
              >
                <Info color={activeEditTab === 'content' ? '#2563eb' : '#ffffff'} size={18} />
                <Text style={[styles.editTabText, activeEditTab === 'content' && styles.editTabTextActive]}>
                  Content
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.editTab, activeEditTab === 'contact' && styles.editTabActive]}
                onPress={() => setActiveEditTab('contact')}
              >
                <ExternalLink color={activeEditTab === 'contact' ? '#2563eb' : '#ffffff'} size={18} />
                <Text style={[styles.editTabText, activeEditTab === 'contact' && styles.editTabTextActive]}>
                  Contact
                </Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>

          <KeyboardAvoidingView 
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView 
              style={styles.editModalContent} 
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.editModalContentContainer}
            >
              {/* Basic Info Tab */}
              {activeEditTab === 'basic' && (
                <View style={styles.editTabContent}>
                  <View style={styles.editSectionEnhanced}>
                    <View style={styles.editLabelContainer}>
                      <Smartphone color="#2563eb" size={20} />
                      <Text style={styles.editLabelEnhanced}>App Name</Text>
                    </View>
                    <TextInput
                      style={styles.editInputEnhanced}
                      value={editedAboutSettings.appName}
                      onChangeText={(text) => setEditedAboutSettings({ ...editedAboutSettings, appName: text })}
                      placeholder="Enter app name"
                      placeholderTextColor="#94a3b8"
                    />
                  </View>

                  <View style={styles.editSectionEnhanced}>
                    <View style={styles.editLabelContainer}>
                      <Info color="#2563eb" size={20} />
                      <Text style={styles.editLabelEnhanced}>Version</Text>
                    </View>
                    <TextInput
                      style={styles.editInputEnhanced}
                      value={editedAboutSettings.appVersion}
                      onChangeText={(text) => setEditedAboutSettings({ ...editedAboutSettings, appVersion: text })}
                      placeholder="e.g., 1.0.0"
                      placeholderTextColor="#94a3b8"
                    />
                  </View>

                  <View style={styles.editSectionEnhanced}>
                    <View style={styles.editLabelContainer}>
                      <Calendar color="#2563eb" size={20} />
                      <Text style={styles.editLabelEnhanced}>Last Updated</Text>
                    </View>
                    <TextInput
                      style={styles.editInputEnhanced}
                      value={editedAboutSettings.lastUpdated}
                      onChangeText={(text) => setEditedAboutSettings({ ...editedAboutSettings, lastUpdated: text })}
                      placeholder="e.g., September 2025"
                      placeholderTextColor="#94a3b8"
                    />
                  </View>
                </View>
              )}

              {/* Content Tab */}
              {activeEditTab === 'content' && (
                <View style={styles.editTabContent}>
                  <View style={styles.editSectionEnhanced}>
                    <View style={styles.editLabelContainer}>
                      <Info color="#2563eb" size={20} />
                      <Text style={styles.editLabelEnhanced}>App Description</Text>
                    </View>
                    <Text style={styles.editHint}>Describe what the app does and its main features</Text>
                    <TextInput
                      style={[styles.editInputEnhanced, styles.editTextAreaEnhanced]}
                      value={editedAboutSettings.appDescription}
                      onChangeText={(text) => setEditedAboutSettings({ ...editedAboutSettings, appDescription: text })}
                      placeholder="Enter app description"
                      placeholderTextColor="#94a3b8"
                      multiline
                      numberOfLines={6}
                      textAlignVertical="top"
                    />
                  </View>

                  <View style={styles.editSectionEnhanced}>
                    <View style={styles.editLabelContainer}>
                      <Heart color="#dc2626" size={20} />
                      <Text style={styles.editLabelEnhanced}>Mission Statement</Text>
                    </View>
                    <Text style={styles.editHint}>Share your organization's mission and values</Text>
                    <TextInput
                      style={[styles.editInputEnhanced, styles.editTextAreaEnhanced]}
                      value={editedAboutSettings.missionStatement}
                      onChangeText={(text) => setEditedAboutSettings({ ...editedAboutSettings, missionStatement: text })}
                      placeholder="Enter mission statement"
                      placeholderTextColor="#94a3b8"
                      multiline
                      numberOfLines={6}
                      textAlignVertical="top"
                    />
                  </View>
                </View>
              )}

              {/* Contact Tab */}
              {activeEditTab === 'contact' && (
                <View style={styles.editTabContent}>
                  <View style={styles.editSectionEnhanced}>
                    <View style={styles.editLabelContainer}>
                      <ExternalLink color="#2563eb" size={20} />
                      <Text style={styles.editLabelEnhanced}>Contact Email</Text>
                    </View>
                    <TextInput
                      style={styles.editInputEnhanced}
                      value={editedAboutSettings.contactEmail}
                      onChangeText={(text) => setEditedAboutSettings({ ...editedAboutSettings, contactEmail: text })}
                      placeholder="email@example.com"
                      placeholderTextColor="#94a3b8"
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                  </View>

                  <View style={styles.editSectionEnhanced}>
                    <View style={styles.editLabelContainer}>
                      <Smartphone color="#2563eb" size={20} />
                      <Text style={styles.editLabelEnhanced}>Contact Phone</Text>
                    </View>
                    <TextInput
                      style={styles.editInputEnhanced}
                      value={editedAboutSettings.contactPhone}
                      onChangeText={(text) => setEditedAboutSettings({ ...editedAboutSettings, contactPhone: text })}
                      placeholder="+973 XXXX XXXX"
                      placeholderTextColor="#94a3b8"
                      keyboardType="phone-pad"
                    />
                  </View>

                  <View style={styles.editSectionEnhanced}>
                    <View style={styles.editLabelContainer}>
                      <ExternalLink color="#2563eb" size={20} />
                      <Text style={styles.editLabelEnhanced}>Contact Address</Text>
                    </View>
                    <TextInput
                      style={[styles.editInputEnhanced, styles.editTextAreaEnhanced]}
                      value={editedAboutSettings.contactAddress}
                      onChangeText={(text) => setEditedAboutSettings({ ...editedAboutSettings, contactAddress: text })}
                      placeholder="Enter full address"
                      placeholderTextColor="#94a3b8"
                      multiline
                      numberOfLines={4}
                      textAlignVertical="top"
                    />
                  </View>
                </View>
              )}
            </ScrollView>

            {/* Save Button - Fixed at bottom */}
            <View style={styles.editModalFooter}>
              <TouchableOpacity
                style={[styles.saveButtonEnhanced, isSaving && styles.saveButtonDisabled]}
                onPress={async () => {
                  try {
                    setIsSaving(true);
                    console.log('Saving about app settings...');
                    const result = await updateAboutAppSettings(editedAboutSettings);
                    if (result.error) {
                      Alert.alert('Error', result.error);
                    } else {
                      Alert.alert(
                        'Success!',
                        'About App content has been updated successfully.',
                        [
                          {
                            text: 'OK',
                            onPress: () => {
                              setShowEditAboutModal(false);
                              setTimeout(() => {
                                setShowAboutModal(true);
                              }, 300);
                            }
                          }
                        ]
                      );
                    }
                  } catch (error) {
                    console.error('Error saving about app settings:', error);
                    Alert.alert('Error', 'Failed to save changes. Please try again.');
                  } finally {
                    setIsSaving(false);
                  }
                }}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <LinearGradient
                    colors={['#2563eb', '#3b82f6']}
                    style={styles.saveButtonGradient}
                  >
                    <Save color="#ffffff" size={22} />
                    <Text style={styles.saveButtonTextEnhanced}>Save All Changes</Text>
                  </LinearGradient>
                )}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Delete Account Confirmation Modal with Token */}
      <Modal
        visible={showDeleteConfirmModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (!isVerifyingToken) {
            setShowDeleteConfirmModal(false);
            setDeleteToken('');
            setTokenError('');
          }
        }}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Delete Account</Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => {
                if (!isVerifyingToken) {
                  setShowDeleteConfirmModal(false);
                  setDeleteToken('');
                  setTokenError('');
                }
              }}
              disabled={isVerifyingToken}
            >
              <X color="#64748b" size={24} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            {/* Warning Section */}
            <View style={styles.deleteWarningContainer}>
              <View style={styles.deleteWarningIcon}>
                <Shield color="#dc2626" size={48} />
              </View>
              <Text style={styles.deleteWarningTitle}>Final Step Required</Text>
              <Text style={styles.deleteWarningText}>
                To complete the account deletion, please enter your member ID token.
              </Text>
            </View>

            {/* Member Info */}
            <View style={styles.deleteMemberInfoCard}>
              <Text style={styles.deleteMemberInfoLabel}>Your Member ID</Text>
              <Text style={styles.deleteMemberInfoValue}>{member?.memberId || 'N/A'}</Text>
              <Text style={styles.deleteMemberInfoHint}>
                Enter this exact ID below to confirm deletion
              </Text>
            </View>

            {/* Token Input */}
            <View style={styles.deleteInputContainer}>
              <Text style={styles.deleteInputLabel}>Enter Member ID to Confirm</Text>
              <TextInput
                style={[styles.deleteInput, tokenError ? styles.deleteInputError : null]}
                value={deleteToken}
                onChangeText={(text) => {
                  setDeleteToken(text);
                  setTokenError('');
                }}
                placeholder="Enter your member ID"
                placeholderTextColor="#94a3b8"
                autoCapitalize="characters"
                autoCorrect={false}
                editable={!isVerifyingToken}
              />
              {tokenError ? (
                <Text style={styles.deleteErrorText}>{tokenError}</Text>
              ) : null}
            </View>

            {/* What will be deleted */}
            <View style={styles.deleteDataList}>
              <Text style={styles.deleteDataListTitle}>Data to be Deleted:</Text>
              <View style={styles.deleteDataItem}>
                <X color="#dc2626" size={16} />
                <Text style={styles.deleteDataItemText}>Profile Information</Text>
              </View>
              <View style={styles.deleteDataItem}>
                <X color="#dc2626" size={16} />
                <Text style={styles.deleteDataItemText}>Event Registrations</Text>
              </View>
              <View style={styles.deleteDataItem}>
                <X color="#dc2626" size={16} />
                <Text style={styles.deleteDataItemText}>Announcement History</Text>
              </View>
              <View style={styles.deleteDataItem}>
                <X color="#dc2626" size={16} />
                <Text style={styles.deleteDataItemText}>Authentication Account</Text>
              </View>
            </View>

            {/* Delete Button */}
            <TouchableOpacity
              style={[
                styles.deleteConfirmButton,
                (isVerifyingToken || !deleteToken.trim()) && styles.deleteConfirmButtonDisabled
              ]}
              onPress={async () => {
                if (!deleteToken.trim()) {
                  setTokenError('Please enter your member ID');
                  return;
                }

                if (deleteToken.trim().toUpperCase() !== member?.memberId?.toUpperCase()) {
                  setTokenError('Member ID does not match. Please try again.');
                  return;
                }

                try {
                  setIsVerifyingToken(true);
                  setTokenError('');

                  console.log('Token verified, proceeding with account deletion...');
                  
                  console.log('Deleting member profile...');
                  const { error: memberError } = await deleteMember();
                  
                  if (memberError) {
                    console.error('Error deleting member:', memberError);
                    setTokenError('Failed to delete profile. Please try again.');
                    return;
                  }
                  
                  console.log('Auth user will be handled by database cascade...');
                  
                  console.log('Clearing local data...');
                  await clearMember();
                  
                  console.log('Signing out...');
                  await signOut();
                  
                  setShowDeleteConfirmModal(false);
                  
                  Alert.alert(
                    "Account Deleted",
                    "Your account has been permanently deleted.",
                    [
                      {
                        text: "OK",
                        onPress: () => router.replace("/setup")
                      }
                    ]
                  );
                } catch (error) {
                  console.error('Error during account deletion:', error);
                  setTokenError('An error occurred while deleting your account. Please contact support.');
                } finally {
                  setIsVerifyingToken(false);
                }
              }}
              disabled={isVerifyingToken || !deleteToken.trim()}
            >
              {isVerifyingToken ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <X color="#ffffff" size={20} />
                  <Text style={styles.deleteConfirmButtonText}>
                    Delete My Account Permanently
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.deleteCancelButton}
              onPress={() => {
                if (!isVerifyingToken) {
                  setShowDeleteConfirmModal(false);
                  setDeleteToken('');
                  setTokenError('');
                }
              }}
              disabled={isVerifyingToken}
            >
              <Text style={styles.deleteCancelButtonText}>Cancel</Text>
            </TouchableOpacity>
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
  settingsList: {
    flex: 1,
    paddingHorizontal: 24,
  },
  settingItem: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#dbeafe",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 2,
  },
  settingSubtitle: {
    fontSize: 14,
    color: "#64748b",
  },
  logoutItem: {
    marginTop: 16,
  },
  logoutIcon: {
    backgroundColor: "#fef2f2",
  },
  logoutText: {
    color: "#ef4444",
  },
  footer: {
    paddingHorizontal: 24,
    paddingVertical: 20,
    alignItems: "center",
  },
  footerText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 4,
  },
  footerSubtext: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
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
  idCardContainer: {
    paddingHorizontal: 24,
    marginBottom: 16,
    alignItems: 'center',
  },
  idCard: {
    width: 337.5,
    height: 212.5,
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  execomCard: {
    borderWidth: 0,
  },
  idCardGradient: {
    flex: 1,
    padding: 16,
    justifyContent: 'space-between',
  },
  idCardHeader: {
    marginBottom: 8,
  },
  idCardHeaderWhite: {
    backgroundColor: "#ffffff",
    marginHorizontal: -16,
    marginTop: -16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  organizationHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    gap: 8,
  },
  organizationHeaderWhite: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
    gap: 6,
  },
  organizationLogo: {
    width: 20,
    height: 20,
  },
  organizationLogoRight: {
    width: 28,
    height: 28,
  },
  organizationName: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "700" as const,
    letterSpacing: 0.5,
    flex: 1,
  },
  organizationNameWhite: {
    color: "#1e293b",
    fontSize: 11,
    fontWeight: "700" as const,
    letterSpacing: 0.3,
    flex: 1,
    textAlign: "center",
  },
  idTypeContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  standardOrganizationHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    gap: 8,
  },
  standardIdCardHeaderWhite: {
    backgroundColor: "#ffffff",
    marginHorizontal: -16,
    marginTop: -16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  standardOrganizationHeaderWhite: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
    gap: 6,
  },
  standardOrganizationLogo: {
    width: 20,
    height: 20,
  },
  standardOrganizationLogoRight: {
    width: 28,
    height: 28,
  },
  standardOrganizationName: {
    color: "#1e293b",
    fontSize: 9,
    fontWeight: "700" as const,
    letterSpacing: 0.5,
    flex: 1,
  },
  standardOrganizationNameWhite: {
    color: "#1e293b",
    fontSize: 11,
    fontWeight: "700" as const,
    letterSpacing: 0.3,
    flex: 1,
    textAlign: "center",
  },
  idCardTypeText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700" as const,
    letterSpacing: 1,
  },
  idCardTypeTextWhite: {
    color: "#1e293b",
    fontSize: 14,
    fontWeight: "900" as const,
    letterSpacing: 2,
    textAlign: "center",
    lineHeight: 18,
    width: "100%",
    paddingHorizontal: 4,
  },
  idCardNumber: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "bold" as const,
    marginBottom: 3,
    letterSpacing: 1,
  },
  idCardName: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "600" as const,
    marginBottom: 4,
  },
  idCardRole: {
    color: "#dbeafe",
    fontSize: 11,
    marginBottom: 0,
    marginTop: 0,
    textAlign: "center",
    fontWeight: "500" as const,
  },
  badgesContainer: {
    flexDirection: "row",
    gap: 4,
    marginTop: 3,
    marginBottom: 0,
  },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 2,
  },
  verifiedText: {
    color: "#2563eb",
    fontSize: 9,
    fontWeight: "600" as const,
  },
  execomBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 2,
  },
  execomText: {
    color: "#2563eb",
    fontSize: 9,
    fontWeight: "600" as const,
  },
  standardIdCard: {
    backgroundColor: "#dc2626",
    flex: 1,
    padding: 16,
    justifyContent: 'space-between',
  },
  standardIdType: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: "700" as const,
    letterSpacing: 1,
    marginBottom: 6,
  },
  standardIdTypeWhite: {
    color: "#1e293b",
    fontSize: 18,
    fontWeight: "900" as const,
    letterSpacing: 3,
    marginBottom: 0,
    textAlign: "center",
    lineHeight: 24,
    width: "100%",
    paddingHorizontal: 4,
  },
  standardIdTypeContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  standardIdCardTypeTextWhite: {
    color: "#1e293b",
    fontSize: 14,
    fontWeight: "900" as const,
    letterSpacing: 2,
    textAlign: "center",
    lineHeight: 18,
    width: "100%",
    paddingHorizontal: 4,
  },
  standardIdNumber: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "bold" as const,
    marginBottom: 3,
    letterSpacing: 1,
  },
  standardIdName: {
    color: "#1e293b",
    fontSize: 18,
    fontWeight: "600" as const,
    marginBottom: 4,
  },
  standardBadgesContainer: {
    flexDirection: "row",
    gap: 4,
    marginTop: 3,
    marginBottom: 0,
  },
  standardVerifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 2,
  },
  standardVerifiedText: {
    color: "#dc2626",
    fontSize: 9,
    fontWeight: "600" as const,
  },
  idCardIssueDate: {
    color: "#dbeafe",
    fontSize: 9,
    marginBottom: 1,
    fontStyle: "italic" as const,
  },
  idCardValidUntil: {
    color: "#dbeafe",
    fontSize: 9,
    marginBottom: 0,
    fontStyle: "italic" as const,
  },
  standardIdIssueDate: {
    color: "#ffffff",
    fontSize: 9,
    marginBottom: 1,
    fontStyle: "italic" as const,
  },
  standardIdValidUntil: {
    color: "#ffffff",
    fontSize: 9,
    marginBottom: 0,
    fontStyle: "italic" as const,
  },
  standardIdRole: {
    color: "#ffffff",
    fontSize: 11,
    marginBottom: 0,
    textAlign: "center",
    fontWeight: "500" as const,
  },
  idCardMainContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  idCardContent: {
    flex: 1,
    alignItems: "flex-start",
  },
  qrCodeContainer: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 6,
    padding: 4,
    marginLeft: 12,
  },
  standardIdMainContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  standardIdContent: {
    flex: 1,
    alignItems: "flex-start",
  },
  standardQrCodeContainer: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f8fafc",
    borderRadius: 4,
    padding: 3,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginLeft: 8,
  },
  idCardFullName: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "800" as const,
    marginTop: 0,
    marginBottom: 0,
    textAlign: "center",
    letterSpacing: 0.5,
    lineHeight: 18,
  },
  standardIdFullName: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "800" as const,
    marginTop: 0,
    marginBottom: 0,
    textAlign: "center",
    letterSpacing: 0.5,
    lineHeight: 18,
  },
  organizationTextContainer: {
    flex: 1,
    alignItems: "center",
  },
  churchNameWhite: {
    color: "#1e293b",
    fontSize: 10,
    fontWeight: "700" as const,
    letterSpacing: 0.2,
    marginBottom: 1,
    textAlign: "center",
  },
  standardOrganizationTextContainer: {
    flex: 1,
    alignItems: "center",
  },
  standardChurchNameWhite: {
    color: "#1e293b",
    fontSize: 10,
    fontWeight: "700" as const,
    letterSpacing: 0.2,
    marginBottom: 1,
    textAlign: "center",
  },
  unverifiedText: {
    color: "#ffffff",
    fontSize: 24,
    fontWeight: "900" as const,
    letterSpacing: 3,
    textAlign: "center",
    marginVertical: 16,
    width: "100%",
  },
  standardUnverifiedText: {
    color: "#ffffff",
    fontSize: 24,
    fontWeight: "900" as const,
    letterSpacing: 3,
    textAlign: "center",
    marginVertical: 16,
    width: "100%",
  },
  downloadButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#2563eb",
    gap: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  downloadButtonText: {
    color: "#2563eb",
    fontSize: 16,
    fontWeight: "600" as const,
  },
  navigationRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  privacyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  privacyBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  closeButton: {
    padding: 4,
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: 24,
  },
  appInfoHeader: {
    alignItems: 'center',
    paddingVertical: 32,
    backgroundColor: '#ffffff',
    marginTop: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  appLogo: {
    width: 80,
    height: 80,
    marginBottom: 16,
  },
  appName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
    textAlign: 'center',
    marginBottom: 8,
  },
  appVersion: {
    fontSize: 16,
    color: '#64748b',
    fontWeight: '500',
  },
  infoSection: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginTop: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  sectionText: {
    fontSize: 16,
    lineHeight: 24,
    color: '#475569',
  },
  featuresList: {
    gap: 12,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  featureText: {
    fontSize: 16,
    color: '#475569',
    flex: 1,
  },
  contactItem: {
    marginBottom: 12,
  },
  contactLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 4,
  },
  contactValue: {
    fontSize: 16,
    color: '#2563eb',
    lineHeight: 22,
  },
  techInfo: {
    gap: 8,
  },
  techItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  techLabel: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  techValue: {
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '600',
  },
  copyrightSection: {
    alignItems: 'center',
    paddingVertical: 32,
    marginTop: 16,
  },
  copyrightText: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },
  copyrightSubtext: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
  },
  deleteWarningContainer: {
    backgroundColor: '#fef2f2',
    borderRadius: 16,
    padding: 24,
    marginTop: 16,
    marginBottom: 24,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fecaca',
  },
  deleteWarningIcon: {
    marginBottom: 16,
  },
  deleteWarningTitle: {
    fontSize: 22,
    fontWeight: '800' as const,
    color: '#dc2626',
    marginBottom: 12,
    textAlign: 'center',
  },
  deleteWarningText: {
    fontSize: 16,
    color: '#991b1b',
    textAlign: 'center',
    lineHeight: 24,
  },
  deleteMemberInfoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    borderWidth: 2,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  deleteMemberInfoLabel: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: '#64748b',
    marginBottom: 8,
  },
  deleteMemberInfoValue: {
    fontSize: 24,
    fontWeight: '800' as const,
    color: '#1e293b',
    marginBottom: 8,
    letterSpacing: 1,
  },
  deleteMemberInfoHint: {
    fontSize: 14,
    color: '#64748b',
    fontStyle: 'italic' as const,
  },
  deleteInputContainer: {
    marginBottom: 24,
  },
  deleteInputLabel: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#1e293b',
    marginBottom: 12,
  },
  deleteInput: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 16,
    fontSize: 18,
    fontWeight: '600' as const,
    color: '#1e293b',
    borderWidth: 2,
    borderColor: '#e2e8f0',
    letterSpacing: 1,
  },
  deleteInputError: {
    borderColor: '#dc2626',
    backgroundColor: '#fef2f2',
  },
  deleteErrorText: {
    fontSize: 14,
    color: '#dc2626',
    marginTop: 8,
    fontWeight: '500' as const,
  },
  deleteDataList: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#fee2e2',
  },
  deleteDataListTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#1e293b',
    marginBottom: 16,
  },
  deleteDataItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  deleteDataItemText: {
    fontSize: 16,
    color: '#475569',
    flex: 1,
  },
  deleteConfirmButton: {
    backgroundColor: '#dc2626',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    borderRadius: 12,
    marginBottom: 12,
    gap: 8,
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  deleteConfirmButtonDisabled: {
    backgroundColor: '#94a3b8',
    shadowOpacity: 0.1,
  },
  deleteConfirmButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700' as const,
    letterSpacing: 0.5,
  },
  deleteCancelButton: {
    backgroundColor: '#f1f5f9',
    padding: 16,
    borderRadius: 12,
    marginBottom: 32,
    alignItems: 'center',
  },
  deleteCancelButtonText: {
    color: '#475569',
    fontSize: 16,
    fontWeight: '600' as const,
  },
  deleteAccountItem: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#fee2e2',
  },
  deleteIcon: {
    backgroundColor: '#fef2f2',
  },
  deleteText: {
    color: '#dc2626',
  },
  scannerContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
  },
  scannerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  scannerCloseButton: {
    padding: 4,
  },
  camera: {
    flex: 1,
  },
  scannerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scannerFrame: {
    width: 250,
    height: 250,
    borderWidth: 3,
    borderColor: '#2563eb',
    borderRadius: 16,
    backgroundColor: 'transparent',
  },
  scannerInstructions: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 24,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  memberProfileHeader: {
    backgroundColor: '#ffffff',
    padding: 24,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    marginTop: 16,
    marginHorizontal: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  memberAvatarContainer: {
    marginBottom: 16,
  },
  memberAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  memberAvatarGradient: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  memberProfileName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 4,
    textAlign: 'center',
  },
  memberProfileId: {
    fontSize: 16,
    color: '#64748b',
    marginBottom: 12,
    fontWeight: '600',
  },
  memberBadgesContainer: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  memberVerifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  memberAdminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  memberExecomBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fffbeb',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  memberBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
  },
  memberDetailsContainer: {
    padding: 16,
    marginTop: 8,
  },
  memberDetailItem: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  memberDetailLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 4,
  },
  memberDetailValue: {
    fontSize: 16,
    color: '#1e293b',
    fontWeight: '500',
  },
  editAboutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#dbeafe',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 16,
    marginHorizontal: 16,
    gap: 8,
  },
  editAboutButtonText: {
    color: '#2563eb',
    fontSize: 16,
    fontWeight: '600',
  },
  editSection: {
    marginBottom: 20,
  },
  editLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 8,
  },
  editInput: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1e293b',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  editTextArea: {
    minHeight: 100,
    paddingTop: 16,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563eb',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 8,
    marginBottom: 32,
    gap: 8,
  },
  saveButtonDisabled: {
    backgroundColor: '#94a3b8',
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  debugInfo: {
    backgroundColor: '#fef2f2',
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
    marginHorizontal: 16,
  },
  debugText: {
    fontSize: 12,
    color: '#dc2626',
    marginBottom: 4,
  },
  adminActionsContainer: {
    marginBottom: 8,
  },
  editAboutButtonEnhanced: {
    borderRadius: 16,
    overflow: 'hidden',
    marginHorizontal: 16,
    marginTop: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  editButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    gap: 10,
  },
  editAboutButtonTextEnhanced: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  editModalContainer: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },
  editModalHeader: {
    paddingTop: 16,
    paddingBottom: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  editModalHeaderContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  editModalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  editModalTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.3,
  },
  editModalCloseButton: {
    padding: 4,
  },
  editTabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 8,
  },
  editTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    gap: 6,
  },
  editTabActive: {
    backgroundColor: '#ffffff',
  },
  editTabText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
  editTabTextActive: {
    color: '#2563eb',
  },
  editModalContent: {
    flex: 1,
  },
  editModalContentContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
  },
  editTabContent: {
    gap: 20,
  },
  editSectionEnhanced: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  editLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  editLabelEnhanced: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1e293b',
  },
  editHint: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 12,
    lineHeight: 20,
  },
  editInputEnhanced: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1e293b',
    borderWidth: 2,
    borderColor: '#e2e8f0',
  },
  editTextAreaEnhanced: {
    minHeight: 140,
    paddingTop: 16,
    textAlignVertical: 'top',
  },
  editModalFooter: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 4,
  },
  saveButtonEnhanced: {
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 10,
  },
  saveButtonTextEnhanced: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});