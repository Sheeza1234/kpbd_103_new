import createContextHook from '@nkzw/create-context-hook';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase, Database } from '@/constants/supabase';
import { useAuth } from './auth-context';

type EventRow = Database['public']['Tables']['events']['Row'];
type EventInsert = Database['public']['Tables']['events']['Insert'];
type EventUpdate = Database['public']['Tables']['events']['Update'];
type AttendeeRow = Database['public']['Tables']['event_attendees']['Row'];

export interface SupabaseEvent extends Omit<EventRow, 'is_recurring' | 'recurrence_pattern' | 'created_by' | 'created_at' | 'updated_at'> {
  isRecurring?: boolean;
  recurrencePattern?: 'weekly' | 'daily';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  attendees: string[];
  rsvpResponses: { [userId: string]: 'yes' | 'no' | null };
}

const convertToSupabaseEvent = (row: EventRow, attendees: AttendeeRow[]): SupabaseEvent => ({
  id: row.id,
  title: row.title,
  description: row.description,
  date: row.date,
  time: row.time,
  location: row.location,
  category: row.category,
  isRecurring: row.is_recurring,
  recurrencePattern: row.recurrence_pattern,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  attendees: attendees.filter(a => a.rsvp_response === 'yes').map(a => a.user_id),
  rsvpResponses: attendees.reduce((acc, a) => {
    acc[a.user_id] = a.rsvp_response;
    return acc;
  }, {} as { [userId: string]: 'yes' | 'no' | null }),
});

