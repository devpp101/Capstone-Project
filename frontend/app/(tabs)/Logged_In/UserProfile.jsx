// frontend/app/(tabs)/Logged_In/UserProfile.jsx
// Read-only profile view for other users (used by CIO owners to view RSVP attendees)

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  ScrollView,
  Linking,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../../contexts/AuthContext';

const { width } = Dimensions.get('window');

/* ===== Theme ===== */
const CARD_BG = '#ffffff';
const TEXT = '#111827';
const MUTED = '#4B5563';
const BRAND = '#232D4B';
const ACCENT = '#D67820';
const BORDER = '#E5E7EB';
const CHIP_BG = '#F3F4F6';
const BG = '#eef1f5';
const SKEL = '#e9edf3';

function resolveApiBase() {
  if (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/+$/, '') + '/api';
  }
  if (typeof window !== 'undefined') {
    const { host } = window.location;
    return `http://${host.split(':')[0]}:3000/api`;
  }
  return 'http://127.0.0.1:3000/api';
}
const API_BASE = resolveApiBase();

export default function UserProfile() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const { token } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userData, setUserData] = useState(null);

  const rawUserId = params?.userId ?? params?.id;
  const userId = Array.isArray(rawUserId) ? rawUserId[0] : rawUserId;

  useEffect(() => {
    if (!userId) {
      setError('No user ID provided');
      setLoading(false);
      return;
    }
    fetchUserData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const fetchUserData = async () => {
    try {
      setLoading(true);
      setError(null);

      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      console.log('Fetching user profile for userId:', userId);
      const res = await fetch(`${API_BASE}/users/${encodeURIComponent(userId)}`, { headers });

      if (!res.ok) {
        const errorText = await res.text().catch(() => '');
        console.error('Failed to fetch user:', res.status, errorText);
        throw new Error(`Failed to load user: ${res.status}`);
      }

      const data = await res.json();
      console.log('User data loaded:', data);
      setUserData(data);
    } catch (err) {
      console.error('Error fetching user:', err);
      setError(err.message || 'Failed to load user profile');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={{ marginTop: 10, color: MUTED }}>Loading profile…</Text>
        </View>
      </View>
    );
  }

  if (error || !userData) {
    return (
      <View style={styles.center}>
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Unable to load profile</Text>
          <Text style={styles.errorBody}>{error || 'User not found.'}</Text>
          <TouchableOpacity style={[styles.btn, { marginTop: 12 }]} onPress={() => router.back()}>
            <Text style={styles.btnText}>Go back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const initials =
    (
      (userData.firstName?.charAt(0) || '') +
      (userData.lastName?.charAt(0) || '')
    ).toUpperCase() || 'U';

  const roleLabel = userData.role === 'exec' ? 'CIO Executive' : 'Member';
  const hasLinks = !!(userData.links?.github || userData.links?.linkedin);
  const hasInterests = Array.isArray(userData.interests) && userData.interests.length > 0;
  const hasSkills = Array.isArray(userData.skills) && userData.skills.length > 0;

  const isWide = width >= 800;

  return (
    <View style={styles.page}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.headerCard}>
            <View style={styles.headerTopRow}>
              <Text style={styles.eyebrow}>Member profile</Text>
              <Text style={styles.headerSub}>
                Read-only view for event organizers and CIO executives.
              </Text>
            </View>

            <View
              style={[
                styles.headerMainRow,
                !isWide && { flexDirection: 'column', alignItems: 'flex-start', gap: 14 },
              ]}
            >
              <View style={styles.headerLeft}>
                <View style={styles.avatar}>
                  <Image
                    source={require('../../../assets/images/icon.png')}
                    resizeMode="cover"
                    style={styles.avatarImage}
                  />
                  <View style={styles.avatarOverlay}>
                    <Text style={styles.avatarInitials}>{initials}</Text>
                  </View>
                </View>

                <View style={styles.identity}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Text style={styles.nameText}>
                      {userData.firstName} {userData.lastName}
                    </Text>
                    <View style={styles.rolePill}>
                      <Text style={styles.rolePillText}>{roleLabel}</Text>
                    </View>
                  </View>
                  <Text style={styles.emailText}>{userData.email}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* About */}
          <View style={[styles.card, { marginTop: 18 }]}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>About</Text>
            </View>

            <View style={styles.descriptionBox}>
              <Text style={styles.descriptionLabel}>DESCRIPTION</Text>
              <Text style={styles.descriptionText}>
                {userData.description || '(No description provided)'}
              </Text>
            </View>
          </View>

          {/* Links */}
          {hasLinks && (
            <View style={[styles.card, { marginTop: 16 }]}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Links</Text>
              </View>

              <View style={styles.tagsWrap}>
                {userData.links?.github && (
                  <TouchableOpacity
                    onPress={() => Linking.openURL(userData.links.github)}
                    style={[styles.tagSaved, styles.linkChip]}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.linkText} numberOfLines={1} ellipsizeMode="middle">
                      {userData.links.github}
                    </Text>
                  </TouchableOpacity>
                )}
                {userData.links?.linkedin && (
                  <TouchableOpacity
                    onPress={() => Linking.openURL(userData.links.linkedin)}
                    style={[styles.tagSaved, styles.linkChip]}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.linkText} numberOfLines={1} ellipsizeMode="middle">
                      {userData.links.linkedin}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          {/* Interests */}
          {hasInterests && (
            <View style={[styles.card, { marginTop: 16 }]}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Interests</Text>
              </View>

              <View style={styles.tagsWrap}>
                {userData.interests.map((tag) => (
                  <View key={tag} style={styles.tagSaved}>
                    <Text style={styles.tagSavedText}>{tag}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Skills */}
          {hasSkills && (
            <View style={[styles.card, { marginTop: 16, marginBottom: 20 }]}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Skills</Text>
              </View>

              <View style={styles.tagsWrap}>
                {userData.skills.map((skill) => (
                  <View key={skill} style={[styles.tagSaved, styles.skillChip]}>
                    <Text style={styles.tagSavedText}>{skill}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/* Styles */
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: BG },
  scroll: { flex: 1 },
  scrollContent: { alignItems: 'center', paddingBottom: 60 },

  container: {
    width: '100%',
    maxWidth: 1100,
    paddingHorizontal: 20,
    paddingVertical: Platform.OS === 'web' ? 28 : 20,
  },

  /* Header */
  headerCard: {
    backgroundColor: CARD_BG,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: BORDER,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  headerTopRow: {
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingBottom: 8,
  },
  eyebrow: {
    color: MUTED,
    fontWeight: '800',
    letterSpacing: 0.5,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  headerSub: { color: MUTED, marginTop: 4, fontSize: 13 },
  headerMainRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },

  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#f3f4f6',
    backgroundColor: '#cbd5e1',
    position: 'relative',
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarOverlay: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(35,45,75,0.25)',
  },
  avatarInitials: { color: '#fff', fontSize: 26, fontWeight: '700' },

  identity: { marginLeft: 16, flexShrink: 1 },
  nameText: { color: TEXT, fontSize: 20, fontWeight: '800' },
  emailText: { color: MUTED, fontSize: 14, marginTop: 4 },

  rolePill: {
    backgroundColor: '#EAEFF6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D6DEEB',
  },
  rolePillText: { color: '#1F3A8A', fontWeight: '700', fontSize: 11 },

  /* Generic card */
  card: {
    backgroundColor: CARD_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    padding: 18,
  },
  cardHeader: {
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingBottom: 6,
  },
  cardTitle: { fontSize: 17, fontWeight: '700', color: TEXT },

  /* About */
  descriptionBox: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    padding: 14,
    backgroundColor: '#fafafa',
    minHeight: 80,
  },
  descriptionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: MUTED,
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  descriptionText: { fontSize: 15, color: TEXT, lineHeight: 21 },

  /* Tags / chips */
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  tagSaved: {
    backgroundColor: CHIP_BG,
    borderColor: BORDER,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  tagSavedText: { color: TEXT, fontWeight: '600', fontSize: 13 },
  linkChip: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  linkText: { color: TEXT, fontWeight: '600', maxWidth: 260, fontSize: 13 },
  skillChip: { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' },

  /* Loading / error */
  center: {
    flex: 1,
    backgroundColor: BG,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  loadingCard: {
    backgroundColor: CARD_BG,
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
  errorCard: {
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
    maxWidth: 320,
  },
  errorTitle: { fontSize: 16, fontWeight: '800', color: TEXT, marginBottom: 4 },
  errorBody: { fontSize: 14, color: MUTED, textAlign: 'center' },

  btn: {
    backgroundColor: BRAND,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  skelLine: { height: 12, borderRadius: 8, backgroundColor: SKEL },
});
