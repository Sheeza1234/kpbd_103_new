import createContextHook from "@nkzw/create-context-hook";
import { useState, useCallback, useMemo } from "react";
import { supabase } from "@/constants/supabase";
import { useAuth } from "./auth-context";

export interface PushToken {
  id: string;
  user_id: string;
  token: string;
  device_type: 'ios' | 'android' | 'web';
  device_name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  last_used_at: string;
}

export interface NotificationLog {
  id: string;
  title: string;
  body: string;
  data?: any;
  sent_by: string;
  target_audience: 'all' | 'verified' | 'execom' | 'specific';
  target_user_ids?: string[];
  recipient_count: number;
  success_count: number;
  failure_count: number;
  status: 'pending' | 'sending' | 'completed' | 'failed';
  error_message?: string;
  created_at: string;
  completed_at?: string;
}

export interface NotificationReceipt {
  id: string;
  notification_log_id: string;
  user_id: string;
  push_token_id?: string;
  status: 'sent' | 'delivered' | 'failed' | 'error';
  error_message?: string;
  sent_at: string;
  delivered_at?: string;
}

export interface SendNotificationParams {
  title: string;
  body: string;
  data?: any;
  targetAudience: 'all' | 'verified' | 'execom' | 'specific';
  targetUserIds?: string[];
}

