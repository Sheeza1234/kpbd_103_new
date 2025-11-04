import createContextHook from "@nkzw/create-context-hook";
import { useState, useMemo, useCallback } from "react";

export interface Event {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  category?: 'Mass' | 'Event' | 'Special' | 'Prayer' | 'Youth' | 'Ministry';
  attendees: string[];
  rsvpResponses: { [userId: string]: 'yes' | 'no' | null };
  isRecurring?: boolean;
  recurrencePattern?: 'weekly' | 'daily';
}

const mockEvents: Event[] = [];

export const [EventsProvider, useEvents] = createContextHook(() => {
  const [events, setEvents] = useState<Event[]>(mockEvents);
  const [currentUserId] = useState<string>('user-123');

  const setRsvpResponse = useCallback((eventId: string, response: 'yes' | 'no' | null) => {
    setEvents(prevEvents =>
      prevEvents.map(event =>
        event.id === eventId
          ? {
              ...event,
              rsvpResponses: {
                ...event.rsvpResponses,
                [currentUserId]: response,
              },
              attendees: response === 'yes' 
                ? (event.attendees.includes(currentUserId) ? event.attendees : [...event.attendees, currentUserId])
                : event.attendees.filter(id => id !== currentUserId),
            }
          : event
      )
    );
  }, [currentUserId]);

  const toggleAttendance = useCallback((eventId: string) => {
    setEvents(prevEvents =>
      prevEvents.map(event =>
        event.id === eventId
          ? {
              ...event,
              attendees: event.attendees.includes(currentUserId)
                ? event.attendees.filter(id => id !== currentUserId)
                : [...event.attendees, currentUserId],
            }
          : event
      )
    );
  }, [currentUserId]);

  const addEvent = useCallback((event: Omit<Event, 'id'> & { id?: string }) => {
    const newEvent: Event = {
      ...event,
      id: event.id || Date.now().toString(),
      attendees: event.attendees || [],
    };
    setEvents(prev => [...prev, newEvent]);
  }, []);

  const updateEvent = useCallback((id: string, updates: Partial<Event>) => {
    setEvents(prev => prev.map(event => 
      event.id === id ? { ...event, ...updates } : event
    ));
  }, []);

  const deleteEvent = useCallback((id: string) => {
    setEvents(prev => prev.filter(event => event.id !== id));
  }, []);

  const getEventsForDate = useCallback((date: string) => {
    return events.filter(event => event.date === date);
  }, [events]);

  const getEventsByCategory = useCallback((category: Event['category']) => {
    return events.filter(event => event.category === category);
  }, [events]);

  return useMemo(() => ({
    events,
    toggleAttendance,
    setRsvpResponse,
    addEvent,
    updateEvent,
    deleteEvent,
    getEventsForDate,
    getEventsByCategory,
    currentUserId,
  }), [events, toggleAttendance, setRsvpResponse, addEvent, updateEvent, deleteEvent, getEventsForDate, getEventsByCategory, currentUserId]);
});