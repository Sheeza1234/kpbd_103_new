# Supabase Integration for KPB App

## Overview

Your KPB (Katolikong Pinoy Sa Bahrain) app now has full Supabase integration with:

- ✅ **Authentication** - Email/password auth with JWT tokens
- ✅ **Real-time Updates** - Live data synchronization across all clients
- ✅ **Secure Storage** - Row Level Security (RLS) policies
- ✅ **Member Profiles** - User profile management
- ✅ **Events** - Event creation, RSVP, and attendance tracking
- ✅ **Announcements** - Announcements with read tracking
- ✅ **Cross-platform** - Works on iOS, Android, and Web

## Quick Start

### 1. Install Dependencies

Already installed:
```bash
@supabase/supabase-js
```

### 2. Set Up Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Wait for the project to be provisioned
3. Go to **Settings** → **API** and copy:
   - Project URL
   - anon public key

### 3. Configure Environment Variables

Create a `.env` file in your project root:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

### 4. Set Up Database Schema

1. In Supabase dashboard, go to **SQL Editor**
2. Copy the contents of `supabase-schema.sql`
3. Paste and run the SQL

This creates:
- Tables (members, events, event_attendees, announcements, announcement_reads)
- Indexes for performance
- Row Level Security policies
- Triggers for auto-updating timestamps

### 5. Enable Realtime

1. Go to **Database** → **Replication**
2. Enable replication for all tables:
   - members
   - events
   - event_attendees
   - announcements
   - announcement_reads

### 6. Test the Integration

Run the demo screen:
```bash
npm start
```

Navigate to `/auth-demo` to test authentication and profile creation.

## Architecture

### Provider Hierarchy

```
<AuthProvider>                          ← Authentication state
  <SupabaseMemberProvider>              ← Current user's member profile
    <SupabaseEventsProvider>            ← Events with real-time updates
      <SupabaseAnnouncementsProvider>   ← Announcements with read tracking
        <YourApp />
      </SupabaseAnnouncementsProvider>
    </SupabaseEventsProvider>
  </SupabaseMemberProvider>
</AuthProvider>
```

### Data Flow

```
Component
    ↓
Context Hook (useAuth, useSupabaseMember, etc.)
    ↓
Supabase Client
    ↓
PostgreSQL Database (with RLS)
    ↓
Real-time Subscription (automatic updates)
```

## Usage Examples

### Authentication

```typescript
import { useAuth } from '@/hooks/auth-context';

function LoginScreen() {
  const { signIn, signUp, signOut, user, isAuthenticated } = useAuth();

  const handleSignIn = async () => {
    const { error } = await signIn(email, password);
    if (error) {
      Alert.alert('Error', error.message);
    }
  };

  const handleSignUp = async () => {
    const { error } = await signUp(email, password, {
      firstName: 'John',
      lastName: 'Doe',
    });
    if (error) {
      Alert.alert('Error', error.message);
    }
  };

  return (
    <View>
      {isAuthenticated ? (
        <>
          <Text>Welcome {user?.email}</Text>
          <Button title="Sign Out" onPress={signOut} />
        </>
      ) : (
        <>
          <Button title="Sign In" onPress={handleSignIn} />
          <Button title="Sign Up" onPress={handleSignUp} />
        </>
      )}
    </View>
  );
}
```

### Member Profile

```typescript
import { useSupabaseMember } from '@/hooks/supabase-member-context';

function ProfileScreen() {
  const { member, createMember, updateMember, isLoading } = useSupabaseMember();

  const handleCreateProfile = async () => {
    const { error } = await createMember({
      username: 'johndoe',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      phone: '+973 1234 5678',
      buildingName: 'Building A',
      blockNumber: '123',
      areaCity: 'Manama',
      birthday: '1990-01-01',
      joinDate: new Date().toISOString(),
    });
    
    if (error) {
      Alert.alert('Error', error);
    }
  };

  const handleUpdateProfile = async () => {
    const { error } = await updateMember({
      phone: '+973 9876 5432',
    });
    
    if (error) {
      Alert.alert('Error', error);
    }
  };

  if (isLoading) return <Text>Loading...</Text>;

  return (
    <View>
      {member ? (
        <>
          <Text>{member.firstName} {member.lastName}</Text>
          <Text>{member.email}</Text>
          <Button title="Update Profile" onPress={handleUpdateProfile} />
        </>
      ) : (
        <Button title="Create Profile" onPress={handleCreateProfile} />
      )}
    </View>
  );
}
```

### Events

```typescript
import { useSupabaseEvents } from '@/hooks/supabase-events-context';

function EventsScreen() {
  const { events, addEvent, setRsvpResponse, isLoading } = useSupabaseEvents();

  const handleCreateEvent = async () => {
    const { error } = await addEvent({
      title: 'Sunday Mass',
      description: 'Weekly Sunday Mass',
      date: '2025-01-12',
      time: '10:00 AM',
      location: 'Sacred Heart Church',
      category: 'Mass',
    });
    
    if (error) {
      Alert.alert('Error', error);
    }
  };

  const handleRsvp = async (eventId: string) => {
    const { error } = await setRsvpResponse(eventId, 'yes');
    
    if (error) {
      Alert.alert('Error', error);
    }
  };

  if (isLoading) return <Text>Loading...</Text>;

  return (
    <FlatList
      data={events}
      renderItem={({ item }) => (
        <View>
          <Text>{item.title}</Text>
          <Text>{item.date} at {item.time}</Text>
          <Text>{item.attendees.length} attending</Text>
          <Button title="RSVP" onPress={() => handleRsvp(item.id)} />
        </View>
      )}
    />
  );
}
```

