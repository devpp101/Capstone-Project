// frontend/app/(tabs)/Logged_In/EventDetails.jsx
import React, { useEffect, useState } from 'react';
import { useSearchParams, useLocalSearchParams, useRouter } from 'expo-router';
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  Linking,
} from 'react-native';
import { useAuth } from '../../../contexts/AuthContext';

const BRAND = '#232D4B';
const ACCENT = '#D67820';
const BG = '#eef1f5';
const CARD = '#ffffff';
const BORDER = '#E5E7EB';
const TEXT = '#111827';
const MUTED = '#6B7280';

function pad(n) {
  return String(n).padStart(2, '0');
}
function formatDate(ms) {
  if (!ms) return 'No date';
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function formatTime(ms) {
  if (!ms) return 'No time';
  const d = new Date(ms);
  let hours = d.getHours();
  const minutes = d.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${hours}:${pad(minutes)} ${ampm}`;
}

// Convert timestamp to Google Calendar format (YYYYMMDDTHHMMSSZ)
function toGoogleCalendarFormat(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = pad(d.getUTCMonth() + 1);
  const day = pad(d.getUTCDate());
  const hours = pad(d.getUTCHours());
  const minutes = pad(d.getUTCMinutes());
  const seconds = pad(d.getUTCSeconds());
  return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
}

// Generate Google Calendar "Add to Calendar" URL
function getGoogleCalendarLink({ title, description, location, startTime, endTime }) {
  const base = 'https://www.google.com/calendar/render?action=TEMPLATE';
  
  const start = toGoogleCalendarFormat(startTime);
  const end = toGoogleCalendarFormat(endTime);
  
  const params = new URLSearchParams({
    text: title || 'Event',
    details: description || '',
    location: location || '',
    dates: `${start}/${end}`,
  });
  
  return `${base}&${params.toString()}`;
}

export default function EventDetails() {
  const router = useRouter();
  const { user, token } = useAuth();

  const params =
    typeof useSearchParams === 'function'
      ? useSearchParams()
      : typeof useLocalSearchParams === 'function'
      ? useLocalSearchParams()
      : {};
  const eventId = params?.eventId || params?.id || null;
    console.log("EventDetails eventId:", eventId);

  const [loading, setLoading] = useState(true);
  const [event, setEvent] = useState(null);
  const [error, setError] = useState(null);
  const [attendees, setAttendees] = useState([]);
  const [isRsvped, setIsRsvped] = useState(false);
  const [rsvpLoading, setRsvpLoading] = useState(false);
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    if (!eventId) {
      setError('No event specified');
      setLoading(false);
      return;
    }
    fetchEvent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, user]);

  async function fetchEvent() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`http://127.0.0.1:3000/api/events/${encodeURIComponent(eventId)}`);
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Server error ${res.status}: ${txt}`);
      }

      const data = await res.json();
      const normalized = {
        ...data,
        date: data.date ? Number(data.date) : null,
        startTime: data.startTime ? Number(data.startTime) : null,
        endTime: data.endTime ? Number(data.endTime) : null,
      };

      setEvent(normalized);

      // Check if user has RSVPed
      const userId = user?.id;
      const userRsvped = userId && data.attendees?.includes(userId);
      setIsRsvped(!!userRsvped);

      // Check if user is CIO owner
      if (data.cioID && userId) {
        try {
          const cioRes = await fetch(`http://127.0.0.1:3000/api/cios/${data.cioID}`);
          if (cioRes.ok) {
            const cioData = await cioRes.json();
            const memberEntry = cioData.members?.[userId];
            const ownerStatus = memberEntry?.role === 'owner';
            setIsOwner(ownerStatus);
          }
        } catch (e) {
          console.log('Failed to check CIO ownership', e);
        }
      }

      // Fetch attendee details
      if (data.attendees && data.attendees.length > 0) {
        await fetchAttendees(data.attendees);
      } else {
        setAttendees([]);
      }
    } catch (e) {
      console.error('Failed to load event', e);
      setError(e.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  async function fetchAttendees(attendeeIds) {
    try {
      const attendeePromises = attendeeIds.map(async (userId) => {
        try {
          const res = await fetch(`http://127.0.0.1:3000/api/users/${userId}`);
          if (res.ok) {
            const userData = await res.json();
            return {
              id: userId,
              firstName: userData.firstName || 'Unknown',
              lastName: userData.lastName || 'User',
            };
          }
        } catch (e) {
          console.log('Failed to fetch attendee', userId, e);
        }
        return { id: userId, firstName: 'Unknown', lastName: 'User' };
      });

      const attendeeData = await Promise.all(attendeePromises);
      setAttendees(attendeeData);
    } catch (e) {
      console.error('Failed to fetch attendees', e);
    }
  }

  async function handleRsvp() {
    if (!user || !token) {
      console.log('Authentication Required - Please log in to RSVP');
      return;
    }

    setRsvpLoading(true);
    const wasRsvped = isRsvped;
    try {
      const method = isRsvped ? 'DELETE' : 'POST';
      const res = await fetch(`http://127.0.0.1:3000/api/events/${eventId}/rsvp`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to update RSVP');
      }

      setIsRsvped(!wasRsvped);
      await fetchEvent();
    } catch (e) {
      console.error('RSVP error', e);
    } finally {
      setRsvpLoading(false);
    }
  }


  if (loading) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={{ color: MUTED, marginTop: 8 }}>Loading event…</Text>
        </View>
      </View>
    );
  }

  if (error || !event) {
    return (
      <View style={styles.center}>
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Event unavailable</Text>
          <Text style={styles.errorBody}>{error || 'Event not found.'}</Text>
        </View>
      </View>
    );
  }

  const isPrivate = !!event.private;
  const dateText = formatDate(event.date);
  const timeRange = `${formatTime(event.startTime)} – ${formatTime(event.endTime)}`;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.page}>
      {/* Header / summary card */}
      <View style={styles.headerCard}>
        <View style={styles.headerTopRow}>

          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>Event details</Text>
            <Text style={styles.title}>{event.title || 'Untitled event'}</Text>

            <View style={styles.metaRow}>
              <View style={[styles.metaPill, styles.metaPillPrimary]}>
                <Text style={styles.metaPillText}>{dateText}</Text>
              </View>
              <View style={styles.metaPill}>
                <Text style={styles.metaPillText}>{timeRange}</Text>
              </View>
              <View style={[styles.metaPill, isPrivate ? styles.metaPrivate : styles.metaPublic]}>
                <Text
                  style={[
                    styles.metaPillText,
                    isPrivate ? { color: '#7C2D12' } : { color: '#065F46' },
                  ]}
                >
                  {isPrivate ? 'Private event' : 'Public event'}
                </Text>
              </View>
            </View>
          </View>

          {/* RSVP button in header for prominence */}
          <View style={styles.headerAction}>
            <TouchableOpacity
              style={[
                styles.rsvpBtn,
                isRsvped && styles.rsvpBtnActive,
                rsvpLoading && { opacity: 0.85 },
              ]}
              onPress={handleRsvp}
              disabled={rsvpLoading}
              activeOpacity={0.9}
            >
              {rsvpLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.rsvpBtnText}>{isRsvped ? '✓ RSVPed' : 'RSVP to event'}</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.gcalBtn}
              onPress={() => {
                const gcalUrl = getGoogleCalendarLink({
                  title: event.title,
                  description: event.description,
                  location: event.location,
                  startTime: event.startTime,
                  endTime: event.endTime,
                });
                Linking.openURL(gcalUrl).catch((err) => {
                  console.error('Failed to open Google Calendar', err);
                });
              }}
              activeOpacity={0.9}
            >
              <Text style={styles.gcalBtnText}>📅 Add to Google Calendar</Text>
            </TouchableOpacity>

            <Text style={styles.rsvpHint}>
              {attendees.length > 0
                ? `${attendees.length} attending`
                : 'Be one of the first to RSVP'}
            </Text>
          </View>
        </View>
      </View>

      {/* Main content card */}
      <View style={styles.card}>
        {/* About section */}
        <View style={{ marginBottom: 14 }}>
          <Text style={styles.sectionTitle}>About this event</Text>
          {event.description ? (
            <Text style={styles.body}>{event.description}</Text>
          ) : (
            <Text style={[styles.bodyMuted, { fontStyle: 'italic' }]}>
              No description provided yet.
            </Text>
          )}
        </View>

        {/* Attendees */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Who’s going</Text>
            <Text style={styles.sectionCount}>{attendees.length} RSVP</Text>
          </View>

          {attendees.length === 0 ? (
            <View style={styles.placeholderBox}>
              <Text style={styles.bodyMuted}>
                No one has RSVPed yet. You could be first. No pressure or anything.
              </Text>
            </View>
          ) : (
            <View style={styles.attendeeList}>
              {attendees.map((attendee) => (
                <TouchableOpacity
                  key={attendee.id}
                  style={styles.attendeeItem}
                  onPress={() => {
                    // Allow anyone to view a user's profile by navigating to the read-only UserProfile page
                    router.push(
                      `/(tabs)/Logged_In/UserProfile?userId=${encodeURIComponent(attendee.id)}`
                    );
                  }}
                  activeOpacity={0.85}
                >
                  <View style={styles.attendeeAvatar}>
                    <Text style={styles.attendeeAvatarText}>
                      {attendee.firstName?.charAt(0)}
                      {attendee.lastName?.charAt(0)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.attendeeName,
                        !isOwner && styles.attendeeNameDisabled,
                      ]}
                    >
                      {attendee.firstName} {attendee.lastName}
                    </Text>
                    <Text style={styles.attendeeMeta}>Tap to view profile</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    width: '100%',
    backgroundColor: BG,
  },
  page: {
    padding: 16,
    backgroundColor: BG,
    paddingBottom: 20,
  },

  /* Loading / error */
  center: {
    flex: 1,
    backgroundColor: BG,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  loadingCard: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    padding: 18,
    minWidth: 260,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  errorCard: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    padding: 18,
    minWidth: 260,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  errorTitle: {
    color: '#B91C1C',
    fontWeight: '800',
    fontSize: 16,
  },
  errorBody: {
    color: MUTED,
    marginTop: 6,
    textAlign: 'center',
  },
  btn: {
    backgroundColor: BRAND,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: '#fff',
    fontWeight: '700',
  },

  /* Header card */
  headerCard: {
    width: '100%',
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  eyebrow: {
    color: MUTED,
    fontWeight: '800',
    letterSpacing: 0.5,
    fontSize: 12,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: TEXT,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  metaPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#F9FAFB',
  },
  metaPillPrimary: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  metaPublic: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  metaPrivate: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FED7AA',
  },
  metaPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: MUTED,
  },

  headerAction: {
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    marginLeft: 8,
  },
  rsvpBtn: {
    backgroundColor: ACCENT,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 150,
  },
  rsvpBtnActive: {
    backgroundColor: '#16a34a',
  },
  rsvpBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 14,
  },
  rsvpHint: {
    marginTop: 6,
    color: MUTED,
    fontSize: 12,
  },
  gcalBtn: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    minWidth: 150,
  },
  gcalBtnText: {
    color: TEXT,
    fontWeight: '700',
    fontSize: 13,
  },

  backBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    marginRight: 4,
  },
  backBtnText: {
    color: MUTED,
    fontWeight: '800',
  },

  /* Main content card */
  card: {
    width: '100%',
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 16,
    marginTop: 0,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  sectionBlock: {
    marginTop: 14,
  },
  sectionTitle: {
    fontWeight: '900',
    fontSize: 16,
    color: TEXT,
    marginBottom: 6,
  },
  body: {
    color: TEXT,
    lineHeight: 20,
  },
  bodyMuted: {
    color: MUTED,
    lineHeight: 20,
  },

  /* Host row */
  hostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  hostAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: BRAND,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hostAvatarText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 14,
  },
  hostName: {
    color: TEXT,
    fontWeight: '700',
  },
  hostSub: {
    color: MUTED,
    fontSize: 12,
    marginTop: 2,
  },

  /* Attendees */
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 6,
  },
  sectionCount: {
    color: MUTED,
    fontWeight: '700',
    fontSize: 12,
  },
  placeholderBox: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#F9FAFB',
  },
  attendeeList: {
    gap: 8,
  },
  attendeeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
  },
  attendeeAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: BRAND,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  attendeeAvatarText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  attendeeName: {
    color: TEXT,
    fontWeight: '600',
    fontSize: 15,
  },
  attendeeNameDisabled: {
    color: MUTED,
  },
  attendeeMeta: {
    color: MUTED,
    fontSize: 11,
    marginTop: 2,
  },
  attendeeMetaMuted: {
    color: MUTED,
    fontSize: 11,
    marginTop: 2,
  },
});