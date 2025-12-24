const { firestore } = require('../config/firebase');
const { get } = require('../routes/events');

// Helper: parse event data from Firestore
function parseEvent(doc) {
  if (!doc.exists) return null;
  const data = doc.data() || {};
  return {
    id: doc.id,
    ...data,
    date: data.date ? Number(data.date) : null,
    startTime: data.startTime ? Number(data.startTime) : null,
    endTime: data.endTime ? Number(data.endTime) : null,
    createdAt: data.createdAt ? Number(data.createdAt) : null
  };
}

// GET /api/events - get events (optionally filtered by CIO)
async function getEvents(req, res) {
  try {
    const { cioId } = req.query;
    let query = firestore.collection('events');
    
    // Filter by CIO if requested - match exact field name from database
    if (cioId) {
      query = query.where('cioID', '==', cioId);
    }

    // order newest first by date when possible
    try {
      query = query.orderBy('date', 'desc');
    } catch (e) {
      // ignore if ordering not possible
    }

    const snap = await query.get();
    console.log(`[events] fetched ${snap.size} docs (filter cioId=${cioId || ''})`);
    const events = snap.docs.map(parseEvent).filter(Boolean);
    
    res.json(events);
  } catch (err) {
    console.error('Error fetching events:', err);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
}

// GET /api/events/:id - get single event
async function getEventById(req, res) {
  try {
    const { id } = req.params;
    const doc = await firestore.collection('events').doc(id).get();
    
    if (!doc.exists) {
      return res.status(404).json({ error: 'Event not found' });
    }
    
    const event = parseEvent(doc);
    res.json(event);
  } catch (err) {
    console.error('Error fetching event:', err);
    res.status(500).json({ error: 'Failed to fetch event' });
  }
}

// POST /api/events - create new event
async function createEvent(req, res) {
  try {
    const {
      title,
      description = '',
      location = '',
      private: isPrivate = false,
      includeAllMembers = false,
      invitedUserIds = [],
      date,
      startTime,
      endTime,
      creatorId,
      cioID // Match exact field name from database
    } = req.body;

    // Ensure requester is authenticated and is the CIO owner
    const requesterId = req.userId;
    if (!requesterId) return res.status(401).json({ error: 'Authentication required' });
    if (!cioID) return res.status(400).json({ error: 'cioID is required' });

    const cioDoc = await firestore.collection('cios').doc(cioID).get();
    if (!cioDoc.exists) return res.status(404).json({ error: 'CIO not found' });
    const cio = cioDoc.data();
    const memberEntry = cio.members?.[requesterId];
    const isOwner = !!(memberEntry && memberEntry.role === 'owner');
    if (!isOwner) return res.status(403).json({ error: 'Forbidden: only the CIO owner can create events' });

    if (!title || !date) {
      return res.status(400).json({ error: 'Title and date are required' });
    }

    console.log('[createEvent] Received data:', { title, date, startTime, endTime });
    console.log('[createEvent] startTime type:', typeof startTime, 'value:', startTime);
    console.log('[createEvent] endTime type:', typeof endTime, 'value:', endTime);

    const eventObj = {
      title: title.trim(),
      description: description.trim(),
      location: location.trim(),
      private: !!isPrivate,
      includeAllMembers: !!includeAllMembers,
      invitedUserIds: Array.isArray(invitedUserIds) ? invitedUserIds : [],
      date: Number(date) || null,
      startTime: startTime ? Number(startTime) : null,
      endTime: endTime ? Number(endTime) : null,
      createdAt: Date.now(),
      creatorId,
      cioID, // Store CIO ID using exact field name from database
      attendees: [] // Initialize empty attendees array for RSVPs
    };

    console.log('[createEvent] Event object to save:', eventObj);

    const doc = await firestore.collection('events').add(eventObj);
    res.status(201).json({ id: doc.id, ...eventObj });
  } catch (err) {
    console.error('Error creating event:', err);
    res.status(500).json({ error: 'Failed to create event' });
  }
}

// POST /api/events/:id/rsvp - RSVP to an event
async function rsvpEvent(req, res) {
  try {
    const { id } = req.params;
    const userId = req.userId;
    
    if (!userId) return res.status(401).json({ error: 'Authentication required' });

    const eventDoc = await firestore.collection('events').doc(id).get();
    if (!eventDoc.exists) return res.status(404).json({ error: 'Event not found' });

    const event = eventDoc.data();
    const attendees = event.attendees || [];

    // Check if already RSVPed
    if (attendees.includes(userId)) {
      return res.status(400).json({ error: 'Already RSVPed to this event' });
    }

    // Get CIO name for user's rsvp_events array
    let cioName = 'Unknown CIO';
    if (event.cioID) {
      const cioDoc = await firestore.collection('cios').doc(event.cioID).get();
      if (cioDoc.exists) {
        cioName = cioDoc.data().name || cioName;
      }
    }

    // Update event's attendees array
    await firestore.collection('events').doc(id).update({
      attendees: [...attendees, userId]
    });

    // Update user's rsvp_events array
    const userDoc = await firestore.collection('users').doc(userId).get();
    const userData = userDoc.exists ? userDoc.data() : {};
    const rsvpEvents = userData.rsvp_events || [];
    
    rsvpEvents.push({
      eventId: id,
      cioId: event.cioID || null,
      cioName: cioName,
      title: event.title || 'Untitled Event',
      date: event.date || null,
      startTime: event.startTime || null,
      endTime: event.endTime || null,
      rsvpedAt: Date.now()
    });

    await firestore.collection('users').doc(userId).update({
      rsvp_events: rsvpEvents
    });

    res.json({ success: true, message: 'RSVP successful' });
  } catch (err) {
    console.error('Error RSVPing to event:', err);
    res.status(500).json({ error: 'Failed to RSVP' });
  }
}

// DELETE /api/events/:id/rsvp - Cancel RSVP
async function unrsvpEvent(req, res) {
  try {
    const { id } = req.params;
    const userId = req.userId;
    
    if (!userId) return res.status(401).json({ error: 'Authentication required' });

    const eventDoc = await firestore.collection('events').doc(id).get();
    if (!eventDoc.exists) return res.status(404).json({ error: 'Event not found' });

    const event = eventDoc.data();
    const attendees = event.attendees || [];

    // Check if user has RSVPed
    if (!attendees.includes(userId)) {
      return res.status(400).json({ error: 'Not RSVPed to this event' });
    }

    // Remove from event's attendees
    await firestore.collection('events').doc(id).update({
      attendees: attendees.filter(uid => uid !== userId)
    });

    // Remove from user's rsvp_events
    const userDoc = await firestore.collection('users').doc(userId).get();
    if (userDoc.exists) {
      const userData = userDoc.data();
      const rsvpEvents = (userData.rsvp_events || []).filter(e => e.eventId !== id);
      
      await firestore.collection('users').doc(userId).update({
        rsvp_events: rsvpEvents
      });
    }

    res.json({ success: true, message: 'RSVP cancelled' });
  } catch (err) {
    console.error('Error cancelling RSVP:', err);
    res.status(500).json({ error: 'Failed to cancel RSVP' });
  }
}

// GET /api/events/rsvp/mine - Get current user's RSVPed events
async function getUserRsvpEvents(req, res) {
  try {
    const userId = req.userId;
    
    if (!userId) return res.status(401).json({ error: 'Authentication required' });

    const userDoc = await firestore.collection('users').doc(userId).get();
    if (!userDoc.exists) {
      return res.json({ events: [] });
    }

    const userData = userDoc.data();
    const rsvpEvents = userData.rsvp_events || [];

    // Sort by date descending (upcoming events first)
    rsvpEvents.sort((a, b) => (b.date || 0) - (a.date || 0));

    res.json({ events: rsvpEvents });
  } catch (err) {
    console.error('Error fetching user RSVP events:', err);
    res.status(500).json({ error: 'Failed to fetch RSVP events' });
  }
}

// GET /api/events/public - get Public events
async function getPublicEvents(req, res) {
    let query = firestore.collection('events');
  try {
    // order newest first by date when possible
    query = query.where('date', '>=', Date.now()); // only upcoming events
    query = query.where('private', '==', false);
    try {
      query = query.orderBy('date', 'asc');
    }
    catch (e) {
      // ignore if ordering not possible
    }
    const snap = await query.get();
    console.log(`[events] fetched ${snap.size} docs for public events`);
    const events = snap.docs.map(parseEvent).filter(Boolean);
    
    // Fetch CIO names for all events
    const uniqueCioIds = [...new Set(events.map(e => e.cioID).filter(Boolean))];
    const cioNames = {};
    for (const cioId of uniqueCioIds) {
      try {
        const cioDoc = await firestore.collection('cios').doc(cioId).get();
        if (cioDoc.exists) {
          cioNames[cioId] = cioDoc.data().name || 'Unknown CIO';
        } else {
          cioNames[cioId] = 'Unknown CIO';
        }
      } catch (err) {
        cioNames[cioId] = 'Unknown CIO';
      }
    }

    // Add cioName to each event
    const eventsWithCioName = events.map(e => ({
      ...e,
      cioName: cioNames[e.cioID] || 'Unknown CIO'
    }));
    
    res.json(eventsWithCioName);
  }
  catch (err) {
    console.error('Error fetching events:', err);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
}

async function fetchUserRsvpEvents(userId) {
  const userDoc = await firestore.collection('users').doc(userId).get();
  if (!userDoc.exists) return [];

  const data = userDoc.data();
  return data.rsvp_events || [];
}

async function fetchUserCIOs(userId) {
  const userDoc = await firestore.collection('users').doc(userId).get();
  if (!userDoc.exists) return [];

  const data = userDoc.data();
  return data.joined_CIOs || [];
}

function canUserSeeEvent(user, event) {
  // Normalize private field (could be boolean or string)
  const isPrivate = event.private === true || event.private === 'true';

  // 1. PUBLIC events - everyone can see
  if (!isPrivate) return true;

  // 2. PRIVATE + include all members - check if user is a member of the CIO
  if (event.includeAllMembers === true || event.includeAllMembers === 'true') {
    const isMember = (user.joined_CIOs || []).includes(event.cioID);
    if (isMember) return true;
  }

  // 3. PRIVATE + invited only - check if user is in the invited list
  const isInvited = (event.invitedUserIds || []).includes(user.id);
  return isInvited;
}


async function getUserEvents(req, res) {
  try {
    const userId = req.params.userId;
    if (!userId) return res.status(401).json({ error: "Authentication required" });

    // Load user
    const userDoc = await firestore.collection("users").doc(userId).get();
    if (!userDoc.exists) {
      return res.json({ events: [] });
    }

    const user = { id: userId, ...userDoc.data() };
    
    // Get the event IDs user has RSVP'd to (for marking rsvp: true later)
    const rsvpEventIds = new Set(
      (user.rsvp_events || []).map(e => e.eventId)
    );

    // Get CIOs user is part of
    const cioIds = user.joined_CIOs || [];

    // Strategy: Fetch ALL events from user's CIOs, then filter by visibility
    // This ensures we get private events with includeAllMembers=true
    let cioEvents = [];
    if (cioIds.length > 0) {
      // Firestore "in" query limited to 10 items, so batch if needed
      const batches = [];
      for (let i = 0; i < cioIds.length; i += 10) {
        batches.push(cioIds.slice(i, i + 10));
      }
      
      for (const batch of batches) {
        const snap = await firestore.collection("events")
          .where("cioID", "in", batch)
          .get();
        cioEvents.push(...snap.docs.map(parseEvent).filter(Boolean));
      }
    }

    // Also fetch events where user is specifically invited (for private events from CIOs they're not in)
    const invitedEventsSnap = await firestore.collection("events")
      .where("invitedUserIds", "array-contains", userId)
      .get();
    const invitedEvents = invitedEventsSnap.docs.map(parseEvent).filter(Boolean);

    // Combine all potential events
    const allEvents = [...cioEvents, ...invitedEvents];

    // Deduplicate by event ID, keeping full event data
    const uniqueEventsMap = {};
    for (const event of allEvents) {
      if (!uniqueEventsMap[event.id]) {
        uniqueEventsMap[event.id] = event;
      }
    }
    const uniqueEvents = Object.values(uniqueEventsMap);

    // Filter by visibility rules
    const visibleEvents = uniqueEvents.filter(event => canUserSeeEvent(user, event));

    // Filter out past events
    const now = Date.now();
    const upcoming = visibleEvents.filter(e => (e.date || 0) >= now);

    // Sort by date
    upcoming.sort((a, b) => (a.date || 0) - (b.date || 0));

    // Fetch CIO names for all events
    const uniqueCioIds = [...new Set(upcoming.map(e => e.cioID).filter(Boolean))];
    const cioNames = {};
    for (const cioId of uniqueCioIds) {
      try {
        const cioDoc = await firestore.collection("cios").doc(cioId).get();
        if (cioDoc.exists) {
          cioNames[cioId] = cioDoc.data().name || 'Unknown CIO';
        } else {
          cioNames[cioId] = 'Unknown CIO';
        }
      } catch (err) {
        cioNames[cioId] = 'Unknown CIO';
      }
    }

    // Build final response with rsvp status and cioName
    const eventsWithDetails = upcoming.map(e => ({
      id: e.id,
      cioID: e.cioID,
      title: e.title,
      date: e.date,
      startTime: e.startTime,
      endTime: e.endTime,
      private: e.private || false,
      rsvp: rsvpEventIds.has(e.id),
      cioName: cioNames[e.cioID] || 'Unknown CIO'
    }));

    return res.json({ events: eventsWithDetails });

  } catch (err) {
    console.error("Error getting user events:", err);
    return res.status(500).json({ error: "Failed to fetch user events" });
  }
}




module.exports = {
  getEvents,
  getEventById,
  createEvent,
  rsvpEvent,
  unrsvpEvent,
  getUserRsvpEvents,
  getPublicEvents,
  getUserEvents
};
