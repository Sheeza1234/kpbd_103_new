import { Tabs, router } from "expo-router";
import { Calendar, Users, Settings, CreditCard, Bell } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { useMember } from "@/hooks/member-context";
import { useUsers } from "@/hooks/users-context";

export default function TabLayout() {
  const { member, isLoading: memberLoading } = useMember();
  const { isLoading: usersLoading } = useUsers();
  const [hasCheckedSetup, setHasCheckedSetup] = useState(false);

  const isLoading = memberLoading || usersLoading;

  useEffect(() => {
    console.log("TabLayout - member:", member);
    console.log("TabLayout - memberLoading:", memberLoading);
    console.log("TabLayout - usersLoading:", usersLoading);
  }, [member, memberLoading, usersLoading]);

  // Handle navigation only once loading is complete and we haven't checked yet
  useEffect(() => {
    if (!isLoading && !hasCheckedSetup) {
      setHasCheckedSetup(true);
      if (!member) {
        console.log("No member found, redirecting to setup");
        setTimeout(() => {
          router.replace("/setup");
        }, 100);
      }
    }
  }, [member, isLoading, hasCheckedSetup]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!member) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color="#2563eb" />
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#2563eb",
        tabBarInactiveTintColor: "#64748b",
        headerShown: false,
        tabBarStyle: member ? {
          backgroundColor: "#ffffff",
          borderTopWidth: 1,
          borderTopColor: "#e2e8f0",
        } : {
          display: "none",
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "600",
          marginTop: 4,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "ID Card",
          tabBarIcon: ({ color, size }) => <CreditCard color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="events"
        options={{
          title: "Schedule",
          tabBarIcon: ({ color, size }) => <Calendar color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="directory"
        options={{
          title: "Directory",
          tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="notice"
        options={{
          title: "Notice",
          headerShown: false,
          tabBarIcon: ({ color, size }) => <Bell color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => <Settings color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8fafc",
  },
});