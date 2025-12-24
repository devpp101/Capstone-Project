// frontend/app/(tabs)/Logged_In/Events.jsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  Switch,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Calendar } from 'react-native-calendars';

/* ========== Theme ========== */
const BRAND = '#232D4B';
const ACCENT = '#D67820';
const BG = '#eef1f5';
const CARD = '#ffffff';
const BORDER = '#E5E7EB';
const TEXT = '#111827';
const MUTED = '#6B7280';
const SKEL = '#e9edf3';

/* ========== Helpers ========== */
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

function monthLabel(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  return d.toLocaleString('en-US', { month: 'short' }).toUpperCase();
}
function dayLabel(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  return String(d.getDate());
}

export default function Events({ userId }) {
  const router = useRouter();

  // data
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // modal (still wired, but no visible trigger in UI)
  const [modalVisible, setModalVisible] = useState(false);

  // form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [includeAllMembers, setIncludeAllMembers] = useState(false);
  const [invitedUserIds, setInvitedUserIds] = useState('');
  const [selectedDate, setSelectedDate] = useState(null); // 'YYYY-MM-DD'
  const [hour, setHour] = useState('');
  const [minute, setMinute] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState(null);

  const canSubmit = useMemo(
    () => title.trim().length > 0 && selectedDate && hour !== '' && minute !== '',
    [title, selectedDate, hour, minute]
  );

  useEffect(() => {
    fetchEvents();
  }, [userId]);

  async function fetchEvents() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`http://127.0.0.1:3000/api/events/public`);
      const data = await res.json();
      const formatted = (Array.isArray(data) ? data : []).map((e) => ({
        ...e,
        date: e.date ? Number(e.date) : null,
        startTime: e.startTime ? Number(e.startTime) : null,
        endTime: e.endTime ? Number(e.endTime) : null,
        createdAt: e.createdAt ? Number(e.createdAt) : null,
      }));
      setEvents(formatted);
    } catch (e) {
      console.error(e);
      setError('Failed to load events.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateEvent() {
    setFormLoading(true);
    setFormError(null);

    if (!selectedDate) {
      setFormError('Please select a date.');
      setFormLoading(false);
      return;
    }

    const h = Math.max(0, Math.min(23, parseInt(hour) || 0));
    const m = Math.max(0, Math.min(59, parseInt(minute) || 0));
    const [Y, M, D] = selectedDate.split('-').map((n) => parseInt(n, 10));
    const when = new Date(Y, M - 1, D, h, m).getTime();

    const invitedArray = invitedUserIds
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);

    const payload = {
      title: title.trim(),
      description: description.trim(),
      location: location.trim(),
      private: isPrivate,
      includeAllMembers,
      invitedUserIds: invitedArray,
      date: when,
      createdAt: Date.now(),
      creatorId: userId,
    };

    try {
      const res = await fetch('http://127.0.0.1:3000/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Failed to create event');
      await res.json();

      // reset + close
      setModalVisible(false);
      setTitle('');
      setDescription('');
      setLocation('');
      setIsPrivate(false);
      setIncludeAllMembers(false);
      setInvitedUserIds('');
      setSelectedDate(null);
      setHour('');
      setMinute('');

      // refresh
      fetchEvents();
    } catch (e) {
      console.error(e);
      setFormError('Failed to create event.');
    } finally {
      setFormLoading(false);
    }
  }

  /* ====== Derived UI stats ====== */
  const visibleEvents = useMemo(() => {
    const now = Date.now();
    
    return events
      .filter((event) => {
        // Filter out past events
        if (!event.date || event.date < now) {
          return false;
        }
        
        // Check visibility permissions
        const canJoin =
          !event.private ||
          (event.private && event.includeAllMembers) ||
          (Array.isArray(event.invitedUserIds) && event.invitedUserIds.includes(userId));
        return canJoin;
      })
      .sort((a, b) => {
        // Sort by date ascending (soonest first)
        const dateA = a.date || 0;
        const dateB = b.date || 0;
        return dateA - dateB;
      });
  }, [events, userId]);

  const totalVisible = visibleEvents.length;
  const publicCount = visibleEvents.filter((e) => !e.private).length;

  const todayKey = new Date();
  const todayStr = `${todayKey.getFullYear()}-${pad(todayKey.getMonth() + 1)}-${pad(todayKey.getDate())}`;
  const todayStart = new Date(todayStr).getTime();
  const todayEnd = todayStart + 24 * 60 * 60 * 1000;
  const todayCount = visibleEvents.filter((e) => e.date && e.date >= todayStart && e.date < todayEnd).length;

  /* ====== UI states ====== */

  if (loading) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={{ color: MUTED, marginTop: 10 }}>Loading events…</Text>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingCard}>
          <Text style={{ color: '#B91C1C', fontWeight: '800' }}>Error</Text>
          <Text style={{ color: MUTED, marginTop: 6, textAlign: 'center' }}>{error}</Text>
          <TouchableOpacity style={[styles.btn, { marginTop: 12 }]} onPress={fetchEvents}>
            <Text style={styles.btnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {/* Header / overview */}
      <View style={styles.headerCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hEyebrow}>Events</Text>
          <Text style={styles.hTitle}>Campus events & meetups</Text>
          <Text style={styles.hSub}>
            Browse upcoming public events hosted by CIOs. Join information sessions, socials, and more in a single view.
          </Text>

          <View style={styles.heroMetaRow}>
            <View style={styles.heroPill}>
              <Text style={styles.heroPillLabel}>Events</Text>
              <Text style={styles.heroPillValue}>{totalVisible}</Text>
            </View>
            <View style={styles.heroPillSoft}>
              <Text style={styles.heroPillSoftLabel}>Today</Text>
              <Text style={styles.heroPillSoftValue}>{todayCount}</Text>
            </View>
          </View>
        </View>

        {/* Intentionally no "Create Event" button here (per prior decision) */}
      </View>

      {/* List */}
      <ScrollView style={{ width: '100%' }} contentContainerStyle={styles.listContent}>
        {visibleEvents.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ color: TEXT, fontWeight: '700', fontSize: 16 }}>No events available</Text>
            <Text style={{ color: MUTED, marginTop: 6, textAlign: 'center', maxWidth: 480 }}>
              Once CIOs start publishing events that are visible to you, they'll appear here with details and RSVP options.
            </Text>
          </View>
        ) : (
          <View style={styles.eventsGrid}>
            {visibleEvents.map((event) => (
              <View key={event.id} style={styles.card}>
                <View style={styles.cardTopRow}>
                  <View style={styles.datePill}>
                    <Text style={styles.datePillMonth}>{monthLabel(event.date)}</Text>
                    <Text style={styles.datePillDay}>{dayLabel(event.date)}</Text>
                  </View>

                  <View style={styles.cardTextCol}>
                    <View style={styles.tagsRow}>
                      <View style={styles.cioTag}>
                        <Text style={styles.cioTagText}>{event.cioName || 'Unknown CIO'}</Text>
                      </View>
                    </View>
                    <Text numberOfLines={2} style={styles.eventTitle}>
                      {event.title || 'Untitled event'}
                    </Text>
                    <Text style={[styles.eventMeta, { marginBottom: 2 }]}>
                      {formatDate(event.date)}
                    </Text>
                    <Text style={styles.eventMeta}>
                      {formatTime(event.startTime)} – {formatTime(event.endTime)}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() =>
                    router.push(`/(tabs)/Logged_In/EventDetails?eventId=${encodeURIComponent(event.id)}`)
                  }
                  activeOpacity={0.9}
                >
                  <Text style={styles.primaryBtnText}>View details</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Create Event Sheet (no visible entrypoint yet, kept for future use) */}
      <Modal transparent animationType="fade" visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheet}>
            {/* Sheet header */}
            <View style={styles.sheetHead}>
              <View>
                <Text style={styles.sheetTitle}>Create event</Text>
                <Text style={styles.sheetSubtitle}>
                  Set up the basics now; you can refine details and visibility after saving.
                </Text>
              </View>
              <TouchableOpacity style={styles.linkBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.linkBtnText}>Close</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ maxHeight: Platform.OS === 'web' ? 600 : 520 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 8 }}
            >
              {/* Title */}
              <Text style={styles.sectionLabel}>Details</Text>

              <Text style={styles.label}>Title</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., HackUVA Info Session"
                value={title}
                onChangeText={setTitle}
              />

              {/* Description */}
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, { minHeight: 96, textAlignVertical: 'top' }]}
                placeholder="What is this event about?"
                multiline
                value={description}
                onChangeText={setDescription}
              />

              {/* Location */}
              <Text style={styles.label}>Location</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Rice Hall 130 / Zoom"
                value={location}
                onChangeText={setLocation}
              />

              {/* Privacy */}
              <Text style={styles.sectionLabel}>Visibility</Text>
              <View style={[styles.rowBetween, { marginTop: 4 }]}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.labelInline}>Private event</Text>
                  <Text style={styles.visibilityHelp}>
                    When private, only invited attendees or CIO members (if enabled) will see this event.
                  </Text>
                </View>
                <Switch value={isPrivate} onValueChange={setIsPrivate} />
              </View>

              {isPrivate && (
                <View style={[styles.rowBetween, { marginTop: 10 }]}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={styles.labelInline}>Include all members</Text>
                    <Text style={styles.visibilityHelp}>
                      Everyone in the CIO will be treated as invited to this event.
                    </Text>
                  </View>
                  <Switch value={includeAllMembers} onValueChange={setIncludeAllMembers} />
                </View>
              )}

              {isPrivate && !includeAllMembers && (
                <>
                  <Text style={styles.label}>Invite users (comma-separated IDs)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="user1,user2,user3"
                    value={invitedUserIds}
                    onChangeText={setInvitedUserIds}
                  />
                </>
              )}

              {/* Date */}
              <Text style={[styles.sectionLabel, { marginTop: 14 }]}>Schedule</Text>
              <Text style={[styles.label, { marginBottom: 8 }]}>Select date</Text>
              <Calendar
                onDayPress={(d) => setSelectedDate(d.dateString)}
                markedDates={selectedDate ? { [selectedDate]: { selected: true } } : {}}
                style={styles.calendar}
                theme={{
                  todayTextColor: ACCENT,
                  arrowColor: BRAND,
                  selectedDayBackgroundColor: BRAND,
                  selectedDayTextColor: '#fff',
                  textSectionTitleColor: MUTED,
                }}
              />

              {/* Time */}
              <View style={[styles.rowBetween, { gap: 12, marginTop: 12 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Hour (0–23)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="HH"
                    value={hour}
                    onChangeText={setHour}
                    keyboardType="numeric"
                    maxLength={2}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Minute (0–59)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="MM"
                    value={minute}
                    onChangeText={setMinute}
                    keyboardType="numeric"
                    maxLength={2}
                  />
                </View>
              </View>

              {formError ? <Text style={styles.formError}>{formError}</Text> : null}

              <View style={[styles.rowBetween, { marginTop: 16 }]}>
                <TouchableOpacity
                  style={[styles.btn, styles.btnGhost]}
                  onPress={() => setModalVisible(false)}
                  disabled={formLoading}
                >
                  <Text style={[styles.btnText, { color: TEXT }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.btn, styles.btnAccent, !canSubmit && { opacity: 0.6 }]}
                  onPress={handleCreateEvent}
                  disabled={formLoading || !canSubmit}
                >
                  <Text style={styles.btnText}>{formLoading ? 'Creating…' : 'Create Event'}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ========== Styles ========== */
const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: BG,
    paddingHorizontal: 16,
    paddingTop: 18,
  },

  /* Header */
  headerCard: {
    width: '100%',
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  hEyebrow: {
    color: MUTED,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 2,
    fontSize: 12,
    textAlign: 'left',
    textTransform: 'uppercase',
  },
  hTitle: {
    color: TEXT,
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'left',
  },
  hSub: {
    color: MUTED,
    marginTop: 4,
    maxWidth: 740,
    textAlign: 'left',
  },
  heroMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  heroPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    alignItems: 'center',
  },
  heroPillLabel: {
    color: MUTED,
    fontSize: 11,
    fontWeight: '700',
  },
  heroPillValue: {
    color: TEXT,
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },
  heroPillSoft: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
  },
  heroPillSoftLabel: {
    color: MUTED,
    fontSize: 11,
    fontWeight: '700',
  },
  heroPillSoftValue: {
    color: TEXT,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },

  listContent: {
    paddingBottom: 20,
  },

  eventsGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },

  /* Event cards */
  card: {
    width: 'calc(33.333% - 8px)',
    minWidth: 320,
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 16,
    paddingBottom: 18,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    justifyContent: 'space-between',
    minHeight: 190,
  },
  emptyCard: {
    width: '100%',
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 22,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    marginTop: 6,
  },

  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  datePill: {
    width: 56,
    borderRadius: 14,
    backgroundColor: '#0F172A',
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  datePillMonth: {
    color: '#E5E7EB',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  datePillDay: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    marginTop: 2,
  },
  cardTextCol: {
    flex: 1,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  cioTag: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  cioTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: BRAND,
  },
  eventTitle: {
    color: TEXT,
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
  },
  eventMeta: {
    fontSize: 13,
    color: MUTED,
    marginBottom: 2,
  },
  primaryBtn: {
    backgroundColor: ACCENT,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },

  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillPublic: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  pillPrivate: { backgroundColor: '#FFF7ED', borderColor: '#FED7AA' },
  pillText: { fontWeight: '800', fontSize: 12 },

  // Buttons
  btn: {
    backgroundColor: BRAND,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 130,
  },
  btnAccent: { backgroundColor: ACCENT },
  btnGhost: { backgroundColor: '#E5E7EB' },
  btnText: { color: '#fff', fontWeight: '700' },

  // Modal sheet
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 760,
    backgroundColor: CARD,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 18,
  },
  sheetHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingBottom: 8,
    gap: 10,
  },
  sheetTitle: { color: TEXT, fontWeight: '900', fontSize: 18 },
  sheetSubtitle: { color: MUTED, marginTop: 4, fontSize: 13, maxWidth: 420 },

  linkBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#0b1226',
  },
  linkBtnText: { color: '#fff', fontWeight: '700' },

  // Inputs
  sectionLabel: {
    color: MUTED,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginTop: 12,
    marginBottom: 4,
    fontSize: 11,
    textTransform: 'uppercase',
  },
  label: {
    color: MUTED,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginTop: 8,
    marginBottom: 6,
    fontSize: 12,
  },
  labelInline: { color: TEXT, fontWeight: '700', fontSize: 13 },
  visibilityHelp: { color: MUTED, fontSize: 12, marginTop: 2 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },

  calendar: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: 'hidden',
  },

  formError: { color: '#B91C1C', marginTop: 8, fontWeight: '700' },

  // Loading/Error
  center: { flex: 1, backgroundColor: BG, alignItems: 'center', justifyContent: 'center', padding: 16 },
  loadingCard: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    padding: 16,
    minWidth: 260,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
});
