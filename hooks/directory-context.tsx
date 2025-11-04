import createContextHook from "@nkzw/create-context-hook";
import { useMemo } from "react";
import { useSupabaseUsers, SupabaseUser } from "./supabase-users-context";

export interface DirectoryMember {
  id: string;
  name: string;
  ministry?: string;
  role: string;
  phone?: string;
  email?: string;
  verified?: boolean;
  isExecom?: boolean;
}

// Function to convert SupabaseUser to DirectoryMember
const convertSupabaseUserToDirectoryMember = (user: SupabaseUser): DirectoryMember => {
  return {
    id: user.memberId,
    name: `${user.firstName} ${user.lastName}`,
    ministry: getMinistryFromRole(user.role || 'Parishioner'),
    role: user.role || 'Parishioner',
    phone: user.phone,
    email: user.email,
    verified: user.verified || false,
    isExecom: user.isExecom || false,
  };
};

// Function to determine ministry based on role
const getMinistryFromRole = (role: string): string => {
  const roleToMinistry: { [key: string]: string } = {
    "Parish Priest": "Parish Leadership",
    "Assistant Parish Priest": "Parish Leadership",
    "Associate Priest": "Parish Leadership",
    "Permanent Deacon": "Parish Leadership",
    "KPB Coordinator": "Parish Leadership",
    "Parish Council Chairperson": "Parish Council",
    "Finance Committee Chair": "Parish Council",
    "Parish Secretary": "Administration",
    "Director of Religious Education": "Religious Education",
    "Liturgy Coordinator": "Liturgical Ministry",
    "Music Ministry Director": "Liturgical Ministry",
    "Youth Ministry Director": "Youth Ministry",
    "Social Justice Coordinator": "Social Justice",
    "Grand Knight": "Knights of Columbus",
    "Legion President": "Legion of Mary",
    "CWL President": "Catholic Women's League",
    "Lector Coordinator": "Liturgical Ministry",
    "Extraordinary Minister Coordinator": "Liturgical Ministry",
    "Altar Server Coordinator": "Liturgical Ministry",
    "Children's Catechesis Coordinator": "Religious Education",
    "RCIA Coordinator": "Religious Education",
    "Adult Faith Formation Coordinator": "Religious Education",
    "Young Adult Ministry Coordinator": "Youth Ministry",
    "Outreach Ministry Coordinator": "Social Justice",
    "St. Vincent de Paul President": "Social Justice",
    "Prayer Group Coordinator": "Prayer Ministry",
    "Rosary Society President": "Prayer Ministry",
    "Adoration Coordinator": "Prayer Ministry",
    "Marriage Preparation Coordinators": "Family Ministry",
    "Family Life Coordinator": "Family Ministry",
    "Hospitality Coordinator": "Hospitality",
    "Events Coordinator": "Events & Communications",
    "Publicity & Information": "Events & Communications",
    "Administrator": "Parish Leadership",
    "Deacon": "Parish Leadership",
    "Eucharistic": "Liturgical Ministry",
    "Eucharistic Minister": "Liturgical Ministry",
    "Choir Member": "Liturgical Ministry",
    "Youth Leader": "Youth Ministry",
    "Usher": "Liturgical Ministry",
    "Altar Server": "Liturgical Ministry",
    "Lector": "Liturgical Ministry",
    "Parish Council": "Parish Council",
    "Organist": "Liturgical Ministry",
    "Sunday School Teacher": "Religious Education",
  };
  
  return roleToMinistry[role] || "Parish Community";
};



export const [DirectoryProvider, useDirectory] = createContextHook(() => {
  const supabaseUsersContext = useSupabaseUsers();
  
  // Convert Supabase users to directory members
  const members = useMemo(() => {
    if (!supabaseUsersContext || !supabaseUsersContext.users) {
      return [];
    }
    const users = supabaseUsersContext.users;
    if (!users || users.length === 0) {
      return [];
    }
    const directoryMembers = users.map(convertSupabaseUserToDirectoryMember);
    console.log('Directory synchronized with Supabase:', directoryMembers.length, 'members');
    return directoryMembers;
  }, [supabaseUsersContext?.users]);
  
  const usersLoading = supabaseUsersContext?.isLoading || false;



  return useMemo(() => ({
    members,
    isLoading: usersLoading,
  }), [members, usersLoading]);
});