export const [SupabasePushNotificationsProvider, useSupabasePushNotifications] = createContextHook(() => {
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [notificationLogs, setNotificationLogs] = useState<NotificationLog[]>([]);
  const [pushTokens, setPushTokens] = useState<PushToken[]>([]);
  const { user } = useAuth();

  const fetchPushTokens = useCallback(async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('push_tokens')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching push tokens:', error);
        return [];
      }

      setPushTokens(data || []);
      return data || [];
    } catch (error) {
      console.error('Error fetching push tokens:', error);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchNotificationLogs = useCallback(async (limit: number = 20) => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('notification_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('Error fetching notification logs:', error);
        return [];
      }

      setNotificationLogs(data || []);
      return data || [];
    } catch (error) {
      console.error('Error fetching notification logs:', error);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  const getTargetUserIds = useCallback(async (targetAudience: 'all' | 'verified' | 'execom' | 'specific', specificUserIds?: string[]) => {
    try {
      if (targetAudience === 'specific' && specificUserIds) {
        return specificUserIds;
      }

      let query = supabase.from('members').select('user_id');

      if (targetAudience === 'verified') {
        query = query.eq('verified', true);
      } else if (targetAudience === 'execom') {
        query = query.eq('is_execom', true);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching target users:', error);
        return [];
      }

      return (data || []).map(member => member.user_id);
    } catch (error) {
      console.error('Error getting target user IDs:', error);
      return [];
    }
  }, []);

  const getActivePushTokensForUsers = useCallback(async (userIds: string[]) => {
    try {
      const { data, error } = await supabase
        .from('push_tokens')
        .select('*')
        .in('user_id', userIds)
        .eq('is_active', true);

      if (error) {
        console.error('Error fetching push tokens for users:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('Error getting push tokens for users:', error);
      return [];
    }
  }, []);

  const sendPushNotification = useCallback(async (params: SendNotificationParams) => {
    if (!user?.id) {
      throw new Error('User not authenticated');
    }

    setIsSending(true);
    
    try {
      console.log('🚀 Starting push notification send process...');
      
      const targetUserIds = await getTargetUserIds(params.targetAudience, params.targetUserIds);
      console.log(`📋 Target users: ${targetUserIds.length}`);

      if (targetUserIds.length === 0) {
        throw new Error('No target users found');
      }

      const pushTokensData = await getActivePushTokensForUsers(targetUserIds);
      console.log(`📱 Active push tokens: ${pushTokensData.length}`);

      const { data: notificationLog, error: logError } = await supabase
        .from('notification_logs')
        .insert({
          title: params.title,
          body: params.body,
          data: params.data || {},
          sent_by: user.id,
          target_audience: params.targetAudience,
          target_user_ids: params.targetUserIds || null,
          recipient_count: targetUserIds.length,
          success_count: 0,
          failure_count: 0,
          status: 'sending',
        })
        .select()
        .single();

      if (logError || !notificationLog) {
        console.error('Error creating notification log:', logError);
        throw new Error('Failed to create notification log');
      }

      console.log('✅ Notification log created:', notificationLog.id);

      const validPushTokens = pushTokensData.filter(tokenData => {
        const token = tokenData.token;
        if (!token || !token.startsWith('ExponentPushToken[') || !token.endsWith(']')) {
          return false;
        }
        return true;
      });

      console.log(`📱 Valid push tokens (filtered): ${validPushTokens.length} out of ${pushTokensData.length}`);
      
      const tokensFromWrongProject = [
        'ExponentPushToken[nH5LvNGiuQ2PicjqMJ5Drh]',
        'ExponentPushToken[Hb3aspG7FiC1fvqEmX3KEF]',
        'ExponentPushToken[2_BibvLZd9-c3BWkPK4HNE]',
        'ExponentPushToken[h1Se37NeiC0U4KRuwJwrZ8]',
        'ExponentPushToken[LfWgGBJ9ZQwCembSMkHQA3]',
      ];
      
      const validPushTokensFinal = validPushTokens.filter(tokenData => 
        !tokensFromWrongProject.includes(tokenData.token)
      );
      
      if (validPushTokensFinal.length !== validPushTokens.length) {
        const removedCount = validPushTokens.length - validPushTokensFinal.length;
        console.log(`🗑️ Filtered out ${removedCount} tokens from different project (@rork-app/rork-new)`);
        
        const tokensToDeactivate = validPushTokens
          .filter(t => tokensFromWrongProject.includes(t.token))
          .map(t => t.id);
        
        if (tokensToDeactivate.length > 0) {
          await supabase
            .from('push_tokens')
            .update({ is_active: false })
            .in('id', tokensToDeactivate);
          console.log(`✅ Deactivated ${tokensToDeactivate.length} invalid tokens`);
        }
      }
      
      console.log(`✅ Final valid tokens for current project: ${validPushTokensFinal.length}`);
      
      if (validPushTokensFinal.length === 0) {
        throw new Error('No valid push tokens found for current project');
      }

      const expoPushMessages = validPushTokensFinal.map(tokenData => ({
        to: tokenData.token,
        sound: 'default',
        title: params.title,
        body: params.body,
        data: {
          ...params.data,
          notificationLogId: notificationLog.id,
        },
      }));

      console.log(`📤 Sending ${expoPushMessages.length} push notifications...`);

      let successCount = 0;
      let failureCount = 0;
      const receipts: Omit<NotificationReceipt, 'id' | 'sent_at' | 'delivered_at'>[] = [];

      const chunkSize = 100;
      for (let i = 0; i < expoPushMessages.length; i += chunkSize) {
        const chunk = expoPushMessages.slice(i, i + chunkSize);
        
        try {
          const response = await fetch('https://exp.host/--/api/v2/push/send', {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(chunk),
          });

          if (!response.ok) {
            const errorText = await response.text();
            console.error(`Expo Push API error (${response.status}):`, errorText);
            throw new Error(`Push API returned ${response.status}: ${errorText}`);
          }

          const result = await response.json();
          console.log(`📊 Chunk ${Math.floor(i / chunkSize) + 1} result:`, result);

          if (result.data) {
            result.data.forEach((item: any, index: number) => {
              const tokenData = validPushTokensFinal[i + index];
              
              if (item.status === 'ok') {
                successCount++;
                receipts.push({
                  notification_log_id: notificationLog.id,
                  user_id: tokenData.user_id,
                  push_token_id: tokenData.id,
                  status: 'sent',
                });
              } else {
                failureCount++;
                receipts.push({
                  notification_log_id: notificationLog.id,
                  user_id: tokenData.user_id,
                  push_token_id: tokenData.id,
                  status: 'failed',
                  error_message: item.message || 'Unknown error',
                });

                if (item.details?.error === 'DeviceNotRegistered' || item.message?.includes('not registered')) {
                  console.log(`🗑️ Deactivating invalid token: ${tokenData.token}`);
                  supabase
                    .from('push_tokens')
                    .update({ is_active: false })
                    .eq('id', tokenData.id)
                    .then(({ error }) => {
                      if (error) console.error('Error deactivating token:', error);
                    });
                }
              }
            });
          }
        } catch (chunkError) {
          console.error(`Error sending chunk ${Math.floor(i / chunkSize) + 1}:`, chunkError);
          failureCount += chunk.length;
          
          chunk.forEach((_, index) => {
            const tokenData = validPushTokensFinal[i + index];
            receipts.push({
              notification_log_id: notificationLog.id,
              user_id: tokenData.user_id,
              push_token_id: tokenData.id,
              status: 'error',
              error_message: chunkError instanceof Error ? chunkError.message : 'Network error',
            });
          });
        }
      }

      console.log(`✅ Success: ${successCount}, ❌ Failed: ${failureCount}`);

      if (receipts.length > 0) {
        const uniqueReceipts = receipts.filter((receipt, index, self) => 
          index === self.findIndex((r) => 
            r.notification_log_id === receipt.notification_log_id && 
            r.user_id === receipt.user_id
          )
        );

        console.log(`💾 Saving ${uniqueReceipts.length} unique receipts (${receipts.length} total)...`);

        const { error: receiptsError } = await supabase
          .from('notification_receipts')
          .upsert(uniqueReceipts, {
            onConflict: 'notification_log_id,user_id',
            ignoreDuplicates: false,
          });

        if (receiptsError) {
          console.error('Error saving notification receipts:', JSON.stringify(receiptsError, null, 2));
          console.error('Receipts error details:', {
            message: receiptsError.message,
            details: receiptsError.details,
            hint: receiptsError.hint,
            code: receiptsError.code,
          });
        } else {
          console.log('✅ Notification receipts saved');
        }
      }

      const { error: updateError } = await supabase
        .from('notification_logs')
        .update({
          success_count: successCount,
          failure_count: failureCount,
          status: 'completed',
          completed_at: new Date().toISOString(),
        })
        .eq('id', notificationLog.id);

      if (updateError) {
        console.error('Error updating notification log:', updateError);
      } else {
        console.log('✅ Notification log updated');
      }

      await fetchNotificationLogs();

      return {
        success: true,
        notificationLogId: notificationLog.id,
        successCount,
        failureCount,
        totalSent: expoPushMessages.length,
      };
    } catch (error) {
      console.error('❌ Error sending push notification:', error);
      throw error;
    } finally {
      setIsSending(false);
    }
  }, [user, getTargetUserIds, getActivePushTokensForUsers, fetchNotificationLogs]);

  const getNotificationStats = useCallback(async () => {
    try {
      const { data: membersData, error: membersError } = await supabase
        .from('members')
        .select('verified, is_execom');

      if (membersError) {
        console.error('Error fetching members for stats:', membersError);
        return {
          totalMembers: 0,
          verifiedMembers: 0,
          execomMembers: 0,
          activePushTokens: 0,
        };
      }

      const totalMembers = membersData?.length || 0;
      const verifiedMembers = membersData?.filter(m => m.verified).length || 0;
      const execomMembers = membersData?.filter(m => m.is_execom).length || 0;

      const { data: tokensData, error: tokensError } = await supabase
        .from('push_tokens')
        .select('id')
        .eq('is_active', true);

      if (tokensError) {
        console.error('Error fetching push tokens for stats:', tokensError);
      }

      const activePushTokens = tokensData?.length || 0;

      return {
        totalMembers,
        verifiedMembers,
        execomMembers,
        activePushTokens,
      };
    } catch (error) {
      console.error('Error getting notification stats:', error);
      return {
        totalMembers: 0,
        verifiedMembers: 0,
        execomMembers: 0,
        activePushTokens: 0,
      };
    }
  }, []);

  return useMemo(() => ({
    isLoading,
    isSending,
    notificationLogs,
    pushTokens,
    fetchPushTokens,
    fetchNotificationLogs,
    sendPushNotification,
    getNotificationStats,
  }), [
    isLoading,
    isSending,
    notificationLogs,
    pushTokens,
    fetchPushTokens,
    fetchNotificationLogs,
    sendPushNotification,
    getNotificationStats,
  ]);
});