### Announcements

```typescript
import { useSupabaseAnnouncements } from '@/hooks/supabase-announcements-context';

function AnnouncementsScreen() {
  const { announcements, unreadCount, markAsRead, addAnnouncement } = useSupabaseAnnouncements();

  const handleMarkAsRead = async (id: string) => {
    await markAsRead(id);
  };

  const handleCreateAnnouncement = async () => {
    const { error } = await addAnnouncement({
      title: 'Important Notice',
      description: 'Please read this important announcement',
      date: new Date().toISOString(),
      type: 'urgent',
    });
    
    if (error) {
      Alert.alert('Error', error);
    }
  };

  return (
    <View>
      <Text>Unread: {unreadCount}</Text>
      <FlatList
        data={announcements}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => handleMarkAsRead(item.id)}>
            <View style={{ opacity: item.isRead ? 0.5 : 1 }}>
              <Text>{item.title}</Text>
              <Text>{item.description}</Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}
```

## Real-time Updates

All data automatically updates in real-time across all connected clients:

- When a user creates an event, all users see it immediately
- When someone RSVPs, attendance counts update live
- When an announcement is posted, all users receive it instantly
- Profile updates sync across devices

No polling or manual refresh needed!

## Security

### Row Level Security (RLS)

All tables have RLS enabled with policies:

**Members:**
- Anyone can view all members
- Users can only edit their own profile
- Admins can edit any profile

**Events:**
- Anyone can view events
- Authenticated users can create events
- Event creators and admins can edit/delete events

**Announcements:**
- Anyone can view announcements
- Authenticated users can create announcements
- Announcement creators and admins can edit/delete

### Authentication

- JWT tokens stored securely in AsyncStorage/localStorage
- Tokens auto-refresh
- Session persists across app restarts
- Secure password hashing by Supabase

## Migration from Local Storage

Your app currently uses local storage (AsyncStorage/localStorage). The Supabase providers are added alongside existing providers, so you can:

1. **Gradual Migration**: Keep both systems running
2. **Test Thoroughly**: Verify Supabase works before removing local storage
3. **Data Export**: Export existing data and import to Supabase
4. **Switch Over**: Remove local storage providers when ready

## Troubleshooting

### "Invalid API key" error
- Check `.env` file has correct credentials
- Restart dev server after changing `.env`
- Verify credentials in Supabase dashboard

### Real-time not working
- Enable replication in Supabase dashboard
- Check network connectivity
- Verify subscription setup in useEffect

### RLS policy errors
- Check user is authenticated
- Verify policy conditions in SQL
- Test policies in Supabase dashboard

### Data not syncing
- Check browser console for errors
- Verify Supabase project is active
- Test API connection in dashboard

## Performance Optimization

### Indexes
All tables have indexes on frequently queried columns:
- `members.user_id`
- `events.date`, `events.created_by`
- `event_attendees.event_id`, `event_attendees.user_id`
- `announcements.created_at`, `announcements.created_by`

### Caching
- React Query handles caching automatically
- Real-time subscriptions update cache
- No need for manual cache invalidation

### Connection Pooling
Supabase handles connection pooling automatically for optimal performance.

## Best Practices

1. **Always validate data** - Both client and server side
2. **Handle errors gracefully** - Show user-friendly messages
3. **Use TypeScript types** - Leverage the Database type definitions
4. **Test RLS policies** - Ensure users can only access their data
5. **Monitor usage** - Check Supabase dashboard regularly
6. **Backup data** - Enable automatic backups in project settings

## Next Steps

### Storage for Photos
Set up Supabase Storage for profile photos:

```typescript
import { supabase } from '@/constants/supabase';

const uploadPhoto = async (uri: string, userId: string) => {
  const { data, error } = await supabase.storage
    .from('avatars')
    .upload(`${userId}/avatar.jpg`, {
      uri,
      type: 'image/jpeg',
      name: 'avatar.jpg',
    });
    
  if (error) throw error;
  return data;
};
```

### Edge Functions
Create serverless functions for complex operations:

```sql
-- Example: Send email notification when event is created
CREATE OR REPLACE FUNCTION notify_new_event()
RETURNS TRIGGER AS $$
BEGIN
  -- Send notification logic here
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_event_created
  AFTER INSERT ON events
  FOR EACH ROW
  EXECUTE FUNCTION notify_new_event();
```

### Analytics
Track user behavior with Supabase Analytics:
- Page views
- Event RSVPs
- Announcement reads
- User engagement

## Support

- **Supabase Docs**: https://supabase.com/docs
- **Discord**: https://discord.supabase.com
- **GitHub**: https://github.com/supabase/supabase

## Files Created

- `constants/supabase.ts` - Supabase client configuration
- `hooks/auth-context.tsx` - Authentication provider
- `hooks/supabase-member-context.tsx` - Member profile provider
- `hooks/supabase-events-context.tsx` - Events provider
- `hooks/supabase-announcements-context.tsx` - Announcements provider
- `supabase-schema.sql` - Database schema
- `SUPABASE_SETUP.md` - Detailed setup guide
- `.env.example` - Environment variables template
- `app/auth-demo.tsx` - Demo screen for testing

## Summary

You now have a production-ready Supabase integration with:
- ✅ Secure authentication
- ✅ Real-time data synchronization
- ✅ Row-level security
- ✅ Optimized queries with indexes
- ✅ TypeScript type safety
- ✅ Cross-platform support
- ✅ Comprehensive error handling

Follow the setup guide in `SUPABASE_SETUP.md` to get started!
