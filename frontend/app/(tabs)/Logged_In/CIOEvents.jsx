// frontend/app/(tabs)/Logged_In/CIOEvents.jsx
import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { View, Text, ScrollView, ActivityIndicator, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { useLocalSearchParams, useRouter, useSearchParams, useFocusEffect } from 'expo-router';
import { safeBack } from '../../../utils/navigation';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
  if (!ms) return '';
  const d = new Date(ms);
  const minutes = d.getMinutes();
  let hours = d.getHours();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours}:${pad(minutes)} ${ampm}`;
}

export default function CIOEvents() {
  // Read params robustly across platforms: local search params, global search params, or URL fallback on web
  const localParams = useLocalSearchParams();
  const searchParams = typeof useSearchParams === 'function' ? useSearchParams() : {};
  const router = useRouter();

  let cioId = localParams?.cioId || searchParams?.cioId || localParams?.cioID || searchParams?.cioID || null;
  let cioName = localParams?.cioName || searchParams?.cioName || localParams?.cio || null;

  // Web fallback: read from window.location.search if available and not yet found
  if (!cioId && Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const qs = new URLSearchParams(window.location.search);
      cioId = qs.get('cioId') || qs.get('cioID') || qs.get('cio');
      if (!cioName) cioName = qs.get('cioName');
    } catch (e) {
      // ignore
    }
  }

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Refetch events every time the screen comes into focus
  // This ensures data is fresh when switching between users
  useFocusEffect(
    useCallback(() => {
      fetchCIOEvents();
    }, [cioId])
  );

  async function fetchCIOEvents() {
    if (!cioId) {
      setError('No CIO ID provided');
      setLoading(false);
      return;
    }

    try {
      const userId = await AsyncStorage.getItem('userId');
      setLoading(true);
      setError(null);

      console.log('[CIOEvents] fetching events for cioId=', cioId);
      const idString = String(cioId);
      const res = await fetch(`http://127.0.0.1:3000/api/cios/${encodeURIComponent(idString)}/events/${userId}`);

      if (!res.ok) {
        setError(`Failed to load events: ${res.status} ${res.statusText}`);
        return;
      }

      const data = await res.json();
      const formatted = (Array.isArray(data) ? data : []).map((e) => ({
        ...e,
        date: e.date ? Number(e.date) : null,
        startTime: e.startTime ? Number(e.startTime) : null,
        endTime: e.endTime ? Number(e.endTime) : null,
        createdAt: e.createdAt ? Number(e.createdAt) : null,
      }));

      setEvents(formatted);
    } catch (err) {
      console.error('Error fetching CIO events:', err);
      setError(err.message || 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }

  const { upcomingCount, pastCount } = useMemo(() => {
    const now = Date.now();
    let upcoming = 0;
    let past = 0;
    for (const e of events) {
      if (!e.date) continue;
      if (e.date >= now) upcoming += 1;
      else past += 1;
    }
    return { upcomingCount: upcoming, pastCount: past };
  }, [events]);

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
          <TouchableOpacity style={[styles.btn, { marginTop: 12 }]} onPress={fetchCIOEvents}>
            <Text style={styles.btnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {/* Header */}
      <View style={styles.headerCard}>
        <View style={styles.headerLeft}>
          <View style={{ flex: 1 }}>
            <Text style={styles.hEyebrow}>{cioName || 'CIO'} Events</Text>
            <Text style={styles.hTitle}>Events &amp; Meetups</Text>
            <Text style={styles.hSub}>Events hosted by {cioName || 'this CIO'}.</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{events.length}</Text>
            <Text style={styles.statLabel}>Total events</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
            <Text style={[styles.statNumber, { color: '#065F46' }]}>{upcomingCount}</Text>
            <Text style={styles.statLabel}>Upcoming</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: '#FFF7ED', borderColor: '#FED7AA' }]}>
            <Text style={[styles.statNumber, { color: '#9A3412' }]}>{pastCount}</Text>
            <Text style={styles.statLabel}>Past</Text>
          </View>
        </View>
      </View>

      {/* List */}
      <ScrollView style={{ width: '100%' }} contentContainerStyle={styles.listContent}>
        {events.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ color: TEXT, fontWeight: '700', fontSize: 16 }}>No events yet</Text>
            <Text style={{ color: MUTED, marginTop: 6, textAlign: 'center' }}>
              This CIO hasn&apos;t posted any events yet.
            </Text>
          </View>
        ) : (
          <View style={styles.eventsGrid}>
            {events.map((event) => {
              const d = event.date ? new Date(event.date) : null;
              const day = d ? pad(d.getDate()) : '--';
              const month = d
                ? d.toLocaleString('default', {
                    month: 'short',
                  })
                : 'TBD';
              const isUpcoming = event.date && event.date >= Date.now();

              return (
                <TouchableOpacity
                  key={event.id}
                  style={styles.card}
                  onPress={() => router.push(`/(tabs)/Logged_In/EventDetails?eventId=${event.id}`)}
                  activeOpacity={0.9}
                >
                  <View style={styles.cardTopRow}>
                    <View style={styles.dateBadge}>
                      <Text style={styles.dateDay}>{day}</Text>
                      <Text style={styles.dateMonth}>{month}</Text>
                    </View>

                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text numberOfLines={1} style={styles.eventTitle}>
                        {event.title || 'Untitled event'}
                      </Text>
                      <Text numberOfLines={2} style={styles.eventMeta}>
                        {event.location || 'No location'}
                      </Text>
                      <Text style={styles.eventMeta}>
                        {formatDate(event.date)}
                        {event.startTime && event.endTime ? (
                          <Text> • {formatTime(event.startTime)} - {formatTime(event.endTime)}</Text>
                        ) : null}
                      </Text>

                      <View style={styles.eventTagsRow}>
                        <View style={[styles.pill, event.private ? styles.pillPrivate : styles.pillPublic]}>
                          <Text
                            style={[
                              styles.pillText,
                              event.private ? { color: '#7C2D12' } : { color: '#065F46' },
                            ]}
                          >
                            {event.private ? 'Private' : 'Public'}
                          </Text>
                        </View>
                        {isUpcoming ? (
                          <View style={[styles.pill, styles.pillSoon]}>
                            <Text style={[styles.pillText, { color: '#1D4ED8' }]}>Upcoming</Text>
                          </View>
                        ) : (
                          <View style={[styles.pill, styles.pillPast]}>
                            <Text style={[styles.pillText, { color: '#4B5563' }]}>Past</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>

                  {event.description ? (
                    <Text style={styles.eventDesc} numberOfLines={3}>
                      {event.description}
                    </Text>
                  ) : (
                    <Text style={[styles.eventDesc, { fontStyle: 'italic', color: MUTED }]}>
                      No description provided.
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

/* ========== Styles ========== */
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: BG, alignItems: 'center', paddingHorizontal: 16, paddingTop: 18 },
  center: { flex: 1, backgroundColor: BG, alignItems: 'center', justifyContent: 'center', padding: 16 },

  headerCard: {
    width: '100%',
    maxWidth: 1100,
    backgroundColor: CARD,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BORDER,
    paddingVertical: 18,
    paddingHorizontal: 18,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  hEyebrow: { color: MUTED, fontWeight: '800', letterSpacing: 0.5, marginBottom: 2, fontSize: 12 },
  hTitle: { color: TEXT, fontSize: 22, fontWeight: '900' },
  hSub: { color: MUTED, marginTop: 4, maxWidth: 640 },

  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  statNumber: { fontSize: 20, fontWeight: '900', color: TEXT },
  statLabel: { color: MUTED, fontSize: 12, marginTop: 2 },

  listContent: {
    paddingBottom: 80,
    alignItems: 'center',
  },

  eventsGrid: {
    width: '100%',
    maxWidth: 1100,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },

  card: {
    width: 'calc(33.333% - 8px)',
    minWidth: 320,
    backgroundColor: CARD,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },

  dateBadge: {
    width: 60,
    borderRadius: 14,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  dateDay: { fontSize: 20, fontWeight: '900', color: '#1D4ED8', lineHeight: 24 },
  dateMonth: { fontSize: 12, fontWeight: '700', color: '#4B5563', marginTop: 2 },

  emptyCard: {
    width: '100%',
    maxWidth: 1100,
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 22,
    alignSelf: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    marginTop: 6,
  },

  eventTitle: { color: TEXT, fontSize: 18, fontWeight: '800' },
  eventMeta: { color: MUTED, marginTop: 4 },
  eventDesc: { color: TEXT, marginTop: 10, lineHeight: 20 },

  eventTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },

  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillPublic: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  pillPrivate: { backgroundColor: '#FFF7ED', borderColor: '#FED7AA' },
  pillSoon: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  pillPast: { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB' },
  pillText: { fontWeight: '800', fontSize: 12 },

  btn: {
    backgroundColor: BRAND,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 130,
  },
  btnText: { color: '#fff', fontWeight: '700' },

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
  backBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    marginRight: 4,
  },
  backBtnText: { color: MUTED, fontWeight: '800' },
});