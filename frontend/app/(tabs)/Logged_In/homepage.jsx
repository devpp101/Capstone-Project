// frontend/app/(tabs)/Logged_In/homepage.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  ScrollView,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useAuth } from '../../../contexts/AuthContext';
import { useRouter, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';



const { width } = Dimensions.get('window');

/* ===== Theme ===== */
const BRAND = '#232D4B';
const ACCENT = '#D67820';
const CARD = '#ffffff';
const BORDER = '#e5e7eb';
const TEXT_DARK = '#0f172a';
const TEXT_MUTED = '#64748b';
const BG = '#eef1f5';
const SKEL = '#e9edf3';

function pad(n) {
  return String(n).padStart(2, '0');
}
function formatDate(ms) {
  if (!ms) return 'TBD';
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

export default function Homepage() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [rsvpEvents, setRsvpEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [announcements, setAnnouncements] = useState([]);
  const [loadingAnnouncements, setLoadingAnnouncements] = useState(true);

  useEffect(() => {
    if (user && token) {
      fetchRsvpEvents();
      fetchAnnouncements();
    }
  }, [user, token]);

  useFocusEffect(
    useCallback(() => {
      if (user && token) {
        fetchRsvpEvents();
        fetchAnnouncements();
      }
    }, [user, token])
  );

  async function fetchRsvpEvents() {
    setLoadingEvents(true);
    try { 
      const userId = await AsyncStorage.getItem('userId');
      if (!userId) {
        console.error('No userId found in AsyncStorage');
        setLoadingEvents(false);
        return;
      }
      const res = await fetch(`http://127.0.0.1:3000/api/events/user/${userId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setRsvpEvents(data.events || []);
      }
    } catch (e) {
      console.error('Failed to fetch RSVP events', e);
    } finally {
      setLoadingEvents(false);
    }
  }

  async function fetchAnnouncements() {
    setLoadingAnnouncements(true);
    try {
      const res = await fetch('http://127.0.0.1:3000/api/cios/feed/announcements', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setAnnouncements(data.announcements || []);
      }
    } catch (e) {
      console.error('Failed to fetch announcements', e);
    } finally {
      setLoadingAnnouncements(false);
    }
  }

  /* ===== Derived dashboard stats ===== */
  const upcomingCount = rsvpEvents.length;
  const fortyEightHoursAgo = Date.now() - (48 * 24 * 60 * 60 * 1000);
  const oneWeekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
  const announcementCount = useMemo(
    () => announcements.filter(a => a.postedAt >= fortyEightHoursAgo).length,
    [announcements]
  );
  const weeklyAnnouncements = useMemo(
    () => announcements.filter(a => a.postedAt >= oneWeekAgo),
    [announcements]
  );

  const firstName = user?.firstName || null;

  return (
    <View style={styles.page}>
      <ScrollView style={{ width: '100%' }} contentContainerStyle={styles.content}>
        {/* Header / Welcome & quick actions */}
        <View style={styles.headerCard}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.eyebrow}>Welcome back</Text>
            <Text style={styles.hTitle}>
              {firstName ? `${firstName}, here’s what’s next` : 'Welcome to HoosHub'}
            </Text>
            <Text style={styles.hSub}>
              Track events you’ve RSVPed to, see what your CIOs are posting, and jump into new
              organizations across Grounds.
            </Text>

            <View style={styles.heroMetaRow}>
              <View style={styles.heroMetricCard}>
                <Text style={styles.heroMetricLabel}>Upcoming events</Text>
                <Text style={styles.heroMetricValue}>{upcomingCount}</Text>
              </View>
              <View style={styles.heroMetricCardSoft}>
                <Text style={styles.heroMetricLabel}>CIO posts (48h)</Text>
                <Text style={styles.heroMetricValue}>{announcementCount}</Text>
              </View>
            </View>
          </View>

          <View style={styles.headerActionsCol}>
            <TouchableOpacity
              style={[styles.btn, styles.btnAccent, { width: '100%' }]}
              onPress={() => router.push('/(tabs)/Logged_In/Events')}
              activeOpacity={0.9}
            >
              <Text style={styles.btnText}>Find Events</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btn, styles.btnGhost, { width: '100%' }]}
              onPress={() => router.push('/(tabs)/Logged_In/CIOs')}
              activeOpacity={0.9}
            >
              <Text style={[styles.btnText, { color: TEXT_DARK }]}>Browse your CIOs</Text>
            </TouchableOpacity>

            <View style={styles.quickLinks}>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/discover_CIOs')}
                style={styles.quickLinkChipSoft}
                activeOpacity={0.85}
              >
                <Text style={styles.quickLinkTextSoft}>Explore CIO directory →</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* RSVPed Events */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Your upcoming events</Text>
          {upcomingCount > 0 && (
            <Text style={styles.sectionSubBold}>{upcomingCount} Event{upcomingCount === 1 ? '' : 's'} upcoming</Text>
          )}
        </View>

        {loadingEvents ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={BRAND} />
            <Text style={{ color: TEXT_MUTED, marginTop: 8 }}>Loading your events…</Text>
          </View>
        ) : rsvpEvents.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={{ color: TEXT_MUTED, textAlign: 'center' }}>
              You haven’t RSVPed to any events yet. When you RSVP, they’ll appear here with quick access.
            </Text>
            <TouchableOpacity
              style={[styles.btn, styles.btnAccent, { marginTop: 12 }]}
              onPress={() => router.push('/(tabs)/Logged_In/Events')}
            >
              <Text style={styles.btnText}>Browse Events</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={true}
            style={styles.horizontalScroll}
            contentContainerStyle={styles.horizontalContent}
          >
            {rsvpEvents.map((evt) => {
              const isRsvped = evt?.rsvp === true || evt?.isRsvped === true || evt?.attending === true;
              return (
                <View key={evt.id} style={styles.eventCard}>
                  <View style={styles.eventTopRow}>
                    <View style={styles.datePill}>
                      <Text style={styles.datePillMonth}>
                        {formatDate(evt.date).split('-')[1]
                          ? new Date(evt.date).toLocaleString('en-US', { month: 'short' }).toUpperCase()
                          : 'TBD'}
                      </Text>
                      <Text style={styles.datePillDay}>
                        {evt.date ? new Date(evt.date).getDate() : '–'}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.tagsRow}>
                        <View style={styles.cioTag}>
                          <Text style={styles.cioTagText}>{evt.cioName || 'Event'}</Text>
                        </View>
                        {isRsvped && (
                          <View style={styles.rsvpedTag}>
                            <Text style={styles.rsvpedTagText}>RSVPed</Text>
                          </View>
                        )}
                        {evt.private && !isRsvped && (
                          <View style={styles.privateTag}>
                            <Text style={styles.privateTagText}>Private • Not RSVP'd</Text>
                          </View>
                        )}
                        {!evt.private && !isRsvped && (
                          <View style={styles.publicNotRsvpTag}>
                            <Text style={styles.publicNotRsvpTagText}>Not RSVP'd</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.eventTitle} numberOfLines={2}>
                        {evt.title}
                      </Text>
                      <Text style={[styles.eventMeta, { marginBottom: 2 }]}>
                        {formatDate(evt.date)}
                      </Text>
                      <Text style={styles.eventMeta}>
                        {formatTime(evt.startTime)} – {formatTime(evt.endTime)}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={() =>
                      router.push(`/(tabs)/Logged_In/EventDetails?eventId=${evt.id}`)
                    }
                    activeOpacity={0.9}
                  >
                    <Text style={styles.primaryBtnText}>View details</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </ScrollView>
        )}

        {/* CIO feed */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>From your CIOs</Text>
          {weeklyAnnouncements.length > 0 && (
            <Text style={styles.sectionSubBold}>
              {weeklyAnnouncements.length} post{weeklyAnnouncements.length === 1 ? '' : 's'} in the last 7 days
            </Text>
          )}
        </View>

        {loadingAnnouncements ? (
          <View style={styles.feedWrap}>
            <FeedSkeleton />
            <FeedSkeleton />
            <FeedSkeleton />
          </View>
        ) : announcements.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={{ color: TEXT_MUTED, textAlign: 'center' }}>
              No announcements yet. Join a few CIOs to start seeing their posts here.
            </Text>
            <TouchableOpacity
              style={[styles.btn, styles.btnGhost, { marginTop: 12 }]}
              onPress={() => router.push('/(tabs)/Logged_In/CIOs')}
            >
              <Text style={[styles.btnText, { color: TEXT_DARK }]}>Browse CIOs</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.announcementsGrid}>
            {weeklyAnnouncements.map((ann) => (
              <AnnouncementCard key={ann.id} announcement={ann} router={router} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

/* ===== Announcement Card ===== */
function AnnouncementCard({ announcement, router }) {
  const timeAgo = (timestamp) => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return formatDate(timestamp); // fallback to exact date
  };

  return (
    <View style={styles.feedCard}>
      <View style={styles.feedHeader}>
        <View>
          <Text style={styles.cioName}>{announcement.cioName}</Text>
          <Text style={styles.timeText}>{timeAgo(announcement.postedAt)}</Text>
        </View>
        <View style={styles.feedBadge}>
          <Text style={styles.feedBadgeText}>Announcement</Text>
        </View>
      </View>

      <Text style={styles.announcementContent} numberOfLines={2}>{announcement.description}</Text>

      {announcement.media && announcement.media.type === 'image' && announcement.media.url && (
        <Image
          source={{ uri: announcement.media.url }}
          style={styles.announcementImage}
          resizeMode="cover"
        />
      )}

      <View style={styles.feedRow}>
        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() =>
            router.push(
              `/(tabs)/Logged_In/CIO_profile?id=${announcement.cioId}&from=${encodeURIComponent(
                '/(tabs)/Logged_In/homepage',
              )}`,
            )
          }
          activeOpacity={0.9}
        >
          <Text style={styles.secondaryBtnText}>View CIO</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/* ===== Elegant placeholders (skeletons) ===== */
function FeedSkeleton() {
  return (
    <View style={styles.feedCard}>
      <View style={styles.feedHeader}>
        <View style={[styles.skelLine, { width: 120 }]} />
        <View style={[styles.skelLine, { width: 70 }]} />
      </View>
      <View style={[styles.skelLine, { width: '82%', height: 14, marginBottom: 6 }]} />
      <View style={[styles.skelLine, { width: '64%', height: 14, marginBottom: 12 }]} />
      <View style={styles.feedRow}>
        <View style={[styles.secondaryBtn, styles.skelBtn]} />
        <View style={[styles.ghostBtn, styles.skelGhost]} />
      </View>
    </View>
  );
}

/* ===== Styles ===== */
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: BG, alignItems: 'center' },
  content: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 60,
    gap: 16,
    maxWidth: 1200,
    alignSelf: 'center',
  },

  headerCard: {
    width: '100%',
    backgroundColor: CARD,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
  },
  eyebrow: {
    color: TEXT_MUTED,
    fontWeight: '800',
    letterSpacing: 0.5,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  hTitle: { color: TEXT_DARK, fontSize: 22, fontWeight: '900', marginTop: 4 },
  hSub: { color: TEXT_MUTED, marginTop: 6, maxWidth: 720, lineHeight: 20 },

  heroMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  heroMetricCard: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    minWidth: 110,
  },
  heroMetricCardSoft: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: BORDER,
    minWidth: 110,
  },
  heroMetricLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: TEXT_MUTED,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  heroMetricValue: {
    fontSize: 18,
    fontWeight: '900',
    color: TEXT_DARK,
    marginTop: 2,
  },

  headerActionsCol: {
    width: width >= 900 ? 260 : 220,
    alignItems: 'stretch',
    gap: 8,
  },
  quickLinks: {
    marginTop: 6,
    gap: 6,
  },
  quickLinkChip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#0F172A',
  },
  quickLinkText: {
    color: '#E5E7EB',
    fontSize: 12,
    fontWeight: '700',
  },
  quickLinkChipSoft: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: BORDER,
  },
  quickLinkTextSoft: {
    color: TEXT_MUTED,
    fontSize: 12,
    fontWeight: '700',
  },

  // Sections
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 18, fontWeight: '900', color: TEXT_DARK },
  sectionSub: { fontSize: 13, color: TEXT_MUTED },
  sectionSubBold: { 
    fontSize: 13, 
    fontWeight: '700', 
    color: TEXT_DARK,
  },

  // Horizontal events
  horizontalScroll: { marginTop: 6, maxHeight: 220, marginHorizontal: -20, paddingHorizontal: 20 },
  horizontalContent: { alignItems: 'stretch', gap: 12, paddingRight: 20 },
  eventCard: {
    width: width >= 1100 ? 360 : width >= 800 ? 300 : Math.max(260, width * 0.82),
    backgroundColor: CARD,
    borderRadius: 14,
    padding: 16,
    paddingBottom: 18,
    borderWidth: 1,
    borderColor: BORDER,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    minHeight: 190,
  },
  eventTopRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  datePill: {
    width: 60,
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
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  cioTag: {
    alignSelf: 'flex-start',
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
  rsvpedTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#ECFDF3',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  rsvpedTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
  },
  privateTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  privateTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  publicNotRsvpTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#DBEAFE',
    borderWidth: 1,
    borderColor: '#93C5FD',
  },
  publicNotRsvpTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E40AF',
  },
  eventTitle: { fontSize: 16, fontWeight: '800', color: TEXT_DARK, marginBottom: 4 },
  eventMeta: { fontSize: 13, color: TEXT_MUTED, marginBottom: 2 },

  loadingBox: {
    padding: 40,
    alignItems: 'center',
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
  },
  emptyBox: {
    padding: 24,
    alignItems: 'center',
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
  },

  // Feed
  feedWrap: { gap: 10 },
  announcementsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  feedCard: {
    width: 'calc(33.333% - 8px)',
    minWidth: 280,
    backgroundColor: CARD,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: BORDER,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  feedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  feedRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  cioName: { fontSize: 13, fontWeight: '800', color: BRAND },
  timeText: { fontSize: 11, color: TEXT_MUTED, marginTop: 2 },
  feedBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  feedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  announcementContent: {
    fontSize: 13,
    color: TEXT_DARK,
    lineHeight: 18,
    marginTop: 2,
  },
  announcementImage: {
    width: '100%',
    height: 100,
    borderRadius: 8,
    marginTop: 8,
    backgroundColor: '#f3f4f6',
  },
  secondaryBtnText: { color: TEXT_DARK, fontWeight: '700' },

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
  ghostBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#f8fafc',
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BORDER,
  },
  primaryBtn: {
    backgroundColor: ACCENT,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  primaryBtnText: { color: '#fff', fontWeight: '700' },

  // Skeletons
  skelLine: { height: 12, borderRadius: 8, backgroundColor: SKEL },
  skelBtn: { height: 40, justifyContent: 'center' },
  skelGhost: { width: 80, height: 40 },
});