export const [SupabaseEventsProvider, useSupabaseEvents] = createContextHook(() => {
  const { user } = useAuth();
  const [events, setEvents] = useState<SupabaseEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const { data: eventsData, error: eventsError } = await supabase
        .from('events')
        .select('*')
        .order('date', { ascending: true });

      if (eventsError) {
        console.error('Error loading events:', eventsError);
        setError(eventsError.message);
        return;
      }

      const { data: attendeesData, error: attendeesError } = await supabase
        .from('event_attendees')
        .select('*');

      if (attendeesError) {
        console.error('Error loading attendees:', attendeesError);
      }

      const eventsWithAttendees = eventsData.map(event => {
        const eventAttendees = attendeesData?.filter(a => a.event_id === event.id) || [];
        return convertToSupabaseEvent(event, eventAttendees);
      });

      console.log('Events loaded:', eventsWithAttendees.length);
      setEvents(eventsWithAttendees);
    } catch (err) {
      console.error('Error loading events:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    console.log('Setting up realtime subscription for events');

    const eventsChannel = supabase
      .channel('events-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'events',
        },
        () => {
          console.log('Events table changed, reloading...');
          loadEvents();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'event_attendees',
        },
        () => {
          console.log('Event attendees changed, reloading...');
          loadEvents();
        }
      )
      .subscribe();

    return () => {
      console.log('Cleaning up events realtime subscription');
      eventsChannel.unsubscribe();
    };
  }, [loadEvents]);

  const addEvent = useCallback(async (eventData: Omit<SupabaseEvent, 'id' | 'createdBy' | 'createdAt' | 'updatedAt' | 'attendees' | 'rsvpResponses'>) => {
    if (!user) {
      const error = 'User must be authenticated to create events';
      setError(error);
      throw new Error(error);
    }

    try {
      setError(null);
      const insertData: EventInsert = {
        title: eventData.title,
        description: eventData.description,
        date: eventData.date,
        time: eventData.time,
        location: eventData.location,
        category: eventData.category,
        is_recurring: eventData.isRecurring,
        recurrence_pattern: eventData.recurrencePattern,
        created_by: user.id,
      };

      const { data, error } = await supabase
        .from('events')
        .insert(insertData)
        .select()
        .single();

      if (error) {
        console.error('Error creating event:', error);
        setError(error.message);
        throw error;
      }

      console.log('Event created:', data.title);
      await loadEvents();
      return { data, error: null };
    } catch (err) {
      console.error('Error creating event:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { data: null, error: errorMessage };
    }
  }, [user, loadEvents]);

  const updateEvent = useCallback(async (id: string, updates: Partial<SupabaseEvent>) => {
    try {
      setError(null);
      const updateData: EventUpdate = {};
      
      if (updates.title !== undefined) updateData.title = updates.title;
      if (updates.description !== undefined) updateData.description = updates.description;
      if (updates.date !== undefined) updateData.date = updates.date;
      if (updates.time !== undefined) updateData.time = updates.time;
      if (updates.location !== undefined) updateData.location = updates.location;
      if (updates.category !== undefined) updateData.category = updates.category;
      if (updates.isRecurring !== undefined) updateData.is_recurring = updates.isRecurring;
      if (updates.recurrencePattern !== undefined) updateData.recurrence_pattern = updates.recurrencePattern;

      const { data, error } = await supabase
        .from('events')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        console.error('Error updating event:', error);
        setError(error.message);
        throw error;
      }

      console.log('Event updated:', data.title);
      await loadEvents();
      return { data, error: null };
    } catch (err) {
      console.error('Error updating event:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { data: null, error: errorMessage };
    }
  }, [loadEvents]);

  const deleteEvent = useCallback(async (id: string) => {
    try {
      setError(null);

      const { error } = await supabase
        .from('events')
        .delete()
        .eq('id', id);

      if (error) {
        console.error('Error deleting event:', error);
        setError(error.message);
        throw error;
      }

      console.log('Event deleted');
      await loadEvents();
      return { error: null };
    } catch (err) {
      console.error('Error deleting event:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { error: errorMessage };
    }
  }, [loadEvents]);

  const setRsvpResponse = useCallback(async (eventId: string, response: 'yes' | 'no' | null) => {
    if (!user) {
      const error = 'User must be authenticated to RSVP';
      setError(error);
      throw new Error(error);
    }

    try {
      setError(null);

      const { data: existing } = await supabase
        .from('event_attendees')
        .select('*')
        .eq('event_id', eventId)
        .eq('user_id', user.id)
        .single();

      if (existing) {
        const { error } = await supabase
          .from('event_attendees')
          .update({ rsvp_response: response })
          .eq('id', existing.id);

        if (error) {
          console.error('Error updating RSVP:', error);
          setError(error.message);
          throw error;
        }
      } else {
        const { error } = await supabase
          .from('event_attendees')
          .insert({
            event_id: eventId,
            user_id: user.id,
            rsvp_response: response,
          });

        if (error) {
          console.error('Error creating RSVP:', error);
          setError(error.message);
          throw error;
        }
      }

      console.log('RSVP updated:', response);
      await loadEvents();
      return { error: null };
    } catch (err) {
      console.error('Error setting RSVP:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return { error: errorMessage };
    }
  }, [user, loadEvents]);

  const toggleAttendance = useCallback(async (eventId: string) => {
    if (!user) return;

    const event = events.find(e => e.id === eventId);
    if (!event) return;

    const currentResponse = event.rsvpResponses[user.id];
    const newResponse = currentResponse === 'yes' ? null : 'yes';
    
    await setRsvpResponse(eventId, newResponse);
  }, [user, events, setRsvpResponse]);

  const getEventsForDate = useCallback((date: string) => {
    return events.filter(event => event.date === date);
  }, [events]);

  const getEventsByCategory = useCallback((category: SupabaseEvent['category']) => {
    return events.filter(event => event.category === category);
  }, [events]);

  return useMemo(() => ({
    events,
    isLoading,
    error,
    loadEvents,
    addEvent,
    updateEvent,
    deleteEvent,
    setRsvpResponse,
    toggleAttendance,
    getEventsForDate,
    getEventsByCategory,
    currentUserId: user?.id || null,
  }), [events, isLoading, error, loadEvents, addEvent, updateEvent, deleteEvent, setRsvpResponse, toggleAttendance, getEventsForDate, getEventsByCategory, user?.id]);
});
