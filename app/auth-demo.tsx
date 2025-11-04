import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import { Stack } from 'expo-router';
import { useAuth } from '@/hooks/auth-context';
import { useSupabaseMember } from '@/hooks/supabase-member-context';

export default function AuthDemoScreen() {
  const { user, signIn, signUp, signOut, isAuthenticated, isLoading: authLoading } = useAuth();
  const { member, createMember, updateMember, isLoading: memberLoading } = useSupabaseMember();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');

  const handleSignUp = async () => {
    try {
      const { error } = await signUp(email, password, {
        firstName,
        lastName,
      });
      
      if (error) {
        Alert.alert('Sign Up Error', error.message);
      } else {
        Alert.alert('Success', 'Account created! Please check your email to verify.');
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to sign up');
    }
  };

  const handleSignIn = async () => {
    try {
      const { error } = await signIn(email, password);
      
      if (error) {
        Alert.alert('Sign In Error', error.message);
      } else {
        Alert.alert('Success', 'Signed in successfully!');
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to sign in');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      Alert.alert('Success', 'Signed out successfully!');
    } catch (err) {
      Alert.alert('Error', 'Failed to sign out');
    }
  };

  const handleCreateProfile = async () => {
    try {
      const { error } = await createMember({
        username: email.split('@')[0],
        firstName,
        lastName,
        email,
        phone: '',
        buildingName: '',
        blockNumber: '',
        areaCity: '',
        birthday: '',
        joinDate: new Date().toISOString(),
      });
      
      if (error) {
        Alert.alert('Profile Error', error);
      } else {
        Alert.alert('Success', 'Profile created!');
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to create profile');
    }
  };

  const handleUpdateProfile = async () => {
    try {
      const { error } = await updateMember({
        firstName,
        lastName,
      });
      
      if (error) {
        Alert.alert('Update Error', error);
      } else {
        Alert.alert('Success', 'Profile updated!');
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to update profile');
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Supabase Auth Demo' }} />
      <ScrollView style={styles.container}>
        <View style={styles.section}>
          <Text style={styles.title}>Supabase Authentication Demo</Text>
          
          {!isAuthenticated ? (
            <>
              <Text style={styles.sectionTitle}>Sign In / Sign Up</Text>
              
              <TextInput
                style={styles.input}
                placeholder="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              
              <TextInput
                style={styles.input}
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
              
              <TextInput
                style={styles.input}
                placeholder="First Name"
                value={firstName}
                onChangeText={setFirstName}
              />
              
              <TextInput
                style={styles.input}
                placeholder="Last Name"
                value={lastName}
                onChangeText={setLastName}
              />
              
              <TouchableOpacity 
                style={styles.button} 
                onPress={handleSignIn}
                disabled={authLoading}
              >
                <Text style={styles.buttonText}>
                  {authLoading ? 'Loading...' : 'Sign In'}
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.button, styles.secondaryButton]} 
                onPress={handleSignUp}
                disabled={authLoading}
              >
                <Text style={styles.buttonText}>
                  {authLoading ? 'Loading...' : 'Sign Up'}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.sectionTitle}>Authenticated</Text>
              <Text style={styles.info}>Email: {user?.email}</Text>
              <Text style={styles.info}>User ID: {user?.id}</Text>
              
              {member ? (
                <>
                  <Text style={styles.sectionTitle}>Member Profile</Text>
                  <Text style={styles.info}>Name: {member.firstName} {member.lastName}</Text>
                  <Text style={styles.info}>Username: {member.username}</Text>
                  <Text style={styles.info}>Verified: {member.verified ? 'Yes' : 'No'}</Text>
                  
                  <TextInput
                    style={styles.input}
                    placeholder="First Name"
                    value={firstName}
                    onChangeText={setFirstName}
                  />
                  
                  <TextInput
                    style={styles.input}
                    placeholder="Last Name"
                    value={lastName}
                    onChangeText={setLastName}
                  />
                  
                  <TouchableOpacity 
                    style={styles.button} 
                    onPress={handleUpdateProfile}
                    disabled={memberLoading}
                  >
                    <Text style={styles.buttonText}>
                      {memberLoading ? 'Loading...' : 'Update Profile'}
                    </Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={styles.sectionTitle}>Create Member Profile</Text>
                  
                  <TextInput
                    style={styles.input}
                    placeholder="First Name"
                    value={firstName}
                    onChangeText={setFirstName}
                  />
                  
                  <TextInput
                    style={styles.input}
                    placeholder="Last Name"
                    value={lastName}
                    onChangeText={setLastName}
                  />
                  
                  <TouchableOpacity 
                    style={styles.button} 
                    onPress={handleCreateProfile}
                    disabled={memberLoading}
                  >
                    <Text style={styles.buttonText}>
                      {memberLoading ? 'Loading...' : 'Create Profile'}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
              
              <TouchableOpacity 
                style={[styles.button, styles.dangerButton]} 
                onPress={handleSignOut}
                disabled={authLoading}
              >
                <Text style={styles.buttonText}>Sign Out</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
        
        <View style={styles.infoBox}>
          <Text style={styles.infoTitle}>Setup Instructions:</Text>
          <Text style={styles.infoText}>
            1. Create a Supabase project at supabase.com{'\n'}
            2. Run the SQL schema from supabase-schema.sql{'\n'}
            3. Add your credentials to .env file{'\n'}
            4. Restart the app{'\n'}
            5. Try signing up and creating a profile!
          </Text>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  section: {
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold' as const,
    marginBottom: 20,
    color: '#1a1a1a',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600' as const,
    marginTop: 20,
    marginBottom: 10,
    color: '#333',
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    fontSize: 16,
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  secondaryButton: {
    backgroundColor: '#34C759',
  },
  dangerButton: {
    backgroundColor: '#FF3B30',
    marginTop: 20,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600' as const,
  },
  info: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  infoBox: {
    margin: 20,
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#007AFF',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600' as const,
    marginBottom: 8,
    color: '#1a1a1a',
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
});
