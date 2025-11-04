import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Platform,
  KeyboardAvoidingView,
  Image,
  Modal,
  FlatList,
  Keyboard,
  ActivityIndicator,
} from "react-native";
import { Stack, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMember } from "@/hooks/member-context";
import { useUsers } from "@/hooks/users-context";
import { useAuth } from "@/hooks/auth-context";
import { useSupabaseMember } from "@/hooks/supabase-member-context";
import { supabase } from "@/constants/supabase";
import { User, Lock, Mail, UserPlus, LogIn, Shield, ChevronDown, MapPin, X, Users, Heart } from "lucide-react-native";
import { APP_LOGO_URL, APP_NAME } from "@/constants/app";
import { BAHRAIN_AREAS } from "@/constants/bahrain-areas";

type AuthMode = "login" | "register" | "forgot";
type LoginType = "member" | "admin";
type RegisterStep = "email" | "username" | "personal";

export default function SetupScreen() {
  const insets = useSafeAreaInsets();
  const { member, updateMember } = useMember();
  const usersContext = useUsers();
  const { user: authUser, signUp, signIn, isAuthenticated } = useAuth();
  const { member: supabaseMember, createMember: createSupabaseMember, updateMember: updateSupabaseMember } = useSupabaseMember();
  
  // Safely extract from context
  const { users, addUser, checkUsernameExists, updateUser } = usersContext || {
    users: [],
    addUser: async () => {},
    checkUsernameExists: () => false,
    updateUser: async () => {},
  };
  
  // If user is already logged in, show profile edit mode
  const isEditMode = !!member;
  
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [loginType, setLoginType] = useState<LoginType>("member");
  const [registerStep, setRegisterStep] = useState<RegisterStep>("email");
  const [verificationToken, setVerificationToken] = useState("");
  const [enteredToken, setEnteredToken] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [isVerifyingToken, setIsVerifyingToken] = useState(false);
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [lastOtpSentTime, setLastOtpSentTime] = useState<number>(0);
  const [lastPasswordResetTime, setLastPasswordResetTime] = useState<number>(0);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  
  const [loginData, setLoginData] = useState({
    username: "",
    password: "",
  });
  
  // Initialize register data - will be updated when member changes
  const [registerData, setRegisterData] = useState(() => {
    if (member && isEditMode) {
      return {
        username: member.username || "",
        password: "", // Always start with empty password in edit mode
        confirmPassword: "",
        firstName: member.firstName || "",
        lastName: member.lastName || "",
        email: member.email || "",
        phone: member.phone || "",
        buildingName: member.buildingName || "",
        blockNumber: member.blockNumber || "",
        areaCity: member.areaCity || "",
        birthday: member.birthday || "",
        sex: member.sex || "",
        maritalStatus: member.maritalStatus || "",
      };
    }
    return {
      username: "",
      password: "",
      confirmPassword: "",
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      buildingName: "",
      blockNumber: "",
      areaCity: "",
      birthday: "",
      sex: "",
      maritalStatus: "",
    };
  });

  const [forgotEmail, setForgotEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [resetStep, setResetStep] = useState<"email" | "token" | "password">("email");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showAreaPicker, setShowAreaPicker] = useState(false);
  const [showSexPicker, setShowSexPicker] = useState(false);
  const [showMaritalStatusPicker, setShowMaritalStatusPicker] = useState(false);
  const [areaSearchQuery, setAreaSearchQuery] = useState("");
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  
  // Track if we're currently updating to prevent loops
  const [isUpdating, setIsUpdating] = React.useState(false);

  React.useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => {
        setResendCooldown(resendCooldown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  useEffect(() => {
    const keyboardWillShow = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setIsKeyboardVisible(true)
    );
    const keyboardWillHide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setIsKeyboardVisible(false)
    );

    return () => {
      keyboardWillShow.remove();
      keyboardWillHide.remove();
    };
  }, []);

  const validatePassword = (password: string) => {
    if (password.length < 8) {
      return "Password must be at least 8 characters";
    }
    return "";
  };

  const handleLogin = async () => {
    const newErrors: Record<string, string> = {};
    
    if (!loginData.username.trim()) {
      newErrors.username = "Username is required";
    }
    if (!loginData.password.trim()) {
      newErrors.password = "Password is required";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      console.log("Attempting login with username:", loginData.username);
      
      // First, find the member by username in Supabase to get their email
      const { data: memberData, error: memberError } = await supabase
        .from('members')
        .select('*')
        .eq('username', loginData.username.toLowerCase())
        .single();

      if (memberError || !memberData) {
        console.log("Member not found in database:", memberError);
        setErrors({ password: "Invalid username or password" });
        return;
      }

      console.log("Member found in database:", memberData.first_name, memberData.last_name);

      // Check admin access requirement
      if (loginType === "admin" && !memberData.is_admin) {
        console.log("User found but not admin");
        setErrors({ password: "Admin access required" });
        return;
      }

      // Authenticate with Supabase using email and password
      console.log("Authenticating with Supabase...");
      const { data: authData, error: authError } = await signIn(
        memberData.email,
        loginData.password
      );

      if (authError || !authData) {
        console.log("Authentication failed:", authError);
        console.log("Error details:", authError?.message);
        console.log("Attempted email:", memberData.email);
        console.log("Error name:", authError?.name);
        console.log("Error status:", authError?.status);
        
        if (authError?.message?.includes('Invalid login credentials')) {
          console.log("❌ Invalid credentials - This could mean:");
          console.log("   1. Wrong password");
          console.log("   2. User exists in members table but not in Supabase Auth");
          console.log("   3. User needs to reset password");
          
          setErrors({ 
            password: "Invalid username or password.\n\nIf you recently migrated to this system or haven't logged in before, please use 'Forgot Password' to set up your account." 
          });
        } else if (authError?.message?.includes('Email not confirmed')) {
          setErrors({ 
            password: "Please confirm your email address before logging in. Check your inbox for the confirmation link." 
          });
        } else {
          setErrors({ password: authError?.message || "Invalid username or password" });
        }
        return;
      }

      console.log("Authentication successful");

      // Convert Supabase member to local Member format
      const localMember = {
        id: memberData.id,
        memberId: memberData.member_id,
        username: memberData.username,
        firstName: memberData.first_name,
        lastName: memberData.last_name,
        email: memberData.email,
        phone: memberData.phone,
        buildingName: memberData.building_name,
        blockNumber: memberData.block_number,
        areaCity: memberData.area_city,
        birthday: memberData.birthday,
        sex: memberData.sex,
        maritalStatus: memberData.marital_status,
        joinDate: memberData.join_date,
        role: memberData.role,
        verified: memberData.verified,
        verifiedValidUntil: memberData.verified_valid_until,
        isAdmin: memberData.is_admin,
        isExecom: memberData.is_execom,
        execomValidUntil: memberData.execom_valid_until,
        photoUri: memberData.photo_uri,
      };

      console.log("Login successful for user:", localMember.firstName, localMember.lastName);
      await updateMember(localMember);
      
      // Navigate based on login type
      if (loginType === "admin" && localMember.isAdmin) {
        router.replace("/admin");
      } else {
        router.replace("/(tabs)");
      }
    } catch (error) {
      console.error("Login error:", error);
      setErrors({ password: "An error occurred during login. Please try again." });
    }
  };

  const handleEmailVerification = async () => {
    const newErrors: Record<string, string> = {};
    
    if (!registerData.email.trim()) {
      newErrors.email = "Email is required";
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(registerData.email.trim())) {
        newErrors.email = "Please enter a valid email address";
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const now = Date.now();
    const timeSinceLastOtp = now - lastOtpSentTime;
    const minWaitTime = 7000;

    if (timeSinceLastOtp < minWaitTime) {
      const remainingSeconds = Math.ceil((minWaitTime - timeSinceLastOtp) / 1000);
      setErrors({ email: `Please wait ${remainingSeconds} seconds before requesting a new code` });
      setResendCooldown(remainingSeconds);
      return;
    }

    try {
      console.log('Checking if email exists in Supabase members table...');
      const { data: existingMembers } = await supabase
        .from('members')
        .select('email')
        .eq('email', registerData.email.trim().toLowerCase());

      if (existingMembers && existingMembers.length > 0) {
        console.log('Email already has a complete member profile');
        setErrors({ email: "This email is already registered with a complete profile. Please login instead." });
        return;
      }

      console.log('Email is available or registered but incomplete, proceeding to next step');
      setLastOtpSentTime(Date.now());
      setResendCooldown(60);
      setVerifiedEmail(registerData.email.trim().toLowerCase());
      setErrors({});
      setRegisterStep("username");
    } catch (error) {
      console.error('Error in email verification:', error);
      setErrors({ email: "Failed to verify email. Please try again." });
    }
  };

  const handleTokenVerification = async () => {
    console.log('Token verification skipped - using simplified flow');
    setRegisterStep("username");
  };

  const handleUsernameCheck = async () => {
    const newErrors: Record<string, string> = {};
    
    if (!registerData.username.trim()) {
      newErrors.username = "Username is required";
    } else if (registerData.username.trim().length < 3) {
      newErrors.username = "Username must be at least 3 characters";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      console.log('Checking if username exists in Supabase...');
      const { data: existingMembers } = await supabase
        .from('members')
        .select('username')
        .eq('username', registerData.username.trim().toLowerCase());

      if (existingMembers && existingMembers.length > 0) {
        setErrors({ username: "Username already taken, please try another" });
        return;
      }

      const passwordError = validatePassword(registerData.password);
      if (passwordError) {
        newErrors.password = passwordError;
      }

      if (registerData.password !== registerData.confirmPassword) {
        newErrors.confirmPassword = "Passwords do not match";
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return;
      }

      console.log('Username available, proceeding to personal info');
      setErrors({});
      setRegisterStep("personal");
    } catch (error) {
      console.error('Error checking username:', error);
      setErrors({ username: "Failed to verify username. Please try again." });
    }
  };

  const handleRegister = async () => {
    const newErrors: Record<string, string> = {};
    
    console.log('handleRegister called, isEditMode:', isEditMode);
    console.log('Current registerData:', registerData);
    console.log('Current member:', member);
    
    // Prevent multiple simultaneous submissions
    if (isUpdating) {
      console.log('Already processing, ignoring duplicate click');
      return;
    }
    
    // Set updating state early to prevent duplicate submissions
    setIsUpdating(true);
    
    if (!isEditMode) {
      // Registration validation - username and password already validated in previous step
      // Just do a final check
      if (!registerData.username.trim()) {
        newErrors.username = "Username is required";
        setErrors(newErrors);
        setIsUpdating(false);
        return;
      }

      const passwordError = validatePassword(registerData.password);
      if (passwordError) {
        newErrors.password = passwordError;
        setErrors(newErrors);
        setIsUpdating(false);
        return;
      }

      if (registerData.password !== registerData.confirmPassword) {
        newErrors.confirmPassword = "Passwords do not match";
        setErrors(newErrors);
        setIsUpdating(false);
        return;
      }
    } else {
      // Edit mode - password is optional
      if (registerData.password && registerData.password.trim()) {
        const passwordError = validatePassword(registerData.password);
        if (passwordError) {
          newErrors.password = passwordError;
        }
        if (registerData.password !== registerData.confirmPassword) {
          newErrors.confirmPassword = "Passwords do not match";
        }
      }
    }

    // Personal information validation
    if (!registerData.firstName.trim()) {
      newErrors.firstName = "First name is required";
    }

    if (!registerData.lastName.trim()) {
      newErrors.lastName = "Last name is required";
    }

    if (!registerData.email.trim()) {
      newErrors.email = "Email is required";
    } else {
      // Basic email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(registerData.email.trim())) {
        newErrors.email = "Please enter a valid email address";
      }
    }

    if (!registerData.phone.trim()) {
      newErrors.phone = "Phone number is required";
    } else if (!isEditMode) {
      // Only check phone uniqueness for new registrations, not edits
      try {
        const { data: existingMembers } = await supabase
          .from('members')
          .select('phone')
          .eq('phone', registerData.phone.trim());

        if (existingMembers && existingMembers.length > 0) {
          newErrors.phone = "This phone number is already registered";
        }
      } catch (error) {
        console.error('Error checking phone:', error);
      }
    }

    if (!registerData.birthday.trim()) {
      newErrors.birthday = "Birthday is required";
    } else {
      // Validate birthday format (YYYY-MM-DD)
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(registerData.birthday)) {
        newErrors.birthday = "Please enter birthday in YYYY-MM-DD format";
      } else {
        // Check if it's a valid date
        const date = new Date(registerData.birthday);
        if (isNaN(date.getTime()) || date.toISOString().split('T')[0] !== registerData.birthday) {
          newErrors.birthday = "Please enter a valid date";
        }
      }
    }

    if (!registerData.sex.trim()) {
      newErrors.sex = "Sex is required";
    }

    if (!registerData.maritalStatus.trim()) {
      newErrors.maritalStatus = "Marital status is required";
    }

    if (Object.keys(newErrors).length > 0) {
      console.log('Validation errors found:', newErrors);
      setErrors(newErrors);
      setIsUpdating(false);
      return;
    }

    if (isEditMode && member) {
      
      // Update existing user
      const updatedUser = {
        ...member,
        firstName: registerData.firstName.trim(),
        lastName: registerData.lastName.trim(),
        email: registerData.email.trim(),
        phone: registerData.phone.trim(),
        buildingName: registerData.buildingName.trim(),
        blockNumber: registerData.blockNumber.trim(),
        areaCity: registerData.areaCity || member.areaCity,
        birthday: registerData.birthday,
        sex: registerData.sex,
        maritalStatus: registerData.maritalStatus,
        ...(registerData.password && registerData.password.trim() ? { password: registerData.password } : {}),
      };
      
      console.log('Updating user with data:', updatedUser);
      
      try {
        console.log('Starting profile update process...');
        setIsUpdating(true);
        
        // Update in Supabase first
        if (member.memberId) {
          console.log('Updating member in Supabase with memberId:', member.memberId);
          const supabaseUpdate: any = {
            first_name: updatedUser.firstName,
            last_name: updatedUser.lastName,
            email: updatedUser.email,
            phone: updatedUser.phone,
            building_name: updatedUser.buildingName,
            block_number: updatedUser.blockNumber,
            area_city: updatedUser.areaCity,
            birthday: updatedUser.birthday,
            sex: updatedUser.sex,
            marital_status: updatedUser.maritalStatus,
          };
          
          const { error: supabaseError } = await supabase
            .from('members')
            .update(supabaseUpdate)
            .eq('member_id', member.memberId);
          
          if (supabaseError) {
            console.error('Supabase update error:', supabaseError);
            throw new Error(`Failed to update in database: ${supabaseError.message}`);
          }
          
          console.log('Supabase update completed successfully');
        }
        
        // Update password if provided
        if (updatedUser.password && updatedUser.password.trim()) {
          console.log('Updating password in Supabase auth...');
          const { error: passwordError } = await supabase.auth.updateUser({
            password: updatedUser.password,
          });
          
          if (passwordError) {
            console.error('Password update error:', passwordError);
            throw new Error(`Failed to update password: ${passwordError.message}`);
          }
          
          console.log('Password updated successfully');
        }
        
        // Update in users context
        console.log('Calling updateUser...');
        await updateUser(member.id, updatedUser);
        console.log('updateUser completed successfully');
        
        // Then update current member context
        console.log('Calling updateMember...');
        await updateMember(updatedUser);
        console.log('updateMember completed successfully');
        
        console.log('Profile updated successfully');
        
        // Clear form errors
        setErrors({});
        
        // Small delay to ensure state updates are processed
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Navigate back or to tabs
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)');
        }
      } catch (error) {
        console.error('Error updating profile:', error);
        const errorMessage = error instanceof Error 
          ? error.message 
          : typeof error === 'string' 
          ? error 
          : JSON.stringify(error);
        console.error('Error details:', errorMessage);
        setErrors({ general: `Failed to update profile: ${errorMessage}` });
      } finally {
        setIsUpdating(false);
      }
    } else {
      // Create new user with Supabase integration
      console.log('Starting registration process...');
      
      try {
        console.log('Starting user registration with Supabase...');
        console.log('Using verified email:', verifiedEmail);
        
        let authData: any;
        let authError: any;
        let isExistingAuth = false;
        
        // Try to sign up first
        const signUpResult = await signUp(
          verifiedEmail || registerData.email.trim(),
          registerData.password,
          {
            username: registerData.username.trim(),
            firstName: registerData.firstName.trim(),
            lastName: registerData.lastName.trim(),
          }
        );
        
        authData = signUpResult.data;
        authError = signUpResult.error;

        // If user already registered in auth, check if they have a member profile
        if (authError && authError.message.includes('User already registered')) {
          console.log('❌ Email already registered in Supabase auth');
          console.log('This email exists in auth.users but may not have a member profile');
          
          // Check if this email already has a complete member profile
          const { data: existingMembers } = await supabase
            .from('members')
            .select('email')
            .eq('email', (verifiedEmail || registerData.email.trim()).toLowerCase());

          if (existingMembers && existingMembers.length > 0) {
            console.log('✅ Email has complete member profile - user should login instead');
            setErrors({ 
              general: 'This email is already registered with a complete profile. Please use the login page instead.' 
            });
            return;
          }

          console.log('⚠️ Email exists in auth but no member profile found');
          console.log('User needs to either use their original password or reset it');
          
          setErrors({ 
            general: 'This email is already registered in our system but your profile setup was not completed.\n\nTo complete your registration, please:\n\n1. Click "Back to Login" below\n2. Use "Forgot Password" to reset your password\n3. After resetting, return here to complete your profile\n\nOr use a different email address to create a new account.' 
          });
          return;
        } else if (authError) {
          console.error('Supabase auth error:', authError);
          setErrors({ general: `Failed to create account: ${authError.message}` });
          return;
        }
        
        if (!authData?.user) {
          console.error('No user data returned from signup/signin');
          setErrors({ general: 'Failed to create account. Please try again.' });
          return;
        }

        console.log('Supabase auth account ready:', authData.user.id);
        console.log('Is existing auth:', isExistingAuth);
        console.log('Session:', authData.session ? 'Available' : 'Not available');
        console.log('User email confirmed:', authData.user.confirmed_at ? 'Yes' : 'No');
        
        if (!authData.session) {
          console.error('❌ No session after signup/signin');
          console.error('This means email confirmation is required in Supabase settings');
          console.error('To fix: Go to Supabase Dashboard → Authentication → Providers → Email → Disable "Confirm email"');
          setErrors({ 
            general: 'Account created but requires email confirmation. Please check your email and click the confirmation link, then try logging in. If this is a test environment, disable email confirmation in Supabase settings.' 
          });
          return;
        } else {
          console.log('✅ Auth session established, waiting for session to propagate...');
          await new Promise(resolve => setTimeout(resolve, 500));
        }

        const memberData = {
          userId: authData.user.id,
          username: registerData.username.trim().toLowerCase(),
          firstName: registerData.firstName.trim(),
          lastName: registerData.lastName.trim(),
          email: (verifiedEmail || registerData.email.trim()).toLowerCase(),
          phone: registerData.phone.trim(),
          buildingName: registerData.buildingName.trim(),
          blockNumber: registerData.blockNumber.trim(),
          areaCity: registerData.areaCity,
          birthday: registerData.birthday,
          sex: registerData.sex,
          maritalStatus: registerData.maritalStatus,
          joinDate: new Date().toISOString().split('T')[0],
          role: "Member",
          verified: false,
          isAdmin: false,
          isExecom: false,
        };

        console.log('Creating member profile with userId:', authData.user.id);
        console.log('Member data:', memberData);
        console.log('Current session state:', authData.session ? 'Session exists' : 'No session');
        
        if (!authData.session) {
          console.log('Creating member profile without active session - using service role or public access');
        }
        
        const { data: memberResult, error: memberError } = await createSupabaseMember(memberData);

        if (memberError || !memberResult) {
          console.error('Error creating member:', memberError);
          console.error('Failed to create member profile:', typeof memberError === 'string' ? memberError : JSON.stringify(memberError));
          setErrors({ general: `Failed to create member profile: ${typeof memberError === 'string' ? memberError : JSON.stringify(memberError)}` });
          return;
        }

        console.log('Member profile created in Supabase:', memberResult.id);

        const localUser = {
          id: memberResult.id,
          memberId: memberResult.memberId,
          username: registerData.username.trim().toLowerCase(),
          password: registerData.password,
          firstName: registerData.firstName.trim(),
          lastName: registerData.lastName.trim(),
          email: (verifiedEmail || registerData.email.trim()).toLowerCase(),
          phone: registerData.phone.trim(),
          buildingName: registerData.buildingName.trim(),
          blockNumber: registerData.blockNumber.trim(),
          areaCity: registerData.areaCity,
          birthday: registerData.birthday,
          sex: registerData.sex,
          maritalStatus: registerData.maritalStatus,
          joinDate: new Date().toISOString().split('T')[0],
          role: "Member",
          verified: false,
          isAdmin: false,
          isExecom: false,
        };

        await addUser(localUser);
        await updateMember(localUser);
        
        console.log('New user created successfully with Supabase sync');
        setRegisterStep("email");
        setVerifiedEmail("");
        setVerificationToken("");
        setEnteredToken("");
        router.replace("/(tabs)");
      } catch (error) {
        console.error('Error creating user:', error);
        setErrors({ general: 'Failed to create account. Please try again.' });
      } finally {
        setIsUpdating(false);
      }
    }
  };

  const handleForgotPassword = async () => {
    const newErrors: Record<string, string> = {};
    
    if (resetStep === "email") {
      if (!forgotEmail.trim()) {
        newErrors.email = "Email is required";
      } else {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(forgotEmail.trim())) {
          newErrors.email = "Please enter a valid email address";
        }
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return;
      }

      const now = Date.now();
      const timeSinceLastReset = now - lastPasswordResetTime;
      const minWaitTime = 60000;

      if (timeSinceLastReset < minWaitTime) {
        const remainingSeconds = Math.ceil((minWaitTime - timeSinceLastReset) / 1000);
        setErrors({ email: `Please wait ${remainingSeconds} seconds before requesting another reset code` });
        return;
      }

      setIsResettingPassword(true);

      try {
        console.log('Checking if email exists in members table...');
        const { data: memberData } = await supabase
          .from('members')
          .select('email, user_id')
          .eq('email', forgotEmail.trim().toLowerCase())
          .single();

        if (!memberData) {
          setErrors({ email: "No account found with this email address" });
          setIsResettingPassword(false);
          return;
        }

        console.log('Sending OTP to email via Supabase auth...');
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: forgotEmail.trim().toLowerCase(),
          options: {
            shouldCreateUser: false,
          },
        });

        if (otpError) {
          console.error('OTP send error:', otpError);
          
          if (otpError.message.includes('For security purposes')) {
            setErrors({ email: `Please wait 60 seconds before requesting another reset code` });
          } else if (otpError.message.includes('Network request failed')) {
            setErrors({ email: "Network error. Please check your internet connection and try again." });
          } else {
            setErrors({ email: `Failed to send reset code: ${otpError.message}` });
          }
          setIsResettingPassword(false);
          return;
        }

        console.log('✅ OTP sent successfully to:', forgotEmail);
        console.log('User will receive a 6-digit code via email');
        
        setLastPasswordResetTime(Date.now());
        setErrors({});
        setResetStep("token");
        setIsResettingPassword(false);
      } catch (error) {
        console.error('Error in forgot password:', error);
        setErrors({ email: "An error occurred. Please try again." });
        setIsResettingPassword(false);
      }
    } else if (resetStep === "token") {
      if (!resetToken.trim()) {
        newErrors.token = "Reset code is required";
      } else if (resetToken.trim().length !== 6 || !/^\d{6}$/.test(resetToken.trim())) {
        newErrors.token = "Reset code must be 6 digits";
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return;
      }

      setIsResettingPassword(true);

      try {
        console.log('Verifying OTP token...');
        const { data, error: verifyError } = await supabase.auth.verifyOtp({
          email: forgotEmail.trim().toLowerCase(),
          token: resetToken.trim(),
          type: 'email',
        });

        if (verifyError) {
          console.error('OTP verification error:', verifyError);
          setErrors({ token: "Invalid or expired code. Please try again." });
          setIsResettingPassword(false);
          return;
        }

        if (!data.session) {
          console.error('No session after OTP verification');
          setErrors({ token: "Verification failed. Please try again." });
          setIsResettingPassword(false);
          return;
        }

        console.log('✅ OTP verified successfully, user is now authenticated');
        console.log('Session established, proceeding to password reset');
        
        setErrors({});
        setResetStep("password");
        setIsResettingPassword(false);
      } catch (error) {
        console.error('Error verifying OTP:', error);
        setErrors({ token: "An error occurred. Please try again." });
        setIsResettingPassword(false);
      }
    } else if (resetStep === "password") {
      const passwordError = validatePassword(newPassword);
      if (passwordError) {
        newErrors.password = passwordError;
      }

      if (newPassword !== confirmNewPassword) {
        newErrors.confirmPassword = "Passwords do not match";
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return;
      }

      setIsResettingPassword(true);

      try {
        console.log('Updating password for authenticated user...');
        const { error: updateError } = await supabase.auth.updateUser({
          password: newPassword,
        });

        if (updateError) {
          console.error('Password update error:', updateError);
          setErrors({ general: `Failed to update password: ${updateError.message}` });
          setIsResettingPassword(false);
          return;
        }

        console.log('✅ Password updated successfully');
        console.log('Redirecting to login...');
        
        setForgotEmail("");
        setResetToken("");
        setNewPassword("");
        setConfirmNewPassword("");
        setResetStep("email");
        setErrors({});
        setAuthMode("login");
        setIsResettingPassword(false);
      } catch (error) {
        console.error('Error resetting password:', error);
        setErrors({ general: "An error occurred. Please try again." });
        setIsResettingPassword(false);
      }
    }
  };

  const renderLogin = () => (
    <ScrollView 
      style={styles.authContainer}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, isKeyboardVisible && styles.scrollContentWithKeyboard]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.loginTypeContainer}>
        <TouchableOpacity
          style={[
            styles.loginTypeButton,
            loginType === "member" && styles.loginTypeButtonActive
          ]}
          onPress={() => setLoginType("member")}
        >
          <User 
            color={loginType === "member" ? "#fff" : "#64748b"}
            size={20}
          />
          <Text style={[
            styles.loginTypeText,
            loginType === "member" && styles.loginTypeTextActive
          ]}>Member Login</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[
            styles.loginTypeButton,
            loginType === "admin" && styles.loginTypeButtonActive
          ]}
          onPress={() => setLoginType("admin")}
        >
          <Shield 
            color={loginType === "admin" ? "#fff" : "#64748b"}
            size={20}
          />
          <Text style={[
            styles.loginTypeText,
            loginType === "admin" && styles.loginTypeTextActive
          ]}>Admin Login</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.inputGroup}>
        <View style={styles.inputWrapper}>
          <User color="#94a3b8" size={20} />
          <TextInput
            style={styles.input}
            value={loginData.username}
            onChangeText={(text) => {
              setLoginData({ ...loginData, username: text });
              setErrors({ ...errors, username: "" });
            }}
            placeholder="Username"
            placeholderTextColor="#94a3b8"
            autoCapitalize="none"
          />
        </View>
        {errors.username && <Text style={styles.errorText}>{errors.username}</Text>}
      </View>

      <View style={styles.inputGroup}>
        <View style={styles.inputWrapper}>
          <Lock color="#94a3b8" size={20} />
          <TextInput
            style={styles.input}
            value={loginData.password}
            onChangeText={(text) => {
              setLoginData({ ...loginData, password: text });
              setErrors({ ...errors, password: "" });
            }}
            placeholder="Password"
            placeholderTextColor="#94a3b8"
            secureTextEntry
          />
        </View>
        {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}
      </View>

      <TouchableOpacity style={styles.primaryButton} onPress={handleLogin}>
        {loginType === "admin" ? (
          <Shield color="#fff" size={20} />
        ) : (
          <LogIn color="#fff" size={20} />
        )}
        <Text style={styles.primaryButtonText}>
          {loginType === "admin" ? "Admin Login" : "Member Login"}
        </Text>
      </TouchableOpacity>

      <View style={styles.linkContainer}>
        <TouchableOpacity onPress={() => setAuthMode("forgot")}>
          <Text style={styles.linkText}>Forgot Password?</Text>
        </TouchableOpacity>
        
        <TouchableOpacity onPress={() => {
          setAuthMode("register");
        }}>
          <Text style={styles.linkText}>Create Account</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderRegisterStepEmail = () => (
    <ScrollView 
      style={styles.authContainer}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, isKeyboardVisible && styles.scrollContentWithKeyboard]}
      keyboardShouldPersistTaps="handled"
    >
      {errors.general && (
        <View style={styles.errorContainer}>
          <Text style={styles.generalErrorText}>{errors.general}</Text>
        </View>
      )}
      
      <Text style={styles.stepIndicator}>Step 1 of 3: Email Verification</Text>
      <Text style={styles.stepDescription}>
        Enter your email address to get started
      </Text>

      <View style={styles.inputGroup}>
        <View style={styles.inputWrapper}>
          <Mail color="#94a3b8" size={20} />
          <TextInput
            style={styles.input}
            value={registerData.email}
            onChangeText={(text) => {
              setRegisterData({ ...registerData, email: text });
              setErrors({ ...errors, email: "" });
            }}
            placeholder="Email Address *"
            placeholderTextColor="#94a3b8"
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>
        {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
      </View>

      <TouchableOpacity 
        style={[styles.primaryButton, resendCooldown > 0 && styles.primaryButtonDisabled]} 
        onPress={handleEmailVerification}
        disabled={resendCooldown > 0}
      >
        <Mail color="#fff" size={20} />
        <Text style={styles.primaryButtonText}>
          {resendCooldown > 0 ? `Wait ${resendCooldown}s` : "Continue"}
        </Text>
      </TouchableOpacity>

      <View style={styles.linkContainer}>
        <TouchableOpacity onPress={() => {
          setAuthMode("login");
          setRegisterStep("email");
          setVerifiedEmail("");
          setErrors({});
        }}>
          <Text style={styles.linkText}>Back to Login</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderRegisterStepUsername = () => (
    <ScrollView 
      style={styles.authContainer}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, isKeyboardVisible && styles.scrollContentWithKeyboard]}
      keyboardShouldPersistTaps="handled"
    >
      {errors.general && (
        <View style={styles.errorContainer}>
          <Text style={styles.generalErrorText}>{errors.general}</Text>
        </View>
      )}
      
      <Text style={styles.stepIndicator}>Step 2 of 3: Create Username</Text>
      <Text style={styles.stepDescription}>Choose a unique username and password</Text>
      <View style={styles.verifiedEmailBadge}>
        <Mail color="#059669" size={16} />
        <Text style={styles.verifiedEmailText}>{verifiedEmail}</Text>
      </View>

      <View style={styles.inputGroup}>
        <View style={styles.inputWrapper}>
          <User color="#94a3b8" size={20} />
          <TextInput
            style={styles.input}
            value={registerData.username}
            onChangeText={(text) => {
              setRegisterData({ ...registerData, username: text });
              setErrors({ ...errors, username: "" });
            }}
            placeholder="Username *"
            placeholderTextColor="#94a3b8"
            autoCapitalize="none"
          />
        </View>
        {errors.username && <Text style={styles.errorText}>{errors.username}</Text>}
      </View>

      <View style={styles.inputGroup}>
        <View style={styles.inputWrapper}>
          <Lock color="#94a3b8" size={20} />
          <TextInput
            style={styles.input}
            value={registerData.password}
            onChangeText={(text) => {
              setRegisterData({ ...registerData, password: text });
              setErrors({ ...errors, password: "" });
            }}
            placeholder="Password (min 8 characters) *"
            placeholderTextColor="#94a3b8"
            secureTextEntry
          />
        </View>
        {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}
      </View>

      <View style={styles.inputGroup}>
        <View style={styles.inputWrapper}>
          <Lock color="#94a3b8" size={20} />
          <TextInput
            style={styles.input}
            value={registerData.confirmPassword}
            onChangeText={(text) => {
              setRegisterData({ ...registerData, confirmPassword: text });
              setErrors({ ...errors, confirmPassword: "" });
            }}
            placeholder="Confirm Password *"
            placeholderTextColor="#94a3b8"
            secureTextEntry
          />
        </View>
        {errors.confirmPassword && <Text style={styles.errorText}>{errors.confirmPassword}</Text>}
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity 
          style={styles.secondaryButton} 
          onPress={() => {
            setRegisterStep("email");
            setErrors({});
          }}
        >
          <Text style={styles.secondaryButtonText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.primaryButtonFlex} onPress={handleUsernameCheck}>
          <Text style={styles.primaryButtonText}>Continue</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.linkContainer}>
        <TouchableOpacity onPress={() => {
          setAuthMode("login");
          setRegisterStep("email");
          setVerifiedEmail("");
          setErrors({});
        }}>
          <Text style={styles.linkText}>Back to Login</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderRegisterStepPersonal = () => (
    <ScrollView 
      style={styles.authContainer} 
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, isKeyboardVisible && styles.scrollContentWithKeyboard]}
      keyboardShouldPersistTaps="handled"
    >
      {errors.general && (
        <View style={styles.errorContainer}>
          <Text style={styles.generalErrorText}>{errors.general}</Text>
        </View>
      )}
      
      <Text style={styles.stepIndicator}>Step 3 of 3: Personal Information</Text>
      <Text style={styles.stepDescription}>Complete your profile</Text>
      <View style={styles.verifiedEmailBadge}>
        <Mail color="#059669" size={16} />
        <Text style={styles.verifiedEmailText}>{verifiedEmail}</Text>
      </View>
      
      <Text style={styles.sectionTitle}>Personal Information</Text>


      <View style={styles.inputGroup}>
        <TextInput
          style={styles.plainInput}
          value={registerData.firstName}
          onChangeText={(text) => {
            // Auto-capitalize first letter
            const capitalizedText = text.charAt(0).toUpperCase() + text.slice(1);
            setRegisterData({ ...registerData, firstName: capitalizedText });
            setErrors({ ...errors, firstName: "" });
          }}
          placeholder="First Name *"
          placeholderTextColor="#94a3b8"
        />
        {errors.firstName && <Text style={styles.errorText}>{errors.firstName}</Text>}
      </View>

      <View style={styles.inputGroup}>
        <TextInput
          style={styles.plainInput}
          value={registerData.lastName}
          onChangeText={(text) => {
            // Auto-capitalize first letter
            const capitalizedText = text.charAt(0).toUpperCase() + text.slice(1);
            setRegisterData({ ...registerData, lastName: capitalizedText });
            setErrors({ ...errors, lastName: "" });
          }}
          placeholder="Last Name *"
          placeholderTextColor="#94a3b8"
        />
        {errors.lastName && <Text style={styles.errorText}>{errors.lastName}</Text>}
      </View>



      <View style={styles.inputGroup}>
        <TextInput
          style={styles.plainInput}
          value={registerData.phone}
          onChangeText={(text) => {
            setRegisterData({ ...registerData, phone: text });
            setErrors({ ...errors, phone: "" });
          }}
          placeholder="Phone Number *"
          placeholderTextColor="#94a3b8"
          keyboardType="phone-pad"
        />
        {errors.phone && <Text style={styles.errorText}>{errors.phone}</Text>}
      </View>

      <View style={styles.inputGroup}>
        <TextInput
          style={styles.plainInput}
          value={registerData.birthday}
          onChangeText={(text) => {
            // Only allow numbers and limit to 8 digits
            const numbersOnly = text.replace(/[^0-9]/g, '').slice(0, 8);
            
            // Auto-format as yyyy-mm-dd
            let formattedDate = numbersOnly;
            if (numbersOnly.length >= 5) {
              formattedDate = `${numbersOnly.slice(0, 4)}-${numbersOnly.slice(4, 6)}`;
              if (numbersOnly.length >= 7) {
                formattedDate += `-${numbersOnly.slice(6, 8)}`;
              }
            }
            
            setRegisterData({ ...registerData, birthday: formattedDate });
            setErrors({ ...errors, birthday: "" });
          }}
          placeholder="Birthday (YYYY-MM-DD) *"
          placeholderTextColor="#94a3b8"
          keyboardType="numeric"
          maxLength={10}
        />
        {errors.birthday && <Text style={styles.errorText}>{errors.birthday}</Text>}
      </View>

      <View style={styles.inputGroup}>
        <TouchableOpacity 
          style={styles.areaSelector}
          onPress={() => setShowSexPicker(true)}
        >
          <Users color="#94a3b8" size={20} />
          <Text style={[
            styles.areaSelectorText,
            !registerData.sex && styles.areaSelectorPlaceholder
          ]}>
            {registerData.sex || "Select your sex *"}
          </Text>
          <ChevronDown color="#94a3b8" size={20} />
        </TouchableOpacity>
        {errors.sex && <Text style={styles.errorText}>{errors.sex}</Text>}
      </View>

      <View style={styles.inputGroup}>
        <TouchableOpacity 
          style={styles.areaSelector}
          onPress={() => setShowMaritalStatusPicker(true)}
        >
          <Heart color="#94a3b8" size={20} />
          <Text style={[
            styles.areaSelectorText,
            !registerData.maritalStatus && styles.areaSelectorPlaceholder
          ]}>
            {registerData.maritalStatus || "Select marital status *"}
          </Text>
          <ChevronDown color="#94a3b8" size={20} />
        </TouchableOpacity>
        {errors.maritalStatus && <Text style={styles.errorText}>{errors.maritalStatus}</Text>}
      </View>

      <Text style={styles.sectionTitle}>Address Information</Text>

      <View style={styles.inputGroup}>
        <TextInput
          style={styles.plainInput}
          value={registerData.buildingName}
          onChangeText={(text) => setRegisterData({ ...registerData, buildingName: text })}
          placeholder="Building Name"
          placeholderTextColor="#94a3b8"
        />
      </View>

      <View style={styles.inputGroup}>
        <TextInput
          style={styles.plainInput}
          value={registerData.blockNumber}
          onChangeText={(text) => setRegisterData({ ...registerData, blockNumber: text })}
          placeholder="Block Number"
          placeholderTextColor="#94a3b8"
        />
      </View>

      <View style={styles.inputGroup}>
        <TouchableOpacity 
          style={styles.areaSelector}
          onPress={() => setShowAreaPicker(true)}
        >
          <MapPin color="#94a3b8" size={20} />
          <Text style={[
            styles.areaSelectorText,
            !registerData.areaCity && styles.areaSelectorPlaceholder
          ]}>
            {registerData.areaCity || "Select your area"}
          </Text>
          <ChevronDown color="#94a3b8" size={20} />
        </TouchableOpacity>
      </View>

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
                  registerData.areaCity === item && styles.areaOptionSelected
                ]}
                onPress={() => {
                  setRegisterData({ ...registerData, areaCity: item });
                  setShowAreaPicker(false);
                  setAreaSearchQuery("");
                }}
              >
                <MapPin 
                  color={registerData.areaCity === item ? "#2563eb" : "#94a3b8"} 
                  size={20} 
                />
                <Text style={[
                  styles.areaOptionText,
                  registerData.areaCity === item && styles.areaOptionTextSelected
                ]}>
                  {item}
                </Text>
                {registerData.areaCity === item && (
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

      <Modal
        visible={showSexPicker}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowSexPicker(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Sex</Text>
            <TouchableOpacity 
              onPress={() => setShowSexPicker(false)}
              style={styles.modalCloseButton}
            >
              <X color="#64748b" size={24} />
            </TouchableOpacity>
          </View>
          
          <FlatList
            data={["Male", "Female"]}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.areaOption,
                  registerData.sex === item && styles.areaOptionSelected
                ]}
                onPress={() => {
                  setRegisterData({ ...registerData, sex: item });
                  setErrors({ ...errors, sex: "" });
                  setShowSexPicker(false);
                }}
              >
                <Users 
                  color={registerData.sex === item ? "#2563eb" : "#94a3b8"} 
                  size={20} 
                />
                <Text style={[
                  styles.areaOptionText,
                  registerData.sex === item && styles.areaOptionTextSelected
                ]}>
                  {item}
                </Text>
                {registerData.sex === item && (
                  <View style={styles.selectedIndicator} />
                )}
              </TouchableOpacity>
            )}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.areaListContent}
          />
        </View>
      </Modal>

      <Modal
        visible={showMaritalStatusPicker}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowMaritalStatusPicker(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Marital Status</Text>
            <TouchableOpacity 
              onPress={() => setShowMaritalStatusPicker(false)}
              style={styles.modalCloseButton}
            >
              <X color="#64748b" size={24} />
            </TouchableOpacity>
          </View>
          
          <FlatList
            data={["Single", "Married", "Widowed", "Separated"]}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.areaOption,
                  registerData.maritalStatus === item && styles.areaOptionSelected
                ]}
                onPress={() => {
                  setRegisterData({ ...registerData, maritalStatus: item });
                  setErrors({ ...errors, maritalStatus: "" });
                  setShowMaritalStatusPicker(false);
                }}
              >
                <Heart 
                  color={registerData.maritalStatus === item ? "#2563eb" : "#94a3b8"} 
                  size={20} 
                />
                <Text style={[
                  styles.areaOptionText,
                  registerData.maritalStatus === item && styles.areaOptionTextSelected
                ]}>
                  {item}
                </Text>
                {registerData.maritalStatus === item && (
                  <View style={styles.selectedIndicator} />
                )}
              </TouchableOpacity>
            )}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.areaListContent}
          />
        </View>
      </Modal>

      <View style={styles.buttonContainer}>
        <TouchableOpacity 
          style={styles.secondaryButton} 
          onPress={() => {
            setRegisterStep("username");
            setErrors({});
          }}
        >
          <Text style={styles.secondaryButtonText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.primaryButtonFlex, isUpdating && styles.primaryButtonDisabled]} 
          onPress={handleRegister}
          disabled={isUpdating}
          testID="create-account-button"
        >
          <UserPlus color="#fff" size={20} />
          <Text style={styles.primaryButtonText}>
            {isUpdating ? "Creating..." : "Create Account"}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.linkContainer}>
        <TouchableOpacity onPress={() => {
          setAuthMode("login");
          setRegisterStep("email");
          setVerifiedEmail("");
          setErrors({});
        }}>
          <Text style={styles.linkText}>Back to Login</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderRegisterEdit = () => (
    <ScrollView 
      style={styles.authContainer} 
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, isKeyboardVisible && styles.scrollContentWithKeyboard]}
      keyboardShouldPersistTaps="handled"
    >
      {errors.general && (
        <View style={styles.errorContainer}>
          <Text style={styles.generalErrorText}>{errors.general}</Text>
        </View>
      )}
      
      <Text style={styles.sectionTitle}>Account Information</Text>
      
      <View style={styles.inputGroup}>
        <View style={styles.readOnlyField}>
          <User color="#94a3b8" size={20} />
          <Text style={styles.readOnlyText}>Username: {registerData.username}</Text>
        </View>
      </View>

      <View style={styles.inputGroup}>
        <View style={styles.inputWrapper}>
          <Lock color="#94a3b8" size={20} />
          <TextInput
            style={styles.input}
            value={registerData.password}
            onChangeText={(text) => {
              setRegisterData({ ...registerData, password: text });
              setErrors({ ...errors, password: "" });
            }}
            placeholder="New Password (leave blank to keep current)"
            placeholderTextColor="#94a3b8"
            secureTextEntry
          />
        </View>
        {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}
      </View>

      {registerData.password && (
        <View style={styles.inputGroup}>
          <View style={styles.inputWrapper}>
            <Lock color="#94a3b8" size={20} />
            <TextInput
              style={styles.input}
              value={registerData.confirmPassword}
              onChangeText={(text) => {
                setRegisterData({ ...registerData, confirmPassword: text });
                setErrors({ ...errors, confirmPassword: "" });
              }}
              placeholder="Confirm Password"
              placeholderTextColor="#94a3b8"
              secureTextEntry
            />
          </View>
          {errors.confirmPassword && <Text style={styles.errorText}>{errors.confirmPassword}</Text>}
        </View>
      )}

      <Text style={styles.sectionTitle}>Personal Information</Text>

      <View style={styles.inputGroup}>
        <TextInput
          style={styles.plainInput}
          value={registerData.firstName}
          onChangeText={(text) => {
            const capitalizedText = text.charAt(0).toUpperCase() + text.slice(1);
            setRegisterData({ ...registerData, firstName: capitalizedText });
            setErrors({ ...errors, firstName: "" });
          }}
          placeholder="First Name *"
          placeholderTextColor="#94a3b8"
        />
        {errors.firstName && <Text style={styles.errorText}>{errors.firstName}</Text>}
      </View>

      <View style={styles.inputGroup}>
        <TextInput
          style={styles.plainInput}
          value={registerData.lastName}
          onChangeText={(text) => {
            const capitalizedText = text.charAt(0).toUpperCase() + text.slice(1);
            setRegisterData({ ...registerData, lastName: capitalizedText });
            setErrors({ ...errors, lastName: "" });
          }}
          placeholder="Last Name *"
          placeholderTextColor="#94a3b8"
        />
        {errors.lastName && <Text style={styles.errorText}>{errors.lastName}</Text>}
      </View>

      <View style={styles.inputGroup}>
        <TextInput
          style={styles.plainInput}
          value={registerData.email}
          onChangeText={(text) => {
            setRegisterData({ ...registerData, email: text });
            setErrors({ ...errors, email: "" });
          }}
          placeholder="Email Address *"
          placeholderTextColor="#94a3b8"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
      </View>

      <View style={styles.inputGroup}>
        <TextInput
          style={styles.plainInput}
          value={registerData.phone}
          onChangeText={(text) => {
            setRegisterData({ ...registerData, phone: text });
            setErrors({ ...errors, phone: "" });
          }}
          placeholder="Phone Number *"
          placeholderTextColor="#94a3b8"
          keyboardType="phone-pad"
        />
        {errors.phone && <Text style={styles.errorText}>{errors.phone}</Text>}
      </View>

      <View style={styles.inputGroup}>
        <TextInput
          style={styles.plainInput}
          value={registerData.birthday}
          onChangeText={(text) => {
            const numbersOnly = text.replace(/[^0-9]/g, '').slice(0, 8);
            
            let formattedDate = numbersOnly;
            if (numbersOnly.length >= 5) {
              formattedDate = `${numbersOnly.slice(0, 4)}-${numbersOnly.slice(4, 6)}`;
              if (numbersOnly.length >= 7) {
                formattedDate += `-${numbersOnly.slice(6, 8)}`;
              }
            }
            
            setRegisterData({ ...registerData, birthday: formattedDate });
            setErrors({ ...errors, birthday: "" });
          }}
          placeholder="Birthday (YYYY-MM-DD) *"
          placeholderTextColor="#94a3b8"
          keyboardType="numeric"
          maxLength={10}
        />
        {errors.birthday && <Text style={styles.errorText}>{errors.birthday}</Text>}
      </View>

      <View style={styles.inputGroup}>
        <TouchableOpacity 
          style={styles.areaSelector}
          onPress={() => setShowSexPicker(true)}
        >
          <Users color="#94a3b8" size={20} />
          <Text style={[
            styles.areaSelectorText,
            !registerData.sex && styles.areaSelectorPlaceholder
          ]}>
            {registerData.sex || "Select your sex *"}
          </Text>
          <ChevronDown color="#94a3b8" size={20} />
        </TouchableOpacity>
        {errors.sex && <Text style={styles.errorText}>{errors.sex}</Text>}
      </View>

      <View style={styles.inputGroup}>
        <TouchableOpacity 
          style={styles.areaSelector}
          onPress={() => setShowMaritalStatusPicker(true)}
        >
          <Heart color="#94a3b8" size={20} />
          <Text style={[
            styles.areaSelectorText,
            !registerData.maritalStatus && styles.areaSelectorPlaceholder
          ]}>
            {registerData.maritalStatus || "Select marital status *"}
          </Text>
          <ChevronDown color="#94a3b8" size={20} />
        </TouchableOpacity>
        {errors.maritalStatus && <Text style={styles.errorText}>{errors.maritalStatus}</Text>}
      </View>

      <Text style={styles.sectionTitle}>Address Information</Text>

      <View style={styles.inputGroup}>
        <TextInput
          style={styles.plainInput}
          value={registerData.buildingName}
          onChangeText={(text) => setRegisterData({ ...registerData, buildingName: text })}
          placeholder="Building Name"
          placeholderTextColor="#94a3b8"
        />
      </View>

      <View style={styles.inputGroup}>
        <TextInput
          style={styles.plainInput}
          value={registerData.blockNumber}
          onChangeText={(text) => setRegisterData({ ...registerData, blockNumber: text })}
          placeholder="Block Number"
          placeholderTextColor="#94a3b8"
        />
      </View>

      <View style={styles.inputGroup}>
        <TouchableOpacity 
          style={styles.areaSelector}
          onPress={() => setShowAreaPicker(true)}
        >
          <MapPin color="#94a3b8" size={20} />
          <Text style={[
            styles.areaSelectorText,
            !registerData.areaCity && styles.areaSelectorPlaceholder
          ]}>
            {registerData.areaCity || "Select your area"}
          </Text>
          <ChevronDown color="#94a3b8" size={20} />
        </TouchableOpacity>
      </View>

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
                  registerData.areaCity === item && styles.areaOptionSelected
                ]}
                onPress={() => {
                  setRegisterData({ ...registerData, areaCity: item });
                  setShowAreaPicker(false);
                  setAreaSearchQuery("");
                }}
              >
                <MapPin 
                  color={registerData.areaCity === item ? "#2563eb" : "#94a3b8"} 
                  size={20} 
                />
                <Text style={[
                  styles.areaOptionText,
                  registerData.areaCity === item && styles.areaOptionTextSelected
                ]}>
                  {item}
                </Text>
                {registerData.areaCity === item && (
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

      <Modal
        visible={showSexPicker}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowSexPicker(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Sex</Text>
            <TouchableOpacity 
              onPress={() => setShowSexPicker(false)}
              style={styles.modalCloseButton}
            >
              <X color="#64748b" size={24} />
            </TouchableOpacity>
          </View>
          
          <FlatList
            data={["Male", "Female"]}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.areaOption,
                  registerData.sex === item && styles.areaOptionSelected
                ]}
                onPress={() => {
                  setRegisterData({ ...registerData, sex: item });
                  setErrors({ ...errors, sex: "" });
                  setShowSexPicker(false);
                }}
              >
                <Users 
                  color={registerData.sex === item ? "#2563eb" : "#94a3b8"} 
                  size={20} 
                />
                <Text style={[
                  styles.areaOptionText,
                  registerData.sex === item && styles.areaOptionTextSelected
                ]}>
                  {item}
                </Text>
                {registerData.sex === item && (
                  <View style={styles.selectedIndicator} />
                )}
              </TouchableOpacity>
            )}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.areaListContent}
          />
        </View>
      </Modal>

      <Modal
        visible={showMaritalStatusPicker}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowMaritalStatusPicker(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Marital Status</Text>
            <TouchableOpacity 
              onPress={() => setShowMaritalStatusPicker(false)}
              style={styles.modalCloseButton}
            >
              <X color="#64748b" size={24} />
            </TouchableOpacity>
          </View>
          
          <FlatList
            data={["Single", "Married", "Widowed", "Separated"]}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.areaOption,
                  registerData.maritalStatus === item && styles.areaOptionSelected
                ]}
                onPress={() => {
                  setRegisterData({ ...registerData, maritalStatus: item });
                  setErrors({ ...errors, maritalStatus: "" });
                  setShowMaritalStatusPicker(false);
                }}
              >
                <Heart 
                  color={registerData.maritalStatus === item ? "#2563eb" : "#94a3b8"} 
                  size={20} 
                />
                <Text style={[
                  styles.areaOptionText,
                  registerData.maritalStatus === item && styles.areaOptionTextSelected
                ]}>
                  {item}
                </Text>
                {registerData.maritalStatus === item && (
                  <View style={styles.selectedIndicator} />
                )}
              </TouchableOpacity>
            )}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.areaListContent}
          />
        </View>
      </Modal>

      <View style={styles.buttonContainer}>
        <TouchableOpacity 
          style={[styles.primaryButton, isUpdating && styles.primaryButtonDisabled]} 
          onPress={handleRegister}
          disabled={isUpdating}
          testID="update-profile-button"
        >
          <UserPlus color="#fff" size={20} />
          <Text style={styles.primaryButtonText}>
            {isUpdating ? "Updating..." : "Update Profile"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={() => {
            console.log('Cancel button pressed, navigating back');
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)');
            }
          }} 
          style={styles.secondaryButton}
          testID="cancel-edit-button"
        >
          <Text style={styles.secondaryButtonText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderRegister = () => {
    if (isEditMode) {
      return renderRegisterEdit();
    }
    
    switch (registerStep) {
      case "email":
        return renderRegisterStepEmail();
      case "username":
        return renderRegisterStepUsername();
      case "personal":
        return renderRegisterStepPersonal();
      default:
        return renderRegisterStepEmail();
    }
  };

  const renderForgotPassword = () => (
    <ScrollView 
      style={styles.authContainer}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, isKeyboardVisible && styles.scrollContentWithKeyboard]}
      keyboardShouldPersistTaps="handled"
    >
      {resetStep === "email" && (
        <>
          <Text style={styles.forgotText}>
            Enter your email address and we&apos;ll send you a password reset link.
          </Text>

          <View style={styles.inputGroup}>
            <View style={styles.inputWrapper}>
              <Mail color="#94a3b8" size={20} />
              <TextInput
                style={styles.input}
                value={forgotEmail}
                onChangeText={(text) => {
                  setForgotEmail(text);
                  setErrors({ ...errors, email: "" });
                }}
                placeholder="Email Address"
                placeholderTextColor="#94a3b8"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
            {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
          </View>

          <TouchableOpacity 
            style={[styles.primaryButton, isResettingPassword && styles.primaryButtonDisabled]} 
            onPress={handleForgotPassword}
            disabled={isResettingPassword}
          >
            <Mail color="#fff" size={20} />
            <Text style={styles.primaryButtonText}>
              {isResettingPassword ? "Sending..." : "Send Reset Link"}
            </Text>
          </TouchableOpacity>
        </>
      )}

      {resetStep === "token" && (
        <>
          <View style={styles.successContainer}>
            <Mail color="#059669" size={48} />
            <Text style={styles.successTitle}>Check Your Email</Text>
            <Text style={styles.successText}>
              We&apos;ve sent a 6-digit reset code to {forgotEmail}. Please enter the code below.
            </Text>
            <Text style={styles.successNote}>
              The code will expire in 1 hour. If you don&apos;t see the email, check your spam folder.
            </Text>
          </View>

          <View style={styles.inputGroup}>
            <View style={styles.inputWrapper}>
              <Lock color="#94a3b8" size={20} />
              <TextInput
                style={styles.input}
                value={resetToken}
                onChangeText={(text) => {
                  const numbersOnly = text.replace(/[^0-9]/g, '').slice(0, 6);
                  setResetToken(numbersOnly);
                  setErrors({ ...errors, token: "" });
                }}
                placeholder="Enter 6-digit code"
                placeholderTextColor="#94a3b8"
                keyboardType="number-pad"
                maxLength={6}
              />
            </View>
            {errors.token && <Text style={styles.errorText}>{errors.token}</Text>}
          </View>

          <TouchableOpacity 
            style={[styles.primaryButton, isResettingPassword && styles.primaryButtonDisabled]} 
            onPress={handleForgotPassword}
            disabled={isResettingPassword}
          >
            <Lock color="#fff" size={20} />
            <Text style={styles.primaryButtonText}>
              {isResettingPassword ? "Verifying..." : "Verify Code"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.secondaryButton}
            onPress={() => {
              setResetStep("email");
              setResetToken("");
              setErrors({});
            }}
          >
            <Text style={styles.secondaryButtonText}>Resend Code</Text>
          </TouchableOpacity>
        </>
      )}

      {resetStep === "password" && (
        <>
          {errors.general && (
            <View style={styles.errorContainer}>
              <Text style={styles.generalErrorText}>{errors.general}</Text>
            </View>
          )}
          
          <Text style={styles.forgotText}>
            Enter your new password below.
          </Text>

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
                value={confirmNewPassword}
                onChangeText={(text) => {
                  setConfirmNewPassword(text);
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
            style={[styles.primaryButton, isResettingPassword && styles.primaryButtonDisabled]} 
            onPress={handleForgotPassword}
            disabled={isResettingPassword}
          >
            <Lock color="#fff" size={20} />
            <Text style={styles.primaryButtonText}>
              {isResettingPassword ? "Resetting..." : "Reset Password"}
            </Text>
          </TouchableOpacity>
        </>
      )}



      {resetStep !== "password" && (
        <TouchableOpacity onPress={() => {
          setForgotEmail("");
          setResetToken("");
          setNewPassword("");
          setConfirmNewPassword("");
          setResetStep("email");
          setErrors({});
          setAuthMode("login");
        }} style={styles.centerLink}>
          <Text style={styles.linkText}>Back to Login</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );

  // If user is logged in, show edit profile mode
  if (isEditMode) {
    return (
      <>
        <Stack.Screen
          options={{
            title: "Edit Profile",
            headerShown: true,
            headerStyle: { backgroundColor: "#f8fafc" },
            headerTitleStyle: { fontWeight: "bold" },
            headerBackVisible: true,
            headerBackTitle: "Back",
          }}
        />
        
        <KeyboardAvoidingView 
          style={[styles.container, { paddingTop: insets.top }]}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.header}>
            <Image 
              source={{ uri: APP_LOGO_URL }}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.headerTitle}>Update Your Profile</Text>
            <Text style={styles.headerSubtitle}>
              Edit your personal information
            </Text>
          </View>

          {renderRegister()}
        </KeyboardAvoidingView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: authMode === "login" 
            ? (loginType === "admin" ? "Admin Login" : "Member Login")
            : authMode === "register" 
            ? "Register" 
            : "Reset Password",
          headerShown: false,
        }}
      />
      
      <KeyboardAvoidingView 
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <View style={styles.contentWrapper}>
          <View style={styles.headerNew}>
            <Text style={styles.welcomeText}>Welcome</Text>
            <Text style={styles.appNameLarge}>{APP_NAME}</Text>
            <Text style={styles.tagline}>
              {authMode === "login" 
                ? (loginType === "admin" 
                    ? "Admin Portal"
                    : "Connecting our community through faith")
                : authMode === "register"
                ? "Join Our Community"
                : "Account Recovery"
              }
            </Text>
          </View>

          {authMode === "login" && renderLogin()}
          {authMode === "register" && renderRegister()}
          {authMode === "forgot" && renderForgotPassword()}
        </View>

        {!isKeyboardVisible && (
          <View style={styles.footer}>
            <Image 
              source={{ uri: APP_LOGO_URL }}
              style={styles.footerLogo}
              resizeMode="contain"
            />
            <Text style={styles.footerText}>Powered by KPB IT</Text>
          </View>
        )}
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f1f5f9",
  },
  contentWrapper: {
    flex: 1,
    backgroundColor: "#f1f5f9",
  },
  headerNew: {
    paddingHorizontal: 24,
    paddingTop: Platform.select({ ios: 60, android: 40, default: 40 }),
    paddingBottom: 32,
    alignItems: "center",
    backgroundColor: "#f1f5f9",
  },
  welcomeText: {
    fontSize: 16,
    fontWeight: "500" as const,
    color: "#64748b",
    textAlign: "center",
    marginBottom: 8,
    letterSpacing: 1,
    textTransform: "uppercase" as const,
  },
  appNameLarge: {
    fontSize: 32,
    fontWeight: "700" as const,
    color: "#1e293b",
    textAlign: "center",
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 15,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 22,
    maxWidth: 280,
  },
  header: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "transparent",
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1e293b",
    textAlign: "center",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 20,
  },
  footer: {
    paddingVertical: 20,
    paddingHorizontal: 24,
    paddingBottom: Platform.select({ ios: 34, android: 20, default: 20 }),
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  footerLogo: {
    width: 60,
    height: 60,
    marginBottom: 8,
    opacity: 0.9,
  },
  footerText: {
    fontSize: 12,
    color: "#94a3b8",
    fontWeight: "500" as const,
  },
  authContainer: {
    flex: 1,
    paddingHorizontal: 24,
    backgroundColor: "#f1f5f9",
  },
  scrollContent: {
    paddingBottom: 24,
    flexGrow: 1,
  },
  scrollContentWithKeyboard: {
    paddingBottom: 120,
  },
  loginTypeContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 24,
  },
  loginTypeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#f8fafc",
    borderWidth: 1.5,
    borderColor: "#e2e8f0",
  },
  loginTypeButtonActive: {
    backgroundColor: "#2563eb",
    borderColor: "#2563eb",
    shadowColor: "#2563eb",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  loginTypeText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748b",
  },
  loginTypeTextActive: {
    color: "#fff",
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderRadius: 14,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: "#e2e8f0",
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    paddingLeft: 12,
    fontSize: 16,
    color: "#374151",
  },
  plainInput: {
    backgroundColor: "#f8fafc",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#374151",
    borderWidth: 1.5,
    borderColor: "#e2e8f0",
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
    paddingVertical: 18,
    borderRadius: 14,
    marginTop: 8,
    marginBottom: 16,
    shadowColor: "#2563eb",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  linkContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  linkText: {
    color: "#2563eb",
    fontSize: 14,
    fontWeight: "500",
  },
  linkTextDisabled: {
    color: "#94a3b8",
    opacity: 0.6,
  },
  centerLink: {
    alignItems: "center",
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1e293b",
    marginTop: 20,
    marginBottom: 12,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  forgotText: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 20,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 0,
    marginLeft: 4,
  },
  pickerWithoutContainer: {
    height: 56,
    fontSize: 16,
    color: "#374151",
    backgroundColor: "transparent",
    marginTop: 0,
    marginBottom: 8,
    ...Platform.select({
      android: {
        marginTop: 0,
        marginBottom: 8,
      },
      ios: {
        marginTop: 0,
        marginBottom: 8,
      },
      web: {
        border: "1px solid #e2e8f0",
        borderRadius: 8,
        cursor: "pointer",
        paddingLeft: 12,
        paddingRight: 12,
        height: 56,
        backgroundColor: "#ffffff",
        marginTop: 0,
        marginBottom: 8,
      },
    }),
  },

  selectedAreaText: {
    fontSize: 12,
    color: "#059669",
    fontWeight: "500",
    marginTop: 6,
    marginLeft: 4,
    backgroundColor: "#ecfdf5",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: "flex-start",
  },
  buttonContainer: {
    marginTop: 24,
    paddingBottom: 40,
  },

  pickerCompact: {
    height: 56,
    fontSize: 16,
    color: "#374151",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    marginTop: 0,
    marginBottom: 8,
    ...Platform.select({
      android: {
        marginBottom: 8,
      },
      ios: {
        marginBottom: 8,
      },
      web: {
        cursor: "pointer",
        paddingLeft: 12,
        paddingRight: 12,
        marginBottom: 8,
      },
    }),
  },

  areaSelector: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: "#e2e8f0",
    gap: 12,
  },
  areaSelectorText: {
    flex: 1,
    fontSize: 16,
    color: "#374151",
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
    ...Platform.select({
      ios: {
        paddingTop: 60,
      },
      android: {
        paddingTop: 20,
      },
      web: {
        paddingTop: 20,
      },
    }),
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
  readOnlyField: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 12,
  },
  readOnlyText: {
    fontSize: 16,
    color: "#64748b",
    fontWeight: "500",
  },
  secondaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f8fafc",
    paddingVertical: 16,
    borderRadius: 14,
    marginTop: 8,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: "#e2e8f0",
  },
  secondaryButtonText: {
    color: "#64748b",
    fontSize: 16,
    fontWeight: "600",
  },
  primaryButtonDisabled: {
    backgroundColor: "#94a3b8",
    opacity: 0.7,
  },
  successContainer: {
    alignItems: "center",
    paddingVertical: 32,
    paddingHorizontal: 24,
    backgroundColor: "#ecfdf5",
    borderRadius: 12,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#a7f3d0",
  },
  successTitle: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: "#059669",
    marginTop: 16,
    marginBottom: 12,
    textAlign: "center",
  },
  successText: {
    fontSize: 14,
    color: "#047857",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 12,
  },
  successNote: {
    fontSize: 12,
    color: "#059669",
    textAlign: "center",
    lineHeight: 18,
    fontStyle: "italic" as const,
  },
  stepIndicator: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#2563eb",
    marginBottom: 8,
    textAlign: "center",
  },
  stepDescription: {
    fontSize: 14,
    color: "#64748b",
    marginBottom: 24,
    textAlign: "center",
  },
  verifiedEmailBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#ecfdf5",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    marginBottom: 24,
    alignSelf: "center",
  },
  verifiedEmailText: {
    fontSize: 14,
    color: "#059669",
    fontWeight: "500" as const,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  primaryButtonFlex: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#2563eb",
    paddingVertical: 16,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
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