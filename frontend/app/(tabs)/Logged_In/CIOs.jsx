// app/(tabs)/Logged_In/CIOs.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../contexts/AuthContext';

/* =========================
   Theme / helpers
   ========================= */
const BRAND = '#232D4B';
const BG_BODY = '#eef1f5';
const CARD_BG = '#ffffff';
const BORDER = '#E5E7EB';
const TEXT_DARK = '#111827';
const TEXT_MUTED = '#6B7280';
const SKEL = '#e9edf3';

function resolveApiBase() {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/+$/, '') + '/api';
  }
  if (typeof window !== 'undefined') {
    const { host } = window.location;
    return `http://${host.split(':')[0]}:3000/api`;
  }
  return 'http://127.0.0.1:3000/api';
}

const API_BASE = resolveApiBase();

export default function CIOs() {
  const { token, isAuthenticated, user, logout } = useAuth();
  const router = useRouter();
  const [cios, setCios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const isMountedRef = useRef(true);

  const listTitle = useMemo(() => {
    if (isAuthenticated) return 'CIOs you belong to';
    return 'Recently added CIOs';
  }, [isAuthenticated]);

  const listSubtitle = useMemo(() => {
    if (isAuthenticated) {
      return 'Jump into the organizations you are part of. To create a new CIO, submit a request, wait for admin approval, then create from that approved request.';
    }
    return 'Browse a snapshot of active CIOs. Log in to see your memberships and request a new CIO for approval.';
  }, [isAuthenticated]);

  const goToBrowseCIOs = () => {
    router.push('/(tabs)/discover_CIOs');
  };

  async function load() {
    setError(null);
    setLoading(true);
    try {
      const url = isAuthenticated ? `${API_BASE}/cios/mine` : `${API_BASE}/cios`;
      const headers = isAuthenticated && token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(url, { headers });
      let data = null;
      try {
        data = await res.json();
      } catch (e) {
        // ignore JSON parse errors and handle via status below
      }

      if (res.status === 401 || (data && data.error && String(data.error).toLowerCase().includes('invalid token'))) {
        try {
          if (typeof logout === 'function') await logout();
        } catch (e) {
          // ignore logout failure
        }
        if (isMountedRef.current) setError('Session expired. Please log in again.');
        try {
          router.replace('/(tabs)/login');
        } catch (e) {
          // ignore navigation failure
        }
        return;
      }

      if (!res.ok) {
        if (isMountedRef.current) {
          setError(data?.error || `Server returned ${res.status}`);
          setCios([]);
        }
        return;
      }

      let list = [];
      if (Array.isArray(data)) {
        list = data.map((d, i) => (d ? { id: d.id ?? `cio_${i}`, ...d } : null)).filter(Boolean);
      } else if (data && typeof data === 'object') {
        list = Object.entries(data).map(([id, obj]) => ({ id, ...(obj || {}) }));
      }

      if (isAuthenticated && user?.id) {
        const uid = user.id;
        list = list.filter((c) => !c?.members || Object.prototype.hasOwnProperty.call(c.members, uid) || c?.isMember);
      }

      if (isMountedRef.current) setCios(list);
    } catch (err) {
      if (isMountedRef.current) {
        setError(err?.message || 'Failed to load CIOs');
        setCios([]);
      }
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }

  useEffect(() => {
    isMountedRef.current = true;
    load();
    return () => {
      isMountedRef.current = false;
    };
  }, [isAuthenticated, token]);

  if (loading) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingCard}>
          <Text style={{ color: TEXT_MUTED, fontSize: 14, fontWeight: '600' }}>Loading your CIOs…</Text>
          <ActivityIndicator style={{ marginTop: 10 }} color={BRAND} />
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingCard}>
          <Text style={{ color: '#B91C1C', fontWeight: '800', fontSize: 16 }}>Something went wrong</Text>
          <Text style={{ color: TEXT_MUTED, marginTop: 8, textAlign: 'center' }}>{error}</Text>
          <TouchableOpacity style={[styles.btn, { marginTop: 14 }]} onPress={load}>
            <Text style={styles.btnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const totalCount = cios.length;

  return (
    <View style={styles.page}>
      <View style={styles.headerCard}>
        <View style={styles.headerTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.hEyebrow}>CIO management</Text>
            <Text style={styles.hTitle}>{listTitle}</Text>
            <Text style={styles.hSub}>{listSubtitle}</Text>

            <View style={styles.heroMetaRow}>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillLabel}>Total CIOs</Text>
                <Text style={styles.heroPillValue}>{totalCount}</Text>
              </View>
            </View>
          </View>

          <View style={styles.headerActionsCol}>
            <TouchableOpacity
              style={[styles.btn, styles.btnAccent]}
              onPress={goToBrowseCIOs}
              activeOpacity={0.9}
            >
              <Text style={styles.btnText}>Browse all CIOs</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <ScrollView style={{ width: '100%' }} contentContainerStyle={{ paddingBottom: 80 }}>
        {cios.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ color: TEXT_DARK, fontWeight: '700', fontSize: 16 }}>No CIOs found</Text>
            <Text style={{ color: TEXT_MUTED, marginTop: 6, textAlign: 'center', maxWidth: 420 }}>
              When you create or join a CIO, it will appear here so you can quickly manage its profile,
              events, and announcements.
            </Text>
            <TouchableOpacity
              style={[styles.btn, styles.btnAccent, { marginTop: 14 }]}
              onPress={goToBrowseCIOs}
            >
              <Text style={styles.btnText}>Browse all CIOs</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ gap: 12, alignItems: 'center' }}>
            {cios.map((cio) => {
              const memberCount =
                typeof cio.memberCount === 'number'
                  ? cio.memberCount
                  : cio.members
                  ? Object.keys(cio.members).length
                  : null;
              const memberEntry = user?.id && cio.members ? cio.members[user.id] : null;
              const roleLabel = memberEntry?.role === 'owner' ? 'Owner' : memberEntry?.role || null;

              const initials = (cio.name || '').split(' ')
                .map((part) => part[0])
                .filter(Boolean)
                .slice(0, 2)
                .join('')
                .toUpperCase();

              return (
                <TouchableOpacity
                  key={cio.id}
                  style={styles.card}
                  activeOpacity={0.88}
                  onPress={() =>
                    router.push(
                      `/(tabs)/Logged_In/CIO_profile?id=${cio.id}&from=${encodeURIComponent(
                        '/(tabs)/Logged_In/CIOs',
                      )}`,
                    )
                  }
                >
                  <View style={styles.cardTopRow}>
                    <View style={styles.avatarWrap}>
                      {cio.pfp ? (
                        <Image source={{ uri: cio.pfp }} style={styles.pfp} />
                      ) : (
                        <View style={[styles.pfp, styles.pfpPlaceholder]}>
                          <Text style={styles.pfpInitials}>{initials || 'CIO'}</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.cardTextCol}>
                      <View style={styles.cardTitleRow}>
                        <Text numberOfLines={1} style={styles.cioTitle}>
                          {cio.name || 'Unnamed CIO'}
                        </Text>
                        {roleLabel ? (
                          <View style={styles.rolePill}>
                            <Text style={styles.rolePillText}>{roleLabel}</Text>
                          </View>
                        ) : null}
                      </View>

                      {cio.tagline ? (
                        <Text numberOfLines={1} style={styles.cioTagline}>
                          {cio.tagline}
                        </Text>
                      ) : null}

                      <Text numberOfLines={2} style={styles.cioDesc}>
                        {cio.description || 'No description provided.'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardMetaRow}>
                    {cio.public ? (
                      <View style={[styles.pill, styles.pillPublic]}>
                        <Text style={[styles.pillText, { color: '#065F46' }]}>Public</Text>
                      </View>
                    ) : (
                      <View style={[styles.pill, styles.pillPrivate]}>
                        <Text style={[styles.pillText, { color: '#7C2D12' }]}>Private</Text>
                      </View>
                    )}

                    {memberCount !== null ? (
                      <Text style={styles.metaText}>{memberCount} members</Text>
                    ) : (
                      <Text style={styles.metaText}>Members not available</Text>
                    )}

                    <View style={styles.metaDot} />
                    <Text style={styles.metaText}>Tap to open profile</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

/* =========================
   Styles
   ========================= */
const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: BG_BODY,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 18,
  },

  /* Header / hero */
  headerCard: {
    width: '100%',
    maxWidth: 1100,
    backgroundColor: CARD_BG,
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
    gap: 16,
  },
  hEyebrow: {
    color: TEXT_MUTED,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 2,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  hTitle: {
    color: TEXT_DARK,
    fontSize: 22,
    fontWeight: '900',
  },
  hSub: {
    color: TEXT_MUTED,
    marginTop: 4,
    maxWidth: 720,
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
    color: TEXT_MUTED,
    fontSize: 11,
    fontWeight: '700',
  },
  heroPillValue: {
    color: TEXT_DARK,
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },
  headerActionsCol: {
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
  },

  /* Buttons */
  btn: {
    backgroundColor: BRAND,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
  },
  btnAccent: {
    backgroundColor: BRAND,
  },
  btnGhost: {
    backgroundColor: '#E5E7EB',
  },
  btnText: {
    color: '#ffffff',
    fontWeight: '700',
  },

  /* Cards */
  card: {
    width: '100%',
    maxWidth: 1100,
    backgroundColor: CARD_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 14,
    alignSelf: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  emptyCard: {
    width: '100%',
    maxWidth: 1100,
    backgroundColor: CARD_BG,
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

  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  avatarWrap: {
    width: 56,
    height: 56,
  },
  pfp: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: SKEL,
  },
  pfpPlaceholder: {
    borderRadius: 28,
    backgroundColor: SKEL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pfpInitials: {
    color: TEXT_MUTED,
    fontWeight: '800',
    fontSize: 18,
  },
  cardTextCol: {
    flex: 1,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cioTitle: {
    color: TEXT_DARK,
    fontSize: 16,
    fontWeight: '800',
    flexShrink: 1,
  },
  cioTagline: {
    color: TEXT_MUTED,
    marginTop: 2,
  },
  cioDesc: {
    color: TEXT_DARK,
    marginTop: 6,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillPublic: {
    backgroundColor: '#ECFDF3',
    borderColor: '#BBF7D0',
  },
  pillPrivate: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FED7AA',
  },
  pillText: {
    fontWeight: '700',
  },
  metaText: {
    color: TEXT_MUTED,
  },
  metaDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D1D5DB',
  },

  rolePill: {
    backgroundColor: '#EAEFF6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D6DEEB',
  },
  rolePillText: { color: '#1F3A8A', fontWeight: '700', fontSize: 12 },

  center: {
    flex: 1,
    backgroundColor: BG_BODY,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingCard: {
    backgroundColor: CARD_BG,
    padding: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    width: 280,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
});
