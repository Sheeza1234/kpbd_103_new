import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import {
  Mail,
  Phone,
  MapPin,
  Calendar,
  Shield,
  Lock,
  Save,
  Eye,
  EyeOff,
  AlertCircle,
} from 'lucide-react-native';
import { useSettings } from '@/hooks/settings-context';
import { useSupabaseMember } from '@/hooks/supabase-member-context';

export default function PrivacySettings() {
  const { settings, updateSetting } = useSettings();
  const { member, updateMember } = useSupabaseMember();
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [localSettings, setLocalSettings] = useState({
    ...settings,
    emailVisible: member?.emailVisible ?? false,
    phoneVisible: member?.phoneVisible ?? false,
    addressVisible: member?.addressVisible ?? false,
    birthdayVisible: member?.birthdayVisible ?? true,
  });

  useEffect(() => {
    if (member) {
      console.log('Loading privacy settings from member:', {
        emailVisible: member.emailVisible,
        phoneVisible: member.phoneVisible,
        addressVisible: member.addressVisible,
        birthdayVisible: member.birthdayVisible,
      });
      setLocalSettings(prev => ({
        ...prev,
        emailVisible: member.emailVisible ?? false,
        phoneVisible: member.phoneVisible ?? false,
        addressVisible: member.addressVisible ?? false,
        birthdayVisible: member.birthdayVisible ?? true,
      }));
    }
  }, [member]);

  const privacyOptions = useMemo(() => [
    {
      id: 'emailVisible',
      title: 'Email Visibility',
      subtitle: 'Show your email address to other members',
      icon: Mail,
      value: localSettings.emailVisible ?? false,
      category: 'contact',
    },
    {
      id: 'phoneVisible',
      title: 'Phone Visibility',
      subtitle: 'Show your phone number to other members',
      icon: Phone,
      value: localSettings.phoneVisible ?? false,
      category: 'contact',
    },
    {
      id: 'birthdayVisible',
      title: 'Birthday Visibility',
      subtitle: 'Show your birthday to other members',
      icon: Calendar,
      value: localSettings.birthdayVisible ?? true,
      category: 'personal',
    },
    {
      id: 'addressVisible',
      title: 'Address Visibility',
      subtitle: 'Show your address to other members',
      icon: MapPin,
      value: localSettings.addressVisible ?? false,
      category: 'contact',
    },
  ], [localSettings.emailVisible, localSettings.phoneVisible, localSettings.birthdayVisible, localSettings.addressVisible]);

  const categories = {
    contact: 'Contact Information',
    personal: 'Personal Information',
  };

  const handleToggle = async (settingId: string, value: boolean) => {
    if (!settingId.trim()) return;
    
    const newLocalSettings = { ...localSettings, [settingId]: value };
    setLocalSettings(newLocalSettings);
    setHasUnsavedChanges(true);
  };

  const saveSettings = async () => {
    try {
      setIsSaving(true);
      console.log('Saving privacy settings:', {
        emailVisible: localSettings.emailVisible,
        phoneVisible: localSettings.phoneVisible,
        addressVisible: localSettings.addressVisible,
        birthdayVisible: localSettings.birthdayVisible,
      });
      
      await updateSetting('emailVisible', localSettings.emailVisible ?? false);
      await updateSetting('phoneVisible', localSettings.phoneVisible ?? false);
      await updateSetting('addressVisible', localSettings.addressVisible ?? false);
      await updateSetting('birthdayVisible', localSettings.birthdayVisible ?? true);
      
      if (member) {
        const { error } = await updateMember({
          emailVisible: localSettings.emailVisible ?? false,
          phoneVisible: localSettings.phoneVisible ?? false,
          addressVisible: localSettings.addressVisible ?? false,
          birthdayVisible: localSettings.birthdayVisible ?? true,
        });
        
        if (error) {
          console.error('Error updating member privacy settings:', error);
          throw new Error(error);
        }
        
        console.log('Privacy settings saved to Supabase successfully');
      }
      
      setHasUnsavedChanges(false);
      Alert.alert(
        'Settings Saved',
        'Your privacy settings have been updated successfully.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      console.error('Error saving privacy settings:', error);
      Alert.alert(
        'Error',
        'Failed to save privacy settings. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsSaving(false);
    }
  };

  const resetSettings = () => {
    Alert.alert(
      'Reset Privacy Settings',
      'Are you sure you want to reset all privacy settings to default values?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            const defaultSettings = {
              emailVisible: false,
              phoneVisible: false,
              addressVisible: false,
              birthdayVisible: true,
            };
            setLocalSettings({ ...localSettings, ...defaultSettings });
            setHasUnsavedChanges(true);
          },
        },
      ]
    );
  };

  const groupedOptions = Object.entries(categories).map(([categoryKey, categoryTitle]) => ({
    category: categoryKey,
    title: categoryTitle,
    options: privacyOptions.filter(option => option.category === categoryKey),
  }));

  const privacyScore = useMemo(() => {
    const totalOptions = privacyOptions.length;
    const privateCount = privacyOptions.filter(opt => !opt.value).length;
    return Math.round((privateCount / totalOptions) * 100);
  }, [privacyOptions]);

  const privacyLevel = useMemo(() => {
    if (privacyScore >= 75) return { label: 'High Privacy', color: '#10b981', bg: '#d1fae5', icon: Shield };
    if (privacyScore >= 50) return { label: 'Medium Privacy', color: '#f59e0b', bg: '#fef3c7', icon: AlertCircle };
    return { label: 'Low Privacy', color: '#ef4444', bg: '#fee2e2', icon: Eye };
  }, [privacyScore]);

  const visibleFieldsCount = useMemo(() => {
    return privacyOptions.filter(opt => opt.value).length;
  }, [privacyOptions]);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: 'Privacy Settings',
          headerStyle: { backgroundColor: '#f8fafc' },
          headerTitleStyle: { color: '#1e293b', fontWeight: '600' },
        }}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.privacySummaryCard}>
          <View style={styles.summaryHeader}>
            <View style={styles.summaryIconContainer}>
              <privacyLevel.icon color={privacyLevel.color} size={28} strokeWidth={2.5} />
            </View>
            <View style={styles.summaryTextContainer}>
              <Text style={styles.summaryTitle}>Privacy Level</Text>
              <View style={[styles.privacyBadge, { backgroundColor: privacyLevel.bg }]}>
                <Text style={[styles.privacyBadgeText, { color: privacyLevel.color }]}>
                  {privacyLevel.label}
                </Text>
              </View>
            </View>
          </View>
          
          <View style={styles.privacyScoreContainer}>
            <View style={styles.scoreCircle}>
              <Text style={[styles.scoreNumber, { color: privacyLevel.color }]}>{privacyScore}%</Text>
              <Text style={styles.scoreLabel}>Private</Text>
            </View>
            <View style={styles.scoreDetails}>
              <View style={styles.scoreDetailRow}>
                <EyeOff color="#10b981" size={16} />
                <Text style={styles.scoreDetailText}>
                  {privacyOptions.length - visibleFieldsCount} fields hidden
                </Text>
              </View>
              <View style={styles.scoreDetailRow}>
                <Eye color="#64748b" size={16} />
                <Text style={styles.scoreDetailText}>
                  {visibleFieldsCount} fields visible
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Shield color="#2563eb" size={22} />
            <Text style={styles.sectionTitle}>Privacy Controls</Text>
          </View>
          <Text style={styles.sectionDescription}>
            Control the visibility of your personal information. Choose what details other members can see.
          </Text>
        </View>

        {groupedOptions.map((group) => (
          <View key={group.category} style={styles.categorySection}>
            <Text style={styles.categoryTitle}>{group.title}</Text>
            <View style={styles.optionsList}>
              {group.options.map((option) => (
                <View key={option.id} style={styles.optionItem}>
                  <View style={styles.optionIcon}>
                    <option.icon color="#2563eb" size={20} />
                  </View>
                  
                  <View style={styles.optionContent}>
                    <View style={styles.optionTitleRow}>
                      <Text style={styles.optionTitle}>{option.title}</Text>
                      <View style={[
                        styles.statusBadge,
                        option.value ? styles.statusBadgePublic : styles.statusBadgePrivate
                      ]}>
                        {option.value ? (
                          <Eye color="#64748b" size={12} />
                        ) : (
                          <EyeOff color="#10b981" size={12} />
                        )}
                        <Text style={[
                          styles.statusBadgeText,
                          option.value ? styles.statusBadgeTextPublic : styles.statusBadgeTextPrivate
                        ]}>
                          {option.value ? 'Visible' : 'Hidden'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.optionSubtitle}>{option.subtitle}</Text>
                  </View>

                  <Switch
                    value={option.value}
                    onValueChange={(value) => handleToggle(option.id, value)}
                    trackColor={{ false: '#e2e8f0', true: '#2563eb' }}
                    thumbColor="#ffffff"
                  />
                </View>
              ))}
            </View>
          </View>
        ))}

        {/* Save/Reset Actions */}
        <View style={styles.actionsSection}>
          <TouchableOpacity 
            style={[styles.actionButton, styles.saveButton, (!hasUnsavedChanges || isSaving) && styles.disabledButton]}
            onPress={saveSettings}
            disabled={!hasUnsavedChanges || isSaving}
          >
            <Save color={(hasUnsavedChanges && !isSaving) ? "#ffffff" : "#94a3b8"} size={20} />
            <Text style={[styles.actionButtonText, styles.saveButtonText, (!hasUnsavedChanges || isSaving) && styles.disabledButtonText]}>
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.actionButton, styles.resetButton]}
            onPress={resetSettings}
          >
            <Lock color="#ef4444" size={20} />
            <Text style={[styles.actionButtonText, styles.resetButtonText]}>
              Reset to Defaults
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.infoSection}>
          <Text style={styles.infoTitle}>Privacy Information</Text>
          <View style={styles.infoList}>
            <Text style={styles.infoItem}>
              • Admin and clergy members can always view your information for community management
            </Text>
            <Text style={styles.infoItem}>
              • Your name and role are always visible to maintain community transparency
            </Text>
            <Text style={styles.infoItem}>
              • These settings control what regular members can see in the directory
            </Text>
            <Text style={styles.infoItem}>
              • Changes take effect immediately after saving
            </Text>
          </View>
        </View>

        {hasUnsavedChanges && (
          <View style={styles.warningSection}>
            <Text style={styles.warningText}>
              You have unsaved changes. Don&apos;t forget to save your privacy settings.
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
    backgroundColor: '#f8fafc',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  privacySummaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginTop: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  summaryIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  summaryTextContainer: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#64748b',
    marginBottom: 6,
  },
  privacyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  privacyBadgeText: {
    fontSize: 15,
    fontWeight: '700',
  },
  privacyScoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  scoreCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 20,
    borderWidth: 3,
    borderColor: '#e2e8f0',
  },
  scoreNumber: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 2,
  },
  scoreLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  scoreDetails: {
    flex: 1,
    gap: 10,
  },
  scoreDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scoreDetailText: {
    fontSize: 14,
    color: '#475569',
    fontWeight: '500',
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
  categorySection: {
    marginBottom: 24,
  },
  categoryTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 12,
    paddingLeft: 4,
  },
  optionsList: {
    gap: 8,
  },
  optionItem: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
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
  optionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 8,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  statusBadgePublic: {
    backgroundColor: '#f1f5f9',
  },
  statusBadgePrivate: {
    backgroundColor: '#d1fae5',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  statusBadgeTextPublic: {
    color: '#64748b',
  },
  statusBadgeTextPrivate: {
    color: '#10b981',
  },
  optionSubtitle: {
    fontSize: 14,
    color: '#64748b',
  },
  infoSection: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginTop: 24,
    marginBottom: 32,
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
  infoList: {
    gap: 8,
  },
  infoItem: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
  },
  actionsSection: {
    marginTop: 24,
    gap: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  saveButton: {
    backgroundColor: '#2563eb',
  },
  resetButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  disabledButton: {
    backgroundColor: '#f1f5f9',
    borderColor: '#e2e8f0',
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  saveButtonText: {
    color: '#ffffff',
  },
  resetButtonText: {
    color: '#ef4444',
  },
  disabledButtonText: {
    color: '#94a3b8',
  },
  warningSection: {
    backgroundColor: '#fef3c7',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#f59e0b',
  },
  warningText: {
    fontSize: 14,
    color: '#92400e',
    fontWeight: '500',
    textAlign: 'center',
  },
});