import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  ActivityIndicator,
} from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/hooks/auth-context";
import { supabase } from "@/constants/supabase";
import { Lock, CheckCircle, AlertCircle } from "lucide-react-native";
import { APP_LOGO_URL } from "@/constants/app";

export default function ResetPasswordScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const { updatePassword, user, isLoading: authLoading } = useAuth();
  
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    console.log("Reset password screen mounted");
    console.log("URL params:", params);
    console.log("User authenticated:", !!user);
    console.log("User email:", user?.email);
    console.log("Auth loading:", authLoading);
    
    const checkSession = async () => {
      try {
        if (authLoading) {
          console.log("Waiting for auth to initialize...");
          return;
        }

        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error("Error getting session:", error);
          setSessionError(error.message);
          setIsCheckingSession(false);
          return;
        }

        if (!session) {
          console.log("⚠️ No authenticated session found");
          console.log("This usually means:");
          console.log("1. User hasn't clicked the reset link from email");
          console.log("2. The reset link has expired (1 hour expiry)");
          console.log("3. The redirect URL is not configured in Supabase");
          
          setSessionError("No active session. Please request a new password reset link.");
          setIsCheckingSession(false);
          
          setTimeout(() => {
            console.log("Redirecting to setup/login screen...");
            router.replace("/setup");
          }, 3000);
        } else {
          console.log("✅ Valid session found for:", session.user.email);
          setIsCheckingSession(false);
        }
      } catch (err) {
        console.error("Error checking session:", err);
        setSessionError("Failed to verify session");
        setIsCheckingSession(false);
      }
    };

    checkSession();
  }, [user, authLoading, params]);

  const validatePassword = (password: string) => {
    if (password.length < 8) {
      return "Password must be at least 8 characters";
    }
    return "";
  };

  const handleResetPassword = async () => {
    const newErrors: Record<string, string> = {};

    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      newErrors.password = passwordError;
    }

    if (newPassword !== confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsLoading(true);
    setErrors({});

    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        console.error("❌ No session available");
        setErrors({ general: "Session expired. Please request a new password reset link." });
        setIsLoading(false);
        setTimeout(() => {
          router.replace("/setup");
        }, 2000);
        return;
      }

      console.log("Updating password for user:", session.user.email);
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        console.error("❌ Password update error:", error);
        setErrors({ general: error.message || "Failed to update password" });
        setIsLoading(false);
        return;
      }

      console.log("✅ Password updated successfully for:", session.user.email);
      setIsSuccess(true);
      
      setTimeout(() => {
        router.replace("/setup");
      }, 2000);
    } catch (error) {
      console.error("Error updating password:", error);
      const errorMessage = error instanceof Error ? error.message : 
                          typeof error === 'object' && error !== null && 'message' in error ? 
                          String((error as any).message) : 
                          "An error occurred. Please try again.";
      console.error("Parsed error message:", errorMessage);
      setErrors({ general: errorMessage });
      setIsLoading(false);
    }
  };

  if (isCheckingSession || authLoading) {
    return (
      <>
        <Stack.Screen
          options={{
            title: "Reset Password",
            headerShown: true,
            headerStyle: { backgroundColor: "#f8fafc" },
            headerTitleStyle: { fontWeight: "bold" },
          }}
        />
        
        <View style={[styles.container, { paddingTop: insets.top }]}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#2563eb" />
            <Text style={styles.loadingText}>Verifying your session...</Text>
          </View>
        </View>
      </>
    );
  }

  if (sessionError) {
    return (
      <>
        <Stack.Screen
          options={{
            title: "Reset Password",
            headerShown: true,
            headerStyle: { backgroundColor: "#f8fafc" },
            headerTitleStyle: { fontWeight: "bold" },
          }}
        />
        
        <View style={[styles.container, { paddingTop: insets.top }]}>
          <View style={styles.errorContainerFull}>
            <AlertCircle color="#ef4444" size={64} />
            <Text style={styles.errorTitle}>Session Error</Text>
            <Text style={styles.errorTextFull}>
              {sessionError}
            </Text>
            <Text style={styles.errorSubtext}>
              Redirecting to login...
            </Text>
          </View>
        </View>
      </>
    );
  }

  if (isSuccess) {
    return (
      <>
        <Stack.Screen
          options={{
            title: "Password Reset",
            headerShown: true,
            headerStyle: { backgroundColor: "#f8fafc" },
            headerTitleStyle: { fontWeight: "bold" },
          }}
        />
        
        <View style={[styles.container, { paddingTop: insets.top }]}>
          <View style={styles.successContainer}>
            <CheckCircle color="#059669" size={64} />
            <Text style={styles.successTitle}>Password Updated!</Text>
            <Text style={styles.successText}>
              Your password has been successfully updated. You will be redirected to the app shortly.
            </Text>
          </View>
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: "Reset Password",
          headerShown: true,
          headerStyle: { backgroundColor: "#f8fafc" },
          headerTitleStyle: { fontWeight: "bold" },
        }}
      />
      
      <KeyboardAvoidingView 
        style={[styles.container, { paddingTop: insets.top }]}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView 
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Image 
              source={{ uri: APP_LOGO_URL }}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.headerTitle}>Reset Your Password</Text>
            <Text style={styles.headerSubtitle}>
              Enter your new password below
            </Text>
          </View>

          {errors.general && (
            <View style={styles.errorContainer}>
              <Text style={styles.generalErrorText}>{errors.general}</Text>
            </View>
          )}

          <View style={styles.inputGroup}>
            <View style={styles.inputWrapper}>
              <Lock color="#94a3b8" size={20} />
              <TextInput
                style={styles.input}
                value={newPassword}
                onChangeText={(text) => {
                  setNewPassword(text);
                  setErrors({ ...errors, password: "" });
                }}
                placeholder="New Password (min 8 characters)"
                placeholderTextColor="#94a3b8"
                secureTextEntry
                autoCapitalize="none"
              />
            </View>
            {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}
          </View>

          <View style={styles.inputGroup}>
            <View style={styles.inputWrapper}>
              <Lock color="#94a3b8" size={20} />
              <TextInput
                style={styles.input}
                value={confirmPassword}
                onChangeText={(text) => {
                  setConfirmPassword(text);
                  setErrors({ ...errors, confirmPassword: "" });
                }}
                placeholder="Confirm New Password"
                placeholderTextColor="#94a3b8"
                secureTextEntry
                autoCapitalize="none"
              />
            </View>
            {errors.confirmPassword && <Text style={styles.errorText}>{errors.confirmPassword}</Text>}
          </View>

          <TouchableOpacity 
            style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]} 
            onPress={handleResetPassword}
            disabled={isLoading}
          >
            <Lock color="#fff" size={20} />
            <Text style={styles.primaryButtonText}>
              {isLoading ? "Updating..." : "Update Password"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            onPress={() => router.replace("/setup")}
            style={styles.linkContainer}
          >
            <Text style={styles.linkText}>Back to Login</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    flexGrow: 1,
  },
  header: {
    paddingVertical: 24,
    alignItems: "center",
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1e293b",
    textAlign: "center",
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 20,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    paddingLeft: 12,
    fontSize: 16,
    color: "#374151",
  },
  errorText: {
    color: "#ef4444",
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#2563eb",
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 8,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  primaryButtonDisabled: {
    backgroundColor: "#94a3b8",
    opacity: 0.7,
  },
  linkContainer: {
    alignItems: "center",
    marginTop: 8,
  },
  linkText: {
    color: "#2563eb",
    fontSize: 14,
    fontWeight: "500",
  },
  errorContainer: {
    backgroundColor: "#fef2f2",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#fecaca",
  },
  generalErrorText: {
    color: "#dc2626",
    fontSize: 14,
    fontWeight: "500",
    textAlign: "center",
  },
  successContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#059669",
    marginTop: 24,
    marginBottom: 12,
    textAlign: "center",
  },
  successText: {
    fontSize: 16,
    color: "#047857",
    textAlign: "center",
    lineHeight: 24,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  loadingText: {
    fontSize: 16,
    color: "#64748b",
    marginTop: 16,
    textAlign: "center",
  },
  errorContainerFull: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#ef4444",
    marginTop: 24,
    marginBottom: 12,
    textAlign: "center",
  },
  errorTextFull: {
    fontSize: 16,
    color: "#dc2626",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 8,
  },
  errorSubtext: {
    fontSize: 14,
    color: "#94a3b8",
    textAlign: "center",
    fontStyle: "italic",
  },
});
