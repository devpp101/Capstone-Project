// frontend/app/(tabs)/Logged_In/CIO_profile.jsx
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
  Modal,
  TextInput,
  Linking,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useSearchParams, useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';

import { useAuth } from '../../../contexts/AuthContext';
import AddEventModal from '../../../components/CreateEventModal';
import { safeBack } from '../../../utils/navigation';

/* ===== API ROOT ===== */
const API_CIOS = 'http://localhost:3000/api/cios';

/* ===== Theme (local to keep this file self-contained) ===== */
const BRAND = '#232D4B';
const ACCENT = '#D67820';
const BG = '#eef1f5';
const CARD = '#ffffff';
const BORDER = '#E5E7EB';
const TEXT = '#111827';
const MUTED = '#6B7280';
const SKEL = '#e9edf3';

/* Interest catalog (kept in sync with Profile.jsx) */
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

/* ===== Small helper: owner answering a question inline ===== */
function OwnerQuestionAnswerRow({ q, cioId, token, onAnswered }) {
  const [answerDraft, setAnswerDraft] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  return (
    <View style={{ marginTop: 10 }}>
      <Text style={styles.subLabel}>Your answer</Text>
      <TextInput
        value={answerDraft}
        onChangeText={setAnswerDraft}
        placeholder="Write a clear, helpful answer…"
        style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
        multiline
      />
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
        <TouchableOpacity
          style={[styles.btn, styles.btnGhost, { minWidth: 90 }]}
          onPress={() => setAnswerDraft('')}
          disabled={saving}
        >
          <Text style={[styles.btnText, { color: TEXT }]}>Clear</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, styles.btnAccent, { minWidth: 130 }]}
          onPress={async () => {
            if (saving) return;
            if (!answerDraft || !answerDraft.trim()) {
              alert?.('Enter an answer before saving');
              return;
            }
            setSaving(true);
            try {
              const headers = {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              };
              const res = await fetch(
                `${API_CIOS}/${cioId}/questions/${q.id}/answer`,
                {
                  method: 'PUT',
                  headers,
                  body: JSON.stringify({ answer: answerDraft }),
                },
              );
              if (!res.ok) {
                const txt = await res.text();
                alert?.(`Failed to save answer: ${res.status} ${res.statusText} ${txt}`);
                return;
              }
              const updated = await res.json();
              onAnswered(updated);
              setAnswerDraft('');
            } catch (e) {
              console.error('Failed to save answer', e);
              alert?.(e.message || String(e));
            } finally {
              setSaving(false);
            }
          }}
        >
          <Text style={styles.btnText}>{saving ? 'Saving…' : 'Save answer'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/* ============================================================
 *                         MAIN SCREEN
 * ========================================================== */
export default function CIOProfile() {
  const router = useRouter();

  // prefer useSearchParams; fallback to useLocalSearchParams when needed
  const params =
    typeof useSearchParams === 'function'
      ? useSearchParams()
      : typeof useLocalSearchParams === 'function'
      ? useLocalSearchParams()
      : {};
  const { id } = params || {};

  const {
    token,
    user,
    isAuthenticated,
    refreshProfile,
  } = useAuth();

  const [loading, setLoading] = useState(true);
  const [cio, setCio] = useState(null);
  const [error, setError] = useState(null);
  const [memberSearch, setMemberSearch] = useState('');
  const [groupMemberSearch, setGroupMemberSearch] = useState('');


  const [events, setEvents] = useState([]);

  // announcement state
  const [expandedAnn, setExpandedAnn] = useState(null);
  const [optionsAnn, setOptionsAnn] = useState(null);

  // create announcement
  const [newModalVisible, setNewModalVisible] = useState(false);
  const [annDescription, setAnnDescription] = useState('');
  const [annMediaUrl, setAnnMediaUrl] = useState('');
  const [annMediaType, setAnnMediaType] = useState('image');
  const [mediaFileUrl, setMediaFileUrl] = useState(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState(null);

  // edit announcement
  const [editModalVisible2, setEditModalVisible2] = useState(false);
  const [editAnn, setEditAnn] = useState(null);
  const [editDescription, setEditDescription] = useState('');
  const [editMediaUrl, setEditMediaUrl] = useState('');
  const [editMediaType, setEditMediaType] = useState('image');
  const [editMediaFileUrl, setEditMediaFileUrl] = useState(null);
  const [editUploadingMedia, setEditUploadingMedia] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // event creation modal
  const [modalVisible, setModalVisible] = useState(false);

  // Interests editing state (owner-only)
  const [interestsModalVisible, setInterestsModalVisible] = useState(false);

  // Auto-detect media type when a media URL or uploaded file is present
  React.useEffect(() => {
    const inferTypeFromUrl = (u) => {
      if (!u) return 'none';
      const s = String(u).toLowerCase().split('?')[0];
      if (s.match(/\.(mp4|mov|webm|avi|mkv)$/)) return 'video';
      if (s.match(/\.(jpg|jpeg|png|gif|webp|bmp|heic)$/)) return 'image';
      return 'none';
    };

    // Priority: uploaded file URL > manual media URL
    const primary = mediaFileUrl || annMediaUrl || '';
    const inferred = inferTypeFromUrl(primary);
    if (inferred === 'none') {
      // keep user's manual selection if they explicitly chose something other than 'none'
      // but if current state is 'none' and we detected nothing, leave as 'none'
      if (annMediaType !== 'none' && mediaFileUrl == null && !annMediaUrl) {
        // do nothing
      } else {
        setAnnMediaType('none');
      }
    } else {
      setAnnMediaType(inferred);
    }
  }, [mediaFileUrl, annMediaUrl]);

  // Mirror for edit modal
  React.useEffect(() => {
    const inferTypeFromUrl = (u) => {
      if (!u) return 'none';
      const s = String(u).toLowerCase().split('?')[0];
      if (s.match(/\.(mp4|mov|webm|avi|mkv)$/)) return 'video';
      if (s.match(/\.(jpg|jpeg|png|gif|webp|bmp|heic)$/)) return 'image';
      return 'none';
    };
    const primary = editMediaFileUrl || editMediaUrl || '';
    const inferred = inferTypeFromUrl(primary);
    if (inferred === 'none') setEditMediaType('none');
    else setEditMediaType(inferred);
  }, [editMediaFileUrl, editMediaUrl]);
  const [selectedTags, setSelectedTags] = useState(new Set());
  const [interestsWorking, setInterestsWorking] = useState(false);

  // About editing (owner-only)
  const [aboutModalVisible, setAboutModalVisible] = useState(false);
  const [aboutDraft, setAboutDraft] = useState('');
  const [aboutSaving, setAboutSaving] = useState(false);
  const [aboutPfp, setAboutPfp] = useState('');
  const [aboutUploadingPfp, setAboutUploadingPfp] = useState(false);
  const [aboutError, setAboutError] = useState(null);

  // Contact / questions
  const [askModalVisible, setAskModalVisible] = useState(false);
  const [askDraft, setAskDraft] = useState('');
  const [asking, setAsking] = useState(false);
  const [ownerQuestionsModalVisible, setOwnerQuestionsModalVisible] = useState(false);
  const [ownerQuestions, setOwnerQuestions] = useState([]);
  const [ownerLoadingQuestions, setOwnerLoadingQuestions] = useState(false);

  // FAQ state
  const [faqs, setFaqs] = useState([]);
  const [loadingFaqs, setLoadingFaqs] = useState(false);
  const [faqModalVisible, setFaqModalVisible] = useState(false);
  const [newFaqQuestion, setNewFaqQuestion] = useState('');
  const [newFaqAnswer, setNewFaqAnswer] = useState('');
  
  // Hamburger menu state
  const [menuOpen, setMenuOpen] = useState(false);
  const [savingFaq, setSavingFaq] = useState(false);
  const [editingFaq, setEditingFaq] = useState(null);
  const [faqError, setFaqError] = useState(null);
  
  // Members roster state
  const [membersModalVisible, setMembersModalVisible] = useState(false);
  const [members, setMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  // Chat state
  const [chatModalVisible, setChatModalVisible] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatMessage, setChatMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);

  // Groups state
  const [groups, setGroups] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [createGroupModalVisible, setCreateGroupModalVisible] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [groupName, setGroupName] = useState('');
  const [selectedGroupMembers, setSelectedGroupMembers] = useState(new Set());
  const [savingGroup, setSavingGroup] = useState(false);

  // Blocked users state
  const [blockedUsers, setBlockedUsers] = useState([]);

  // Remove member confirmation modal
  const [removeMemberModalVisible, setRemoveMemberModalVisible] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState(null);

  /* ===== Data fetches ===== */

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const res = await fetch(`http://127.0.0.1:3000/api/events?userId=${user.id}`);
      const data = await res.json();

      const formattedEvents = data.map((event) => ({
        ...event,
        date: event.date ? Number(event.date) : null,
        createdAt: event.createdAt ? Number(event.createdAt) : null,
      }));

      setEvents(formattedEvents);
    } catch (err) {
      console.error(err);
      setError('Failed to load events.');
    } finally {
      setLoading(false);
    }
  };

  async function fetchCio() {
    try {
      setLoading(true);
      setError(null);

      const headers =
        isAuthenticated && token ? { Authorization: `Bearer ${token}` } : {};

      const res = await fetch(`${API_CIOS}/${id}`, { headers });
      if (!res.ok) {
        if (res.status === 404) {
          setCio(null);
          setError('CIO not found');
          return;
        }

        // fallback: list & find
        console.warn(
          'Fetch CIO by id failed, falling back to list lookup',
          res.status,
          res.statusText,
        );
        const listRes = await fetch(API_CIOS);
        if (!listRes.ok) {
          setError(`Server returned ${res.status} ${res.statusText}`);
          setCio(null);
          return;
        }
        const pd = await listRes.json();
        const pubList = Array.isArray(pd)
          ? pd
          : pd
          ? Object.entries(pd).map(([k, v]) => ({ id: k, ...(v || {}) }))
          : [];
        const found = pubList.find((c) => c.id === id);
        setCio(found || null);
        return;
      }

      const payload = await res.json();
      setCio(payload || null);
    } catch (err) {
      console.error('CIO profile load failed', err);
      setError(err.message || String(err));
      setCio(null);
    } finally {
      setLoading(false);
    }
  }

  async function fetchFaqs() {
    if (!id) return;
    setLoadingFaqs(true);
    try {
      const res = await fetch(`${API_CIOS}/${id}/faqs`);
      if (res.ok) {
        const list = await res.json();
        setFaqs(Array.isArray(list) ? list : []);
      }
    } catch (e) {
      console.error('Failed to fetch FAQs', e);
    } finally {
      setLoadingFaqs(false);
    }
  }

  async function fetchMembers() {
    if (!id) return;
    setLoadingMembers(true);
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(`${API_CIOS}/${id}/members`, { headers });
      if (res.ok) {
        const data = await res.json();
        setMembers(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Failed to fetch members', e);
    } finally {
      setLoadingMembers(false);
    }
  }

  async function fetchGroups() {
    if (!id || !token) return;
    setLoadingGroups(true);
    try {
      const res = await fetch(`http://localhost:3000/api/groups/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setGroups(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Failed to fetch groups', e);
    } finally {
      setLoadingGroups(false);
    }
  }

  async function saveGroup() {
    if (!groupName.trim() || selectedGroupMembers.size === 0) {
      alert('Please enter a group name and select at least one member');
      return;
    }

    setSavingGroup(true);
    try {
      const memberIds = Array.from(selectedGroupMembers);
      const url = editingGroup
        ? `http://localhost:3000/api/groups/${id}/${editingGroup.id}`
        : `http://localhost:3000/api/groups/${id}`;
      
      const res = await fetch(url, {
        method: editingGroup ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: groupName.trim(), memberIds }),
      });

      if (!res.ok) {
        const error = await res.text();
        alert(`Failed to save group: ${error}`);
        return;
      }

      // Reset and close
      setGroupName('');
      setSelectedGroupMembers(new Set());
      setEditingGroup(null);
      setCreateGroupModalVisible(false);
      await fetchGroups();
    } catch (error) {
      console.error('Failed to save group:', error);
      alert('Failed to save group');
    } finally {
      setSavingGroup(false);
    }
  }

  async function deleteGroup(groupId) {
    const ok = typeof confirm === 'function' ? confirm('Delete this group?') : true;
    if (!ok) return;

    try {
      const res = await fetch(`http://localhost:3000/api/groups/${id}/${groupId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const error = await res.text();
        alert(`Failed to delete group: ${error}`);
        return;
      }

      await fetchGroups();
    } catch (error) {
      console.error('Failed to delete group:', error);
      alert('Failed to delete group');
    }
  }

  async function fetchBlockedUsers() {
    if (!cio?.blockedUsers) {
      setBlockedUsers([]);
      return;
    }

    try {
      const blockedIds = Object.keys(cio.blockedUsers);
      if (blockedIds.length === 0) {
        setBlockedUsers([]);
        return;
      }

      // Fetch user details for blocked users via backend API
      const userPromises = blockedIds.map(async (userId) => {
        try {
          const res = await fetch(`http://localhost:3000/api/users/${userId}`);
          if (res.ok) {
            const userData = await res.json();
            return {
              userId,
              firstName: userData.firstName,
              lastName: userData.lastName,
              email: userData.email,
            };
          }
        } catch (e) {
          console.error('Failed to fetch user', userId, e);
        }
        return null;
      });

      const users = (await Promise.all(userPromises)).filter(Boolean);
      setBlockedUsers(users);
    } catch (error) {
      console.error('Failed to fetch blocked users:', error);
    }
  }

  async function unblockUser(userId) {
    try {
      // Optimistically remove from UI
      setBlockedUsers(prev => prev.filter(user => user.userId !== userId));

      const res = await fetch(`${API_CIOS}/${id}/unblock/${userId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const error = await res.text();
        alert(`Failed to unblock user: ${error}`);
        // Revert on failure
        await fetchBlockedUsers();
        return;
      }

      await fetchCio();
    } catch (error) {
      console.error('Failed to unblock user:', error);
      alert('Failed to unblock user');
      // Revert on error
      await fetchBlockedUsers();
    }
  }

  async function removeMember(userId, shouldBlock = false) {
    try {
      // Find the member being removed
      const memberToBlock = members.find(m => m.userId === userId);

      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };
      const res = await fetch(`${API_CIOS}/${id}/members/${userId}`, {
        method: 'DELETE',
        headers,
        body: JSON.stringify({ block: shouldBlock }),
      });

      if (!res.ok) {
        const txt = await res.text();
        alert?.(`Failed to remove member: ${res.status} ${res.statusText} ${txt}`);
        return;
      }

      // Remove from members list immediately
      setMembers(prev => prev.filter(m => m.userId !== userId));

      // If blocking, optimistically add to blocked users list
      if (shouldBlock && memberToBlock) {
        setBlockedUsers(prev => [...prev, {
          userId: memberToBlock.userId,
          firstName: memberToBlock.firstName,
          lastName: memberToBlock.lastName,
          email: memberToBlock.email,
        }]);
      }

      // Refresh data in background
      await fetchGroups();
      await fetchCio();
    } catch (e) {
      console.error('Failed to remove member', e);
      alert?.(e.message || String(e));
      // Revert on error
      await fetchMembers();
      await fetchBlockedUsers();
    }
  }

  // Fetch and poll chat messages
  useEffect(() => {
    if (!chatModalVisible || !id || !token) return;

    let pollInterval;

    const fetchMessages = async () => {
      try {
        console.log('[Chat] Fetching messages for CIO:', id);
        const res = await fetch(`http://localhost:3000/api/chat/${id}/messages`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!res.ok) {
          const error = await res.text();
          console.error('[Chat] Failed to fetch messages:', error);
          setLoadingChat(false);
          return;
        }

        const messages = await res.json();
        console.log('[Chat] Received messages:', messages.length);
        setChatMessages(messages);
        setLoadingChat(false);
      } catch (error) {
        console.error('[Chat] Failed to fetch messages:', error);
        setLoadingChat(false);
      }
    };

    setLoadingChat(true);
    fetchMessages();

    // Poll for new messages every 500ms (half second) for real-time feel
    pollInterval = setInterval(fetchMessages, 500);

    return () => {
      if (pollInterval) {
        console.log('[Chat] Stopping message polling');
        clearInterval(pollInterval);
      }
    };
  }, [chatModalVisible, id, token]);

  async function sendChatMessage() {
    if (!chatMessage.trim() || !id || !token) return;
    
    console.log('[Chat] Sending message:', chatMessage.trim());
    setSendingMessage(true);
    try {
      const res = await fetch(`http://localhost:3000/api/chat/${id}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: chatMessage.trim() }),
      });

      if (!res.ok) {
        const error = await res.text();
        console.error('[Chat] Send failed:', error);
        alert(`Failed to send message: ${error}`);
        return;
      }

      const result = await res.json();
      console.log('[Chat] Message sent successfully:', result);
      setChatMessage('');
    } catch (error) {
      console.error('[Chat] Failed to send message:', error);
      alert('Failed to send message');
    } finally {
      setSendingMessage(false);
    }
  }

  async function deleteChatMessage(messageId) {
    if (!id || !token) return;

    try {
      const res = await fetch(`http://localhost:3000/api/chat/${id}/messages/${messageId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const error = await res.text();
        alert(`Failed to delete message: ${error}`);
      }
    } catch (error) {
      console.error('Failed to delete message:', error);
      alert('Failed to delete message');
    }
  }

  useEffect(() => {
    fetchCio();
    fetchFaqs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isAuthenticated, token]);

  // Sync interests modal selection with CIO data
  useEffect(() => {
    const next = Array.isArray(cio?.interests) ? cio.interests : [];
    if (!interestsModalVisible) setSelectedTags(new Set(next));
  }, [cio, interestsModalVisible]);

  const filteredMembers = members.filter((m) => {
  const fullName = `${m.firstName} ${m.lastName}`.toLowerCase();
  return fullName.includes(memberSearch.toLowerCase());
});
const filteredGroupMembers = members.filter((m) => {
  const fullName = `${m.firstName} ${m.lastName}`.toLowerCase();
  return fullName.includes(groupMemberSearch.toLowerCase());
});

  /* ===== Derived state ===== */
  if (loading) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={{ color: MUTED, marginTop: 10 }}>Loading CIO…</Text>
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
        </View>
      </View>
    );
  }

  if (!cio) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingCard}>
          <Text style={{ color: TEXT, fontWeight: '800' }}>CIO not found</Text>
          <Text style={{ color: MUTED, marginTop: 6, textAlign: 'center' }}>
            The club you’re looking for doesn’t exist or is unavailable.
          </Text>
        </View>
      </View>
    );
  }

  const memberCount = cio.members ? Object.keys(cio.members).length : 0;
  const isMember =
    isAuthenticated &&
    user &&
    cio.members &&
    user.id &&
    Object.prototype.hasOwnProperty.call(cio.members, user.id);

  const memberEntry =
    isAuthenticated && user && cio.members ? cio.members[user.id] : null;

  const isOwner = !!(memberEntry && memberEntry.role === 'owner');
  const isExec = isOwner; // tighten scope: only owner is exec for UI actions

  const announcements = cio.announcements
    ? Object.entries(cio.announcements)
        .map(([k, v]) => ({ id: k, ...(v || {}) }))
        .sort((a, b) => (b.postedAt || 0) - (a.postedAt || 0))
    : [];

  /* ========================================================
   *                        RENDER
   * ====================================================== */

  return (
    <ScrollView style={{ flex: 1, backgroundColor: BG }} contentContainerStyle={styles.page}>
      {/* ===== Header / Identity ===== */}
      <View style={styles.headerCard}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => {
              // If the caller provided a deterministic "from" path, go there.
              // Otherwise fall back to the safeBack helper which uses history/canGoBack.
              try {
                const from = params?.from;
                if (from) {
                  // stored as an encoded URI component when pushed
                  const dest = decodeURIComponent(from);
                  router.replace(dest);
                  return;
                }
              } catch (e) {
                // ignore decode errors and fall back
              }
              safeBack(router);
            }}
            style={styles.backBtn}
            activeOpacity={0.85}
          >
            <Text style={styles.backBtnText}>← Back</Text>
          </TouchableOpacity>

          {cio.pfp ? (
            <Image source={{ uri: cio.pfp }} style={styles.pfp} />
          ) : (
            <View style={[styles.pfp, styles.pfpPlaceholder]} />
          )}

          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{cio.name ?? 'Unnamed CIO'}</Text>

            <View style={styles.metaRow}>
              <View style={[styles.pill, styles.pillInfo]}>
                <Text style={[styles.pillText, { color: '#1E3A8A' }]}>
                  {memberCount} member{memberCount === 1 ? '' : 's'}
                </Text>
              </View>

              <View style={[styles.pill, isMember ? styles.pillGood : styles.pillMuted]}>
                <Text
                  style={[
                    styles.pillText,
                    isMember ? { color: '#065F46' } : { color: MUTED },
                  ]}
                >
                  {isOwner ? 'Owner' : isMember ? 'You are a member' : 'Not a member'}
                </Text>
              </View>
            </View>

            <View style={{ marginTop: 10 }}>
              {cio.description && String(cio.description).trim().length > 0 ? (
                <Text style={styles.headerAbout}>{cio.description}</Text>
              ) : (
                <Text style={styles.headerAboutMuted}>
                  (No description yet. Owners can add one using “Edit description/profile”.)
                </Text>
              )}
            </View>
          </View>
        </View>

        {/* Right column: actions - Hamburger Menu */}
        <View style={styles.headerActions}>
          <View style={{ position: 'relative', zIndex: 9999 }}>
            <TouchableOpacity
              style={styles.hamburgerBtn}
              onPress={() => setMenuOpen(!menuOpen)}
              activeOpacity={0.9}
            >
              <View style={styles.hamburgerLine} />
              <View style={styles.hamburgerLine} />
              <View style={styles.hamburgerLine} />
            </TouchableOpacity>

            {menuOpen && (
              <View style={styles.dropdownMenu}>
                {!isMember ? (
                  cio.blockedUsers && user?.id && cio.blockedUsers[user.id] ? (
                    <View style={[styles.dropdownItem, { backgroundColor: '#FEE2E2' }]}>
                      <Text style={[styles.dropdownText, { color: '#DC2626', fontWeight: '700' }]}>BLOCKED</Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={[styles.dropdownItem, { backgroundColor: '#ECFDF5' }]}
                      onPress={async () => {
                        setMenuOpen(false);
                        if (!isAuthenticated || !token) {
                          router.push('/(tabs)/login');
                          return;
                        }
                        try {
                          const res = await fetch(`${API_CIOS}/${cio.id}/join`, {
                            method: 'POST',
                            headers: { Authorization: `Bearer ${token}` },
                          });
                          if (!res.ok) {
                            const txt = await res.text();
                            alert?.(`Join failed: ${res.status} ${res.statusText} ${txt}`);
                            return;
                          }
                          await fetchCio();
                          try {
                            await refreshProfile();
                          } catch {
                            // ignore profile refresh errors
                          }
                        } catch (e) {
                          console.error('Join failed', e);
                          alert?.(e.message || String(e));
                        }
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.dropdownText, { color: '#065F46', fontWeight: '700' }]}>Join</Text>
                    </TouchableOpacity>
                  )
                ) : !isOwner ? (
                  <TouchableOpacity
                    style={[styles.dropdownItem, { backgroundColor: '#FEE2E2' }]}
                    onPress={async () => {
                      setMenuOpen(false);
                      if (!isAuthenticated || !token) {
                        router.push('/(tabs)/login');
                        return;
                      }
                      try {
                        const res = await fetch(`${API_CIOS}/${cio.id}/leave`, {
                          method: 'POST',
                          headers: { Authorization: `Bearer ${token}` },
                        });
                        if (!res.ok) {
                          const txt = await res.text();
                          alert?.(`Leave failed: ${res.status} ${res.statusText} ${txt}`);
                          return;
                        }
                        await fetchCio();
                        try {
                          await refreshProfile();
                        } catch {
                          // ignore
                        }
                      } catch (e) {
                        console.error('Leave failed', e);
                        alert?.(e.message || String(e));
                      }
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.dropdownText, { color: '#991B1B', fontWeight: '700' }]}>Leave</Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  style={styles.dropdownItem}
                  onPress={() => {
                    setMenuOpen(false);
                    router.push(
                      `/(tabs)/Logged_In/CIOEvents?cioId=${encodeURIComponent(
                        cio.id,
                      )}&cioName=${encodeURIComponent(cio.name || '')}`,
                    );
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.dropdownText}>View events</Text>
                </TouchableOpacity>

                {isOwner && (
                  <TouchableOpacity
                    style={styles.dropdownItem}
                    onPress={() => {
                      setMenuOpen(false);
                      setModalVisible(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.dropdownText}>Add event</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.dropdownItem}
                  onPress={async () => {
                    setMenuOpen(false);
                    await fetchMembers();
                    await fetchGroups();
                    await fetchBlockedUsers();
                    setMembersModalVisible(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.dropdownText}>CIO members</Text>
                </TouchableOpacity>

                {isMember && (
                  <TouchableOpacity
                    style={styles.dropdownItem}
                    onPress={() => {
                      setMenuOpen(false);
                      setChatMessages([]);
                      setChatModalVisible(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.dropdownText}>Group Chat</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.dropdownItem}
                  onPress={async () => {
                    setMenuOpen(false);
                    if (isOwner) {
                      // Owner sees questions and FAQ management
                      try {
                        setOwnerLoadingQuestions(true);
                        const headers = token ? { Authorization: `Bearer ${token}` } : {};
                        const res = await fetch(`${API_CIOS}/${cio.id}/questions`, { headers });
                        if (!res.ok) {
                          const txt = await res.text();
                          alert?.(
                            `Failed to load questions: ${res.status} ${res.statusText} ${txt}`,
                          );
                          return;
                        }
                        const list = await res.json();
                        setOwnerQuestions(Array.isArray(list) ? list : []);
                        await fetchFaqs();
                        setOwnerQuestionsModalVisible(true);
                      } catch (e) {
                        console.error('Failed to load owner questions', e);
                        alert?.(e.message || String(e));
                      } finally {
                        setOwnerLoadingQuestions(false);
                      }
                    } else {
                      // Regular users see FAQs and can ask questions
                      if (!isAuthenticated || !token) {
                        router.push('/(tabs)/login');
                        return;
                      }
                      await fetchFaqs();
                      setAskModalVisible(true);
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.dropdownText}>Contact</Text>
                </TouchableOpacity>

                {isOwner && (
                  <TouchableOpacity
                    style={styles.dropdownItem}
                    onPress={() => {
                      setMenuOpen(false);
                      setAboutDraft(cio?.description || '');
                      setAboutPfp(cio?.pfp || '');
                      setAboutError(null);
                      setAboutModalVisible(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.dropdownText}>Edit description/profile</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>

          <AddEventModal
            visible={modalVisible}
            onClose={() => setModalVisible(false)}
            cioId={cio.id}
            onEventCreated={fetchEvents}
          />
        </View>
      </View>

      {/* ===== Announcements ===== */}
      <View style={styles.card}>
        <View style={styles.cardHeadRow}>
          <View>
            <Text style={styles.cardTitle}>Announcements</Text>
            <Text style={styles.subLabel}>
              Updates, photos, and important information from the team.
            </Text>
          </View>
          {isExec && (
            <TouchableOpacity
              style={styles.linkBtn}
              onPress={() => setNewModalVisible(true)}
            >
              <Text style={styles.linkBtnText}>New announcement</Text>
            </TouchableOpacity>
          )}
        </View>

        {announcements.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ color: TEXT, fontWeight: '700' }}>No announcements</Text>
            <Text style={{ color: MUTED, marginTop: 6, textAlign: 'center' }}>
              When the team posts updates, you’ll see them here.
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {announcements.map((ann) => (
              <View key={ann.id} style={styles.gridItem}>
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => setExpandedAnn(ann)}
                  style={styles.annCard}
                >
                  {ann.media && ann.media.type === 'image' && ann.media.url ? (
                    <Image source={{ uri: ann.media.url }} style={styles.annImage} />
                  ) : (
                    <View style={[styles.annImage, styles.annPlaceholder]}>
                      <Text style={{ color: MUTED }}>
                        {ann.media && ann.media.type === 'video'
                          ? 'Video'
                          : 'No media'}
                      </Text>
                    </View>
                  )}
                  <Text numberOfLines={2} style={styles.annText}>
                    {ann.description || '—'}
                  </Text>
                </TouchableOpacity>

                {isExec && (
                  <TouchableOpacity
                    style={styles.annMore}
                    onPress={() => setOptionsAnn(ann)}
                    activeOpacity={0.9}
                  >
                    <Text style={{ color: '#fff', fontWeight: '800' }}>⋯</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}
      </View>

      {/* ===== Interests ===== */}
      <View style={styles.card}>
        <View style={styles.cardHeadRow}>
          <View>
            <Text style={styles.cardTitle}>Interests</Text>
            <Text style={styles.subLabel}>
              Used to match students with CIOs when browsing by interests.
            </Text>
          </View>
          {isOwner && (
            <TouchableOpacity
              style={styles.linkBtn}
              onPress={() => setInterestsModalVisible(true)}
            >
              <Text style={styles.linkBtnText}>Add / edit interests</Text>
            </TouchableOpacity>
          )}
        </View>

        {!cio?.interests?.length ? (
          <Text style={styles.emptyInterestsText}>
            No interests associated with this CIO yet.
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tagsScroll}
          >
            {cio.interests.map((tag) => (
              <View key={tag} style={styles.tabPill}>
                <Text numberOfLines={1} style={styles.tabPillText}>
                  {tag}
                </Text>
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      {/* =====================================================
       *                MODALS / OVERLAYS
       * =================================================== */}

      {/* Options modal (Edit/Delete) */}
      <Modal
        visible={!!optionsAnn}
        transparent
        animationType="fade"
        onRequestClose={() => setOptionsAnn(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Announcement options</Text>
            <Text style={{ color: MUTED, marginBottom: 12 }}>
              {optionsAnn ? (optionsAnn.description || '').slice(0, 120) : ''}
            </Text>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'flex-end',
                gap: 8,
                marginTop: 4,
              }}
            >
              <TouchableOpacity
                onPress={() => {
                  setEditAnn(optionsAnn);
                  setEditDescription(optionsAnn?.description || '');
                  setEditMediaUrl(optionsAnn?.media?.url || '');
                  setEditMediaType(optionsAnn?.media?.type || 'image');
                  setOptionsAnn(null);
                  setEditModalVisible2(true);
                }}
                style={[styles.btn, styles.btnGhost]}
              >
                <Text style={[styles.btnText, { color: TEXT }]}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={async () => {
                  const toDelete = optionsAnn;
                  setOptionsAnn(null);
                  if (!toDelete) return;
                  const ok =
                    typeof confirm === 'function'
                      ? confirm('Delete this announcement?')
                      : true;
                  if (!ok) return;
                  try {
                    const headers = {
                      ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    };
                    const res = await fetch(
                      `${API_CIOS}/${cio.id}/announcements/${toDelete.id}`,
                      {
                        method: 'DELETE',
                        headers,
                      },
                    );
                    if (!res.ok) {
                      const txt = await res.text();
                      alert?.(
                        `Delete failed: ${res.status} ${res.statusText} ${txt}`,
                      );
                    } else {
                      await fetchCio();
                    }
                  } catch (e) {
                    console.error('Delete failed', e);
                    alert?.(e.message || String(e));
                  } finally {
                    setDeleting(false);
                  }
                }}
                style={[styles.btn, { backgroundColor: '#B91C1C' }]}
              >
                <Text style={styles.btnText}>Delete</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setOptionsAnn(null)}
                style={[styles.btn, styles.btnGhost]}
              >
                <Text style={[styles.btnText, { color: TEXT }]}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Ask Question Modal (non-owners) - with FAQs */}
      <Modal
        visible={askModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAskModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 720 }]}>
            <View style={styles.modalHeadRow}>
              <Text style={styles.modalTitle}>Contact {cio.name}</Text>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => setAskModalVisible(false)}
              >
                <Text style={styles.linkBtnText}>Close</Text>
              </TouchableOpacity>
            </View>

            {/* FAQs Section */}
            {faqs.length > 0 && (
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.cardTitle}>Frequently Asked Questions</Text>
                <ScrollView style={{ maxHeight: 240 }}>
                  {faqs.map((faq) => (
                    <View
                      key={faq.id}
                      style={{
                        marginTop: 10,
                        paddingBottom: 10,
                        borderBottomWidth: 1,
                        borderBottomColor: BORDER,
                      }}
                    >
                      <Text style={{ fontWeight: '800', color: TEXT }}>
                        {faq.question}
                      </Text>
                      <Text style={{ marginTop: 4, color: TEXT }}>
                        {faq.answer}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            <Text style={styles.cardTitle}>Still have a question?</Text>
            <Text style={styles.subLabel}>
              Send your question to the CIO owner and they'll get back to you.
            </Text>

            <Text style={styles.label}>Your Question</Text>
            <TextInput
              value={askDraft}
              onChangeText={setAskDraft}
              multiline
              placeholder="Write your question for the CIO owner…"
              style={[styles.input, { minHeight: 120, textAlignVertical: 'top' }]}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[
                  styles.modalCancel,
                  asking && { opacity: 0.6 },
                ]}
                onPress={() => setAskModalVisible(false)}
                disabled={asking}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalSave,
                  asking && { opacity: 0.8 },
                ]}
                onPress={async () => {
                  if (asking) return;
                  if (!askDraft || askDraft.trim().length === 0) {
                    alert?.('Please enter a question');
                    return;
                  }
                  setAsking(true);
                  try {
                    const headers = {
                      'Content-Type': 'application/json',
                      ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    };
                    const res = await fetch(`${API_CIOS}/${cio.id}/questions`, {
                      method: 'POST',
                      headers,
                      body: JSON.stringify({ question: askDraft }),
                    });
                    if (!res.ok) {
                      const txt = await res.text();
                      alert?.(
                        `Failed to submit question: ${res.status} ${res.statusText} ${txt}`,
                      );
                      return;
                    }
                    await res.json();
                    setAskDraft('');
                    setAskModalVisible(false);
                    alert?.('Question sent to CIO owner');
                  } catch (e) {
                    console.error('Failed to submit question', e);
                    alert?.(e.message || String(e));
                  } finally {
                    setAsking(false);
                  }
                }}
              >
                <Text style={styles.modalSaveText}>
                  {asking ? 'Sending…' : 'Send question'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Owner Questions Modal (owner-only) - with FAQ Management */}
      <Modal
        visible={ownerQuestionsModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setOwnerQuestionsModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={{ alignItems: 'center', padding: 16, flexGrow: 1, justifyContent: 'center' }}>
            <View style={[styles.modalCard, { maxWidth: 1400, width: '95%' }]}>
              <View style={styles.modalHeadRow}>
                <Text style={styles.modalTitle}>
                  Contact & FAQ Management
                </Text>
                <TouchableOpacity
                  style={styles.linkBtn}
                  onPress={() => setOwnerQuestionsModalVisible(false)}
                >
                  <Text style={styles.linkBtnText}>Close</Text>
                </TouchableOpacity>
              </View>

              {/* FAQ Section */}
              <View style={{ marginBottom: 24, backgroundColor: '#F9FAFB', padding: 20, borderRadius: 12, borderWidth: 1, borderColor: BORDER }}>
                <View style={{ marginBottom: 14 }}>
                  <Text style={[styles.cardTitle, { fontSize: 18, marginBottom: 2 }]}>FAQs</Text>
                  <Text style={{ color: MUTED, fontSize: 13, marginBottom: 12 }}>Manage frequently asked questions</Text>
                  <TouchableOpacity
                    style={[styles.btn, { paddingHorizontal: 16, paddingVertical: 10, alignSelf: 'flex-start' }]}
                    onPress={() => {
                      setNewFaqQuestion('');
                      setNewFaqAnswer('');
                      setEditingFaq(null);
                      setFaqError(null);
                      setFaqModalVisible(true);
                    }}
                  >
                    <Text style={styles.btnText}>+ Add FAQ</Text>
                  </TouchableOpacity>
                </View>
                
                {loadingFaqs ? (
                  <ActivityIndicator color={BRAND} style={{ marginVertical: 12 }} />
                ) : faqs.length === 0 ? (
                  <View style={{ backgroundColor: '#fff', padding: 16, borderRadius: 10, borderWidth: 1, borderColor: BORDER }}>
                    <Text style={{ color: MUTED, textAlign: 'center' }}>No FAQs yet. Add some to help users find answers quickly.</Text>
                  </View>
                ) : (
                  <View style={{ gap: 12 }}>
                    {faqs.map((faq) => (
                      <View
                        key={faq.id}
                        style={{
                          backgroundColor: '#fff',
                          padding: 16,
                          borderRadius: 10,
                          borderWidth: 1,
                          borderColor: BORDER,
                        }}
                      >
                        <Text style={{ fontWeight: '800', color: TEXT, fontSize: 15, marginBottom: 6 }}>
                          {faq.question}
                        </Text>
                        <Text style={{ color: TEXT, lineHeight: 20, fontSize: 14 }}>
                          {faq.answer}
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                          <TouchableOpacity
                            style={[styles.btn, styles.btnGhost, { minWidth: 70, paddingVertical: 8 }]}
                            onPress={() => {
                              setEditingFaq(faq);
                              setNewFaqQuestion(faq.question);
                              setNewFaqAnswer(faq.answer);
                              setFaqError(null);
                              setFaqModalVisible(true);
                            }}
                          >
                            <Text style={[styles.btnText, { color: TEXT, fontSize: 13, fontWeight: '700' }]}>Edit</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.btn, { backgroundColor: '#DC2626', minWidth: 70, paddingVertical: 8 }]}
                            onPress={async () => {
                              const ok = typeof confirm === 'function' ? confirm('Delete this FAQ?') : true;
                              if (!ok) return;
                              try {
                                const headers = token ? { Authorization: `Bearer ${token}` } : {};
                                const res = await fetch(`${API_CIOS}/${cio.id}/faqs/${faq.id}`, {
                                  method: 'DELETE',
                                  headers,
                                });
                                if (!res.ok) {
                                  const txt = await res.text();
                                  alert?.(`Delete failed: ${res.status} ${res.statusText} ${txt}`);
                                  return;
                                }
                                await fetchFaqs();
                              } catch (e) {
                                console.error('Delete FAQ failed', e);
                                alert?.(e.message || String(e));
                              }
                            }}
                          >
                            <Text style={[styles.btnText, { fontSize: 13, fontWeight: '700' }]}>Delete</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {/* Questions Section */}
              <View style={{ backgroundColor: '#F9FAFB', padding: 20, borderRadius: 12, borderWidth: 1, borderColor: BORDER }}>
                <View style={{ marginBottom: 14 }}>
                  <Text style={[styles.cardTitle, { fontSize: 18, marginBottom: 2 }]}>Questions from Users</Text>
                  <Text style={{ color: MUTED, fontSize: 13 }}>Answer questions from members</Text>
                </View>
                
                {ownerLoadingQuestions ? (
                  <ActivityIndicator color={BRAND} style={{ marginVertical: 12 }} />
                ) : ownerQuestions.length === 0 ? (
                  <View style={{ backgroundColor: '#fff', padding: 16, borderRadius: 10, borderWidth: 1, borderColor: BORDER }}>
                    <Text style={{ color: MUTED, textAlign: 'center' }}>No questions yet.</Text>
                  </View>
                ) : (
                  <View style={{ gap: 12 }}>
                    {ownerQuestions.map((q) => (
                      <View
                        key={q.id}
                        style={{
                          backgroundColor: '#fff',
                          padding: 16,
                          borderRadius: 10,
                          borderWidth: 1,
                          borderColor: BORDER,
                        }}
                      >
                        <Text style={{ fontWeight: '800', color: TEXT, fontSize: 15 }}>
                          {q.question}
                        </Text>
                        <Text
                          style={{
                            color: MUTED,
                            marginTop: 6,
                            fontSize: 12,
                          }}
                        >
                          Asked: {new Date(q.askedAt).toLocaleString()}
                        </Text>
                        {q.answer ? (
                          <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: BORDER }}>
                            <Text style={{ fontWeight: '700', color: TEXT, fontSize: 13, marginBottom: 4 }}>
                              Your Answer
                            </Text>
                            <Text style={{ color: TEXT, lineHeight: 20 }}>
                              {q.answer}
                            </Text>
                            <Text
                              style={{
                                color: MUTED,
                                marginTop: 6,
                                fontSize: 12,
                              }}
                            >
                              Answered:{' '}
                              {q.answeredAt
                                ? new Date(q.answeredAt).toLocaleString()
                                : ''}
                            </Text>
                          </View>
                        ) : (
                          <OwnerQuestionAnswerRow
                            q={q}
                            cioId={cio.id}
                            token={token}
                            onAnswered={(updated) => {
                              setOwnerQuestions((prev) =>
                                prev.map((p) =>
                                  p.id === updated.id ? updated : p,
                                ),
                              );
                            }}
                          />
                        )}
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* FAQ Create/Edit Modal */}
      <Modal
        visible={faqModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFaqModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 720 }]}>
            <View style={styles.modalHeadRow}>
              <Text style={styles.modalTitle}>
                {editingFaq ? 'Edit FAQ' : 'Add FAQ'}
              </Text>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => setFaqModalVisible(false)}
              >
                <Text style={styles.linkBtnText}>Close</Text>
              </TouchableOpacity>
            </View>

            {faqError && <Text style={styles.formError}>{faqError}</Text>}

            <Text style={styles.label}>Question</Text>
            <TextInput
              value={newFaqQuestion}
              onChangeText={setNewFaqQuestion}
              placeholder="What's the question?"
              style={styles.input}
            />

            <Text style={styles.label}>Answer</Text>
            <TextInput
              value={newFaqAnswer}
              onChangeText={setNewFaqAnswer}
              multiline
              placeholder="Provide a clear, helpful answer..."
              style={[styles.input, { minHeight: 120, textAlignVertical: 'top' }]}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalCancel, savingFaq && { opacity: 0.6 }]}
                onPress={() => setFaqModalVisible(false)}
                disabled={savingFaq}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSave, savingFaq && { opacity: 0.8 }]}
                onPress={async () => {
                  if (savingFaq) return;
                  if (!newFaqQuestion.trim() || !newFaqAnswer.trim()) {
                    setFaqError('Both question and answer are required');
                    return;
                  }
                  setSavingFaq(true);
                  setFaqError(null);
                  try {
                    const headers = {
                      'Content-Type': 'application/json',
                      ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    };
                    const body = JSON.stringify({
                      question: newFaqQuestion.trim(),
                      answer: newFaqAnswer.trim(),
                    });

                    const url = editingFaq
                      ? `${API_CIOS}/${cio.id}/faqs/${editingFaq.id}`
                      : `${API_CIOS}/${cio.id}/faqs`;
                    const method = editingFaq ? 'PUT' : 'POST';

                    const res = await fetch(url, { method, headers, body });
                    if (!res.ok) {
                      const txt = await res.text();
                      setFaqError(`Failed: ${res.status} ${res.statusText} ${txt}`);
                      return;
                    }
                    await fetchFaqs();
                    setFaqModalVisible(false);
                  } catch (e) {
                    console.error('Save FAQ failed', e);
                    setFaqError(e.message || String(e));
                  } finally {
                    setSavingFaq(false);
                  }
                }}
                disabled={savingFaq}
              >
                <Text style={styles.modalSaveText}>
                  {savingFaq ? 'Saving…' : editingFaq ? 'Update' : 'Add FAQ'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* CIO Members Roster Modal */}
      <Modal
        visible={membersModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMembersModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 820, width: '100%', maxHeight: '85%' }]}>
            <View style={styles.modalHeadRow}>
              <Text style={styles.modalTitle}>CIO Members & Groups</Text>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => setMembersModalVisible(false)}
              >
                <Text style={styles.linkBtnText}>Close</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 600 }}>
              {/* Groups Section */}
              {isOwner && (
                <View style={{ marginBottom: 20 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <Text style={{ fontSize: 18, fontWeight: '700', color: TEXT }}>Groups</Text>
                    <TouchableOpacity
                      style={[styles.btn, { minWidth: 120, paddingVertical: 8 }]}
                      onPress={async () => {
                        await fetchGroups();
                        setGroupName('');
                        setSelectedGroupMembers(new Set());
                        setEditingGroup(null);
                        setCreateGroupModalVisible(true);
                      }}
                    >
                      <Text style={styles.btnText}>Create Group</Text>
                    </TouchableOpacity>
                  </View>

                  {loadingGroups ? (
                    <ActivityIndicator color={BRAND} />
                  ) : groups.length === 0 ? (
                    <Text style={{ color: MUTED, fontStyle: 'italic' }}>No groups yet. Create a group to organize members.</Text>
                  ) : (
                    <View style={{ gap: 8 }}>
                      {groups.map((group) => (
                        <View
                          key={group.id}
                          style={{
                            padding: 12,
                            backgroundColor: '#F0F9FF',
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: '#BAE6FD',
                          }}
                        >
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <View style={{ flex: 1 }}>
                              <Text style={{ fontSize: 15, fontWeight: '700', color: TEXT }}>{group.name}</Text>
                              <Text style={{ fontSize: 13, color: MUTED, marginTop: 2 }}>
                                {group.memberIds?.length || 0} member{group.memberIds?.length !== 1 ? 's' : ''}
                              </Text>
                            </View>
                            <View style={{ flexDirection: 'row', gap: 6 }}>
                              <TouchableOpacity
                                style={[styles.btn, { backgroundColor: ACCENT, minWidth: 60, paddingVertical: 6 }]}
                                onPress={() => {
                                  setEditingGroup(group);
                                  setGroupName(group.name);
                                  setSelectedGroupMembers(new Set(group.memberIds || []));
                                  setCreateGroupModalVisible(true);
                                }}
                              >
                                <Text style={[styles.btnText, { fontSize: 12 }]}>Edit</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={[styles.btn, { backgroundColor: '#DC2626', minWidth: 60, paddingVertical: 6 }]}
                                onPress={() => deleteGroup(group.id)}
                              >
                                <Text style={[styles.btnText, { fontSize: 12 }]}>Delete</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}

              {/* Members Section */}
              <Text style={{ fontSize: 18, fontWeight: '700', color: TEXT, marginBottom: 12 }}>All Members</Text>

              {/* Search Input */}
              <TextInput
                value={memberSearch}
                onChangeText={setMemberSearch}
                placeholder="Search members..."
                placeholderTextColor={MUTED}
                style={{
                  padding: 10,
                  borderWidth: 1,
                  borderColor: BORDER,
                  borderRadius: 8,
                  marginBottom: 14,
                  color: TEXT,
                }}
              />

              {loadingMembers ? (
                <ActivityIndicator color={BRAND} style={{ marginVertical: 20 }} />
              ) : (
                <View style={{ maxHeight: 350 }}> {/* makes members list scrollable */}
                  <ScrollView>
                    {filteredMembers.length === 0 ? (
                      <View style={{ padding: 16, alignItems: 'center' }}>
                        <Text style={{ color: MUTED }}>No matching members.</Text>
                      </View>
                    ) : (
                      <View style={{ gap: 10, paddingBottom: 10 }}>
                        {filteredMembers.map((member, index) => (
                          <View
                            key={member.userId || index}
                            style={{
                              padding: 14,
                              backgroundColor: '#F9FAFB',
                              borderRadius: 10,
                              borderWidth: 1,
                              borderColor: BORDER,
                              flexDirection: 'row',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <View style={{ flex: 1 }}>
                              <TouchableOpacity
                                onPress={() => router.push(`/(tabs)/Logged_In/UserProfile?userId=${encodeURIComponent(member.userId || member.id)}`)}
                                activeOpacity={0.85}
                              >
                                <Text style={{ fontSize: 16, fontWeight: '700', color: TEXT }}>
                                  {member.firstName} {member.lastName}
                                </Text>
                              </TouchableOpacity>
                              {member.role && (
                                <Text style={{ fontSize: 13, color: MUTED, marginTop: 2 }}>
                                  {member.role === 'owner'
                                    ? 'Owner'
                                    : member.role === 'cio_exec'
                                    ? 'Executive'
                                    : 'Member'}
                                </Text>
                              )}
                            </View>

                            {/* Buttons */}
                            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                              {member.role === 'owner' && (
                                <View style={[styles.pill, styles.pillGood, { paddingHorizontal: 10, paddingVertical: 6 }]}> 
                                  <Text style={[styles.pillText, { color: '#065F46', fontSize: 12 }]}>Owner</Text>
                                </View>
                              )}

                              {isOwner && member.role !== 'owner' && (
                                <TouchableOpacity
                                  style={[styles.btn, { backgroundColor: '#DC2626', minWidth: 80, paddingVertical: 8 }]}
                                  onPress={() => {
                                    setMemberToRemove(member);
                                    setRemoveMemberModalVisible(true);
                                  }}
                                  activeOpacity={0.8}
                                >
                                  <Text style={[styles.btnText, { fontSize: 13 }]}>Remove</Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                  </ScrollView>
                </View>
              )}

              {/* Blocked Users Section */}
              {isOwner && (
                <View style={{ marginTop: 24, paddingTop: 20, borderTopWidth: 1, borderTopColor: BORDER }}>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: TEXT, marginBottom: 12 }}>
                    Blocked Users ({blockedUsers.length})
                  </Text>
                  {blockedUsers.length === 0 ? (
                    <View style={{ padding: 16, alignItems: 'center' }}>
                      <Text style={{ color: MUTED }}>No blocked users.</Text>
                    </View>
                  ) : (
                    <View style={{ gap: 10, paddingBottom: 10 }}>
                      {blockedUsers.map((user) => (
                        <View
                          key={user.userId}
                          style={{
                            padding: 14,
                            backgroundColor: '#FEE2E2',
                            borderRadius: 8,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 15, fontWeight: '600', color: TEXT }}>
                              {user.firstName} {user.lastName}
                            </Text>
                            <Text style={{ fontSize: 13, color: MUTED, marginTop: 2 }}>
                              {user.email}
                            </Text>
                          </View>
                          <TouchableOpacity
                            style={[styles.btn, { backgroundColor: '#059669', minWidth: 80, paddingVertical: 8 }]}
                            onPress={async () => {
                              const ok = typeof confirm === 'function'
                                ? confirm(`Unblock ${user.firstName} ${user.lastName}?`)
                                : true;
                              if (!ok) return;
                              await unblockUser(user.userId);
                            }}
                            activeOpacity={0.8}
                          >
                            <Text style={[styles.btnText, { fontSize: 13 }]}>Unblock</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Create/Edit Group Modal */}
      <Modal
        visible={createGroupModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCreateGroupModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 620, width: '100%' }]}>
            <View style={styles.modalHeadRow}>
              <Text style={styles.modalTitle}>{editingGroup ? 'Edit Group' : 'Create Group'}</Text>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => {
                  setCreateGroupModalVisible(false);
                  setEditingGroup(null);
                  setGroupName('');
                  setSelectedGroupMembers(new Set());
                }}
              >
                <Text style={styles.linkBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 500 }}>
              <View style={{ gap: 16, paddingVertical: 10 }}>
                <View>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: TEXT, marginBottom: 6 }}>Group Name</Text>
                  <TextInput
                    style={{
                      backgroundColor: '#F9FAFB',
                      borderWidth: 1,
                      borderColor: BORDER,
                      borderRadius: 8,
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      fontSize: 15,
                      color: TEXT,
                    }}
                    placeholder="Enter group name..."
                    placeholderTextColor={MUTED}
                    value={groupName}
                    onChangeText={setGroupName}
                  />
                </View>
                                <TextInput
                  style={{
                    backgroundColor: '#F3F4F6',
                    borderWidth: 1,
                    borderColor: BORDER,
                    borderRadius: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    fontSize: 14,
                    color: TEXT,
                    marginBottom: 8,
                  }}
                  placeholder="Search members..."
                  placeholderTextColor={MUTED}
                  value={groupMemberSearch}
                  onChangeText={setGroupMemberSearch}
                />
                <View>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: TEXT, marginBottom: 8 }}>
                    Select Members ({selectedGroupMembers.size} selected)
                  </Text>
                  <View style={{ gap: 8 }}>
                    {filteredGroupMembers.map((member) => {
                      const isSelected = selectedGroupMembers.has(member.userId);
                      return (
                        <TouchableOpacity
                          key={member.userId}
                          style={{
                            padding: 12,
                            backgroundColor: isSelected ? '#E0F2FE' : '#F9FAFB',
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: isSelected ? '#0EA5E9' : BORDER,
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                          onPress={() => {
                            const newSelected = new Set(selectedGroupMembers);
                            if (isSelected) {
                              newSelected.delete(member.userId);
                            } else {
                              newSelected.add(member.userId);
                            }
                            setSelectedGroupMembers(newSelected);
                          }}
                          activeOpacity={0.7}
                        >
                          <View>
                            <Text style={{ fontSize: 15, fontWeight: '600', color: TEXT }}>
                              {member.firstName} {member.lastName}
                            </Text>
                            <Text style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>
                              {member.role === 'owner' ? 'Owner' : member.role === 'cio_exec' ? 'Executive' : 'Member'}
                            </Text>
                          </View>
                          <View
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 12,
                              borderWidth: 2,
                              borderColor: isSelected ? '#0EA5E9' : '#D1D5DB',
                              backgroundColor: isSelected ? '#0EA5E9' : 'transparent',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {isSelected && (
                              <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>✓</Text>
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={{ marginTop: 16, flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: '#E5E7EB', minWidth: 100 }]}
                onPress={() => {
                  setCreateGroupModalVisible(false);
                  setEditingGroup(null);
                  setGroupName('');
                  setSelectedGroupMembers(new Set());
                }}
              >
                <Text style={[styles.btnText, { color: TEXT }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { minWidth: 100, opacity: savingGroup ? 0.6 : 1 }]}
                onPress={saveGroup}
                disabled={savingGroup}
              >
                {savingGroup ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.btnText}>{editingGroup ? 'Update' : 'Create'}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Remove Member Confirmation Modal */}
      <Modal
        visible={removeMemberModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setRemoveMemberModalVisible(false);
          setMemberToRemove(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 450, width: '90%' }]}>
            <View style={styles.modalHeadRow}>
              <Text style={styles.modalTitle}>Remove Member</Text>
            </View>

            {memberToRemove && (
              <View style={{ paddingVertical: 16 }}>
                <Text style={{ fontSize: 15, color: TEXT, marginBottom: 20 }}>
                  Remove <Text style={{ fontWeight: '700' }}>{memberToRemove.firstName} {memberToRemove.lastName}</Text> from this CIO?
                </Text>

                <View style={{ gap: 10 }}>
                  <TouchableOpacity
                    style={[styles.btn, { backgroundColor: '#E5E7EB', justifyContent: 'center' }]}
                    onPress={() => {
                      setRemoveMemberModalVisible(false);
                      setMemberToRemove(null);
                    }}
                  >
                    <Text style={[styles.btnText, { color: TEXT }]}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.btn, { backgroundColor: '#F59E0B', justifyContent: 'center' }]}
                    onPress={async () => {
                      setRemoveMemberModalVisible(false);
                      await removeMember(memberToRemove.userId, false);
                      setMemberToRemove(null);
                    }}
                  >
                    <Text style={styles.btnText}>Remove</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.btn, { backgroundColor: '#DC2626', justifyContent: 'center' }]}
                    onPress={async () => {
                      setRemoveMemberModalVisible(false);
                      await removeMember(memberToRemove.userId, true);
                      setMemberToRemove(null);
                    }}
                  >
                    <Text style={styles.btnText}>Remove and Block</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Group Chat Modal */}
      <Modal
        visible={chatModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setChatModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 800, width: '100%', maxHeight: '80%' }]}>
            <View style={styles.modalHeadRow}>
              <View>
                <Text style={styles.modalTitle}>Group Chat</Text>
                <Text style={{ color: MUTED, fontSize: 13, marginTop: 4 }}>
                  Chat with all {cio?.name || 'CIO'} members
                </Text>
              </View>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => setChatModalVisible(false)}
              >
                <Text style={styles.linkBtnText}>Close</Text>
              </TouchableOpacity>
            </View>

            {/* Chat messages */}
            <ScrollView
              style={{ flex: 1, marginVertical: 16 }}
              contentContainerStyle={{ paddingBottom: 10 }}
              ref={(ref) => {
                // Auto-scroll to bottom when new messages arrive
                if (ref && chatMessages.length > 0) {
                  setTimeout(() => ref.scrollToEnd({ animated: true }), 100);
                }
              }}
            >
              {loadingChat ? (
                <View style={{ padding: 20, alignItems: 'center' }}>
                  <ActivityIndicator color={BRAND} />
                  <Text style={{ color: MUTED, marginTop: 10 }}>Loading chat...</Text>
                </View>
              ) : chatMessages.length === 0 ? (
                <View style={{ padding: 40, alignItems: 'center' }}>
                  <Text style={{ color: MUTED, textAlign: 'center' }}>
                    No messages yet. Be the first to say hello! 👋
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 12 }}>
                  {chatMessages.map((msg) => {
                    const isCurrentUser = msg.userId === user?.id;
                    const isOwner = msg.userRole === 'owner';
                    
                    return (
                      <View
                        key={msg.id}
                        style={{
                          flexDirection: 'row',
                          justifyContent: isCurrentUser ? 'flex-end' : 'flex-start',
                          gap: 8,
                        }}
                      >
                        <View
                          style={{
                            maxWidth: '75%',
                            backgroundColor: isCurrentUser ? BRAND : '#F3F4F6',
                            padding: 12,
                            borderRadius: 16,
                            borderTopLeftRadius: isCurrentUser ? 16 : 4,
                            borderTopRightRadius: isCurrentUser ? 4 : 16,
                          }}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                            <Text
                              style={{
                                fontSize: 13,
                                fontWeight: '700',
                                color: isCurrentUser ? '#fff' : TEXT,
                              }}
                            >
                              {msg.userName || 'Unknown User'}
                            </Text>
                            {isOwner && (
                              <View
                                style={{
                                  backgroundColor: isCurrentUser ? 'rgba(255,255,255,0.3)' : ACCENT,
                                  paddingHorizontal: 6,
                                  paddingVertical: 2,
                                  borderRadius: 4,
                                }}
                              >
                                <Text
                                  style={{
                                    fontSize: 10,
                                    fontWeight: '700',
                                    color: isCurrentUser ? '#fff' : '#fff',
                                  }}
                                >
                                  OWNER
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text
                            style={{
                              fontSize: 15,
                              color: isCurrentUser ? '#fff' : TEXT,
                              lineHeight: 20,
                            }}
                          >
                            {msg.message}
                          </Text>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                            <Text
                              style={{
                                fontSize: 11,
                                color: isCurrentUser ? 'rgba(255,255,255,0.7)' : MUTED,
                                marginTop: 2,
                              }}
                            >
                              {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </Text>
                            {(memberEntry?.role === 'owner' || isCurrentUser) && (
                              <TouchableOpacity
                                onPress={async () => {
                                  const ok = typeof confirm === 'function'
                                    ? confirm('Delete this message?')
                                    : true;
                                  if (ok) await deleteChatMessage(msg.id);
                                }}
                                style={{ paddingLeft: 8 }}
                              >
                                <Text style={{ color: isCurrentUser ? 'rgba(255,255,255,0.7)' : '#EF4444', fontSize: 12, fontWeight: '600' }}>
                                  Delete
                                </Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </ScrollView>

            {/* Message input */}
            <View
              style={{
                borderTopWidth: 1,
                borderTopColor: BORDER,
                paddingTop: 12,
                flexDirection: 'row',
                gap: 10,
                alignItems: 'flex-end',
              }}
            >
              <TextInput
                style={{
                  flex: 1,
                  backgroundColor: '#F9FAFB',
                  borderWidth: 1,
                  borderColor: BORDER,
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  fontSize: 15,
                  color: TEXT,
                  maxHeight: 100,
                }}
                placeholder="Type a message..."
                placeholderTextColor={MUTED}
                value={chatMessage}
                onChangeText={setChatMessage}
                multiline
                onSubmitEditing={() => {
                  if (chatMessage.trim() && !sendingMessage) {
                    sendChatMessage();
                  }
                }}
              />
              <TouchableOpacity
                style={[
                  styles.btn,
                  {
                    backgroundColor: chatMessage.trim() && !sendingMessage ? BRAND : '#D1D5DB',
                    minWidth: 80,
                    paddingVertical: 10,
                  },
                ]}
                onPress={sendChatMessage}
                disabled={!chatMessage.trim() || sendingMessage}
                activeOpacity={0.8}
              >
                {sendingMessage ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.btnText}>Send</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Expanded announcement modal */}
      <Modal
        visible={!!expandedAnn}
        transparent
        animationType="fade"
        onRequestClose={() => setExpandedAnn(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 820 }]}>
            {!!expandedAnn && (
              <>
                <View style={styles.modalHeadRow}>
                  <Text style={styles.modalTitle}>
                    {cio.name} — Announcement
                  </Text>
                  <TouchableOpacity
                    style={styles.linkBtn}
                    onPress={() => setExpandedAnn(null)}
                  >
                    <Text style={styles.linkBtnText}>Close</Text>
                  </TouchableOpacity>
                </View>

                {expandedAnn.media &&
                expandedAnn.media.type === 'image' &&
                expandedAnn.media.url ? (
                  <Image
                    source={{ uri: expandedAnn.media.url }}
                    style={styles.modalImage}
                    resizeMode="cover"
                  />
                ) : expandedAnn.media &&
                  expandedAnn.media.type === 'video' &&
                  expandedAnn.media.url ? (
                  <TouchableOpacity
                    onPress={() => Linking.openURL(expandedAnn.media.url)}
                    style={styles.videoOpen}
                  >
                    <Text style={{ color: TEXT, fontWeight: '700' }}>
                      Open video
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <ScrollView style={{ maxHeight: 320 }}>
                  <Text style={{ color: TEXT, lineHeight: 20 }}>
                    {expandedAnn.description}
                  </Text>
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* New announcement modal */}
      <Modal
        visible={newModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNewModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeadRow}>
              <Text style={styles.modalTitle}>New announcement</Text>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => setNewModalVisible(false)}
              >
                <Text style={styles.linkBtnText}>Close</Text>
              </TouchableOpacity>
            </View>

            {postError ? (
              <Text style={styles.formError}>{postError}</Text>
            ) : null}

            <Text style={styles.label}>Description</Text>
            <TextInput
              value={annDescription}
              onChangeText={setAnnDescription}
              multiline
              placeholder="What’s new?"
              style={[styles.input, { minHeight: 96, textAlignVertical: 'top' }]}
            />

            <Text style={styles.label}>Media URL (optional)</Text>
            <TextInput
              value={annMediaUrl}
              onChangeText={setAnnMediaUrl}
              placeholder="https://…"
              style={styles.input}
              autoCapitalize="none"
            />

            {/* Upload controls */}
            {Platform.OS === 'web' ? (
              <>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={async (e) => {
                    const f = e.target.files && e.target.files[0];
                    if (!f) return;
                    setUploadingMedia(true);
                    try {
                      const form = new FormData();
                      form.append('file', f);
                      const headers = token
                        ? { Authorization: `Bearer ${token}` }
                        : {};
                      const res = await fetch(
                        'http://localhost:3000/api/uploads',
                        { method: 'POST', headers, body: form },
                      );
                      if (!res.ok) {
                        const txt = await res.text();
                        setPostError(
                          `Upload failed: ${res.status} ${res.statusText} ${txt}`,
                        );
                        return;
                      }
                      const j = await res.json();
                      if (j?.url) setMediaFileUrl(j.url);
                    } catch (err) {
                      setPostError(err.message || String(err));
                    } finally {
                      setUploadingMedia(false);
                    }
                  }}
                  style={{ marginTop: 8 }}
                />
                {uploadingMedia ? (
                  <Text style={{ color: MUTED, marginTop: 6 }}>
                    Uploading…
                  </Text>
                ) : mediaFileUrl ? (
                  <Text style={{ color: '#15803D', marginTop: 6 }}>
                    Uploaded ✓
                  </Text>
                ) : null}
              </>
            ) : (
              <>
                <TouchableOpacity
                  onPress={async () => {
                    setPostError(null);
                    const { status } =
                      await ImagePicker.requestMediaLibraryPermissionsAsync();
                    if (status !== 'granted') {
                      setPostError('Permission to access media library denied');
                      return;
                    }
                    const res =
                      await ImagePicker.launchImageLibraryAsync({
                        mediaTypes: ImagePicker.MediaTypeOptions.All,
                        quality: 0.8,
                      });
                    if (res.canceled || !res.assets?.length) return;
                    const asset = res.assets[0];
                    const uri = asset.uri;
                    if (!uri) return;
                    setUploadingMedia(true);
                    try {
                      const name =
                        uri.split('/').pop() || `upload_${Date.now()}`;
                      let type = 'application/octet-stream';
                      const ext = (name.split('.').pop() || '').toLowerCase();
                      if (['jpg', 'jpeg'].includes(ext)) type = 'image/jpeg';
                      else if (ext === 'png') type = 'image/png';
                      else if (ext === 'gif') type = 'image/gif';
                      else if (ext === 'mp4') type = 'video/mp4';
                      const form = new FormData();
                      form.append('file', { uri, name, type });
                      const headers = token
                        ? { Authorization: `Bearer ${token}` }
                        : {};
                      const up = await fetch(
                        'http://localhost:3000/api/uploads',
                        {
                          method: 'POST',
                          headers,
                          body: form,
                        },
                      );
                      if (!up.ok) {
                        const txt = await up.text();
                        setPostError(
                          `Upload failed: ${up.status} ${up.statusText} ${txt}`,
                        );
                        return;
                      }
                      const j = await up.json();
                      if (j?.url) setMediaFileUrl(j.url);
                    } catch (err) {
                      setPostError(err.message || String(err));
                    } finally {
                      setUploadingMedia(false);
                    }
                  }}
                  style={styles.uploadBtn}
                >
                  <Text>
                    {uploadingMedia
                      ? 'Uploading…'
                      : 'Pick image/video from device'}
                  </Text>
                </TouchableOpacity>
                {uploadingMedia ? (
                  <Text style={{ color: MUTED }}>Uploading…</Text>
                ) : mediaFileUrl ? (
                  <Text style={{ color: '#15803D' }}>Uploaded ✓</Text>
                ) : null}
              </>
            )}

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[styles.btn, styles.btnGhost]}
                onPress={() => setNewModalVisible(false)}
                disabled={posting}
              >
                <Text style={[styles.btnText, { color: TEXT }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.btnAccent]}
                onPress={async () => {
                  setPostError(null);
                  if (!isExec) {
                    setPostError('Not authorized');
                    return;
                  }
                  setPosting(true);
                  try {
                    const payload = {
                      description: annDescription,
                      media: {
                        type: annMediaType || 'none',
                        url: mediaFileUrl || annMediaUrl || '',
                      },
                    };
                    const headers = {
                      'Content-Type': 'application/json',
                      ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    };
                    const res = await fetch(
                      `${API_CIOS}/${cio.id}/announcements`,
                      {
                        method: 'POST',
                        headers,
                        body: JSON.stringify(payload),
                      },
                    );
                    if (!res.ok) {
                      const body = await res.text();
                      setPostError(
                        `Server error: ${res.status} ${res.statusText} ${body}`,
                      );
                      setPosting(false);
                      return;
                    }
                    await res.json();
                    await fetchCio();
                    setAnnDescription('');
                    setAnnMediaUrl('');
                    setAnnMediaType('image');
                    setMediaFileUrl(null);
                    setNewModalVisible(false);
                  } catch (e) {
                    setPostError(e.message || String(e));
                  } finally {
                    setPosting(false);
                  }
                }}
                disabled={posting}
              >
                <Text style={styles.btnText}>
                  {posting ? 'Posting…' : 'Post'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Interests Picker Modal (owner-only) */}
      <Modal
        transparent
        animationType="fade"
        visible={interestsModalVisible}
        onRequestClose={() => setInterestsModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 760 }]}>
            <Text style={styles.modalTitle}>Choose CIO interests</Text>
            <Text style={{ color: MUTED, marginBottom: 10 }}>
              Select all interests that apply to this CIO. Only the CIO owner can
              change this.
            </Text>

            <ScrollView
              style={{ maxHeight: 380 }}
              contentContainerStyle={{ paddingVertical: 4 }}
            >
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
                      style={[
                        styles.tagOption,
                        selected && styles.tagOptionSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.tagOptionText,
                          selected && styles.tagOptionTextSelected,
                        ]}
                      >
                        {tag}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[
                  styles.modalCancel,
                  interestsWorking && { opacity: 0.6 },
                ]}
                onPress={() => setInterestsModalVisible(false)}
                disabled={interestsWorking}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalSave,
                  interestsWorking && { opacity: 0.8 },
                ]}
                onPress={async () => {
                  if (interestsWorking) return;
                  setInterestsWorking(true);
                  try {
                    const list = Array.from(selectedTags);
                    const headers = {
                      'Content-Type': 'application/json',
                      ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    };
                    const res = await fetch(
                      `${API_CIOS}/${cio.id}/interests`,
                      {
                        method: 'PUT',
                        headers,
                        body: JSON.stringify({ interests: list }),
                      },
                    );
                    if (!res.ok) {
                      const body = await res.text();
                      alert?.(
                        `Save failed: ${res.status} ${res.statusText} ${body}`,
                      );
                      setInterestsWorking(false);
                      return;
                    }
                    await res.json();
                    await fetchCio();
                    setInterestsModalVisible(false);
                  } catch (e) {
                    console.error('Failed to save CIO interests', e);
                    alert?.(e.message || String(e));
                  } finally {
                    setInterestsWorking(false);
                  }
                }}
                disabled={interestsWorking}
              >
                <Text style={styles.modalSaveText}>
                  {interestsWorking ? 'Saving…' : 'Save interests'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit About Modal (owner-only) */}
      <Modal
        visible={aboutModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAboutModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 640 }]}>  
            <View style={styles.modalHeadRow}>
              <Text style={styles.modalTitle}>Edit description/profile</Text>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => setAboutModalVisible(false)}
              >
                <Text style={styles.linkBtnText}>Close</Text>
              </TouchableOpacity>
            </View>

            {aboutError ? <Text style={styles.formError}>{aboutError}</Text> : null}

            <Text style={styles.label}>Profile picture</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              {aboutPfp ? (
                <Image
                  source={{ uri: aboutPfp }}
                  style={[styles.pfp, { width: 96, height: 96, borderRadius: 20 }]}
                />
              ) : (
                <View style={[styles.pfp, styles.pfpPlaceholder, { width: 96, height: 96, borderRadius: 20 }]} />
              )}

              {Platform.OS === 'web' ? (
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files && e.target.files[0];
                    if (!f) return;
                    setAboutError(null);
                    setAboutUploadingPfp(true);
                    try {
                      const form = new FormData();
                      form.append('file', f);
                      const headers = token ? { Authorization: `Bearer ${token}` } : {};
                      const res = await fetch('http://localhost:3000/api/uploads', {
                        method: 'POST',
                        headers,
                        body: form,
                      });
                      if (!res.ok) {
                        const txt = await res.text();
                        setAboutError(`Upload failed: ${res.status} ${res.statusText} ${txt}`);
                        return;
                      }
                      const j = await res.json();
                      if (j?.url) setAboutPfp(j.url);
                    } catch (err) {
                      setAboutError(err.message || String(err));
                    } finally {
                      setAboutUploadingPfp(false);
                    }
                  }}
                  style={{ flex: 1 }}
                />
              ) : (
                <TouchableOpacity
                  style={styles.modalCancel}
                  onPress={async () => {
                    setAboutError(null);
                    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
                    if (status !== 'granted') {
                      setAboutError('Permission to access media library denied');
                      return;
                    }
                    const result = await ImagePicker.launchImageLibraryAsync({
                      mediaTypes: ImagePicker.MediaTypeOptions.Images,
                      quality: 0.85,
                    });
                    if (result.canceled || !result.assets?.length) return;
                    const asset = result.assets[0];
                    const uri = asset.uri;
                    if (!uri) return;

                    setAboutUploadingPfp(true);
                    try {
                      const name = uri.split('/').pop() || `upload_${Date.now()}`;
                      const ext = (name.split('.').pop() || '').toLowerCase();
                      const type = ext === 'png' ? 'image/png' : 'image/jpeg';
                      const form = new FormData();
                      form.append('file', { uri, name, type });
                      const headers = token ? { Authorization: `Bearer ${token}` } : {};
                      const res = await fetch('http://localhost:3000/api/uploads', {
                        method: 'POST',
                        headers,
                        body: form,
                      });
                      if (!res.ok) {
                        const txt = await res.text();
                        setAboutError(`Upload failed: ${res.status} ${res.statusText} ${txt}`);
                        return;
                      }
                      const j = await res.json();
                      if (j?.url) setAboutPfp(j.url);
                    } catch (err) {
                      setAboutError(err.message || String(err));
                    } finally {
                      setAboutUploadingPfp(false);
                    }
                  }}
                  disabled={aboutUploadingPfp}
                >
                  <Text style={styles.modalCancelText}>
                    {aboutUploadingPfp ? 'Uploading…' : 'Choose image'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            {aboutUploadingPfp ? (
              <Text style={{ color: MUTED, marginTop: 6 }}>Uploading…</Text>
            ) : null}

            <Text style={styles.label}>Description</Text>
            <TextInput
              value={aboutDraft}
              onChangeText={setAboutDraft}
              multiline
              placeholder="Write a short description for this CIO…"
              style={[styles.input, { minHeight: 200, textAlignVertical: 'top', width: '100%' }]}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[
                  styles.modalCancel,
                  aboutSaving && { opacity: 0.6 },
                ]}
                onPress={() => setAboutModalVisible(false)}
                disabled={aboutSaving}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalSave,
                  aboutSaving && { opacity: 0.8 },
                ]}
                onPress={async () => {
                  if (aboutSaving) return;
                  setAboutSaving(true);
                  try {
                    const headers = {
                      'Content-Type': 'application/json',
                      ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    };
                    const res = await fetch(
                      `${API_CIOS}/${cio.id}/description`,
                      {
                        method: 'PUT',
                        headers,
                        body: JSON.stringify({ description: aboutDraft, pfp: aboutPfp || cio?.pfp || '' }),
                      },
                    );
                    if (!res.ok) {
                      const body = await res.text();
                      alert?.(
                        `Save failed: ${res.status} ${res.statusText} ${body}`,
                      );
                      setAboutSaving(false);
                      return;
                    }
                    await res.json();
                    await fetchCio();
                    setAboutModalVisible(false);
                  } catch (e) {
                    console.error('Failed to save CIO description', e);
                    alert?.(e.message || String(e));
                  } finally {
                    setAboutSaving(false);
                  }
                }}
                disabled={aboutSaving}
              >
                <Text style={styles.modalSaveText}>
                  {aboutSaving ? 'Saving…' : 'Save'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit announcement modal */}
      <Modal
        visible={editModalVisible2}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible2(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeadRow}>
              <Text style={styles.modalTitle}>Edit announcement</Text>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => setEditModalVisible2(false)}
              >
                <Text style={styles.linkBtnText}>Close</Text>
              </TouchableOpacity>
            </View>

            {editError ? <Text style={styles.formError}>{editError}</Text> : null}

            <Text style={styles.label}>Description</Text>
            <TextInput
              value={editDescription}
              onChangeText={setEditDescription}
              multiline
              placeholder="Update text…"
              style={[styles.input, { minHeight: 96, textAlignVertical: 'top' }]}
            />

            <Text style={styles.label}>Media URL (optional)</Text>
            <TextInput
              value={editMediaUrl}
              onChangeText={setEditMediaUrl}
              placeholder="https://…"
              style={styles.input}
              autoCapitalize="none"
            />

            {Platform.OS === 'web' ? (
              <>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={async (e) => {
                    const f = e.target.files && e.target.files[0];
                    if (!f) return;
                    setEditUploadingMedia(true);
                    try {
                      const form = new FormData();
                      form.append('file', f);
                      const headers = token
                        ? { Authorization: `Bearer ${token}` }
                        : {};
                      const res = await fetch(
                        'http://localhost:3000/api/uploads',
                        { method: 'POST', headers, body: form },
                      );
                      if (!res.ok) {
                        const txt = await res.text();
                        setEditError(
                          `Upload failed: ${res.status} ${res.statusText} ${txt}`,
                        );
                        return;
                      }
                      const j = await res.json();
                      if (j?.url) setEditMediaFileUrl(j.url);
                    } catch (err) {
                      setEditError(err.message || String(err));
                    } finally {
                      setEditUploadingMedia(false);
                    }
                  }}
                  style={{ marginTop: 8 }}
                />
                {editUploadingMedia ? (
                  <Text style={{ color: MUTED, marginTop: 6 }}>
                    Uploading…
                  </Text>
                ) : editMediaFileUrl ? (
                  <Text style={{ color: '#15803D', marginTop: 6 }}>
                    Uploaded ✓
                  </Text>
                ) : null}
              </>
            ) : (
              <>
                <TouchableOpacity
                  onPress={async () => {
                    setEditError(null);
                    const { status } =
                      await ImagePicker.requestMediaLibraryPermissionsAsync();
                    if (status !== 'granted') {
                      setEditError('Permission to access media library denied');
                      return;
                    }
                    const res =
                      await ImagePicker.launchImageLibraryAsync({
                        mediaTypes: ImagePicker.MediaTypeOptions.All,
                        quality: 0.8,
                      });
                    if (res.canceled || !res.assets?.length) return;
                    const asset = res.assets[0];
                    const uri = asset.uri;
                    if (!uri) return;

                    setEditUploadingMedia(true);
                    try {
                      const name =
                        uri.split('/').pop() || `upload_${Date.now()}`;
                      let type = 'application/octet-stream';
                      const ext = (name.split('.').pop() || '').toLowerCase();
                      if (['jpg', 'jpeg'].includes(ext)) type = 'image/jpeg';
                      else if (ext === 'png') type = 'image/png';
                      else if (ext === 'gif') type = 'image/gif';
                      else if (ext === 'mp4') type = 'video/mp4';

                      const form = new FormData();
                      form.append('file', { uri, name, type });
                      const headers = token
                        ? { Authorization: `Bearer ${token}` }
                        : {};
                      const upRes = await fetch(
                        'http://localhost:3000/api/uploads',
                        {
                          method: 'POST',
                          headers,
                          body: form,
                        },
                      );
                      if (!upRes.ok) {
                        const txt = await upRes.text();
                        setEditError(
                          `Upload failed: ${upRes.status} ${upRes.statusText} ${txt}`,
                        );
                        return;
                      }
                      const j = await upRes.json();
                      if (j?.url) setEditMediaFileUrl(j.url);
                    } catch (err) {
                      setEditError(err.message || String(err));
                    } finally {
                      setEditUploadingMedia(false);
                    }
                  }}
                  style={styles.uploadBtn}
                >
                  <Text>
                    {editUploadingMedia
                      ? 'Uploading…'
                      : 'Pick image/video from device'}
                  </Text>
                </TouchableOpacity>
                {editUploadingMedia ? (
                  <Text style={{ color: MUTED }}>Uploading…</Text>
                ) : editMediaFileUrl ? (
                  <Text style={{ color: '#15803D' }}>Uploaded ✓</Text>
                ) : null}
              </>
            )}

            <View style={styles.inlineRow}>
              <TouchableOpacity
                onPress={() => {
                  setEditMediaUrl('');
                  setEditMediaFileUrl(null);
                }}
                style={[styles.btn, styles.btnGhost]}
              >
                <Text style={[styles.btnText, { color: TEXT }]}>
                  Remove media
                </Text>
              </TouchableOpacity>
              <Text style={{ color: MUTED }}>
                {editMediaFileUrl
                  ? 'Using uploaded media'
                  : editMediaUrl
                  ? 'Using manual URL'
                  : 'No media selected'}
              </Text>
            </View>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[styles.btn, styles.btnGhost]}
                onPress={() => setEditModalVisible2(false)}
                disabled={editing}
              >
                <Text style={[styles.btnText, { color: TEXT }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.btnAccent]}
                onPress={async () => {
                  setEditError(null);
                  if (!isExec) {
                    setEditError('Not authorized');
                    return;
                  }
                  if (!editAnn) {
                    setEditError('No announcement selected');
                    return;
                  }
                  setEditing(true);
                  try {
                    const payload = {
                      description: editDescription,
                      media: {
                        type: editMediaType || 'none',
                        url: editMediaFileUrl || editMediaUrl || '',
                      },
                    };
                    const headers = {
                      'Content-Type': 'application/json',
                      ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    };
                    const res = await fetch(
                      `${API_CIOS}/${cio.id}/announcements/${editAnn.id}`,
                      {
                        method: 'PUT',
                        headers,
                        body: JSON.stringify(payload),
                      },
                    );
                    if (!res.ok) {
                      const body = await res.text();
                      setEditError(
                        `Server error: ${res.status} ${res.statusText} ${body}`,
                      );
                      setEditing(false);
                      return;
                    }
                    await res.json();
                    await fetchCio();
                    setEditModalVisible2(false);
                    setEditAnn(null);
                    setEditMediaFileUrl(null);
                  } catch (e) {
                    setEditError(e.message || String(e));
                  } finally {
                    setEditing(false);
                  }
                }}
                disabled={editing}
              >
                <Text style={styles.btnText}>
                  {editing ? 'Saving…' : 'Save'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

/* ===== Styles ===== */
const styles = StyleSheet.create({
  page: {
    padding: 18,
    backgroundColor: BG,
    alignItems: 'center',
    paddingBottom: 72,
  },

  // header / identity
  headerCard: {
    width: '100%',
    maxWidth: 1100,
    backgroundColor: '#F9FAFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D0D7EE',
    padding: 18,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 18,
    zIndex: 1000,
    overflow: 'visible',
  },
  headerLeft: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
    flex: 1,
  },
  headerActions: {
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    zIndex: 10000,
  },

  hamburgerBtn: {
    backgroundColor: 'transparent',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    gap: 5,
    minWidth: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hamburgerLine: {
    width: 24,
    height: 3,
    backgroundColor: BRAND,
    borderRadius: 2,
  },

  dropdownMenu: {
    position: 'absolute',
    top: 50,
    right: 0,
    backgroundColor: CARD,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    minWidth: 200,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    zIndex: 9999,
    elevation: 9999,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    backgroundColor: '#fff',
  },
  dropdownText: {
    fontSize: 15,
    fontWeight: '600',
    color: TEXT,
  },

  pfp: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: SKEL,
  },
  pfpPlaceholder: {
    borderWidth: 1,
    borderColor: BORDER,
  },
  title: { fontSize: 22, fontWeight: '900', color: TEXT },
  subtitle: { color: MUTED, marginTop: 4 },
  headerAbout: { color: TEXT, marginTop: 4, lineHeight: 20 },
  headerAboutMuted: {
    color: MUTED,
    marginTop: 4,
    fontStyle: 'italic',
  },

  metaRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    flexWrap: 'wrap',
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillInfo: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  pillGood: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  pillMuted: { backgroundColor: '#F8FAFC', borderColor: BORDER },
  pillText: { fontWeight: '800', fontSize: 12 },

  // generic cards
  card: {
    width: '100%',
    maxWidth: 1100,
    backgroundColor: CARD,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    marginBottom: 12,
  },
  cardHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingBottom: 8,
  },
  cardTitle: { color: TEXT, fontWeight: '900', fontSize: 18 },
  cardBody: { color: TEXT, lineHeight: 20, marginTop: 8 },
  subLabel: {
    color: MUTED,
    fontSize: 12,
    marginTop: 2,
  },

  emptyCard: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
  },

  // grid for announcements
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
    marginTop: 8,
  },
  gridItem: { width: '33.333%', padding: 6, minWidth: 260 },
  annCard: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: CARD,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  annImage: { width: '100%', height: 140, backgroundColor: SKEL },
  annPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  annText: { padding: 10, color: TEXT },

  annMore: {
    position: 'absolute',
    top: 10,
    right: 16,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },

  // buttons
  btn: {
    backgroundColor: BRAND,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 120,
  },
  btnAccent: { backgroundColor: ACCENT },
  btnGhost: { backgroundColor: '#E5E7EB' },
  btnText: { color: '#fff', fontWeight: '700' },
  linkBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#0b1226',
  },
  linkBtnText: { color: '#fff', fontWeight: '700' },

  // modals
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: CARD,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    width: '92%',
    maxWidth: 760,
  },
  modalHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingBottom: 8,
  },
  modalTitle: { fontSize: 18, fontWeight: '900', color: TEXT },
  modalImage: {
    width: '100%',
    height: 260,
    marginBottom: 12,
    borderRadius: 10,
    backgroundColor: SKEL,
  },
  videoOpen: {
    alignSelf: 'flex-start',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BORDER,
    marginBottom: 12,
  },

  // tags / interests
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
  tagsScroll: {
    paddingVertical: 6,
    paddingRight: 12,
    gap: 10,
  },
  tabPill: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    marginRight: 8,
    minWidth: 80,
    maxWidth: 260,
    justifyContent: 'center',
  },
  tabPillText: { color: TEXT, fontWeight: '700' },
  tagSaved: {
    backgroundColor: '#F3F4F6',
    borderColor: BORDER,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  tagSavedText: { color: TEXT, fontWeight: '600' },
  tagOption: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#fff',
  },
  tagOptionSelected: {
    backgroundColor: BRAND,
    borderColor: BRAND,
  },
  tagOptionText: { fontWeight: '700', color: TEXT },
  tagOptionTextSelected: { color: '#fff' },
  emptyInterestsText: { color: MUTED },

  // modal controls
  modalActions: {
    flexDirection: 'row',
    marginTop: 14,
    justifyContent: 'flex-end',
    gap: 8,
  },
  modalCancel: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#e5e7eb',
    borderRadius: 10,
  },
  modalCancelText: { fontWeight: '700', color: '#111827' },
  modalSave: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: ACCENT,
    borderRadius: 10,
  },
  modalSaveText: { color: '#fff', fontWeight: '700' },

  // inputs
  label: {
    color: MUTED,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginTop: 10,
    marginBottom: 6,
    fontSize: 12,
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

  formError: {
    color: '#B91C1C',
    marginBottom: 6,
    fontWeight: '700',
  },

  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 12,
    gap: 8,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },

  // loading/error wrappers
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
    padding: 18,
    minWidth: 260,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  backBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#E5E7EB',
    marginRight: 4,
  },
  backBtnText: { color: TEXT, fontWeight: '800', fontSize: 12 },

  uploadBtn: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
  },
  ownerLabel: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BORDER,
    color: TEXT,
    fontWeight: '700',
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
});