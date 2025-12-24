// frontend/app/Home2.jsx (or wherever your landing lives)
import React, { useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Platform,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { useRouter } from 'expo-router';

/* Theme */
const BRAND = '#232D4B';
const ACCENT = '#D67820';
const BG = '#eef1f5';
const CARD = '#ffffff';
const BORDER = '#E5E7EB';
const TEXT = '#0f172a';
const MUTED = '#64748b';

export default function Home2() {
  const { isAuthenticated, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && isAuthenticated) {
      // If already authenticated, go straight to logged-in homepage
      router.replace('/(tabs)/Logged_In/homepage');
    }
  }, [isAuthenticated, loading]);

  if (loading) {
    return (
      <View style={styles.loadingPage}>
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={styles.loadingText}>Checking your session…</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {/* Decorative top / bottom arcs */}
      <View style={styles.topArc} />
      <View style={styles.bottomArc} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.shell}>
          {/* Brand / hero card */}
          <View style={styles.heroCard}>
            <View style={styles.heroLeft}>
              <View style={styles.brandPill}>
                <Text style={styles.brandPillText}>HoosHub</Text>
              </View>
              <Text style={styles.heroTitle}>Student life, in one place.</Text>
              <Text style={styles.heroSubtitle}>
                Discover CIOs, browse events across Grounds, and keep up with announcements
                from the organizations you care about.
              </Text>

              <View style={styles.ctaRow}>
                <TouchableOpacity
                  style={styles.primaryCta}
                  activeOpacity={0.9}
                  onPress={() => router.push('/(tabs)/signup')}
                >
                  <Text style={styles.primaryCtaText}>Sign up with @virginia.edu</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryCta}
                  activeOpacity={0.9}
                  onPress={() => router.push('/(tabs)/login')}
                >
                  <Text style={styles.secondaryCtaText}>Log in</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.helperText}>
                Built for UVA students. Use your official @virginia.edu email to join.
              </Text>
            </View>

            {/* Fake “app preview” tile */}
            <View style={styles.heroRight}>
              <View style={styles.logoWrap}>
                <View style={styles.logoCircle}>
                  <Text style={styles.logoText}>HH</Text>
                </View>
                <Text style={styles.logoSubtitle}>HoosHub</Text>
                <Text style={styles.logoCaption}>CIOs • Events • Announcements</Text>
              </View>

              <View style={styles.previewCard}>
                <View style={styles.previewHeaderRow}>
                  <Text style={styles.previewTitle}>Today on HoosHub</Text>
                  <Text style={styles.previewBadge}>Preview</Text>
                </View>

                <View style={styles.previewItem}>
                  <Text style={styles.previewItemTag}>Event</Text>
                  <Text style={styles.previewItemTitle}>HackUVA info session</Text>
                  <Text style={styles.previewItemMeta}>Rice Hall • 7:00 PM</Text>
                </View>

                <View style={styles.previewItem}>
                  <Text style={styles.previewItemTag}>CIO</Text>
                  <Text style={styles.previewItemTitle}>Community Service Organization</Text>
                  <Text style={styles.previewItemMeta}>Volunteer opportunities this weekend</Text>
                </View>

                <View style={styles.previewItemLast}>
                  <Text style={styles.previewItemTag}>Announcement</Text>
                  <Text style={styles.previewItemTitle}>Exec applications now open</Text>
                  <Text style={styles.previewItemMeta}>Apply by Sunday at 11:59 PM</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Features section */}
          <View style={styles.featuresRow}>
            <View style={styles.featureCard}>
              <Text style={styles.featureIcon}>🧭</Text>
              <Text style={styles.featureTitle}>Discover CIOs</Text>
              <Text style={styles.featureBody}>
                Explore student orgs by interest, from tech & entrepreneurship to arts,
                culture, and service.
              </Text>
            </View>

            <View style={styles.featureCard}>
              <Text style={styles.featureIcon}>📅</Text>
              <Text style={styles.featureTitle}>Find events</Text>
              <Text style={styles.featureBody}>
                Browse public events, info sessions, and socials happening across Grounds.
              </Text>
            </View>

            <View style={styles.featureCard}>
              <Text style={styles.featureIcon}>🔔</Text>
              <Text style={styles.featureTitle}>Stay in the loop</Text>
              <Text style={styles.featureBody}>
                See announcements from your CIOs in one feed so you don’t miss deadlines.
              </Text>
            </View>
          </View>

          {/* Tiny footer text */}
          <View style={styles.footerNoteWrap}>
            <Text style={styles.footerNote}>
              This is a student-built prototype for UVA. Features and design are evolving
              as feedback comes in.
            </Text>
          </View>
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
  },
  scroll: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: Platform.OS === 'web' ? 32 : 24,
    paddingBottom: 40,
    alignItems: 'center',
  },
  shell: {
    width: '100%',
    maxWidth: 1100,
    gap: 16,
  },

  /* Decorative arcs */
  topArc: {
    position: 'absolute',
    top: -40,
    width: '130%',
    height: 180,
    backgroundColor: BRAND,
    borderBottomLeftRadius: 140,
    borderBottomRightRadius: 140,
    opacity: 0.98,
  },
  bottomArc: {
    position: 'absolute',
    bottom: -60,
    width: '130%',
    height: 220,
    backgroundColor: BRAND,
    borderTopLeftRadius: 180,
    borderTopRightRadius: 180,
    opacity: 0.95,
  },

  /* Loading */
  loadingPage: {
    flex: 1,
    backgroundColor: BG,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  loadingCard: {
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 18,
    minWidth: 260,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  loadingText: {
    marginTop: 8,
    color: MUTED,
  },

  /* Hero */
  heroCard: {
    backgroundColor: CARD,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 20,
    paddingVertical: 22,
    flexDirection: 'row',
    gap: 18,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  heroLeft: {
    flex: 1.1,
  },
  brandPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#E5E7EB',
    marginBottom: 6,
  },
  brandPillText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: TEXT,
    textTransform: 'uppercase',
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: TEXT,
  },
  heroSubtitle: {
    marginTop: 6,
    color: MUTED,
    maxWidth: 520,
    lineHeight: 20,
  },

  ctaRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  primaryCta: {
    flex: 1.2,
    backgroundColor: ACCENT,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCtaText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  secondaryCta: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BORDER,
  },
  secondaryCtaText: {
    color: BRAND,
    fontWeight: '700',
    fontSize: 14,
  },
  helperText: {
    marginTop: 8,
    color: MUTED,
    fontSize: 12,
  },

  heroRight: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  logoWrap: {
    alignItems: 'center',
    marginBottom: 4,
  },
  logoCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
  },
  logoText: {
    color: '#fff',
    fontWeight: '900',
    fontSize: 24,
  },
  logoSubtitle: {
    marginTop: 6,
    color: TEXT,
    fontWeight: '800',
  },
  logoCaption: {
    color: MUTED,
    fontSize: 12,
  },

  previewCard: {
    marginTop: 10,
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1f2937',
  },
  previewHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  previewTitle: {
    color: '#F9FAFB',
    fontWeight: '800',
    fontSize: 13,
  },
  previewBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#111827',
    color: '#E5E7EB',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  previewItem: {
    marginTop: 8,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#1f2937',
  },
  previewItemLast: {
    marginTop: 8,
    paddingTop: 6,
  },
  previewItemTag: {
    color: '#9CA3AF',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    fontWeight: '700',
  },
  previewItemTitle: {
    color: '#F9FAFB',
    fontWeight: '700',
    marginTop: 2,
    fontSize: 13,
  },
  previewItemMeta: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 2,
  },

  /* Features */
  featuresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  featureCard: {
    flex: 1,
    minWidth: 220,
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  featureIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: TEXT,
  },
  featureBody: {
    fontSize: 13,
    color: MUTED,
    marginTop: 4,
    lineHeight: 18,
  },

  footerNoteWrap: {
    marginTop: 10,
    alignItems: 'flex-start',
  },
  footerNote: {
    fontSize: 11,
    color: '#CBD5F5',
    backgroundColor: 'transparent',
  },
});
