import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Modal, TextInput, TouchableOpacity, StyleSheet, Platform, Image, Alert, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../contexts/AuthContext';

// Minimal admin editor for a CIO: update description only.
export default function EditCioAdmin({ visible, onClose, cioId, onSaved }) {
  const { user, token: authToken } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [tagline, setTagline] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [interestsInput, setInterestsInput] = useState(''); // comma separated
  const [selectedSection, setSelectedSection] = useState('general');
  const [eventsList, setEventsList] = useState([]);
  const [announcementsList, setAnnouncementsList] = useState([]);
  const [membersList, setMembersList] = useState([]); // { uid, role, user }
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [autoFixedOwners, setAutoFixedOwners] = useState(false);
  const [addEmail, setAddEmail] = useState('');
  const [execEmail, setExecEmail] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [pendingDeleteEvents, setPendingDeleteEvents] = useState([]);
  const [pendingDeleteAnnouncements, setPendingDeleteAnnouncements] = useState([]);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [selectedAnnouncementId, setSelectedAnnouncementId] = useState(null);
  const [showEventPicker, setShowEventPicker] = useState(false);
  const [showAnnPicker, setShowAnnPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [pfpInput, setPfpInput] = useState(''); // typed URL
  const [pfpPreview, setPfpPreview] = useState(''); // preview URL / dataURL
  const fileInputRef = useRef(null);

  const API_BASE = 'http://localhost:3000/api';

  // Interest catalog (kept in sync with CIO_profile.jsx)
  const ALL_INTEREST_TAGS = [
    'Community Service', 'STEM', 'Entrepreneurship', 'Finance', 'Consulting', 'Marketing',
    'Product Management', 'Software', 'Cybersecurity', 'AI/ML', 'Data Science', 'Robotics',
    'Design/UX', 'Media/Film', 'Journalism', 'Performing Arts', 'Music', 'Theatre',
    'Dance', 'Culture/Identity', 'Language Exchange', 'Environmental', 'Sustainability',
    'Health & Wellness', 'Pre-Med', 'Pre-Law', 'Political Engagement', 'Debate',
    'Religious/Spiritual', 'Outdoor/Adventure', 'Esports/Gaming', 'Sports/Rec', 'Intramurals',
    'Professional Development', 'Networking', 'Mentorship', 'Startups', 'Public Speaking',
    'Hackathons', 'Volunteering', 'Philanthropy',
  ];

  const [selectedTags, setSelectedTags] = useState(new Set());

  // load member list (resolve user info for each member uid)
  async function loadMembers() {
    setMembersLoading(true);
    try {
      // eslint-disable-next-line no-console
      console.debug('[EditCioAdmin] loadMembers called', { cioId, selectedSection });
      const token = await AsyncStorage.getItem('token');
      const cioRes = await fetch(`${API_BASE}/cios/${encodeURIComponent(cioId)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!cioRes.ok) {
        // eslint-disable-next-line no-console
        console.warn('[EditCioAdmin] failed to fetch CIO', cioRes.status, cioRes.statusText);
        setMembersList([]);
        return;
      }
      const cioData = await cioRes.json().catch(() => null);
      // eslint-disable-next-line no-console
      console.debug('[EditCioAdmin] got CIO data', cioData && { memberCount: cioData && cioData.members ? Object.keys(cioData.members).length : 0 });
      const membersMap = cioData?.members || {};
      const ids = Object.keys(membersMap || {});
      if (ids.length === 0) {
        setMembersList([]);
        return;
      }
      // Fetch user info in bulk to avoid N requests
      let users = [];
      try {
        const endpoints = [
          { method: 'POST', url: `${API_BASE}/auth/users/batch`, body: { ids } },
          { method: 'POST', url: `${API_BASE}/users/batch`, body: { ids } },
          { method: 'GET', url: `${API_BASE}/auth/users?ids=${encodeURIComponent(ids.join(','))}` },
          { method: 'GET', url: `${API_BASE}/users?ids=${encodeURIComponent(ids.join(','))}` },
        ];

        for (const ep of endpoints) {
          try {
            const opts = { method: ep.method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) } };
            if (ep.method === 'POST') {
              opts.headers = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
              opts.body = JSON.stringify(ep.body || {});
            }
            // eslint-disable-next-line no-console
            console.debug('[EditCioAdmin] trying users endpoint', ep.method, ep.url);
            const r = await fetch(ep.url, opts);
            if (!r.ok) {
              // eslint-disable-next-line no-console
              console.debug('[EditCioAdmin] users endpoint responded non-ok', r.status, ep.url);
              continue;
            }

            const contentType = r.headers.get('content-type') || '';
            if (!contentType.toLowerCase().includes('application/json')) {
              // eslint-disable-next-line no-console
              console.warn('[EditCioAdmin] users endpoint did not return JSON', ep.url, contentType);
              // try to read text for debugging but skip as data
              try {
                const txt = await r.text();
                // eslint-disable-next-line no-console
                console.debug('[EditCioAdmin] users endpoint text response (truncated)', txt && txt.substring(0, 200));
              } catch (e) {}
              continue;
            }

            const d = await r.json().catch(() => null);
            if (!d) continue;

            // Accept several shapes: { users: [...] } or [...] or { uidMap: { id: user } }
            if (Array.isArray(d)) {
              users = d;
            } else if (Array.isArray(d.users)) {
              users = d.users;
            } else if (d.users && typeof d.users === 'object') {
              users = Object.values(d.users);
            } else if (d.uidMap && typeof d.uidMap === 'object') {
              users = Object.values(d.uidMap);
            } else {
              // unknown json shape — try to guess
              const maybeArray = Object.values(d).filter((v) => Array.isArray(v)).shift();
              if (Array.isArray(maybeArray)) users = maybeArray;
            }

            // if we got something usable, stop trying further endpoints
            if (users && users.length > 0) {
              // eslint-disable-next-line no-console
              console.debug('[EditCioAdmin] users resolved from', ep.url, 'count', users.length);
              break;
            }
          } catch (innerE) {
            // eslint-disable-next-line no-console
            console.warn('[EditCioAdmin] error calling users endpoint', innerE && innerE.message);
            continue;
          }
        }
      } catch (e) {
        console.warn('User fetch failed', e);
      }

      // If bulk endpoints didn't return users (404 or not implemented on server),
      // fall back to fetching each user individually via GET /api/users/:id which the backend exposes.
      if ((!users || users.length === 0) && Array.isArray(ids) && ids.length > 0) {
        try {
          // eslint-disable-next-line no-console
          console.debug('[EditCioAdmin] falling back to per-id GET for users', ids.length);
          const token2 = token;
          const perIdPromises = ids.map(async (id) => {
            try {
              const r = await fetch(`${API_BASE}/users/${encodeURIComponent(id)}`, {
                headers: token2 ? { Authorization: `Bearer ${token2}` } : {},
              });
              if (!r.ok) {
                // eslint-disable-next-line no-console
                console.debug('[EditCioAdmin] per-id fetch failed', id, r.status);
                return { id, missing: true };
              }
              const d = await r.json().catch(() => null);
              if (!d) return { id, missing: true };
              // Ensure we return an object shaped like the batch endpoints
              return { id: d.uid || d.id || id, ...d };
            } catch (e) {
              // eslint-disable-next-line no-console
              console.warn('[EditCioAdmin] per-id fetch error', id, e && e.message);
              return { id, missing: true };
            }
          });

          const perIdResults = await Promise.all(perIdPromises);
          users = perIdResults.filter(Boolean);
          // eslint-disable-next-line no-console
          console.debug('[EditCioAdmin] per-id users fetched', users.length);
        } catch (e) {
          // eslint-disable-next-line no-console
          console.warn('[EditCioAdmin] per-id batch fallback failed', e && e.message);
        }
      }

      const usersById = {};
      users.forEach((u) => {
        if (!u || typeof u !== 'object') return;
        usersById[u.id] = u;
      });
      // Map members to user info
      const members = ids.map((id) => {
        const user = usersById[id] || {};
        return {
          uid: id,
          role: membersMap[id],
          user,
        };
      });
      setMembersList(members);
    } catch (e) {
      setMembersList([]);
    } finally {
      setMembersLoading(false);
    }
  }

  // reset auto-fix flag when opening a new CIO or toggling visibility so we can run it again if needed
  useEffect(() => {
    setAutoFixedOwners(false);
  }, [visible, cioId]);

  // Load CIO details when opening the modal so fields are prefilled
  useEffect(() => {
    if (!visible || !cioId) return;
    let cancelled = false;

    (async () => {
      try {
        setError(null);
        setSelectedSection('general');
        setSelectedEventId(null);
        setSelectedAnnouncementId(null);
        setPendingDeleteEvents([]);
        setPendingDeleteAnnouncements([]);
        setShowEventPicker(false);
        setShowAnnPicker(false);

        const token = await AsyncStorage.getItem('token');
        const res = await fetch(`${API_BASE}/cios/${encodeURIComponent(cioId)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await res.json().catch(() => null);
        if (cancelled) return;

        if (!res.ok || !data) {
          setError(data?.error || `Failed to load CIO (${res.status || 'error'})`);
          return;
        }

        setName(data.name || '');
        setDescription(data.description || data.desc || '');
        setTagline(data.tagline || data.tagLine || '');
        setIsPublic(data.public === true || data.public === 'true');
        const tags = Array.isArray(data.interests)
          ? data.interests.filter((t) => typeof t === 'string' && ALL_INTEREST_TAGS.includes(t))
          : [];
        setSelectedTags(new Set(tags));
        setInterestsInput(tags.join(', '));

        const existingPfp = data.pfp || data.photo || data.photoURL || data.photoUrl;
        if (existingPfp) {
          setPfpPreview(existingPfp);
          setPfpInput(existingPfp);
        } else {
          setPfpPreview('');
          setPfpInput('');
        }
      } catch (e) {
        if (!cancelled) setError(e.message || String(e));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [visible, cioId]);

  // Fetch events and announcements when Media section is selected
  useEffect(() => {
    if (!visible) return;
    if (selectedSection !== 'media') return;

    let aborted = false;
    (async () => {
      setLoadingMedia(true);
      try {
        // fetch events for this CIO
        const uid = user?.id || user?.uid || user?.userId || 'anonymous';
        const token = authToken || (await AsyncStorage.getItem('token')) || null;
        const evRes = await fetch(`${API_BASE}/cios/${encodeURIComponent(cioId)}/events/${encodeURIComponent(uid)}` , {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (evRes.ok) {
          const evData = await evRes.json().catch(() => []);
          const normalizeTs = (v) => {
            if (v === null || v === undefined) return null;
            const n = Number(v);
            if (Number.isNaN(n)) return null;
            return n < 1e12 ? n * 1000 : n; // convert seconds to ms if needed
          };
          const formatted = Array.isArray(evData)
            ? evData.map((e) => ({
                ...e,
                date: normalizeTs(e.date),
                startTime: normalizeTs(e.startTime),
                endTime: normalizeTs(e.endTime),
              }))
            : [];
          if (!aborted) setEventsList(formatted);
        } else {
          if (!aborted) setEventsList([]);
        }

        // fetch announcements (we can reuse the CIO GET which includes announcements map)
        const cioRes = await fetch(`${API_BASE}/cios/${encodeURIComponent(cioId)}`);
        if (cioRes.ok) {
          const cioData = await cioRes.json().catch(() => null);
          const anns = cioData?.announcements
            ? Object.entries(cioData.announcements).map(([k, v]) => ({ id: k, ...(v || {}) }))
            : [];
          const sorted = anns.sort((a, b) => (b.postedAt || 0) - (a.postedAt || 0));
          if (!aborted) setAnnouncementsList(sorted);
        } else {
          if (!aborted) setAnnouncementsList([]);
        }
      } catch (e) {
        console.error('Failed to load media lists', e);
        if (!aborted) {
          setEventsList([]);
          setAnnouncementsList([]);
        }
      } finally {
        if (!aborted) setLoadingMedia(false);
      }
    })();

    return () => {
      aborted = true;
    };
  }, [visible, selectedSection, cioId]);

  // helper to reload media lists from server (used for undo pending deletes)
  async function reloadMedia() {
    try {
      setLoadingMedia(true);
      const uid = user?.id || user?.uid || user?.userId || 'anonymous';
      const token = authToken || (await AsyncStorage.getItem('token')) || null;
      const evRes = await fetch(`${API_BASE}/cios/${encodeURIComponent(cioId)}/events/${encodeURIComponent(uid)}` , {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (evRes.ok) {
        const evData = await evRes.json().catch(() => []);
        const normalizeTs = (v) => {
          if (v === null || v === undefined) return null;
          const n = Number(v);
          if (Number.isNaN(n)) return null;
          return n < 1e12 ? n * 1000 : n;
        };
        setEventsList(
          Array.isArray(evData)
            ? evData.map((e) => ({
                ...e,
                date: normalizeTs(e.date),
                startTime: normalizeTs(e.startTime),
                endTime: normalizeTs(e.endTime),
              }))
            : []
        );
      } else {
        setEventsList([]);
      }

      const cioRes = await fetch(`${API_BASE}/cios/${encodeURIComponent(cioId)}`);
      if (cioRes.ok) {
        const cioData = await cioRes.json().catch(() => null);
        const anns = cioData?.announcements ? Object.entries(cioData.announcements).map(([k, v]) => ({ id: k, ...(v || {}) })) : [];
        setAnnouncementsList(anns.sort((a, b) => (b.postedAt || 0) - (a.postedAt || 0)));
      } else {
        setAnnouncementsList([]);
      }
    } catch (e) {
      console.warn('Failed to reload media', e);
    } finally {
      setLoadingMedia(false);
    }
  }

  // Fetch members when Members section is selected
  useEffect(() => {
    if (!visible) return;
    if (selectedSection !== 'members') return;
    let aborted = false;
    (async () => {
      await loadMembers();
      if (aborted) return;
    })();
    return () => {
      aborted = true;
    };
  }, [visible, selectedSection, cioId]);

  // derive selected objects when ids change
  const selectedEvent = eventsList.find((e) => e.id === selectedEventId) || null;
  const selectedAnnouncement = announcementsList.find((a) => a.id === selectedAnnouncementId) || null;

  // Queue event delete locally; actual API calls happen on Save
  async function handleDeleteEvent(evId) {
    if (!evId) return;
    const doDelete = Platform.OS === 'web' ? window.confirm('Mark this event for deletion? It will be deleted when you click Save.') : await new Promise((res) => Alert.alert('Delete event', 'Mark this event for deletion? It will be deleted when you click Save.', [{ text: 'Cancel', onPress: () => res(false) }, { text: 'Mark for delete', style: 'destructive', onPress: () => res(true) }]));
    if (!doDelete) return;
    // add to pending and remove from local list/UI immediately
    setPendingDeleteEvents((prev) => Array.from(new Set([...prev, evId])));
    setEventsList((prev) => prev.filter((e) => e.id !== evId));
    setSelectedEventId(null);
  }

  // Queue announcement delete locally; actual API calls happen on Save
  async function handleDeleteAnnouncement(annId) {
    if (!annId) return;
    const doDelete = Platform.OS === 'web' ? window.confirm('Mark this announcement for deletion? It will be deleted when you click Save.') : await new Promise((res) => Alert.alert('Delete announcement', 'Mark this announcement for deletion? It will be deleted when you click Save.', [{ text: 'Cancel', onPress: () => res(false) }, { text: 'Mark for delete', style: 'destructive', onPress: () => res(true) }]));
    if (!doDelete) return;
    setPendingDeleteAnnouncements((prev) => Array.from(new Set([...prev, annId])));
    setAnnouncementsList((prev) => prev.filter((a) => a.id !== annId));
    setSelectedAnnouncementId(null);
  }

  function formatMemberName(member) {
    const unwrap = (obj) => {
      if (!obj || typeof obj !== 'object') return obj;
      if (obj.data && typeof obj.data === 'object') return obj.data;
      if (obj.profile && typeof obj.profile === 'object') return obj.profile;
      if (obj.user && typeof obj.user === 'object') return obj.user;
      return obj;
    };

    const uRaw = member?.user || {};
    const u = unwrap(uRaw) || {};

    const first = u.firstName || u.first_name || u.first || u.given_name || '';
    const last = u.lastName || u.last_name || u.last || u.family_name || '';
    const nameParts = `${first} ${last}`.trim();
    if (nameParts) return nameParts;

    if (u.name) return u.name;
    if (u.displayName) return u.displayName;
    if (u.fullName) return u.fullName;

    // try to derive from email local-part
    const maybeEmail = extractEmailFromUser(u);
    if (maybeEmail) {
      const local = String(maybeEmail).split('@')[0] || maybeEmail;
      const prettified = local.replace(/[._]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      return prettified || maybeEmail;
    }

    if (u.id) return u.id;
    if (u.uid) return u.uid;
    return member.uid || String(member?.uid || '');
  }

  function formatMemberSubtitle(member) {
    const unwrap = (obj) => {
      if (!obj || typeof obj !== 'object') return obj;
      if (obj.data && typeof obj.data === 'object') return obj.data;
      if (obj.profile && typeof obj.profile === 'object') return obj.profile;
      if (obj.user && typeof obj.user === 'object') return obj.user;
      return obj;
    };
    const u = unwrap(member?.user || {}) || {};
    const email = extractEmailFromUser(u) || u.email || u.emailAddress || u.mail;
    if (email) return email;
    if (u.id) return u.id;
    if (u.uid) return u.uid;
    return member.uid || '';
  }

  function extractEmailFromUser(u) {
    if (!u || typeof u !== 'object') return null;
    const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
    const candidates = [u];
    if (u.data && typeof u.data === 'object') candidates.push(u.data);
    if (u.profile && typeof u.profile === 'object') candidates.push(u.profile);
    if (u.user && typeof u.user === 'object') candidates.push(u.user);
    for (const c of candidates) {
      if (!c || typeof c !== 'object') continue;
      const possible = ['email', 'emailAddress', 'mail', 'email_address', 'uid', 'id'];
      for (const k of possible) {
        if (typeof c[k] === 'string' && EMAIL_RE.test(c[k])) return c[k];
      }
      for (const val of Object.values(c)) {
        if (typeof val === 'string' && EMAIL_RE.test(val)) return val;
        if (Array.isArray(val)) {
          for (const item of val) {
            if (item && typeof item === 'object') {
              for (const v of Object.values(item)) {
                if (typeof v === 'string' && EMAIL_RE.test(v)) return v;
              }
            }
            if (typeof item === 'string' && EMAIL_RE.test(item)) return item;
          }
        }
      }
    }
    return null;
  }

  // Small subcomponent to render a member row and log the user's data when rendered
  function MemberRow({ m }) {
    useEffect(() => {
      try {
        // eslint-disable-next-line no-console
        console.debug('[EditCioAdmin] render member', m?.uid, m?.user || m);
      } catch (e) {}
    }, [m]);

    return (
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderColor: '#F1F5F9' }}>
        <View>
          <Text style={{ fontWeight: '700' }}>{formatMemberName(m)}</Text>
          <Text style={{ color: '#6B7280' }}>{formatMemberSubtitle(m)} {m.role === 'owner' ? ' (owner)' : ''}</Text>
        </View>
        {m.role === 'owner' ? null : (
          <TouchableOpacity
            onPress={async () => {
              setActionLoading(true);
              try {
                const token = await AsyncStorage.getItem('token');
                const res = await fetch(`${API_BASE}/cios/${encodeURIComponent(cioId)}/members/${m.uid}`, {
                  method: 'DELETE',
                  headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                });
                const d = await res.json().catch(() => null);
                if (!res.ok) setError(d?.error || `Failed (${res.status})`);
                else await loadMembers();
              } catch (e) {
                setError(String(e));
              } finally {
                setActionLoading(false);
              }
            }}
            style={[styles.btn, { backgroundColor: '#EF4444' }]}
          >
            <Text style={styles.btnText}>Remove</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  async function handleSave() {
    setLoading(true);
    setError(null);
    try {
      const token = await AsyncStorage.getItem('token');

      // First, perform any pending deletions for media (events and announcements)
      if ((pendingDeleteEvents && pendingDeleteEvents.length > 0) || (pendingDeleteAnnouncements && pendingDeleteAnnouncements.length > 0)) {
        // delete events first
        for (const evId of pendingDeleteEvents || []) {
          try {
            const r = await fetch(`${API_BASE}/events/${encodeURIComponent(evId)}`, {
              method: 'DELETE',
              headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
            });
            if (!r.ok) {
              const d = await r.json().catch(() => null);
              throw new Error(d?.error || `Failed to delete event ${evId} (${r.status})`);
            }
          } catch (e) {
            setError(String(e));
            setLoading(false);
            return;
          }
        }

        // delete announcements
        for (const annId of pendingDeleteAnnouncements || []) {
          try {
            const r = await fetch(`${API_BASE}/cios/${encodeURIComponent(cioId)}/announcements/${encodeURIComponent(annId)}`, {
              method: 'DELETE',
              headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
            });
            if (!r.ok) {
              const d = await r.json().catch(() => null);
              throw new Error(d?.error || `Failed to delete announcement ${annId} (${r.status})`);
            }
          } catch (e) {
            setError(String(e));
            setLoading(false);
            return;
          }
        }

        // clear pending lists after successful deletes
        setPendingDeleteEvents([]);
        setPendingDeleteAnnouncements([]);
      }

  // continue to build payload and PATCH CIO
  const payload = { description };
      if (typeof name === 'string' && name.trim().length > 0) payload.name = name.trim();
      if (typeof tagline === 'string') payload.tagline = tagline.trim();
      if (typeof isPublic === 'boolean') payload.public = isPublic;
      // prefer selectedTags (preset list). Fall back to comma input if present.
      const tagsArr = Array.from(selectedTags || []);
      if (tagsArr.length > 0) {
        payload.interests = tagsArr;
      } else if (typeof interestsInput === 'string' && interestsInput.trim().length > 0) {
        payload.interests = interestsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .filter((t) => ALL_INTEREST_TAGS.includes(t));
      }
      // prefer explicit preview (file/dataURL) if present, otherwise URL typed by admin
      if (pfpPreview) payload.pfp = pfpPreview;
      else if (pfpInput) payload.pfp = pfpInput;
      const res = await fetch(`${API_BASE}/cios/${encodeURIComponent(cioId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || `Failed (${res.status})`);
        setLoading(false);
        return;
      }
      onSaved?.(data || null);
      onClose?.();
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  function handleWebFileSelect() {
    if (fileInputRef.current) fileInputRef.current.click();
  }

  // web-only helper to turn selected file into data URL preview
  function handleFileChangeWeb(e) {
    const f = e?.target?.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPfpPreview(reader.result);
      setPfpInput('');
    };
    reader.onerror = () => {
      setError('Failed to read image file');
    };
    reader.readAsDataURL(f);
  }

  if (!visible) return null;

  const content = (
    <View style={styles.backdrop} pointerEvents="auto">
      <ScrollView
        style={{ width: '100%' }}
        contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 }}
      >
        <View style={styles.card}>
        <Text style={styles.title}>Edit CIO</Text>
        <Text style={styles.sub}>CIO id: {String(cioId)}</Text>

        {/* Two side-by-side section buttons (web + native) */}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          <TouchableOpacity
            onPress={() => setSelectedSection('general')}
            style={[
              styles.btn,
              { backgroundColor: selectedSection === 'general' ? '#2563EB' : '#E5E7EB', paddingHorizontal: 12, paddingVertical: 8 },
            ]}
          >
            <Text style={{ color: selectedSection === 'general' ? '#fff' : '#111', fontWeight: '700' }}>General</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setSelectedSection('media')}
            style={[
              styles.btn,
              { backgroundColor: selectedSection === 'media' ? '#2563EB' : '#E5E7EB', paddingHorizontal: 12, paddingVertical: 8 },
            ]}
          >
            <Text style={{ color: selectedSection === 'media' ? '#fff' : '#111', fontWeight: '700' }}>Media</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setSelectedSection('members')}
            style={[
              styles.btn,
              { backgroundColor: selectedSection === 'members' ? '#2563EB' : '#E5E7EB', paddingHorizontal: 12, paddingVertical: 8 },
            ]}
          >
            <Text style={{ color: selectedSection === 'members' ? '#fff' : '#111', fontWeight: '700' }}>Members</Text>
          </TouchableOpacity>
        </View>

        {/* GENERAL section */}
        {selectedSection === 'general' && (
          <>
            <Text style={{ fontWeight: '700', marginBottom: 6 }}>Name</Text>
            <TextInput value={name} onChangeText={setName} placeholder="CIO name" style={styles.input} />

            <Text style={{ fontWeight: '700', marginTop: 8, marginBottom: 6 }}>Description</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Short description"
              style={[styles.input, { minHeight: 100 }]}
              multiline
            />
            <Text style={{ fontWeight: '700', marginTop: 8, marginBottom: 6 }}>Tagline</Text>
            <TextInput value={tagline} onChangeText={setTagline} placeholder="Short tagline" style={styles.input} />
            <Text style={{ fontWeight: '700', marginTop: 8, marginBottom: 6 }}>Interests</Text>
            <Text style={{ color: '#6B7280', marginBottom: 6 }}>Choose from the preset interests below. Only these tags are allowed.</Text>
            <ScrollView style={{ maxHeight: 160 }} contentContainerStyle={{ paddingVertical: 6 }}>
              <View style={styles.tagsWrap}>
                {ALL_INTEREST_TAGS.map((tag) => {
                  const selected = selectedTags.has(tag);
                  return (
                    <TouchableOpacity
                      key={tag}
                      onPress={() => {
                        setSelectedTags((prev) => {
                          const next = new Set(prev);
                          if (next.has(tag)) next.delete(tag);
                          else next.add(tag);
                          return next;
                        });
                      }}
                      style={[styles.tagOption, selected && styles.tagOptionSelected]}
                    >
                      <Text style={[styles.tagOptionText, selected && styles.tagOptionTextSelected]}>{tag}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 8 }}>
              <Text style={{ fontWeight: '700' }}>Public</Text>
              <TouchableOpacity onPress={() => setIsPublic((v) => !v)} style={[styles.btn, { backgroundColor: isPublic ? '#10B981' : '#6B7280' }] }>
                <Text style={styles.btnText}>{isPublic ? 'Yes' : 'No'}</Text>
              </TouchableOpacity>
            </View>

             {/* Delete CIO button for admins */}
             <View style={{ marginTop: 24, alignItems: 'flex-end' }}>
               <TouchableOpacity
                 style={[styles.btn, { backgroundColor: '#B91C1C', minWidth: 140 }]}
                 onPress={async () => {
                   const ok = Platform.OS === 'web'
                     ? window.confirm('Are you sure you want to permanently delete this CIO and all its events, announcements, and memberships? This cannot be undone.')
                     : await new Promise((res) => Alert.alert('Delete CIO', 'Are you sure you want to permanently delete this CIO and all its events, announcements, and memberships? This cannot be undone.', [{ text: 'Cancel', onPress: () => res(false) }, { text: 'Delete', style: 'destructive', onPress: () => res(true) }]));
                   if (!ok) return;
                   try {
                     const token = await AsyncStorage.getItem('token');
                     const res = await fetch(`${API_BASE}/cios/${encodeURIComponent(cioId)}`, {
                       method: 'DELETE',
                       headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                     });
                     if (!res.ok) {
                       const txt = await res.text();
                       Alert.alert('Delete failed', txt);
                       return;
                     }
                     Alert.alert('CIO deleted', 'CIO and all related data have been deleted.');
                      try { onSaved?.(); } catch (e) {}
                      onClose?.();
                   } catch (e) {
                     Alert.alert('Delete failed', e.message || String(e));
                   }
                 }}
               >
                 <Text style={styles.btnText}>Delete CIO</Text>
               </TouchableOpacity>
             </View>
          </>
        )}

        {/* MEDIA section */}
        {selectedSection === 'media' && (
          <>
            {(pendingDeleteEvents.length > 0 || pendingDeleteAnnouncements.length > 0) && (
              <View style={{ padding: 8, borderWidth: 1, borderColor: '#FEE2E2', backgroundColor: '#FFF1F2', borderRadius: 8, marginBottom: 12 }}>
                <Text style={{ fontWeight: '700', color: '#991B1B' }}>Pending deletions</Text>
                <Text style={{ color: '#991B1B' }}>{pendingDeleteEvents.length} event(s), {pendingDeleteAnnouncements.length} announcement(s) marked for deletion. They'll be removed when you click Save.</Text>
                <View style={{ flexDirection: 'row', marginTop: 8 }}>
                  <TouchableOpacity onPress={async () => { setPendingDeleteEvents([]); setPendingDeleteAnnouncements([]); await reloadMedia(); }} style={[styles.btn, { backgroundColor: '#6B7280' }]}>
                    <Text style={styles.btnText}>Undo pending</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            <Text style={{ fontWeight: '700', marginTop: 8, marginBottom: 6 }}>Profile picture</Text>
            {pfpPreview ? (
              Platform.OS === 'web' ? (
                <img src={pfpPreview} alt="pfp" style={{ width: 96, height: 96, borderRadius: 12, objectFit: 'cover', marginBottom: 8 }} />
              ) : (
                <Image source={{ uri: pfpPreview }} style={{ width: 96, height: 96, borderRadius: 12, marginBottom: 8 }} />
              )
            ) : (
              <View style={{ width: 96, height: 96, borderRadius: 12, backgroundColor: '#F3F4F6', marginBottom: 8, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#6B7280' }}>No photo</Text>
              </View>
            )}

            <TextInput
              value={pfpInput}
              onChangeText={(t) => {
                setPfpInput(t);
                setPfpPreview('');
              }}
              placeholder="Profile picture URL (or upload on web)"
              style={styles.input}
            />
            {Platform.OS === 'web' ? (
              <>
                <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFileChangeWeb} />
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                  <TouchableOpacity onPress={handleWebFileSelect} style={[styles.btn, { backgroundColor: '#10B981' }]}>
                    <Text style={styles.btnText}>Choose file (web)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={async () => {
                      // reset media server-side
                      try {
                        const token = await AsyncStorage.getItem('token');
                        const res = await fetch(`${API_BASE}/cios/${encodeURIComponent(cioId)}/resetMedia`, {
                          method: 'PATCH',
                          headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                        });
                        if (res.ok) {
                          setPfpPreview('');
                          setPfpInput('');
                        } else {
                          const d = await res.json().catch(() => null);
                          setError(d?.error || `Reset failed (${res.status})`);
                        }
                      } catch (e) {
                        setError(String(e));
                      }
                    }}
                    style={[styles.btn, { backgroundColor: '#EF4444' }]}
                  >
                    <Text style={styles.btnText}>Reset photo</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <Text style={{ color: '#6B7280', marginBottom: 8 }}>Upload is supported on web; use URL on native.</Text>
            )}
          </>
        )}

        {/* MEMBERS section */}
        {selectedSection === 'members' && (
          <>
            <Text style={{ fontWeight: '800', marginBottom: 8 }}>Change CIO Executive</Text>
            <Text style={{ color: '#6B7280', marginBottom: 6 }}>
              Current owner: {membersList.find((m) => m.role === 'owner')?.user?.email || '(none)'}
            </Text>
            <TextInput value={execEmail} onChangeText={setExecEmail} placeholder="owner@virginia.edu" style={styles.input} />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <TouchableOpacity
                onPress={async () => {
                  setActionLoading(true);
                  try {
                    const token = await AsyncStorage.getItem('token');
                    const res = await fetch(`${API_BASE}/cios/${encodeURIComponent(cioId)}/setExecutive`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                      body: JSON.stringify({ email: execEmail.trim().toLowerCase() }),
                    });
                    const d = await res.json().catch(() => null);
                    if (!res.ok) {
                      setError(d?.error || `Failed (${res.status})`);
                    } else {
                      // refresh members
                      await loadMembers();
                    }
                  } catch (e) {
                    setError(String(e));
                  } finally {
                    setActionLoading(false);
                  }
                }}
                style={[styles.btn, { backgroundColor: '#2563EB' }]}
              >
                <Text style={styles.btnText}>{actionLoading ? 'Working…' : 'Set Executive'}</Text>
              </TouchableOpacity>
            </View>

            <Text style={{ fontWeight: '800', marginBottom: 8 }}>Add user by email</Text>
            <TextInput value={addEmail} onChangeText={setAddEmail} placeholder="user@virginia.edu" style={styles.input} />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <TouchableOpacity
                onPress={async () => {
                  setActionLoading(true);
                  try {
                    const token = await AsyncStorage.getItem('token');
                    const res = await fetch(`${API_BASE}/cios/${encodeURIComponent(cioId)}/addMember`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                      body: JSON.stringify({ email: addEmail.trim().toLowerCase() }),
                    });
                    const d = await res.json().catch(() => null);
                    if (!res.ok) setError(d?.error || `Failed (${res.status})`);
                    else {
                      setAddEmail('');
                      await loadMembers();
                    }
                  } catch (e) {
                    setError(String(e));
                  } finally {
                    setActionLoading(false);
                  }
                }}
                style={[styles.btn, { backgroundColor: '#10B981' }]}
              >
                <Text style={styles.btnText}>{actionLoading ? 'Adding…' : 'Add'}</Text>
              </TouchableOpacity>
            </View>

            <Text style={{ fontWeight: '800', marginBottom: 8 }}>Kick users</Text>
            <TextInput value={memberSearch} onChangeText={setMemberSearch} placeholder="Search members by name or email" style={styles.input} />
            {membersLoading ? (
              <Text style={{ color: '#6B7280' }}>Loading members…</Text>
            ) : membersList.length === 0 ? (
              <Text style={{ color: '#6B7280' }}>No members</Text>
            ) : (
              <View style={{ maxHeight: 220, overflow: 'auto', marginBottom: 12 }}>
                {membersList
                  .filter((m) => (memberSearch || '').trim().length === 0 || `${m.user?.firstName || ''} ${m.user?.lastName || ''} ${m.user?.email || ''}`.toLowerCase().includes(memberSearch.toLowerCase()))
                  .map((m) => (
                    <MemberRow key={m.uid} m={m} />
                  ))}
              </View>
            )}
          </>
        )}

        {/* MEDIA lists: events and announcements */}
        {selectedSection === 'media' && (
          <>
            <Text style={{ fontWeight: '800', marginTop: 12, marginBottom: 8 }}>Events</Text>
            {loadingMedia ? (
              <Text style={{ color: '#6B7280', marginBottom: 8 }}>Loading…</Text>
            ) : eventsList.length === 0 ? (
              <Text style={{ color: '#6B7280', marginBottom: 8 }}>No events found for this CIO.</Text>
            ) : (
              <>
                {/* Picker: web uses <select>, native uses toggle list */}
                {Platform.OS === 'web' ? (
                  <select
                    value={selectedEventId || ''}
                    onChange={(e) => setSelectedEventId(e.target.value || null)}
                    style={{ marginBottom: 8, padding: 8, borderRadius: 6 }}
                  >
                    <option value="">Select an event…</option>
                    {eventsList.map((ev) => {
                      const labelDate = ev.date ? new Date(Number(ev.date)).toLocaleDateString() : 'No date';
                      return (
                        <option key={ev.id} value={ev.id}>
                          {`${ev.title || ev.name || 'Untitled'} — ${labelDate}`}
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <View style={{ marginBottom: 8 }}>
                    <TouchableOpacity onPress={() => setShowEventPicker((s) => !s)} style={[styles.btn, { backgroundColor: '#E5E7EB', paddingHorizontal: 10 }]}>
                      <Text style={{ fontWeight: '700', color: '#111' }}>{selectedEventId ? (selectedEvent?.title || selectedEvent?.name || 'Selected event') : 'Select an event…'}</Text>
                    </TouchableOpacity>
                    {showEventPicker && (
                      <View style={{ marginTop: 8 }}>
                        {eventsList.map((ev) => {
                          const labelDate = ev.date ? new Date(Number(ev.date)).toLocaleDateString() : 'No date';
                          return (
                            <TouchableOpacity key={ev.id} onPress={() => { setSelectedEventId(ev.id); setShowEventPicker(false); }} style={{ padding: 8 }}>
                              <Text>{`${ev.title || ev.name || 'Untitled'} — ${labelDate}`}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  </View>
                )}

                {/* Selected event detail */}
                {selectedEvent ? (
                  <View style={{ padding: 8, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 8, marginBottom: 8 }}>
                    <Text style={{ fontWeight: '800' }}>{selectedEvent.title || selectedEvent.name || 'Untitled event'}</Text>
                    <Text style={{ color: '#6B7280' }}>{selectedEvent.date ? new Date(Number(selectedEvent.date)).toLocaleString() : 'No date'}</Text>
                    {selectedEvent.location ? <Text style={{ color: '#6B7280' }}>{selectedEvent.location}</Text> : null}
                    {selectedEvent.description ? <Text style={{ marginTop: 6 }}>{selectedEvent.description}</Text> : null}
                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
                      <TouchableOpacity onPress={() => handleDeleteEvent(selectedEvent.id)} style={[styles.btn, { backgroundColor: '#EF4444' }]}>
                        <Text style={styles.btnText}>Delete event</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}
              </>
            )}

            <Text style={{ fontWeight: '800', marginTop: 12, marginBottom: 8 }}>Announcements</Text>
            {loadingMedia ? (
              <Text style={{ color: '#6B7280', marginBottom: 8 }}>Loading…</Text>
            ) : announcementsList.length === 0 ? (
              <Text style={{ color: '#6B7280', marginBottom: 8 }}>No announcements found for this CIO.</Text>
            ) : (
              <>
                {Platform.OS === 'web' ? (
                  <select
                    value={selectedAnnouncementId || ''}
                    onChange={(e) => setSelectedAnnouncementId(e.target.value || null)}
                    style={{ marginBottom: 8, padding: 8, borderRadius: 6 }}
                  >
                    <option value="">Select an announcement…</option>
                    {announcementsList.map((ann) => (
                      <option key={ann.id} value={ann.id}>
                        {`${(ann.description || '').substring(0, 40)} — ${ann.postedAt ? new Date(Number(ann.postedAt)).toLocaleString() : ''}`}
                      </option>
                    ))}
                  </select>
                ) : (
                  <View style={{ marginBottom: 8 }}>
                    <TouchableOpacity onPress={() => setShowAnnPicker((s) => !s)} style={[styles.btn, { backgroundColor: '#E5E7EB', paddingHorizontal: 10 }]}>
                      <Text style={{ fontWeight: '700', color: '#111' }}>{selectedAnnouncementId ? (selectedAnnouncement?.description?.substring(0, 30) || 'Selected announcement') : 'Select an announcement…'}</Text>
                    </TouchableOpacity>
                    {showAnnPicker && (
                      <View style={{ marginTop: 8 }}>
                        {announcementsList.map((ann) => (
                          <TouchableOpacity key={ann.id} onPress={() => { setSelectedAnnouncementId(ann.id); setShowAnnPicker(false); }} style={{ padding: 8 }}>
                            <Text>{`${(ann.description || '').substring(0, 40)} — ${ann.postedAt ? new Date(Number(ann.postedAt)).toLocaleString() : ''}`}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  </View>
                )}

                {selectedAnnouncement ? (
                  <View style={{ padding: 8, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 8, marginBottom: 8 }}>
                    <Text style={{ fontWeight: '800' }}>{selectedAnnouncement.description || '(No description)'}</Text>
                    <Text style={{ color: '#6B7280' }}>{selectedAnnouncement.postedAt ? new Date(Number(selectedAnnouncement.postedAt)).toLocaleString() : ''}</Text>
                    {selectedAnnouncement.media?.url ? <Text style={{ color: '#6B7280', marginTop: 6 }}>{selectedAnnouncement.media.url}</Text> : null}
                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
                      <TouchableOpacity onPress={() => handleDeleteAnnouncement(selectedAnnouncement.id)} style={[styles.btn, { backgroundColor: '#EF4444' }]}>
                        <Text style={styles.btnText}>Delete announcement</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}
              </>
            )}
          </>
        )}
        {/* Put remaining general fields inside GENERAL section so nothing leaks between sections */}
        {error ? <Text style={{ color: '#B91C1C', marginBottom: 8 }}>{error}</Text> : null}

        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
          <TouchableOpacity onPress={onClose} style={[styles.btn, { backgroundColor: '#6B7280' }]}> 
            <Text style={styles.btnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleSave} disabled={loading} style={[styles.btn, { backgroundColor: '#2563EB' }]}> 
            <Text style={[styles.btnText, { color: '#fff' }]}>{loading ? 'Saving…' : 'Save'}</Text>
          </TouchableOpacity>
        </View>
        </View>
      </ScrollView>
    </View>
  );

  if (Platform.OS === 'web') {
    try {
      // eslint-disable-next-line global-require
      const ReactDOM = require('react-dom');
      let container = document.getElementById('admin-edit-cio-root');
      if (!container) {
        container = document.createElement('div');
        container.id = 'admin-edit-cio-root';
        document.body.appendChild(container);
      }
      return ReactDOM.createPortal(content, container);
    } catch (e) {
      console.warn('[EditCioAdmin] portal failed, rendering inline', e && e.message);
      return content;
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    zIndex: 2147483647,
  },
  card: {
    width: '100%',
    maxWidth: 720,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  title: { fontSize: 18, fontWeight: '800', marginBottom: 6 },
  sub: { color: '#6B7280', marginBottom: 12 },
  input: { backgroundColor: '#F8FAFC', borderRadius: 8, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: '#E5E7EB' },
  btn: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, marginLeft: 8 },
  btnText: { color: '#fff', fontWeight: '800' },
  // tags / interests
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  tagOption: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#fff',
  },
  tagOptionSelected: { backgroundColor: '#232D4B', borderColor: '#232D4B' },
  tagOptionText: { fontWeight: '700', color: '#111827' },
  tagOptionTextSelected: { color: '#fff' },
});
