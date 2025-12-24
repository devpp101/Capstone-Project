// frontend/app/(tabs)/Logged_In/discover_event.jsx
import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';

/* ===== Theme (match rest of app) ===== */
const BRAND = '#232D4B';
const ACCENT = '#D67820';
const BG = '#eef1f5';
const CARD = '#ffffff';
const BORDER = '#E5E7EB';
const TEXT = '#111827';
const MUTED = '#6B7280';

export default function DiscoverEvents() {
  const router = useRouter();

  const handleBack = () => {
    try {
      router.back();
    } catch {
      // if history is busted, we just politely do nothing
    }
  };

  return (
    <View style={styles.page}>
      {/* Header / hero */}
      <View style={styles.headerCard}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity onPress={handleBack} style={styles.backBtn} activeOpacity={0.8}>
            <Text style={styles.backBtnText}>← Back</Text>
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>Explore events</Text>
            <Text style={styles.title}>Browse events across campus</Text>
            <Text style={styles.subtitle}>
              Find meetups, info sessions, recruiting events, late-night socials, and everything CIOs are
              hosting around Grounds.
            </Text>

            <View style={styles.heroTagsRow}>
              <View style={styles.heroTag}>
                <Text style={styles.heroTagText}>Career & recruiting</Text>
              </View>
              <View style={styles.heroTag}>
                <Text style={styles.heroTagText}>Hackathons & tech</Text>
              </View>
              <View style={styles.heroTag}>
                <Text style={styles.heroTagText}>Service & volunteering</Text>
              </View>
              <View style={styles.heroTagSoft}>
                <Text style={styles.heroTagSoftText}>Social • Academic • Culture</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Primary actions */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={[styles.primaryAction, styles.actionLeft]}
            activeOpacity={0.9}
            onPress={() => {
              // TODO: wire to tags-based event filter
            }}
          >
            <Text style={styles.actionEyebrow}>Browse by tags</Text>
            <Text style={styles.actionTitle}>Filter events by interests</Text>
            <Text style={styles.actionBody}>
              Use your interest tags to surface events that actually align with what you signed up for.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.primaryAction, styles.actionRight]}
            activeOpacity={0.9}
            onPress={() => {
              // TODO: wire to global event search route
            }}
          >
            <Text style={styles.actionEyebrow}>Search events</Text>
            <Text style={styles.actionTitle}>Find a specific event</Text>
            <Text style={styles.actionBody}>
              Look up an event by name, CIO host, or topic once search is connected to the backend.
            </Text>
          </TouchableOpacity>
        </View>

        {/* Secondary CTA stripe */}
        <View style={styles.calloutStrip}>
          <Text style={styles.calloutTitle}>Coming soon</Text>
          <Text style={styles.calloutBody}>
            This page will become your central events hub: personalized recommendations, filters, and live
            RSVPs in one place.
          </Text>
        </View>
      </View>

      {/* Placeholder vertical list – future “featured events / categories” section */}
      <ScrollView
        style={styles.listScroll}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Example event groupings</Text>
          <Text style={styles.sectionSub}>
            Below are sample groupings to preview how curated collections might look once connected to real data.
          </Text>
        </View>

        {[...Array(8)].map((_, i) => (
          <View key={i} style={styles.verticalItem}>
            <View style={styles.datePill}>
              <Text style={styles.datePillMonth}>NOV</Text>
              <Text style={styles.datePillDay}>{10 + i}</Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.verticalTitle}>Sample event collection {i + 1}</Text>
              <Text style={styles.verticalBody}>
                Placeholder grouping for events sharing a theme, such as technical workshops, culture nights,
                service projects, or recruiting events.
              </Text>

              <View style={styles.inlineTagsRow}>
                <View style={styles.inlineTag}>
                  <Text style={styles.inlineTagText}>Evening</Text>
                </View>
                <View style={styles.inlineTag}>
                  <Text style={styles.inlineTagText}>On Grounds</Text>
                </View>
                <View style={styles.inlineTagSoft}>
                  <Text style={styles.inlineTagSoftText}>3–7 events</Text>
                </View>
              </View>
            </View>
          </View>
        ))}

        {/* Footer note */}
        <View style={styles.footerNote}>
          <Text style={styles.footerTitle}>Prototype state</Text>
          <Text style={styles.footerBody}>
            Once wired to the events API, this screen can list live events, allow filtering by tags and date,
            and deep-link into each Event Details page.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: BG,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 18,
  },

  /* Header / Hero */
  headerCard: {
    width: '100%',
    maxWidth: 1100,
    backgroundColor: CARD,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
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
    color: TEXT,
    fontSize: 22,
    fontWeight: '900',
  },
  subtitle: {
    color: MUTED,
    marginTop: 6,
    maxWidth: 680,
  },

  heroTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  heroTag: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  heroTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  heroTagSoft: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  heroTagSoftText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9A3412',
  },

  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  primaryAction: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
  },
  actionLeft: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  actionRight: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FED7AA',
  },
  actionEyebrow: {
    color: MUTED,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  actionTitle: {
    color: TEXT,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 6,
  },
  actionBody: {
    color: MUTED,
    marginTop: 4,
  },

  calloutStrip: {
    marginTop: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  calloutTitle: {
    color: '#1D4ED8',
    fontWeight: '800',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  calloutBody: {
    color: MUTED,
    marginTop: 4,
    fontSize: 13,
  },

  /* List section */
  listScroll: {
    width: '100%',
  },
  listContent: {
    width: '100%',
    maxWidth: 1100,
    alignSelf: 'center',
    paddingBottom: 72,
  },
  sectionHeaderRow: {
    marginBottom: 10,
  },
  sectionTitle: {
    color: TEXT,
    fontSize: 18,
    fontWeight: '900',
  },
  sectionSub: {
    color: MUTED,
    marginTop: 4,
  },

  verticalItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 14,
    marginTop: 10,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  datePill: {
    width: 52,
    borderRadius: 12,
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
  verticalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: TEXT,
  },
  verticalBody: {
    color: MUTED,
    marginTop: 4,
  },
  inlineTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  inlineTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: BORDER,
  },
  inlineTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: MUTED,
  },
  inlineTagSoft: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  inlineTagSoftText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#92400E',
  },

  footerNote: {
    marginTop: 20,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#F9FAFB',
  },
  footerTitle: {
    color: TEXT,
    fontWeight: '800',
    fontSize: 14,
  },
  footerBody: {
    color: MUTED,
    marginTop: 4,
    fontSize: 13,
  },

  backBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    marginRight: 6,
  },
  backBtnText: {
    color: MUTED,
    fontWeight: '800',
  },
});