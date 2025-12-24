// frontend/app/(tabs)/discover_CIOs.jsx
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
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';

const { width } = Dimensions.get('window');

const BRAND = '#232D4B';
const ACCENT = '#D67820';
const BG = '#eef1f5';
const CARD = '#ffffff';
const BORDER = '#E5E7EB';
const TEXT = '#0f172a';
const MUTED = '#6B7280';
const SKEL = '#e9edf3';

const API_CIOS = 'http://localhost:3000/api/cios';

const INTEREST_TAGS = [
  'Community Service','STEM','Entrepreneurship','Finance','Consulting','Marketing',
  'Product Management','Software','Cybersecurity','AI/ML','Data Science','Robotics',
  'Design/UX','Media/Film','Journalism','Performing Arts','Music','Theatre','Dance',
  'Culture/Identity','Language Exchange','Environmental','Sustainability',
  'Health & Wellness','Pre-Med','Pre-Law','Political Engagement','Debate',
  'Religious/Spiritual','Outdoor/Adventure','Esports/Gaming','Sports/Rec','Intramurals',
  'Professional Development','Networking','Mentorship','Startups','Public Speaking',
  'Hackathons','Volunteering','Philanthropy',
];

export default function DiscoverCIOs() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const isWide = width >= 900;

  // Safe back handler

  const [cios, setCios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [query, setQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState(new Set());

  const isMountedRef = useRef(true);

  async function load() {
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await fetch(API_CIOS);
      let data = null;
      try {
        data = await res.json();
      } catch {
        // ignore parse error
      }

      if (!res.ok) {
        const msg = `Server returned ${res.status} ${res.statusText}`;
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
        setCios(
          data
            .map((d, i) => (d ? { id: d.id ?? `cio_${i}`, ...d } : null))
            .filter(Boolean)
        );
      } else {
        setCios(
          Object.entries(data).map(([id, obj]) => ({
            id,
            ...(obj || {}),
          }))
        );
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

  useEffect(() => {
    isMountedRef.current = true;
    load();
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // base search-by-query results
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

  // filter by selected tags
  const filteredResults = useMemo(() => {
    if (!selectedTags || selectedTags.size === 0) return results;
    const sel = Array.from(selectedTags).map((s) => String(s).toLowerCase());
    return results.filter((c) => {
      const interests = Array.isArray(c?.interests)
        ? c.interests
        : Array.isArray(c?.tags)
        ? c.tags
        : [];
      if (!interests || interests.length === 0) return false;
      const lower = interests.map((x) => String(x).toLowerCase());
      return sel.some((s) => lower.includes(s));
    });
  }, [results, selectedTags]);

  const toggleTag = (t) =>
    setSelectedTags((prev) => {
      const n = new Set(prev);
      n.has(t) ? n.delete(t) : n.add(t);
      return n;
    });

  const clearSelections = () => setSelectedTags(new Set());

  const activeFilterCount = selectedTags.size;
  const hasQuery = query.trim().length > 0;

  if (loading) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={{ color: MUTED, marginTop: 8 }}>Loading CIOs…</Text>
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
          <TouchableOpacity style={[styles.btn, { marginTop: 12 }]} onPress={load}>
            <Text style={styles.btnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
      {/* Header */}
      <View style={styles.headerCard}>
        <View style={styles.headerLeftRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.hEyebrow}>Discover Public CIOs</Text>
            <Text style={styles.hTitle}>Find organizations that match your interests</Text>
            <Text style={styles.hSub}>
              Search by name or description, then refine using interest tags. When no filters are set,
              you’ll see every public CIO.
            </Text>
          </View>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{cios.length}</Text>
          <Text style={styles.statLabel}>
            Public CIO{cios.length === 1 ? '' : 's'} currently listed
          </Text>
        </View>
      </View>

      {/* Main layout: filters + results */}
      <View style={[styles.mainArea, isWide && styles.mainAreaWide]}>
        {/* Tools / filters */}
        <View style={[styles.toolsCard, isWide && styles.toolsCardWide]}>
          <Text style={styles.label}>Search</Text>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search CIOs (e.g., HackUVA, Service, Consulting)"
            style={styles.input}
            autoCapitalize="none"
            clearButtonMode={Platform.OS === 'ios' ? 'while-editing' : 'never'}
          />

          <View style={styles.tagsHeaderRow}>
            <Text style={[styles.label, { marginTop: 10 }]}>Browse by interests</Text>
            {activeFilterCount > 0 && (
              <TouchableOpacity onPress={clearSelections} style={styles.clearBtn} activeOpacity={0.9}>
                <Text style={styles.clearBtnText}>Clear filters</Text>
              </TouchableOpacity>
            )}
          </View>

          <ScrollView
            style={styles.tagBoard}
            contentContainerStyle={styles.tagBoardContent}
            showsVerticalScrollIndicator={false}
          >
            {INTEREST_TAGS.map((tag) => {
              const active = selectedTags.has(tag);
              return (
                <TouchableOpacity
                  key={tag}
                  onPress={() => toggleTag(tag)}
                  activeOpacity={0.9}
                  style={[styles.boardChip, active && styles.boardChipActive]}
                >
                  <Text style={[styles.boardChipText, active && styles.boardChipTextActive]}>{tag}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {(hasQuery || activeFilterCount > 0) && (
            <View style={styles.activeFiltersRow}>
              {hasQuery && (
                <View style={styles.filterPill}>
                  <Text numberOfLines={1} style={styles.filterPillText}>
                    Query: “{query.trim()}”
                  </Text>
                </View>
              )}
              {activeFilterCount > 0 && (
                <View style={styles.filterPill}>
                  <Text style={styles.filterPillText}>
                    Interests: {activeFilterCount}
                  </Text>
                </View>
              )}
              <View style={[styles.filterPill, styles.filterPillSoft]}>
                <Text style={[styles.filterPillText, { color: MUTED }]}>
                  Showing {filteredResults.length} of {cios.length}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Results */}
        <ScrollView
          style={[styles.results, isWide && styles.resultsWide]}
          contentContainerStyle={styles.resultsContent}
          showsVerticalScrollIndicator={false}
        >
          {filteredResults.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={{ color: TEXT, fontWeight: '700', fontSize: 16 }}>No matches</Text>
              <Text style={{ color: MUTED, marginTop: 6, textAlign: 'center' }}>
                Try adjusting the search text or clearing interest filters. When everything is cleared,
                all public CIOs will be shown.
              </Text>
            </View>
          ) : (
            filteredResults.map((cio) => (
              <TouchableOpacity
                key={cio.id}
                style={styles.cioCard}
                activeOpacity={0.9}
                onPress={() => {
                  // Always navigate to the public CIO profile when a CIO is clicked.
                  router.push(
                    `/(tabs)/Logged_In/CIO_profile?id=${encodeURIComponent(cio.id)}&from=${encodeURIComponent('/(tabs)/discover_CIOs')}`,
                  );
                }}
              >
                {cio.pfp ? (
                  <Image source={{ uri: cio.pfp }} style={styles.pfp} />
                ) : (
                  <View style={[styles.pfp, styles.pfpPlaceholder]}>
                    <View style={styles.pfpDot} />
                  </View>
                )}

                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={styles.cioName}>
                    {cio.name || 'Unnamed CIO'}
                  </Text>
                  <Text numberOfLines={2} style={styles.cioSub}>
                    {cio.tagline || cio.description || 'No description provided.'}
                  </Text>

                  {Array.isArray(cio?.tags) && cio.tags.length > 0 && (
                    <View style={styles.inlineTagsRow}>
                      {cio.tags.slice(0, 3).map((t) => (
                        <View key={t} style={styles.inlineTag}>
                          <Text style={styles.inlineTagText}>{t}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>

                <View style={styles.chevron}>
                  <Text style={{ color: MUTED, fontWeight: '900' }}>{'›'}</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: BG,
  },
  pageContent: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 20,
  },

  /* Header */
  headerCard: {
    width: '100%',
    maxWidth: 1100,
    backgroundColor: CARD,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 18,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeftRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    flex: 1,
  },
  hEyebrow: {
    color: MUTED,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 2,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  hTitle: { color: TEXT, fontSize: 20, fontWeight: '900' },
  hSub: { color: MUTED, marginTop: 4, maxWidth: 740, lineHeight: 20 },

  statCard: {
    minWidth: 210,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statNumber: { fontSize: 28, fontWeight: '900', color: TEXT, marginBottom: 2 },
  statLabel: { color: MUTED, fontWeight: '700', textAlign: 'center', fontSize: 13 },

  /* Layout */
  mainArea: {
    width: '100%',
    maxWidth: 1100,
    marginBottom: 12,
  },
  mainAreaWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },

  /* Tools */
  toolsCard: {
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    marginBottom: 10,
  },
  toolsCardWide: {
    width: 320,
    flexShrink: 0,
  },
  label: {
    color: MUTED,
    fontWeight: '800',
    letterSpacing: 0.5,
    fontSize: 12,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
  },
  tagsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  tagBoard: {
    marginTop: 6,
    maxHeight: 320,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#F9FAFB',
  },
  tagBoardContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  boardChip: {
    backgroundColor: '#F3F4F6',
    borderColor: BORDER,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  boardChipActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  boardChipText: { color: TEXT, fontWeight: '700', fontSize: 13 },
  boardChipTextActive: { color: '#065F46' },

  clearBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#0b1226',
  },
  clearBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },

  activeFiltersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  filterPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#F9FAFB',
  },
  filterPillSoft: { backgroundColor: '#F3F4F6' },
  filterPillText: { fontSize: 12, fontWeight: '700', color: TEXT },

  /* Results */
  results: {},
  resultsWide: {
    marginLeft: 4,
  },
  resultsContent: {
    paddingBottom: 100,
    gap: 12,
  },

  emptyCard: {
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 22,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    marginTop: 6,
  },

  cioCard: {
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pfp: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#ddd',
  },
  pfpPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pfpDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: SKEL },

  cioName: { color: TEXT, fontSize: 16, fontWeight: '800' },
  cioSub: { color: MUTED, marginTop: 4, fontSize: 13 },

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
    borderWidth: 1,
    borderColor: '#DBEAFE',
    backgroundColor: '#EFF6FF',
  },
  inlineTagText: { color: '#1E40AF', fontWeight: '700', fontSize: 11 },

  chevron: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },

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
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    marginRight: 6,
  },
  backBtnText: { color: MUTED, fontWeight: '800', fontSize: 12 },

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
});
