import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Image,
  ActivityIndicator,
  Platform,
  Dimensions,
  Alert,
  Modal,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../contexts/AuthContext';
import EditCioAdmin from '../../../components/EditCioAdmin';

const { width } = Dimensions.get('window');
const PILL_GAP = 12;
const PILL_PER_ROW = 3;
// allow pills to shrink down this far (px) before reducing the number
// of columns; lower value => keep more columns at small widths
const MIN_PILL_WIDTH = 200;
// Use percentage-based widths for responsive 3-per-row layout instead of a fixed pixel width
// const PILL_WIDTH = Math.floor((width - 40 - (PILL_GAP * (PILL_PER_ROW - 1))) / PILL_PER_ROW);

const BRAND = '#232D4B';
const ACCENT = '#D67820';
const BG = '#eef1f5';
const CARD = '#ffffff';
const BORDER = '#E5E7EB';
const TEXT = '#0f172a';
const MUTED = '#6B7280';
const SKEL = '#e9edf3';

// Admin: fetch ALL CIOs (no public filter). Must include Authorization header
const API_CIOS_ALL = 'http://localhost:3000/api/cios/all';
const API_BASE = 'http://localhost:3000/api';

export default function AdminTools() {
  const router = useRouter();
  const { token, isAdmin } = useAuth();

  // responsive columns: adjust number of columns and pill width on resize
  const [columns, setColumns] = useState(() => {
    const w = Dimensions.get('window').width;
    const calc = (w) => {
      // try largest column counts first and pick the largest that produces >= MIN_PILL_WIDTH
      for (let c = 3; c >= 1; c--) {
        const pw = Math.floor((w - 40 - (PILL_GAP * (c - 1))) / c);
        if (pw >= MIN_PILL_WIDTH) return c;
      }
      // fallback to 1 column if none meet the minimum
      return 1;
    };
    return calc(w);
  });
  const [pillWidth, setPillWidth] = useState(() => {
    const w = Dimensions.get('window').width;
    const cols = (function () {
      for (let c = 3; c >= 1; c--) {
        const pw = Math.floor((w - 40 - (PILL_GAP * (c - 1))) / c);
        if (pw >= MIN_PILL_WIDTH) return c;
      }
      return 1;
    })();
    return Math.floor((w - 40 - (PILL_GAP * (cols - 1))) / cols);
  });

  // measure the actual grid container width (more accurate than window width,
  // avoids gaps caused by scrollbars or surrounding padding). We'll compute
  // the largest number of columns such that each pill is >= MIN_PILL_WIDTH.
  const gridRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(null);

  const computeColumnsForWidth = (w) => {
    for (let c = 3; c >= 1; c--) {
      const pw = Math.floor((w - 40 - (PILL_GAP * (c - 1))) / c);
      if (pw >= MIN_PILL_WIDTH) return { columns: c, pillWidth: pw };
    }
    // If none meet the minimum, fall back to 1 column with computed width
    return { columns: 1, pillWidth: Math.floor((w - 40) / 1) };
  };

  useEffect(() => {
    const handler = ({ window }) => {
      // If we already have a measured container width, prefer that; otherwise
      // fall back to window width so initial layout can be computed.
      if (containerWidth) return;
      const w = window.width;
      const res = computeColumnsForWidth(w);
      setColumns(res.columns);
      setPillWidth(res.pillWidth);
    };
    Dimensions.addEventListener('change', handler);
    return () => {
      try { Dimensions.removeEventListener('change', handler); } catch (e) {}
    };
  }, [containerWidth]);

  // Promote form
  const [requests, setRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);

  // cross-platform alert helper: react-native Alert may be a no-op on web
  const showAlert = (title, message) => {
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.alert === 'function') {
        window.alert(`${title}${message ? '\n\n' + message : ''}`);
      } else {
        Alert.alert(title, message || '');
      }
    } catch (e) {
      try { console.warn('Alert failed', e); } catch (ee) {}
    }
  };

  // CIO discovery state (admin)
  const [cios, setCios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCio, setSelectedCio] = useState(null);
  const [query, setQuery] = useState('');
  const [addEventModalVisible, setAddEventModalVisible] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    if (isAdmin) loadAllCios();
    return () => { isMountedRef.current = false; };
  }, [isAdmin]);

  async function loadAllCios() {
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }
    try {
      let authToken = token || (await AsyncStorage.getItem('token'));
      if (!authToken) {
        if (isMountedRef.current) {
          setError('Missing admin token — please sign in as an admin');
          setCios([]);
          setLoading(false);
        }
        return;
      }

      const res = await fetch(API_CIOS_ALL, { headers: { Authorization: `Bearer ${authToken}` } });
      let data = null;
      try { data = await res.json(); } catch {}

      if (!res.ok) {
        const msg = data?.error || `Server returned ${res.status}`;
        if (isMountedRef.current) {
          setError(msg);
          setCios([]);
        }
        return;
      }

      if (!isMountedRef.current) return;
      if (!data) {
        setCios([]);
      } else if (Array.isArray(data)) {
        setCios(data.map((d, i) => (d ? { id: d.id ?? `cio_${i}`, ...d } : null)).filter(Boolean));
      } else {
        setCios(Object.entries(data).map(([id, obj]) => ({ id, ...(obj || {}) })));
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(err.message || String(err));
        setCios([]);
      }
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cios;
    return cios.filter((c) => {
      const name = (c.name || '').toLowerCase();
      const desc = (c.description || '').toLowerCase();
      const tagLine = (c.tagline || '').toLowerCase();
      return name.includes(q) || desc.includes(q) || tagLine.includes(q);
    });
  }, [cios, query]);

  const filteredResults = results;

  // Load pending CIO requests for admin review
  async function loadRequests() {
    setRequestsLoading(true);
    try {
      const authToken = token || (await AsyncStorage.getItem('token'));
      if (!authToken) {
        setRequests([]);
        return;
      }
      const res = await fetch(`${API_BASE}/requests?status=pending`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json().catch(() => []);
      if (!res.ok) {
        setRequests([]);
      } else {
        setRequests(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      setRequests([]);
    } finally {
      setRequestsLoading(false);
    }
  }

  useEffect(() => {
    if (isAdmin) loadRequests();
  }, [isAdmin]);

  async function decideRequest(id, action) {
    try {
      const authToken = token || (await AsyncStorage.getItem('token'));
      if (!authToken) return showAlert('Error', 'Missing admin token');
      let reason = '';
      if (action === 'declined') {
        reason = Platform.OS === 'web' ? (window.prompt('Reason for decline (optional)') || '') : '';
      }
      const res = await fetch(`${API_BASE}/requests/${encodeURIComponent(id)}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ status: action, reason }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        showAlert('Error', data?.error || `Failed (${res.status})`);
      } else {
        await loadRequests();
      }
    } catch (e) {
      showAlert('Error', e.message || 'Failed to update request');
    }
  }

  if (!isAdmin) {
    return (
      <View style={styles.center}>
        <Text style={styles.denied}>Access denied</Text>
        <Text style={styles.sub}>Only site administrators may access this page.</Text>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <Text style={styles.title}>Admin tools</Text>

      {/* Debug toast: shows when the Add Event modal state is active */}
      {addEventModalVisible && (
        <View style={styles.debugToast} pointerEvents="none">
          <Text style={styles.debugToastText}>Debug: AddEventModal visible for {selectedCio}</Text>
        </View>
      )}

      {/* CIO requests approval */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>CIO Requests</Text>
        <Text style={styles.desc}>Review and accept/decline CIO creation requests submitted by users.</Text>
        {requestsLoading ? (
          <ActivityIndicator />
        ) : requests.length === 0 ? (
          <Text style={{ color: MUTED }}>No pending requests.</Text>
        ) : (
          <View style={{ gap: 12 }}>
            {requests.map((r) => (
              <View key={r.id} style={styles.requestCard}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '800' }}>{r.name}</Text>
                  <Text style={{ color: MUTED, marginTop: 2 }}>{r.description || '(no description)'}</Text>
                  <Text style={{ color: MUTED, marginTop: 2 }}>
                    User: {r.firstName && r.lastName ? `${r.firstName} ${r.lastName}` : r.userId}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                  <TouchableOpacity onPress={() => decideRequest(r.id, 'accepted')} style={[styles.btn, styles.btnCompact, { backgroundColor: '#10B981' }]}>
                    <Text style={styles.btnText}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => decideRequest(r.id, 'declined')} style={[styles.btn, styles.btnCompact, { backgroundColor: '#EF4444' }]}>
                    <Text style={styles.btnText}>Decline</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Admin CIO discovery (copied UI) */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>All CIOs (admin)</Text>
        {loading ? (
          <ActivityIndicator />
        ) : error ? (
          <View>
            <Text style={{ color: '#B91C1C', fontWeight: '800' }}>Error</Text>
            <Text style={{ color: MUTED, marginTop: 6 }}>{error}</Text>
            <TouchableOpacity style={[styles.btn, { marginTop: 8 }]} onPress={loadAllCios}>
              <Text style={styles.btnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search CIOs (name, tagline, description)"
              style={styles.input}
              autoCapitalize="none"
            />

            <ScrollView
              style={{ marginTop: 12, height: 420 }}
              contentContainerStyle={{ paddingBottom: 8 }}
              showsVerticalScrollIndicator={true}
              nestedScrollEnabled
            >
              {filteredResults.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={{ color: TEXT, fontWeight: '700', fontSize: 16 }}>No matches</Text>
                  <Text style={{ color: MUTED, marginTop: 6 }}>Try adjusting the search text.</Text>
                </View>
              ) : (
                <View
                  ref={gridRef}
                  onLayout={(e) => {
                    try {
                      const w = e?.nativeEvent?.layout?.width;
                      if (!w || typeof w !== 'number') return;
                      // Avoid unnecessary state churn
                      if (Math.abs((containerWidth || 0) - w) < 2) return;
                      setContainerWidth(w);
                      const res = computeColumnsForWidth(w);
                      setColumns(res.columns);
                      setPillWidth(res.pillWidth);
                    } catch (err) {
                      // ignore measurement errors
                    }
                  }}
                  style={styles.pillGrid}
                >
                  {filteredResults.map((cio, i) => (
                    <TouchableOpacity
                      key={cio.id}
                      style={[
                        styles.pillItem,
                        // If we're in a single-column layout, let the item stretch to the
                        // container width to avoid leaving a large gap to the right
                        columns === 1
                          ? { width: '100%', marginRight: 0 }
                          : { width: pillWidth, marginRight: ((i + 1) % columns === 0) ? 0 : PILL_GAP },
                      ]}
                      activeOpacity={0.9}
                      onPress={() => {
                        try { console.log('[AdminTools] open AddEvent for CIO id:', cio.id); } catch (e) {}
                        setSelectedCio(cio.id);
                        setAddEventModalVisible(true);
                      }}
                    >
                      {cio.pfp ? (
                        <Image source={{ uri: cio.pfp }} style={styles.pillPfp} />
                      ) : (
                        <View style={[styles.pillPfp, styles.pfpPlaceholder]}><View style={styles.pfpDot} /></View>
                      )}
                      <Text numberOfLines={1} style={styles.pillName}>{cio.name || 'Unnamed CIO'}</Text>
                      <Text numberOfLines={2} style={styles.pillSub}>{cio.tagline || cio.description || ''}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </ScrollView>

            {addEventModalVisible && (
              <EditCioAdmin
                visible={!!addEventModalVisible}
                onClose={() => setAddEventModalVisible(false)}
                cioId={selectedCio}
                onSaved={async () => {
                  try { await loadAllCios(); } catch (e) {}
                  setAddEventModalVisible(false);
                }}
              />
            )}

            </View>
          )}
      </View>
    </View>
  );
}

// Render a direct overlay for web if Modal doesn't behave as expected
// (this is mounted outside the Modal component and uses fixed positioning)
export function NameOverlay({ visible, text, onClose }) {
  if (!visible) return null;
  console.log('[AdminTools] Rendering NameOverlay', text);
  return (
    <View style={styles.modalBackdrop} pointerEvents="auto">
      <View style={[styles.modalCard, { padding: 20, alignItems: 'center' }]}>
        <Text style={{ fontSize: 18, fontWeight: '800', marginBottom: 8 }}>{text}</Text>
        <TouchableOpacity style={[styles.btn, { marginTop: 8 }]} onPress={onClose}>
          <Text style={styles.btnText}>Close</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// Mount the overlay as a sibling export default won't render it automatically on web.
// We'll render it by attaching to window.__ADMINTOOLS_OVERLAY_ROOT if available in dev, else it will be included in DOM as normal.


const styles = StyleSheet.create({
  page: { flex: 1, padding: 20, backgroundColor: BG },
  title: { fontSize: 22, fontWeight: '800', color: '#1f2937', marginBottom: 8 },
  desc: { color: '#374151', marginBottom: 14 },
  section: { marginBottom: 18 },
  sectionTitle: { fontWeight: '800', marginBottom: 6 },
  formRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  input: { flex: 1, backgroundColor: '#fff', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: BORDER },
  btn: { backgroundColor: BRAND, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 8, marginLeft: 8 },
  btnCompact: { paddingVertical: 8, paddingHorizontal: 12 },
  btnText: { color: '#fff', fontWeight: '700' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  denied: { fontSize: 18, fontWeight: '700', color: '#b91c1c' },
  sub: { color: MUTED, marginTop: 6 },
  tagPill: { backgroundColor: '#fff', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 16, borderWidth: 1, borderColor: BORDER, marginRight: 8 },
  tagPillActive: { backgroundColor: ACCENT, borderColor: ACCENT },
  tagText: { color: MUTED, fontSize: 13 },
  emptyCard: { padding: 18, backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: BORDER, marginTop: 8 },
  requestCard: { paddingVertical: 10, paddingHorizontal: 12, backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: BORDER, gap: 4 },
  cioCard: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: BORDER },
  pfp: { width: 56, height: 56, borderRadius: 10, marginRight: 12 },
  pillGrid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', alignContent: 'flex-start' },
  pillItem: { backgroundColor: '#fff', padding: 8, borderRadius: 12, marginBottom: 12, borderWidth: 1, borderColor: BORDER, alignItems: 'center', minWidth: 0, flexShrink: 1 },
  pillPfp: { width: 56, height: 56, borderRadius: 8, marginBottom: 8 },
  pillName: { fontWeight: '800', textAlign: 'center' },
  pillSub: { color: MUTED, fontSize: 12, textAlign: 'center', marginTop: 4 },
  pfpPlaceholder: { backgroundColor: SKEL, justifyContent: 'center', alignItems: 'center' },
  pfpDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#fff' },
  cioName: { fontWeight: '800' },
  cioSub: { color: MUTED, marginTop: 4 },
  chevron: { marginLeft: 10 },
  cioCardDetail: { marginTop: 12, padding: 14, backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: BORDER },
  cioCardTitle: { fontSize: 18, fontWeight: '900' },
  cioTag: { color: MUTED, marginTop: 6, fontStyle: 'italic' },
  cioDesc: { marginTop: 8, color: TEXT },
  execRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  modalBackdrop: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999, backgroundColor: 'rgba(15, 23, 42, 0.65)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  modalCard: { width: '100%', maxWidth: 720, backgroundColor: CARD, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: BORDER, shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  label: { fontWeight: '700', marginBottom: 6 },
  toggle: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#D1D5DB' },
  toggleOn: { backgroundColor: '#10B981', borderColor: '#10B981' },
  debugToast: {
    position: 'fixed',
    top: 20,
    right: 20,
    zIndex: 100000,
    backgroundColor: ACCENT,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
  },
  debugToastText: { color: '#fff', fontWeight: '800' },
});
