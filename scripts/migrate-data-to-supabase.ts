import { supabase } from '../constants/supabase';

const mockEvents = [
  {
    title: "Feast Mass of Black Nazarene",
    description: "Solemn celebration of the Feast of the Black Nazarene with special prayers, procession, and veneration. Join us in honoring the miraculous image of Jesus carrying the cross.",
    date: "2025-01-16",
    time: "6:00 PM",
    location: "Main Church",
    category: "Special" as const,
  },
  {
    title: "Christmas Party",
    description: "Join us for a joyful Christmas celebration with fellowship, food, games, and gift exchange. Bring your family and friends for an evening of Christmas cheer and community bonding.",
    date: "2025-12-20",
    time: "6:00 PM",
    location: "Parish Hall",
    category: "Event" as const,
  },
  {
    title: "Christmas Eve Mass",
    description: "Celebrate the birth of our Lord Jesus Christ with a special Christmas Eve Mass. Experience the joy and wonder of Christmas through beautiful carols, readings, and the Eucharist.",
    date: "2025-12-24",
    time: "11:00 PM",
    location: "Main Church",
    category: "Mass" as const,
  },
  {
    title: "New Year Mass",
    description: "Welcome the New Year with gratitude and hope. Join us for a special Mass to thank God for the past year's blessings and seek His guidance for the year ahead.",
    date: "2026-01-01",
    time: "10:00 AM",
    location: "Main Church",
    category: "Mass" as const,
  },
];

const mockAnnouncements = [
  {
    title: 'Pope Leo Visiting Bahrain',
    description: 'His Holiness Pope Leo will be making a historic apostolic visit to the Kingdom of Bahrain in November 2026. This marks a significant moment for the Catholic community in Bahrain. More details about the papal mass and public events will be announced soon.',
    date: 'November 2026',
    location: 'Bahrain National Stadium',
    type: 'event' as const,
  },
  {
    title: 'Christmas Party Registration Open',
    description: 'Annual Christmas party registration is now open! Join us for an evening of celebration, fellowship, and joy. Limited seats available.',
    date: 'December 20, 2024',
    time: '6:00 PM',
    location: 'Community Hall',
    type: 'event' as const,
  },
  {
    title: 'Christmas Eve Mass Schedule',
    description: 'Special Christmas Eve Mass will be held at 9:00 PM. Please arrive early as seating is limited. Choir practice at 8:30 PM.',
    date: 'December 24, 2024',
    time: '9:00 PM',
    location: 'Sacred Heart Church',
    type: 'info' as const,
  },
  {
    title: 'New Year Mass & Blessing',
    description: 'Start the new year with blessings! Special New Year Mass followed by fellowship and refreshments.',
    date: 'January 1, 2025',
    time: '10:00 AM',
    location: 'Sacred Heart Church',
    type: 'info' as const,
  },
];

async function migrateEventsToSupabase() {
  console.log('Starting events migration to Supabase...');
  
  try {
    const { data: session } = await supabase.auth.getSession();
    
    if (!session?.session?.user) {
      console.error('❌ No authenticated user found. Please login first.');
      console.log('You need to be logged in to migrate data.');
      return;
    }

    const userId = session.session.user.id;
    console.log('✅ Authenticated user:', userId);

    const { data: existingEvents, error: checkError } = await supabase
      .from('events')
      .select('id, title');

    if (checkError) {
      console.error('❌ Error checking existing events:', checkError);
      return;
    }

    console.log(`Found ${existingEvents?.length || 0} existing events in Supabase`);

    const eventsToInsert = mockEvents.map(event => ({
      title: event.title,
      description: event.description,
      date: event.date,
      time: event.time,
      location: event.location,
      category: event.category,
      is_recurring: false,
      recurrence_pattern: null,
      created_by: userId,
    }));

    const { data: insertedEvents, error: insertError } = await supabase
      .from('events')
      .insert(eventsToInsert)
      .select();

    if (insertError) {
      console.error('❌ Error inserting events:', insertError);
      return;
    }

    console.log(`✅ Successfully migrated ${insertedEvents?.length || 0} events to Supabase`);
    insertedEvents?.forEach(event => {
      console.log(`  - ${event.title}`);
    });

  } catch (error) {
    console.error('❌ Migration error:', error);
  }
}

async function migrateAnnouncementsToSupabase() {
  console.log('\nStarting announcements migration to Supabase...');
  
  try {
    const { data: session } = await supabase.auth.getSession();
    
    if (!session?.session?.user) {
      console.error('❌ No authenticated user found. Please login first.');
      return;
    }

    const userId = session.session.user.id;
    console.log('✅ Authenticated user:', userId);

    const { data: existingAnnouncements, error: checkError } = await supabase
      .from('announcements')
      .select('id, title');

    if (checkError) {
      console.error('❌ Error checking existing announcements:', checkError);
      return;
    }

    console.log(`Found ${existingAnnouncements?.length || 0} existing announcements in Supabase`);

    const announcementsToInsert = mockAnnouncements.map(announcement => ({
      title: announcement.title,
      description: announcement.description,
      date: announcement.date,
      location: announcement.location || null,
      time: announcement.time || null,
      type: announcement.type,
      created_by: userId,
    }));

    const { data: insertedAnnouncements, error: insertError } = await supabase
      .from('announcements')
      .insert(announcementsToInsert)
      .select();

    if (insertError) {
      console.error('❌ Error inserting announcements:', insertError);
      return;
    }

    console.log(`✅ Successfully migrated ${insertedAnnouncements?.length || 0} announcements to Supabase`);
    insertedAnnouncements?.forEach(announcement => {
      console.log(`  - ${announcement.title}`);
    });

  } catch (error) {
    console.error('❌ Migration error:', error);
  }
}

export async function migrateAllDataToSupabase() {
  console.log('=== Starting Data Migration to Supabase ===\n');
  
  await migrateEventsToSupabase();
  await migrateAnnouncementsToSupabase();
  
  console.log('\n=== Migration Complete ===');
  console.log('Please verify the data in your Supabase dashboard.');
}

if (require.main === module) {
  migrateAllDataToSupabase()
    .then(() => {
      console.log('\n✅ Migration script completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Migration script failed:', error);
      process.exit(1);
    });
}
