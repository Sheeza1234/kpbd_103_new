import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Alert,
  TextInput,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  HelpCircle,
  Mail,
  Phone,
  MessageCircle,
  Book,
  Users,
  ExternalLink,
  ChevronRight,
  Edit,
  Save,
  X,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  Shield,
  Heart,
  AlertCircle,
  FileText,
  Search,
} from 'lucide-react-native';
import { useHelpSettings } from '@/hooks/supabase-help-settings-context';
import { useSupabaseMember } from '@/hooks/supabase-member-context';
import { useAuth } from '@/hooks/auth-context';

export default function HelpSupport() {
  const { settings, isLoading, updateSettings } = useHelpSettings();
  const { member } = useSupabaseMember();
  const { user } = useAuth();
  const [isEditMode, setIsEditMode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [editedSettings, setEditedSettings] = useState({
    supportEmail: '',
    supportPhone: '',
    whatsappNumber: '',
    phoneSupportHours: '',
    emailSupportHours: '',
    whatsappSupportHours: '',
    emergencyContact: '',
  });

  const isAdmin = member?.isAdmin === true;

  React.useEffect(() => {
    if (settings) {
      setEditedSettings({
        supportEmail: settings.supportEmail,
        supportPhone: settings.supportPhone,
        whatsappNumber: settings.whatsappNumber,
        phoneSupportHours: settings.phoneSupportHours,
        emailSupportHours: settings.emailSupportHours,
        whatsappSupportHours: settings.whatsappSupportHours,
        emergencyContact: settings.emergencyContact,
      });
    }
  }, [settings]);

  const handleEmailSupport = () => {
    const email = settings?.supportEmail || 'support@katolikongpinoy.bh';
    const subject = 'App Support Request';
    const body = 'Please describe your issue or question:';
    
    Linking.openURL(`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`)
      .catch(() => {
        Alert.alert('Error', `Unable to open email app. Please contact ${email} manually.`);
      });
  };

  const handlePhoneSupport = () => {
    const phoneNumber = settings?.supportPhone || '+973-1234-5678';
    Linking.openURL(`tel:${phoneNumber}`)
      .catch(() => {
        Alert.alert('Error', `Unable to make phone call. Please call ${phoneNumber} manually.`);
      });
  };

  const handleWhatsApp = () => {
    const phoneNumber = settings?.whatsappNumber || '97312345678';
    const message = 'Hello, I need help with the Katolikong Pinoy app.';
    
    Linking.openURL(`whatsapp://send?phone=${phoneNumber}&text=${encodeURIComponent(message)}`)
      .catch(() => {
        Linking.openURL(`https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`)
          .catch(() => {
            Alert.alert('Error', 'WhatsApp is not installed. Please install WhatsApp or use other contact methods.');
          });
      });
  };

  const [showFAQModal, setShowFAQModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showGuidelinesModal, setShowGuidelinesModal] = useState(false);
  const [expandedFAQ, setExpandedFAQ] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const handleFAQ = () => {
    setShowFAQModal(true);
  };

  const handleUserGuide = () => {
    setShowGuideModal(true);
  };

  const handleCommunityGuidelines = () => {
    setShowGuidelinesModal(true);
  };

  const handleEditToggle = () => {
    if (isEditMode) {
      if (settings) {
        setEditedSettings({
          supportEmail: settings.supportEmail,
          supportPhone: settings.supportPhone,
          whatsappNumber: settings.whatsappNumber,
          phoneSupportHours: settings.phoneSupportHours,
          emailSupportHours: settings.emailSupportHours,
          whatsappSupportHours: settings.whatsappSupportHours,
          emergencyContact: settings.emergencyContact,
        });
      }
      setIsEditMode(false);
    } else {
      setIsEditMode(true);
    }
  };

  const handleSave = async () => {
    if (!user) {
      Alert.alert('Error', 'You must be logged in to update settings');
      return;
    }

    try {
      setIsSaving(true);
      await updateSettings(editedSettings, user.id);
      setIsEditMode(false);
      Alert.alert('Success', 'Help & Support settings updated successfully');
    } catch (error) {
      console.error('Error saving settings:', error);
      Alert.alert('Error', 'Failed to update settings. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const supportOptions = [
    {
      id: 'email',
      title: 'Email Support',
      subtitle: 'Get help via email - we respond within 24 hours',
      icon: Mail,
      action: handleEmailSupport,
    },
    {
      id: 'phone',
      title: 'Phone Support',
      subtitle: 'Call us directly for immediate assistance',
      icon: Phone,
      action: handlePhoneSupport,
    },
    {
      id: 'whatsapp',
      title: 'WhatsApp Support',
      subtitle: 'Chat with us on WhatsApp for quick help',
      icon: MessageCircle,
      action: handleWhatsApp,
    },
  ];

  const resourceOptions = [
    {
      id: 'faq',
      title: 'Frequently Asked Questions',
      subtitle: 'Find answers to common questions',
      icon: HelpCircle,
      action: handleFAQ,
    },
    {
      id: 'guide',
      title: 'User Guide',
      subtitle: 'Learn how to use all app features',
      icon: Book,
      action: handleUserGuide,
    },
    {
      id: 'community',
      title: 'Community Guidelines',
      subtitle: 'Learn about our community standards',
      icon: Users,
      action: handleCommunityGuidelines,
    },
  ];

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <Stack.Screen
          options={{
            title: 'Help & Support',
            headerStyle: { backgroundColor: '#f8fafc' },
            headerTitleStyle: { color: '#1e293b', fontWeight: '600' },
          }}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: 'Help & Support',
          headerStyle: { backgroundColor: '#f8fafc' },
          headerTitleStyle: { color: '#1e293b', fontWeight: '600' },
          headerRight: isAdmin ? () => (
            <View style={styles.headerButtons}>
              {isEditMode ? (
                <>
                  <TouchableOpacity
                    onPress={handleSave}
                    style={styles.headerButton}
                    disabled={isSaving}
                  >
                    {isSaving ? (
                      <ActivityIndicator size="small" color="#2563eb" />
                    ) : (
                      <Save color="#2563eb" size={22} />
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleEditToggle}
                    style={styles.headerButton}
                    disabled={isSaving}
                  >
                    <X color="#ef4444" size={22} />
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  onPress={handleEditToggle}
                  style={styles.headerButton}
                >
                  <Edit color="#2563eb" size={22} />
                </TouchableOpacity>
              )}
            </View>
          ) : undefined,
        }}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <HelpCircle color="#2563eb" size={24} />
            <Text style={styles.sectionTitle}>Get Help</Text>
          </View>
          <Text style={styles.sectionDescription}>
            We&apos;re here to help! Choose the best way to get support for your questions or issues.
          </Text>
        </View>

        {isEditMode ? (
          <View style={styles.editSection}>
            <Text style={styles.editSectionTitle}>Contact Information</Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Support Email</Text>
              <TextInput
                style={styles.input}
                value={editedSettings.supportEmail}
                onChangeText={(text) => setEditedSettings({ ...editedSettings, supportEmail: text })}
                placeholder="support@katolikongpinoy.bh"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Support Phone</Text>
              <TextInput
                style={styles.input}
                value={editedSettings.supportPhone}
                onChangeText={(text) => setEditedSettings({ ...editedSettings, supportPhone: text })}
                placeholder="+973-1234-5678"
                keyboardType="phone-pad"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>WhatsApp Number (without +)</Text>
              <TextInput
                style={styles.input}
                value={editedSettings.whatsappNumber}
                onChangeText={(text) => setEditedSettings({ ...editedSettings, whatsappNumber: text })}
                placeholder="97312345678"
                keyboardType="phone-pad"
              />
            </View>

            <Text style={styles.editSectionTitle}>Support Hours</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Phone Support Hours</Text>
              <TextInput
                style={styles.input}
                value={editedSettings.phoneSupportHours}
                onChangeText={(text) => setEditedSettings({ ...editedSettings, phoneSupportHours: text })}
                placeholder="Monday - Friday, 9:00 AM - 6:00 PM (Bahrain Time)"
                multiline
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Email Support Hours</Text>
              <TextInput
                style={styles.input}
                value={editedSettings.emailSupportHours}
                onChangeText={(text) => setEditedSettings({ ...editedSettings, emailSupportHours: text })}
                placeholder="24/7 - We respond within 24 hours"
                multiline
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>WhatsApp Support Hours</Text>
              <TextInput
                style={styles.input}
                value={editedSettings.whatsappSupportHours}
                onChangeText={(text) => setEditedSettings({ ...editedSettings, whatsappSupportHours: text })}
                placeholder="Monday - Saturday, 8:00 AM - 8:00 PM (Bahrain Time)"
                multiline
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Emergency Contact Message</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={editedSettings.emergencyContact}
                onChangeText={(text) => setEditedSettings({ ...editedSettings, emergencyContact: text })}
                placeholder="For urgent pastoral care or emergency situations..."
                multiline
                numberOfLines={4}
              />
            </View>
          </View>
        ) : (
          <>
            <View style={styles.optionsList}>
              <Text style={styles.listTitle}>Contact Support</Text>
              {supportOptions.map((option) => (
                <TouchableOpacity
                  key={option.id}
                  style={styles.optionItem}
                  onPress={option.action}
                >
                  <View style={styles.optionIcon}>
                    <option.icon color="#2563eb" size={20} />
                  </View>
                  
                  <View style={styles.optionContent}>
                    <Text style={styles.optionTitle}>{option.title}</Text>
                    <Text style={styles.optionSubtitle}>{option.subtitle}</Text>
                  </View>

                  <ExternalLink color="#94a3b8" size={20} />
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.optionsList}>
              <Text style={styles.listTitle}>Resources</Text>
              {resourceOptions.map((option) => (
                <TouchableOpacity
                  key={option.id}
                  style={styles.optionItem}
                  onPress={option.action}
                >
                  <View style={styles.optionIcon}>
                    <option.icon color="#2563eb" size={20} />
                  </View>
                  
                  <View style={styles.optionContent}>
                    <Text style={styles.optionTitle}>{option.title}</Text>
                    <Text style={styles.optionSubtitle}>{option.subtitle}</Text>
                  </View>

                  <ChevronRight color="#94a3b8" size={20} />
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.infoSection}>
              <Text style={styles.infoTitle}>Support Hours</Text>
              <View style={styles.infoList}>
                <Text style={styles.infoItem}>
                  📞 Phone Support: {settings?.phoneSupportHours || 'Monday - Friday, 9:00 AM - 6:00 PM (Bahrain Time)'}
                </Text>
                <Text style={styles.infoItem}>
                  📧 Email Support: {settings?.emailSupportHours || '24/7 - We respond within 24 hours'}
                </Text>
                <Text style={styles.infoItem}>
                  💬 WhatsApp: {settings?.whatsappSupportHours || 'Monday - Saturday, 8:00 AM - 8:00 PM (Bahrain Time)'}
                </Text>
              </View>
            </View>

            <View style={styles.infoSection}>
              <Text style={styles.infoTitle}>Emergency Contact</Text>
              <Text style={styles.infoDescription}>
                {settings?.emergencyContact || 'For urgent pastoral care or emergency situations, please contact our parish office directly at +973-1234-5678 or visit us at our location.'}
              </Text>
            </View>
          </>
        )}
      </ScrollView>

      {/* FAQ Modal */}
      <Modal
        visible={showFAQModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowFAQModal(false)}
      >
        <SafeAreaView style={styles.modalContainer} edges={['top', 'bottom']}>
          <LinearGradient
            colors={['#2563eb', '#3b82f6']}
            style={styles.modalHeader}
          >
            <View style={styles.modalHeaderContent}>
              <View style={styles.modalTitleContainer}>
                <HelpCircle color="#ffffff" size={28} />
                <Text style={styles.modalTitle}>FAQs</Text>
              </View>
              <TouchableOpacity
                style={styles.modalBackButton}
                onPress={() => {
                  setShowFAQModal(false);
                  setSearchQuery('');
                  setExpandedFAQ(null);
                }}
                activeOpacity={0.7}
                hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
              >
                <ArrowLeft color="#ffffff" size={24} strokeWidth={2.5} />
                <Text style={styles.modalBackButtonText}>Back</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.searchContainer}>
              <Search color="#94a3b8" size={20} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search questions..."
                placeholderTextColor="#94a3b8"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>
          </LinearGradient>

          <ScrollView
            style={styles.modalContent}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalScrollContent}
          >
            <FAQSection
              expandedFAQ={expandedFAQ}
              setExpandedFAQ={setExpandedFAQ}
              searchQuery={searchQuery}
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* User Guide Modal */}
      <Modal
        visible={showGuideModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowGuideModal(false)}
      >
        <SafeAreaView style={styles.modalContainer} edges={['top', 'bottom']}>
          <LinearGradient
            colors={['#059669', '#10b981']}
            style={styles.modalHeader}
          >
            <View style={styles.modalHeaderContent}>
              <View style={styles.modalTitleContainer}>
                <Book color="#ffffff" size={28} />
                <Text style={styles.modalTitle}>User Guide</Text>
              </View>
              <TouchableOpacity
                style={styles.modalBackButton}
                onPress={() => setShowGuideModal(false)}
                activeOpacity={0.7}
                hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
              >
                <ArrowLeft color="#ffffff" size={24} strokeWidth={2.5} />
                <Text style={styles.modalBackButtonText}>Back</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>

          <ScrollView
            style={styles.modalContent}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalScrollContent}
          >
            <UserGuideSection />
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Community Guidelines Modal */}
      <Modal
        visible={showGuidelinesModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowGuidelinesModal(false)}
      >
        <SafeAreaView style={styles.modalContainer} edges={['top', 'bottom']}>
          <LinearGradient
            colors={['#7c3aed', '#8b5cf6']}
            style={styles.modalHeader}
          >
            <View style={styles.modalHeaderContent}>
              <View style={styles.modalTitleContainer}>
                <Users color="#ffffff" size={28} />
                <Text style={styles.modalTitle}>Community Guidelines</Text>
              </View>
              <TouchableOpacity
                style={styles.modalBackButton}
                onPress={() => setShowGuidelinesModal(false)}
                activeOpacity={0.7}
                hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
              >
                <ArrowLeft color="#ffffff" size={24} strokeWidth={2.5} />
                <Text style={styles.modalBackButtonText}>Back</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>

          <ScrollView
            style={styles.modalContent}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalScrollContent}
          >
            <CommunityGuidelinesSection />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

const faqData: FAQItem[] = [
  {
    id: '1',
    category: 'Account & Registration',
    question: 'How do I create an account?',
    answer: 'To create an account, tap on "Get Started" on the login screen. Fill in your personal information including your email, name, and contact details. You\'ll receive a verification email to activate your account. Once verified, you can complete your profile and start connecting with the community.',
  },
  {
    id: '2',
    category: 'Account & Registration',
    question: 'How do I get verified?',
    answer: 'Account verification is done by community administrators. After creating your account, please contact the parish office or an Execom member with your valid ID and proof of membership. Once approved, you\'ll receive a notification and your digital ID card will be activated.',
  },
  {
    id: '3',
    category: 'Account & Registration',
    question: 'I forgot my password. How do I reset it?',
    answer: 'On the login screen, tap "Forgot Password?" and enter your registered email address. You\'ll receive a password reset link via email. Click the link and follow the instructions to set a new password. Make sure to check your spam folder if you don\'t receive the email.',
  },
  {
    id: '4',
    category: 'Events',
    question: 'How do I register for an event?',
    answer: 'Go to the Events tab and browse upcoming events. Tap on an event to view details, then tap "Register" at the bottom. You can add guests if allowed. You\'ll receive a confirmation and reminder notifications before the event.',
  },
  {
    id: '5',
    category: 'Events',
    question: 'Can I cancel my event registration?',
    answer: 'Yes, open the event details page and tap "Cancel Registration" at the bottom. Please note that some events may have cancellation deadlines. It\'s courteous to cancel as soon as you know you can\'t attend to allow others to register.',
  },
  {
    id: '6',
    category: 'Events',
    question: 'How do I know if an event is full?',
    answer: 'Events show the number of available slots on the event card. When an event reaches capacity, the registration button will be disabled and show "Event Full". You can enable notifications to be alerted if spots become available.',
  },
  {
    id: '7',
    category: 'Directory',
    question: 'Who can see my contact information?',
    answer: 'Your contact information visibility is controlled through Privacy Settings. By default, only verified members can see your basic info. You can customize what information is visible (email, phone, address, birthday) to other members. Admins always have access for community management purposes.',
  },
  {
    id: '8',
    category: 'Directory',
    question: 'How do I search for other members?',
    answer: 'Go to the Directory tab and use the search bar at the top. You can search by name, role, or area. Use the filter button to narrow results by verification status, role, or location. Tap on any member to view their profile (subject to their privacy settings).',
  },
  {
    id: '9',
    category: 'Privacy & Security',
    question: 'How secure is my data?',
    answer: 'We take your privacy seriously. All data is encrypted and stored securely. We use industry-standard security practices and never share your personal information with third parties. Your password is encrypted and even administrators cannot see it.',
  },
  {
    id: '10',
    category: 'Privacy & Security',
    question: 'How do I change my privacy settings?',
    answer: 'Go to Settings > Privacy Settings. Here you can control what information is visible to other members. Toggle each setting (email, phone, address, birthday) to show or hide from other members. Your privacy level indicator shows how protected your information is.',
  },
  {
    id: '11',
    category: 'Digital ID Card',
    question: 'What is the digital ID card for?',
    answer: 'Your digital ID card serves as proof of membership in the Katolikong Pinoy sa Bahrain community. It includes your member ID, QR code, and verification status. You can show it at events, church activities, or when accessing member benefits.',
  },
  {
    id: '12',
    category: 'Digital ID Card',
    question: 'How do I download my ID card?',
    answer: 'Once your account is verified, go to Settings and tap "Download ID Card" below your digital ID. The card will be saved to your device\'s photo gallery. Note: This feature is only available for verified members.',
  },
  {
    id: '13',
    category: 'Notifications',
    question: 'How do I manage my notifications?',
    answer: 'Currently, notifications are managed through your device settings. Go to your phone\'s Settings > Notifications > KPB App to control which notifications you receive. We\'re working on in-app notification preferences for future updates.',
  },
  {
    id: '14',
    category: 'Technical Issues',
    question: 'The app is not loading. What should I do?',
    answer: 'First, check your internet connection. Try closing and reopening the app. If the issue persists, clear the app cache from your device settings, or uninstall and reinstall the app. Make sure you have the latest version installed. Contact support if problems continue.',
  },
  {
    id: '15',
    category: 'Technical Issues',
    question: 'I can\'t upload my profile photo. Why?',
    answer: 'Profile photos must be under 5MB in size and in JPG or PNG format. Make sure you\'ve granted the app permission to access your photos in your device settings. If you\'re still having trouble, try using a different photo or reducing the file size.',
  },
];

function FAQSection({
  expandedFAQ,
  setExpandedFAQ,
  searchQuery,
}: {
  expandedFAQ: string | null;
  setExpandedFAQ: (id: string | null) => void;
  searchQuery: string;
}) {
  const filteredFAQs = faqData.filter(
    (faq) =>
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const groupedFAQs = filteredFAQs.reduce((acc, faq) => {
    if (!acc[faq.category]) {
      acc[faq.category] = [];
    }
    acc[faq.category].push(faq);
    return acc;
  }, {} as Record<string, FAQItem[]>);

  return (
    <View style={styles.faqContainer}>
      <View style={styles.faqIntro}>
        <Sparkles color="#2563eb" size={24} />
        <Text style={styles.faqIntroTitle}>Frequently Asked Questions</Text>
        <Text style={styles.faqIntroText}>
          Find quick answers to common questions about using the KPB app and connecting with our
          community.
        </Text>
      </View>

      {Object.entries(groupedFAQs).map(([category, faqs]) => (
        <View key={category} style={styles.faqCategory}>
          <Text style={styles.faqCategoryTitle}>{category}</Text>
          {faqs.map((faq) => (
            <TouchableOpacity
              key={faq.id}
              style={styles.faqItem}
              onPress={() => setExpandedFAQ(expandedFAQ === faq.id ? null : faq.id)}
              activeOpacity={0.7}
            >
              <View style={styles.faqQuestionRow}>
                <Text style={styles.faqQuestion}>{faq.question}</Text>
                {expandedFAQ === faq.id ? (
                  <ChevronUp color="#2563eb" size={20} />
                ) : (
                  <ChevronDown color="#64748b" size={20} />
                )}
              </View>
              {expandedFAQ === faq.id && (
                <Text style={styles.faqAnswer}>{faq.answer}</Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
      ))}

      {filteredFAQs.length === 0 && (
        <View style={styles.emptyState}>
          <Search color="#94a3b8" size={48} />
          <Text style={styles.emptyStateText}>No questions found</Text>
          <Text style={styles.emptyStateSubtext}>Try a different search term</Text>
        </View>
      )}
    </View>
  );
}

function UserGuideSection() {
  return (
    <View style={styles.guideContainer}>
      <View style={styles.guideIntro}>
        <Book color="#059669" size={32} />
        <Text style={styles.guideIntroTitle}>Welcome to KPB</Text>
        <Text style={styles.guideIntroText}>
          Your complete guide to using the Katolikong Pinoy sa Bahrain app and making the most of
          your community membership.
        </Text>
      </View>

      <View style={styles.guideSection}>
        <View style={styles.guideSectionHeader}>
          <CheckCircle2 color="#059669" size={24} />
          <Text style={styles.guideSectionTitle}>Getting Started</Text>
        </View>
        <View style={styles.guideSteps}>
          <View style={styles.guideStep}>
            <View style={styles.guideStepNumber}>
              <Text style={styles.guideStepNumberText}>1</Text>
            </View>
            <View style={styles.guideStepContent}>
              <Text style={styles.guideStepTitle}>Create Your Account</Text>
              <Text style={styles.guideStepText}>
                Sign up with your email and complete your profile with accurate information. This
                helps us verify your membership.
              </Text>
            </View>
          </View>

          <View style={styles.guideStep}>
            <View style={styles.guideStepNumber}>
              <Text style={styles.guideStepNumberText}>2</Text>
            </View>
            <View style={styles.guideStepContent}>
              <Text style={styles.guideStepTitle}>Get Verified</Text>
              <Text style={styles.guideStepText}>
                Contact the parish office or an Execom member to verify your account. Bring a valid
                ID and proof of membership.
              </Text>
            </View>
          </View>

          <View style={styles.guideStep}>
            <View style={styles.guideStepNumber}>
              <Text style={styles.guideStepNumberText}>3</Text>
            </View>
            <View style={styles.guideStepContent}>
              <Text style={styles.guideStepTitle}>Explore Features</Text>
              <Text style={styles.guideStepText}>
                Browse events, connect with members in the directory, read announcements, and manage
                your privacy settings.
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.guideSection}>
        <View style={styles.guideSectionHeader}>
          <FileText color="#059669" size={24} />
          <Text style={styles.guideSectionTitle}>Key Features</Text>
        </View>

        <View style={styles.featureCard}>
          <Text style={styles.featureCardTitle}>📅 Events Calendar</Text>
          <Text style={styles.featureCardText}>
            Discover upcoming community events, masses, and activities. Register for events directly
            through the app and receive reminders before each event starts.
          </Text>
        </View>

        <View style={styles.featureCard}>
          <Text style={styles.featureCardTitle}>👥 Member Directory</Text>
          <Text style={styles.featureCardText}>
            Connect with fellow community members. Search by name, role, or location. View member
            profiles and contact information (based on privacy settings).
          </Text>
        </View>

        <View style={styles.featureCard}>
          <Text style={styles.featureCardTitle}>📢 Announcements</Text>
          <Text style={styles.featureCardText}>
            Stay updated with important community news, church announcements, and parish updates.
            Never miss important information.
          </Text>
        </View>

        <View style={styles.featureCard}>
          <Text style={styles.featureCardTitle}>🪪 Digital ID Card</Text>
          <Text style={styles.featureCardText}>
            Access your digital membership ID card with QR code. Download it to your device and use
            it at events and church activities.
          </Text>
        </View>

        <View style={styles.featureCard}>
          <Text style={styles.featureCardTitle}>🔒 Privacy Controls</Text>
          <Text style={styles.featureCardText}>
            Customize what information other members can see. Control visibility of your email,
            phone, address, and birthday.
          </Text>
        </View>
      </View>

      <View style={styles.guideSection}>
        <View style={styles.guideSectionHeader}>
          <AlertCircle color="#f59e0b" size={24} />
          <Text style={styles.guideSectionTitle}>Tips & Best Practices</Text>
        </View>

        <View style={styles.tipCard}>
          <Text style={styles.tipText}>✓ Keep your profile information up to date</Text>
        </View>
        <View style={styles.tipCard}>
          <Text style={styles.tipText}>✓ Register early for popular events as spots fill quickly</Text>
        </View>
        <View style={styles.tipCard}>
          <Text style={styles.tipText}>✓ Enable notifications to stay informed about important updates</Text>
        </View>
        <View style={styles.tipCard}>
          <Text style={styles.tipText}>✓ Review and adjust your privacy settings regularly</Text>
        </View>
        <View style={styles.tipCard}>
          <Text style={styles.tipText}>✓ Download your ID card for offline access</Text>
        </View>
        <View style={styles.tipCard}>
          <Text style={styles.tipText}>✓ Contact support if you need help with any feature</Text>
        </View>
      </View>
    </View>
  );
}

function CommunityGuidelinesSection() {
  return (
    <View style={styles.guidelinesContainer}>
      <View style={styles.guidelinesIntro}>
        <Heart color="#7c3aed" size={32} />
        <Text style={styles.guidelinesIntroTitle}>Community Guidelines</Text>
        <Text style={styles.guidelinesIntroText}>
          Our community is built on faith, respect, and fellowship. These guidelines help us create
          a welcoming and safe environment for all members.
        </Text>
      </View>

      <View style={styles.guidelineSection}>
        <View style={styles.guidelineSectionHeader}>
          <Heart color="#7c3aed" size={24} />
          <Text style={styles.guidelineSectionTitle}>Our Core Values</Text>
        </View>
        <Text style={styles.guidelineText}>
          We are a faith-based community dedicated to strengthening bonds among Filipino Catholics
          in Bahrain. We embrace Christian values of love, compassion, respect, and service.
        </Text>
      </View>

      <View style={styles.guidelineSection}>
        <View style={styles.guidelineSectionHeader}>
          <CheckCircle2 color="#059669" size={24} />
          <Text style={styles.guidelineSectionTitle}>Expected Behavior</Text>
        </View>
        
        <View style={styles.guidelineItem}>
          <Text style={styles.guidelineBullet}>•</Text>
          <View style={styles.guidelineContent}>
            <Text style={styles.guidelineItemTitle}>Respect & Kindness</Text>
            <Text style={styles.guidelineItemText}>
              Treat all members with dignity and respect. Embrace diversity and be inclusive of
              everyone regardless of background, age, or status.
            </Text>
          </View>
        </View>

        <View style={styles.guidelineItem}>
          <Text style={styles.guidelineBullet}>•</Text>
          <View style={styles.guidelineContent}>
            <Text style={styles.guidelineItemTitle}>Privacy & Confidentiality</Text>
            <Text style={styles.guidelineItemText}>
              Respect others' privacy. Don't share personal information about other members without
              their permission. Use contact information responsibly.
            </Text>
          </View>
        </View>

        <View style={styles.guidelineItem}>
          <Text style={styles.guidelineBullet}>•</Text>
          <View style={styles.guidelineContent}>
            <Text style={styles.guidelineItemTitle}>Active Participation</Text>
            <Text style={styles.guidelineItemText}>
              Engage positively with community events and activities. Your participation strengthens
              our community bonds.
            </Text>
          </View>
        </View>

        <View style={styles.guidelineItem}>
          <Text style={styles.guidelineBullet}>•</Text>
          <View style={styles.guidelineContent}>
            <Text style={styles.guidelineItemTitle}>Accurate Information</Text>
            <Text style={styles.guidelineItemText}>
              Provide truthful information in your profile. Keep your details current to help us
              serve you better.
            </Text>
          </View>
        </View>

        <View style={styles.guidelineItem}>
          <Text style={styles.guidelineBullet}>•</Text>
          <View style={styles.guidelineContent}>
            <Text style={styles.guidelineItemTitle}>Event Etiquette</Text>
            <Text style={styles.guidelineItemText}>
              Register only if you intend to attend. Cancel promptly if plans change. Arrive on time
              and participate fully.
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.guidelineSection}>
        <View style={styles.guidelineSectionHeader}>
          <Shield color="#dc2626" size={24} />
          <Text style={styles.guidelineSectionTitle}>Unacceptable Behavior</Text>
        </View>
        
        <View style={styles.guidelineItem}>
          <Text style={styles.guidelineBullet}>✗</Text>
          <View style={styles.guidelineContent}>
            <Text style={styles.guidelineItemTitle}>Harassment or Discrimination</Text>
            <Text style={styles.guidelineItemText}>
              Any form of harassment, discrimination, or disrespectful behavior is strictly
              prohibited.
            </Text>
          </View>
        </View>

        <View style={styles.guidelineItem}>
          <Text style={styles.guidelineBullet}>✗</Text>
          <View style={styles.guidelineContent}>
            <Text style={styles.guidelineItemTitle}>Spam or Solicitation</Text>
            <Text style={styles.guidelineItemText}>
              Don't use the app for commercial purposes, spam, or unauthorized solicitation without
              permission.
            </Text>
          </View>
        </View>

        <View style={styles.guidelineItem}>
          <Text style={styles.guidelineBullet}>✗</Text>
          <View style={styles.guidelineContent}>
            <Text style={styles.guidelineItemTitle}>False Information</Text>
            <Text style={styles.guidelineItemText}>
              Providing false information or impersonating others is not allowed.
            </Text>
          </View>
        </View>

        <View style={styles.guidelineItem}>
          <Text style={styles.guidelineBullet}>✗</Text>
          <View style={styles.guidelineContent}>
            <Text style={styles.guidelineItemTitle}>Misuse of Contact Information</Text>
            <Text style={styles.guidelineItemText}>
              Don't misuse member contact information for purposes outside community activities.
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.guidelineSection}>
        <View style={styles.guidelineSectionHeader}>
          <AlertCircle color="#f59e0b" size={24} />
          <Text style={styles.guidelineSectionTitle}>Reporting & Enforcement</Text>
        </View>
        <Text style={styles.guidelineText}>
          If you witness or experience behavior that violates these guidelines, please report it to
          an administrator or Execom member. We take all reports seriously and will investigate
          promptly.
        </Text>
        <Text style={styles.guidelineText}>
          Violations may result in warnings, temporary suspension, or permanent removal from the
          community app, depending on severity.
        </Text>
      </View>

      <View style={styles.guidelineFooter}>
        <Text style={styles.guidelineFooterText}>
          By using this app, you agree to follow these community guidelines. Together, we create a
          welcoming space for all members.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 12,
    marginRight: 8,
  },
  headerButton: {
    padding: 4,
  },
  section: {
    marginVertical: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1e293b',
  },
  sectionDescription: {
    fontSize: 16,
    color: '#64748b',
    lineHeight: 24,
  },
  editSection: {
    marginBottom: 24,
  },
  editSectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 16,
    marginTop: 8,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: '#1e293b',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  optionsList: {
    marginBottom: 24,
  },
  listTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 12,
  },
  optionItem: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#dbeafe',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 2,
  },
  optionSubtitle: {
    fontSize: 14,
    color: '#64748b',
  },
  infoSection: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 12,
  },
  infoDescription: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
  },
  infoList: {
    gap: 8,
  },
  infoItem: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  modalHeader: {
    paddingBottom: 20,
    paddingTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  modalHeaderContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  modalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.3,
  },
  modalBackButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  modalBackButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  modalContent: {
    flex: 1,
  },
  modalScrollContent: {
    paddingBottom: 32,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#1e293b',
  },
  faqContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  faqIntro: {
    alignItems: 'center',
    marginBottom: 24,
    paddingVertical: 20,
  },
  faqIntroTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1e293b',
    marginTop: 12,
    marginBottom: 8,
    textAlign: 'center',
  },
  faqIntroText: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: 20,
  },
  faqCategory: {
    marginBottom: 24,
  },
  faqCategoryTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2563eb',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  faqItem: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  faqQuestionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  faqQuestion: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    lineHeight: 22,
  },
  faqAnswer: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 22,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 8,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#64748b',
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#94a3b8',
  },
  guideContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  guideIntro: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  guideIntroTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1e293b',
    marginTop: 12,
    marginBottom: 8,
  },
  guideIntroText: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 24,
  },
  guideSection: {
    marginBottom: 24,
  },
  guideSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  guideSectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1e293b',
  },
  guideSteps: {
    gap: 16,
  },
  guideStep: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    gap: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  guideStepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#059669',
    justifyContent: 'center',
    alignItems: 'center',
  },
  guideStepNumberText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  guideStepContent: {
    flex: 1,
  },
  guideStepTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  guideStepText: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 21,
  },
  featureCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  featureCardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 8,
  },
  featureCardText: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 21,
  },
  tipCard: {
    backgroundColor: '#fffbeb',
    borderLeftWidth: 3,
    borderLeftColor: '#f59e0b',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  tipText: {
    fontSize: 15,
    color: '#92400e',
    lineHeight: 21,
  },
  guidelinesContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  guidelinesIntro: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  guidelinesIntroTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1e293b',
    marginTop: 12,
    marginBottom: 8,
  },
  guidelinesIntroText: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 24,
  },
  guidelineSection: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  guidelineSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  guidelineSectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
  },
  guidelineText: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 22,
    marginBottom: 8,
  },
  guidelineItem: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  guidelineBullet: {
    fontSize: 20,
    color: '#7c3aed',
    fontWeight: '700',
    marginTop: 2,
  },
  guidelineContent: {
    flex: 1,
  },
  guidelineItemTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  guidelineItemText: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 21,
  },
  guidelineFooter: {
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  guidelineFooterText: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 22,
    marginBottom: 12,
    textAlign: 'center',
  },
  guidelineFooterSubtext: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
