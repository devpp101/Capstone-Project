// frontend/app/(tabs)/Logged_In/Profile.jsx

// Profile: first-stop experience after signup.
// Includes: Description, Interests, Links, Skills, and My Questions.

import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Image,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  Linking,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useAuth } from '../../../contexts/AuthContext';

const { width } = Dimensions.get('window');
const MAX_DESC = 300;

/* ===== Theme ===== */
const BRAND = '#232D4B';
const ACCENT = '#D67820';
const BG = '#eef1f5';
const CARD_BG = '#ffffff';
const BORDER = '#E5E7EB';
const TEXT_DARK = '#111827';
const TEXT_MUTED = '#4B5563';
const CHIP_BG = '#F3F4F6';
const SKEL = '#e9edf3';

/* ===== Interests catalog ===== */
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

const isNonEmpty = (s) => typeof s === 'string' && s.trim().length > 0;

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

export default function Profile() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const {
    user,
    token,
    updateDescription,
    updateInterests,
    updateLinks,
    updateSkills,
    updateProfilePhoto,
  } = useAuth();

  /* ===== Description ===== */
  const [currentDescription, setCurrentDescription] = useState(user?.description || '');
  const [modalVisible, setModalVisible] = useState(false);
  const [draft, setDraft] = useState(user?.description || '');
  const [saving, setSaving] = useState(false);

  /* ===== Interests ===== */
  const savedInterests = user?.interests || [];
  const [currentInterests, setCurrentInterests] = useState(savedInterests);
  const [interestsModalVisible, setInterestsModalVisible] = useState(false);
  const [interestsWorking, setInterestsWorking] = useState(false);
  const [selectedTags, setSelectedTags] = useState(new Set(savedInterests));

  /* ===== Links (GitHub + LinkedIn) ===== */
  const savedLinks = user?.links || {};
  const [linksModalVisible, setLinksModalVisible] = useState(false);
  const [githubDraft, setGithubDraft] = useState(savedLinks.github || '');
  const [linkedinDraft, setLinkedinDraft] = useState(savedLinks.linkedin || '');
  const [linksWorking, setLinksWorking] = useState(false);

  /* ===== Skills ===== */
  const savedSkills = Array.isArray(user?.skills) ? user.skills : [];
  const [currentSkills, setCurrentSkills] = useState(savedSkills);
  const [skillsModalVisible, setSkillsModalVisible] = useState(false);
  const [newSkill, setNewSkill] = useState('');
  const [skillsWorking, setSkillsWorking] = useState(false);

  /* ===== CIO Requests ===== */
  const [reqName, setReqName] = useState('');
  const [reqDescription, setReqDescription] = useState('');
  const [requests, setRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const [showRequestForm, setShowRequestForm] = useState(false);

  const hasPendingRequest = useMemo(
    () => Array.isArray(requests) && requests.some((r) => r?.status === 'pending'),
    [requests]
  );
  const hasApprovedRequest = useMemo(
    () => Array.isArray(requests) && requests.some((r) => r?.status === 'accepted' || r?.granted === true),
    [requests]
  );

  /* ===== My Questions ===== */
  const [myQuestionsModalVisible, setMyQuestionsModalVisible] = useState(false);
  const [myQuestions, setMyQuestions] = useState([]);
  const [myQuestionsLoading, setMyQuestionsLoading] = useState(false);

  /* ===== Profile photo ===== */
  const fileInputRef = useRef(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => {
    const raw = params?.showRequest;
    const flag = Array.isArray(raw) ? raw[0] : raw;
    if (flag === '1') {
      setShowRequestForm(true);
    }
  }, [params?.showRequest]);

  /* ===== Sync with user updates ===== */
  useEffect(() => {
    if (modalVisible || saving) return;
    const next = user?.description || '';
    setCurrentDescription(next);
    setDraft(next);
  }, [user, modalVisible, saving]);

  useEffect(() => {
    const next = Array.isArray(user?.interests) ? user.interests : [];
    setCurrentInterests(next);
    if (!interestsModalVisible) setSelectedTags(new Set(next));
  }, [user, interestsModalVisible]);

  useEffect(() => {
    const next = user?.links || {};
    if (!linksModalVisible) {
      setGithubDraft(next.github || '');
      setLinkedinDraft(next.linkedin || '');
    }
  }, [user, linksModalVisible]);

  useEffect(() => {
    const next = Array.isArray(user?.skills) ? user.skills : [];
    setCurrentSkills(next);
  }, [user]);

  /* ===== Identity helpers ===== */
  const initials = useMemo(() => {
    const a = (user?.firstName || '').trim();
    const b = (user?.lastName || '').trim();
    return `${a ? a[0].toUpperCase() : ''}${b ? b[0].toUpperCase() : ''}` || 'U';
  }, [user]);

  const roleLabel = user?.role 
    ? user.role === 'admin' 
      ? 'Admin' 
      : user.role === 'exec' 
        ? 'CIO Executive' 
        : 'Member' 
    : 'Member';

  const hasDescription = isNonEmpty(currentDescription);
  const hasInterests = Array.isArray(currentInterests) && currentInterests.length > 0;
  const hasLinks = isNonEmpty(savedLinks.github) || isNonEmpty(savedLinks.linkedin);
  const hasSkills = Array.isArray(currentSkills) && currentSkills.length > 0;

  // Very simple completion score: 4 pillars worth 25% each
  const { completionPercent, missingPillars } = useMemo(() => {
    const parts = [
      { key: 'description', label: 'Add a short description', done: hasDescription },
      { key: 'interests', label: 'Choose your interests', done: hasInterests },
      { key: 'links', label: 'Add GitHub / LinkedIn', done: hasLinks },
      { key: 'skills', label: 'Add at least one skill', done: hasSkills },
    ];
    const doneCount = parts.filter((p) => p.done).length;
    const percent = Math.round((doneCount / parts.length) * 100);
    return {
      completionPercent: percent,
      missingPillars: parts.filter((p) => !p.done).map((p) => p.label),
    };
  }, [hasDescription, hasInterests, hasLinks, hasSkills]);

  const uploadProfilePhotoFile = async (fileField) => {
    if (!token) {
      Alert.alert('Not authenticated', 'Please log in again and retry.');
      return;
    }

    setUploadingPhoto(true);
    try {
      const form = new FormData();
      form.append('file', fileField);
      form.append('folder', `users/${user?.id || 'unknown'}/profile`);

      const headers = { Authorization: `Bearer ${token}` };
      const uploadRes = await fetch(`${API_BASE}/uploads`, {
        method: 'POST',
        headers,
        body: form,
      });
      const uploadData = await uploadRes.json().catch(() => null);

      if (!uploadRes.ok || !uploadData?.publicUrl) {
        const message =
          uploadData?.error || `Upload failed (${uploadRes.status}) ${uploadRes.statusText}`;
        throw new Error(message);
      }

      const result = await updateProfilePhoto({
        url: uploadData.publicUrl,
        key: uploadData.key || '',
      });

      if (!result?.success) {
        throw new Error(result?.error || 'Failed to save profile photo');
      }
    } catch (err) {
      const message = err?.message || 'Failed to upload profile photo.';
      Alert.alert('Upload failed', message);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleWebFileChange = async (event) => {
    const file = event?.target?.files?.[0];
    if (!file) return;
    event.target.value = '';
    await uploadProfilePhotoFile(file);
  };

  const launchNativePhotoPicker = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Please allow media access to update your photo.');
      return;
    }

    const pick = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (pick.canceled || !pick.assets?.length) return;

    const asset = pick.assets[0];
    if (!asset?.uri) {
      Alert.alert('Upload failed', 'Could not read the selected image.');
      return;
    }

    const guessedName =
      asset.fileName ||
      `profile_${Date.now()}.${(asset.uri.split('.').pop() || 'jpg').replace(/\?.*$/, '')}`;
    const ext = (guessedName.split('.').pop() || 'jpg').toLowerCase();
    let mimeType = asset.mimeType || `image/${ext === 'jpg' ? 'jpeg' : ext}`;
    if (!mimeType.startsWith('image/')) {
      mimeType = 'image/jpeg';
    }

    await uploadProfilePhotoFile({
      uri: asset.uri,
      name: guessedName,
      type: mimeType,
    });
  };

  const handleChangePhotoPress = () => {
    if (uploadingPhoto) return;
    if (Platform.OS === 'web') {
      if (fileInputRef.current) {
        fileInputRef.current.click();
      }
      return;
    }
    launchNativePhotoPicker();
  };

  /* ===== Description handlers ===== */
  const handleOpenEdit = () => {
    setDraft(currentDescription);
    setModalVisible(true);
  };

  const handleCancel = () => {
    setDraft(currentDescription);
    setModalVisible(false);
  };

  const handleSave = async () => {
    if (saving) return;
    const trimmed = (draft || '').slice(0, MAX_DESC);
    const prev = currentDescription;

    setSaving(true);
    setCurrentDescription(trimmed);

    const result = await updateDescription(trimmed);
    if (!result?.success) {
      setCurrentDescription(prev);
      Alert.alert('Error', result?.error || 'Failed to update description');
      setSaving(false);
      return;
    }
    if (result.user?.description !== undefined) {
      setCurrentDescription(result.user.description || '');
    }
    setSaving(false);
    setModalVisible(false);
  };

  /* ===== Interests ===== */
  const openInterestsPicker = () => {
    setSelectedTags(new Set(currentInterests));
    setInterestsModalVisible(true);
  };

  const toggleTag = (tag) => {
    setSelectedTags((prev) => {
      const next = new Set(prev);
      next.has(tag) ? next.delete(tag) : next.add(tag);
      return next;
    });
  };

  const saveInterests = async () => {
    if (interestsWorking) return;
    setInterestsWorking(true);
    const list = Array.from(selectedTags);
    const result = await updateInterests(list);
    if (!result?.success) {
      Alert.alert('Error', result?.error || 'Failed to save interests');
      setInterestsWorking(false);
      return;
    }
    setCurrentInterests(Array.isArray(result.user?.interests) ? result.user.interests : list);
    setInterestsWorking(false);
    setInterestsModalVisible(false);
  };

  /* ===== Links ===== */
  const openLinksModal = () => {
    setGithubDraft(savedLinks.github || '');
    setLinkedinDraft(savedLinks.linkedin || '');
    setLinksModalVisible(true);
  };

  const saveLinks = async () => {
    if (linksWorking) return;
    const gh = githubDraft.trim();
    const li = linkedinDraft.trim();

    const normalizeGithub = (input) => {
      if (!input) return '';
      let s = input.trim();
      if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
      try {
        const u = new URL(s);
        const host = u.hostname.replace(/^www\./i, '');
        if (host !== 'github.com') return '';
        const parts = u.pathname.split('/').filter(Boolean);
        return parts.length ? `https://github.com/${parts[0]}` : '';
      } catch {
        return '';
      }
    };

    const normalizeLinkedIn = (input) => {
      if (!input) return '';
      let s = input.trim();
      if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
      try {
        const u = new URL(s);
        const host = u.hostname.replace(/^www\./i, '');
        if (host !== 'linkedin.com') return '';
        const parts = u.pathname.split('/').filter(Boolean);
        if (parts.length >= 2 && ['in', 'company', 'school'].includes(parts[0])) {
          return `https://www.linkedin.com/${parts[0]}/${parts[1]}`;
        }
        return '';
      } catch {
        return '';
      }
    };

    const ghNorm = gh ? normalizeGithub(gh) : '';
    const liNorm = li ? normalizeLinkedIn(li) : '';

    if (gh && !ghNorm) {
      return Alert.alert(
        'Invalid GitHub URL',
        'Please paste your GitHub profile URL (e.g. https://github.com/username).'
      );
    }

    if (li && !liNorm) {
      return Alert.alert(
        'Invalid LinkedIn URL',
        'Please paste your LinkedIn profile/company/school URL (e.g. https://www.linkedin.com/in/your-handle/).'
      );
    }

    setLinksWorking(true);
    const result = await updateLinks({ github: ghNorm || '', linkedin: liNorm || '' });
    if (!result?.success) {
      Alert.alert('Error', result?.error || 'Failed to save links');
      setLinksWorking(false);
      return;
    }

    if (result.user?.links) {
      setGithubDraft(result.user.links.github || '');
      setLinkedinDraft(result.user.links.linkedin || '');
    }

    setLinksWorking(false);
    setLinksModalVisible(false);
  };

  /* ===== Skills ===== */
  const openSkillsModal = () => {
    setNewSkill('');
    setSkillsModalVisible(true);
  };

  const addSkillLocal = () => {
    const val = newSkill.trim();
    if (!val) return;
    if (currentSkills.includes(val)) {
      Alert.alert('Duplicate', 'You already added this skill.');
      return;
    }
    setCurrentSkills((prev) => [...prev, val]);
    setNewSkill('');
  };

  const saveSkills = async () => {
    if (skillsWorking) return;
    setSkillsWorking(true);
    const result = await updateSkills(currentSkills);
    if (!result?.success) {
      Alert.alert('Error', result?.error || 'Failed to save skills');
      setSkillsWorking(false);
      return;
    }
    setCurrentSkills(Array.isArray(result.user?.skills) ? result.user.skills : currentSkills);
    setSkillsWorking(false);
    setSkillsModalVisible(false);
  };

  const removeSkill = (skill) => {
    if (Platform.OS === 'web') {
      (async () => {
        const next = currentSkills.filter((s) => s !== skill);
        setCurrentSkills(next);
        const res = await updateSkills(next);
        if (!res?.success) {
          Alert.alert('Error', res?.error || 'Failed to remove skill');
          setCurrentSkills((prev) => (Array.isArray(res?.user?.skills) ? res.user.skills : prev));
        }
      })();
      return;
    }

    Alert.alert('Remove skill', `Remove "${skill}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          const next = currentSkills.filter((s) => s !== skill);
          setCurrentSkills(next);
          const res = await updateSkills(next);
          if (!res?.success) {
            Alert.alert('Error', res?.error || 'Failed to remove skill');
            setCurrentSkills((prev) => (Array.isArray(res?.user?.skills) ? res.user.skills : prev));
          }
        },
      },
    ]);
  };

  /* ===== CIO Requests ===== */
  const fetchRequests = async () => {
    setRequestsLoading(true);
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(`${API_BASE}/requests/mine`, { headers });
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
  };

  const handleCreateFromRequest = (request) => {
    if (!request?.id) return;
    router.push({
      pathname: '/(tabs)/Logged_In/create_club',
      params: {
        requestId: request.id,
        name: request.name || '',
        description: request.description || '',
      },
    });
  };

  useEffect(() => {
    if (user) fetchRequests();
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      fetchRequests();
    }, [token])
  );

  const submitRequest = async () => {
    if (requestSubmitting) return;
    if (hasPendingRequest) {
      Alert.alert('Request Pending', 'You already have a request pending. Please wait for a decision.');
      return;
    }
    if (hasApprovedRequest) {
      Alert.alert('Create CIO before sending another request', 'Create your CIO from the approved request before submitting a new one.');
      return;
    }
    if (!reqName.trim()) return Alert.alert('Enter a CIO name to request');
    setRequestSubmitting(true);
    try {
      const headers = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
      const res = await fetch(`${API_BASE}/requests`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ name: reqName.trim(), description: reqDescription.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        Alert.alert('Error', data?.error || `Failed (${res.status})`);
      } else {
        setReqName('');
        setReqDescription('');
        await fetchRequests();
      }
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to submit request');
    } finally {
      setRequestSubmitting(false);
    }
  };

  /* ===== My Questions ===== */
  const fetchMyQuestions = async () => {
    setMyQuestionsLoading(true);
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(`${API_BASE}/questions/mine`, { headers });
      if (!res.ok) {
        const txt = await res.text();
        Alert.alert('Error', `Failed to load your questions: ${res.status} ${res.statusText} ${txt}`);
        setMyQuestions([]);
        return;
      }
      const list = await res.json();
      setMyQuestions(Array.isArray(list) ? list : []);
    } catch (e) {
      console.error('Failed to fetch my questions', e);
      Alert.alert('Error', 'Failed to load your questions');
      setMyQuestions([]);
    } finally {
      setMyQuestionsLoading(false);
    }
  };

  const isWide = width >= 800;

  return (
    <View style={styles.page}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Header / identity */}
          <View style={styles.headerCard}>
            <View style={styles.headerLeft}>
              <View style={styles.avatar}>
                {user?.pfp ? (
                  <Image source={{ uri: user.pfp }} resizeMode="cover" style={styles.avatarImage} />
                ) : (
                  <Image
                    source={require('../../../assets/images/icon.png')}
                    resizeMode="cover"
                    style={styles.avatarImage}
                  />
                )}
                {!user?.pfp && (
                  <View style={styles.avatarOverlay}>
                    <Text style={styles.avatarInitials}>{initials}</Text>
                  </View>
                )}
                {uploadingPhoto && (
                  <View style={styles.avatarUploadingOverlay}>
                    <ActivityIndicator color="#fff" />
                  </View>
                )}
              </View>

              <View style={styles.identity}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={styles.nameText}>
                    {user?.firstName} {user?.lastName}
                  </Text>
                  <View style={styles.rolePill}>
                    <Text style={styles.rolePillText}>{roleLabel}</Text>
                  </View>
                </View>
                <Text style={styles.emailText}>{user?.email}</Text>
              </View>
            </View>

            {Platform.OS === 'web' && (
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleWebFileChange}
              />
            )}

            <TouchableOpacity
              style={[styles.secondaryButton, uploadingPhoto && { opacity: 0.7 }]}
              onPress={handleChangePhotoPress}
              disabled={uploadingPhoto}
              activeOpacity={0.9}
            >
              {uploadingPhoto ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.secondaryButtonText}>Change profile picture</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Profile completion meta - hide at 100% */}
          {completionPercent < 100 && (
            <View style={styles.metaCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.metaLabel}>Profile completeness</Text>
                <View style={styles.metaProgressBar}>
                  <View
                    style={[
                      styles.metaProgressFill,
                      { width: `${Math.min(100, Math.max(0, completionPercent))}%` },
                    ]}
                  />
                </View>
                <Text style={styles.metaSummary}>
                  {completionPercent}% complete · Stand out by finishing your profile.
                </Text>
              </View>
              <View style={styles.metaBadges}>
                {missingPillars.slice(0, 2).map((label) => (
                  <View key={label} style={styles.metaPill}>
                    <Text style={styles.metaPillText}>• {label}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* About */}
          <View style={[styles.card, { marginTop: 18 }]}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>About</Text>
            </View>

            <View
              style={[
                styles.aboutRow,
                !isWide && { flexDirection: 'column', gap: 12, alignItems: 'stretch' },
              ]}
            >
              <View style={styles.descriptionBox}>
                <Text style={styles.descriptionLabel}>DESCRIPTION</Text>
                <Text style={styles.descriptionText}>
                  {currentDescription || '(No description yet)'}
                </Text>
              </View>

              <TouchableOpacity
                onPress={handleOpenEdit}
                style={[styles.primaryButton, saving && { opacity: 0.7 }]}
                disabled={saving}
                activeOpacity={0.9}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    {hasDescription ? 'Edit description' : 'Add description'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Links */}
          <View style={[styles.card, { marginTop: 16 }]}>
            <View style={[styles.cardHeader, styles.headerRow]}>
              <Text style={styles.cardTitle}>Links</Text>
              <TouchableOpacity style={styles.linkButton} onPress={openLinksModal} activeOpacity={0.9}>
                <Text style={styles.linkButtonText}>
                  {hasLinks ? 'Add / Edit links' : 'Add links'}
                </Text>
              </TouchableOpacity>
            </View>

            {!hasLinks ? (
              <Text style={styles.emptyInterestsText}>
                No links added yet. Add your GitHub and LinkedIn so CIOs can explore your work.
              </Text>
            ) : (
              <View style={styles.tagsWrap}>
                {isNonEmpty(savedLinks.github) && (
                  <TouchableOpacity
                    onPress={() => Linking.openURL(savedLinks.github)}
                    onLongPress={async () => {
                      if (
                        typeof navigator !== 'undefined' &&
                        navigator.clipboard &&
                        navigator.clipboard.writeText
                      ) {
                        try {
                          await navigator.clipboard.writeText(savedLinks.github);
                          Alert.alert('Copied', 'GitHub URL copied to clipboard');
                        } catch {
                          Alert.alert('Copy failed', 'Could not copy URL to clipboard');
                        }
                      } else {
                        Alert.alert('GitHub URL', savedLinks.github);
                      }
                    }}
                    style={[styles.tagSaved, styles.linkChip]}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.linkText} numberOfLines={1} ellipsizeMode="middle">
                      {savedLinks.github}
                    </Text>
                  </TouchableOpacity>
                )}
                {isNonEmpty(savedLinks.linkedin) && (
                  <TouchableOpacity
                    onPress={() => Linking.openURL(savedLinks.linkedin)}
                    onLongPress={async () => {
                      if (
                        typeof navigator !== 'undefined' &&
                        navigator.clipboard &&
                        navigator.clipboard.writeText
                      ) {
                        try {
                          await navigator.clipboard.writeText(savedLinks.linkedin);
                          Alert.alert('Copied', 'LinkedIn URL copied to clipboard');
                        } catch {
                          Alert.alert('Copy failed', 'Could not copy URL to clipboard');
                        }
                      } else {
                        Alert.alert('LinkedIn URL', savedLinks.linkedin);
                      }
                    }}
                    style={[styles.tagSaved, styles.linkChip]}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.linkText} numberOfLines={1} ellipsizeMode="middle">
                      {savedLinks.linkedin}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>

          {/* Interests */}
          <View style={[styles.card, { marginTop: 16 }]}>
            <View style={[styles.cardHeader, styles.headerRow]}>
              <Text style={styles.cardTitle}>Interests</Text>
              <TouchableOpacity
                style={styles.linkButton}
                onPress={openInterestsPicker}
                activeOpacity={0.9}
              >
                <Text style={styles.linkButtonText}>
                  {hasInterests ? 'Add / Edit interests' : 'Add interests'}
                </Text>
              </TouchableOpacity>
            </View>

            {!hasInterests ? (
              <Text style={styles.emptyInterestsText}>
                No interests added yet. Tap “Add interests” to personalize which CIOs you see.
              </Text>
            ) : (
              <View style={styles.tagsWrap}>
                {currentInterests.map((tag) => (
                  <View key={tag} style={styles.tagSaved}>
                    <Text style={styles.tagSavedText}>{tag}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Skills */}
          <View style={[styles.card, { marginTop: 16 }]}>
            <View style={[styles.cardHeader, styles.headerRow]}>
              <Text style={styles.cardTitle}>Skills</Text>
              <TouchableOpacity
                style={styles.linkButton}
                onPress={openSkillsModal}
                activeOpacity={0.9}
              >
                <Text style={styles.linkButtonText}>
                  {hasSkills ? 'Add / Edit skills' : 'Add skill'}
                </Text>
              </TouchableOpacity>
            </View>

            {!hasSkills ? (
              <Text style={styles.emptyInterestsText}>
                No skills yet. Add a few skills so CIOs know what you bring to the table.
              </Text>
            ) : (
              <View style={styles.tagsWrap}>
                {currentSkills.map((sk) => (
                  <View
                    key={sk}
                    style={[styles.tagSaved, styles.skillChip, styles.skillChipWithRemove]}
                  >
                    <Text style={styles.tagSavedText}>{sk}</Text>
                    <TouchableOpacity style={styles.removeButton} onPress={() => removeSkill(sk)}>
                      <Text style={styles.removeButtonText}>×</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* My Questions */}
          <View style={[styles.card, { marginTop: 16, marginBottom: 20 }]}>
            <View style={[styles.cardHeader, styles.headerRow]}>
              <Text style={styles.cardTitle}>My Questions</Text>
              <TouchableOpacity
                style={styles.linkButton}
                onPress={() => {
                  setMyQuestionsModalVisible(true);
                  fetchMyQuestions();
                }}
                activeOpacity={0.9}
              >
                <Text style={styles.linkButtonText}>View my questions</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.emptyInterestsText}>
              Review the questions you’ve sent to CIOs and any answers you’ve received.
            </Text>
          </View>

          {/* Toggle to reveal CIO request form (tucked away) */}
          <View style={{ alignItems: 'center', marginBottom: 24 }}>
            <TouchableOpacity onPress={() => setShowRequestForm((v) => !v)} activeOpacity={0.8}>
              <Text style={{ color: BRAND, fontWeight: '800', textDecorationLine: 'underline' }}>
                {showRequestForm ? 'Hide CIO request form' : 'Request a CIO (admin review)'}
              </Text>
            </TouchableOpacity>
          </View>

          {showRequestForm ? (
            <View style={[styles.card, { marginBottom: 28 }]}> 
              <View style={[styles.cardHeader, styles.headerRow]}>
                <Text style={styles.cardTitle}>CIO Requests</Text>
              </View>
              {hasPendingRequest ? (
                <Text style={{ color: '#b45309', fontWeight: '700', marginBottom: 8 }}>
                  Request Pending — you already have a request under review.
                </Text>
              ) : hasApprovedRequest ? (
                <Text style={{ color: '#b45309', fontWeight: '700', marginBottom: 8 }}>
                  Create CIO before sending another request — use your approved request first.
                </Text>
              ) : (
                <>
                  <Text style={styles.inputLabel}>Requested CIO name</Text>
                  <TextInput
                    placeholder="e.g. ACM at UVA"
                    value={reqName}
                    onChangeText={setReqName}
                    style={styles.textInput}
                  />
                  <Text style={styles.inputLabel}>Description</Text>
                  <TextInput
                    placeholder="Why should this CIO be created?"
                    value={reqDescription}
                    onChangeText={setReqDescription}
                    style={[styles.textInput, { minHeight: 90 }]}
                    multiline
                  />
                  <TouchableOpacity
                    style={[styles.primaryButton, requestSubmitting && { opacity: 0.7, backgroundColor: '#6B7280' }]}
                    onPress={submitRequest}
                    disabled={requestSubmitting}
                  >
                    <Text style={styles.primaryButtonText}>{requestSubmitting ? 'Submitting…' : 'Submit request'}</Text>
                  </TouchableOpacity>
                </>
              )}

              <View style={{ marginTop: 14 }}>
                <View style={[styles.cardHeader, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                  <Text style={styles.cardTitle}>Your requests</Text>
                </View>
                {requestsLoading ? (
                  <ActivityIndicator style={{ marginTop: 8 }} />
                ) : requests.length === 0 ? (
                  <Text style={styles.emptyInterestsText}>No requests yet.</Text>
                ) : (
                  <View style={{ gap: 10, marginTop: 8 }}>
                    {requests.map((r) => (
                      <View key={r.id} style={styles.requestRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontWeight: '800', color: TEXT_DARK }}>{r.name}</Text>
                          <Text style={{ color: TEXT_MUTED, marginTop: 4 }}>{r.description || '(no description)'}</Text>
                          <Text style={{ color: TEXT_MUTED, marginTop: 4 }}>Status: {r.status || (r.granted ? 'accepted' : 'pending')}</Text>
                          {r.reason ? <Text style={{ color: '#b91c1c', marginTop: 4 }}>Reason: {r.reason}</Text> : null}
                          {r.status === 'accepted' || r.granted ? (
                            <TouchableOpacity
                              style={[styles.primaryButton, { marginTop: 8 }]}
                              onPress={() => handleCreateFromRequest(r)}
                            >
                              <Text style={styles.primaryButtonText}>Create CIO from this request</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Edit Description Modal */}
      <Modal transparent animationType="fade" visible={modalVisible} onRequestClose={handleCancel}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit description</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Write a short bio or summary..."
              value={draft}
              onChangeText={(t) => setDraft(t.length > MAX_DESC ? t.slice(0, MAX_DESC) : t)}
              multiline
              numberOfLines={5}
            />
            <Text style={styles.helperText}>
              {MAX_DESC - (draft?.length || 0)} characters left
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalCancel, saving && { opacity: 0.6 }]}
                onPress={handleCancel}
                disabled={saving}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalSave,
                  (draft || '') === (currentDescription || '') && { opacity: 0.7 },
                  saving && { opacity: 0.8 },
                ]}
                onPress={handleSave}
                disabled={saving || (draft || '') === (currentDescription || '')}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalSaveText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Interests Picker Modal */}
      <Modal
        transparent
        animationType="fade"
        visible={interestsModalVisible}
        onRequestClose={() => setInterestsModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 760 }]}>
            <Text style={styles.modalTitle}>Choose your interests</Text>
            <Text style={{ color: TEXT_MUTED, marginBottom: 10 }}>
              Select all that apply. Your picks shape which CIOs and events we highlight.
            </Text>

            <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ paddingVertical: 4 }}>
              <View style={styles.tagsWrap}>
                {ALL_INTEREST_TAGS.map((tag) => {
                  const selected = selectedTags.has(tag);
                  return (
                    <TouchableOpacity
                      key={tag}
                      onPress={() => toggleTag(tag)}
                      style={[styles.tagOption, selected && styles.tagOptionSelected]}
                      activeOpacity={0.85}
                    >
                      <Text
                        style={[styles.tagOptionText, selected && styles.tagOptionTextSelected]}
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
                style={[styles.modalCancel, interestsWorking && { opacity: 0.6 }]}
                onPress={() => setInterestsModalVisible(false)}
                disabled={interestsWorking}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSave, interestsWorking && { opacity: 0.8 }]}
                onPress={saveInterests}
                disabled={interestsWorking}
              >
                {interestsWorking ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalSaveText}>Save interests</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Links Modal */}
      <Modal
        transparent
        animationType="fade"
        visible={linksModalVisible}
        onRequestClose={() => setLinksModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 640 }]}>
            <Text style={styles.modalTitle}>Add / Edit links</Text>

            <Text style={styles.inputLabel}>GitHub</Text>
            <TextInput
              placeholder="https://github.com/username"
              value={githubDraft}
              onChangeText={setGithubDraft}
              autoCapitalize="none"
              style={styles.textInput}
            />

            <Text style={[styles.inputLabel, { marginTop: 10 }]}>LinkedIn</Text>
            <TextInput
              placeholder="https://www.linkedin.com/in/your-handle/"
              value={linkedinDraft}
              onChangeText={setLinkedinDraft}
              autoCapitalize="none"
              style={styles.textInput}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalCancel, linksWorking && { opacity: 0.6 }]}
                onPress={() => setLinksModalVisible(false)}
                disabled={linksWorking}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSave, linksWorking && { opacity: 0.8 }]}
                onPress={saveLinks}
                disabled={linksWorking}
              >
                {linksWorking ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalSaveText}>Save links</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Skills Modal */}
      <Modal
        transparent
        animationType="fade"
        visible={skillsModalVisible}
        onRequestClose={() => setSkillsModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 640 }]}>
            <Text style={styles.modalTitle}>Add skills</Text>
            <Text style={{ color: TEXT_MUTED, marginBottom: 10 }}>
              Add one skill at a time (e.g., “Python”, “Figma”, “Project Management”).
            </Text>

            <View style={{ gap: 8 }}>
              <TextInput
                placeholder="Type a skill (press Add)"
                value={newSkill}
                onChangeText={setNewSkill}
                autoCapitalize="words"
                style={styles.textInput}
              />
              <TouchableOpacity
                style={[styles.modalSave, { alignSelf: 'flex-start' }]}
                onPress={addSkillLocal}
                disabled={!newSkill.trim()}
              >
                <Text style={styles.modalSaveText}>Add</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.tagsWrap, { marginTop: 12 }]}>
              {currentSkills.map((sk) => (
                <View
                  key={sk}
                  style={[styles.tagSaved, styles.skillChip, styles.skillChipWithRemove]}
                >
                  <Text style={styles.tagSavedText}>{sk}</Text>
                  <TouchableOpacity style={styles.removeButton} onPress={() => removeSkill(sk)}>
                    <Text style={styles.removeButtonText}>×</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalCancel, skillsWorking && { opacity: 0.6 }]}
                onPress={() => setSkillsModalVisible(false)}
                disabled={skillsWorking}
              >
                <Text style={styles.modalCancelText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSave, skillsWorking && { opacity: 0.8 }]}
                onPress={saveSkills}
                disabled={skillsWorking}
              >
                {skillsWorking ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalSaveText}>Save skills</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* My Questions Modal */}
      <Modal
        transparent
        animationType="fade"
        visible={myQuestionsModalVisible}
        onRequestClose={() => setMyQuestionsModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 820 }]}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <Text style={styles.modalTitle}>My questions</Text>
              <TouchableOpacity
                style={styles.linkButton}
                onPress={() => setMyQuestionsModalVisible(false)}
                activeOpacity={0.9}
              >
                <Text style={styles.linkButtonText}>Close</Text>
              </TouchableOpacity>
            </View>

            {myQuestionsLoading ? (
              <ActivityIndicator color={BRAND} />
            ) : myQuestions.length === 0 ? (
              <Text style={{ color: TEXT_MUTED }}>You haven’t asked any questions yet.</Text>
            ) : (
              <ScrollView style={{ maxHeight: 420 }}>
                {myQuestions.map((q) => (
                  <View
                    key={q.id}
                    style={{
                      marginBottom: 12,
                      borderBottomWidth: 1,
                      borderBottomColor: BORDER,
                      paddingBottom: 8,
                    }}
                  >
                    <Text style={{ fontWeight: '800', color: TEXT_DARK }}>{q.question}</Text>
                    <Text style={{ color: TEXT_MUTED, marginTop: 6, fontSize: 12 }}>
                      CIO: {q.cioName || q.cioId}
                    </Text>
                    <Text style={{ color: TEXT_MUTED, marginTop: 4, fontSize: 12 }}>
                      Asked: {q.askedAt ? new Date(q.askedAt).toLocaleString() : 'Unknown'}
                    </Text>
                    {q.answer ? (
                      <View style={{ marginTop: 8 }}>
                        <Text style={{ fontWeight: '700', color: TEXT_DARK }}>Answer</Text>
                        <Text style={{ marginTop: 4, color: TEXT_DARK }}>{q.answer}</Text>
                        <Text style={{ color: TEXT_MUTED, marginTop: 4, fontSize: 12 }}>
                          Answered:{' '}
                          {q.answeredAt ? new Date(q.answeredAt).toLocaleString() : 'Unknown'}
                        </Text>
                      </View>
                    ) : (
                      <Text style={{ color: TEXT_MUTED, marginTop: 8 }}>No answer yet.</Text>
                    )}
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ===== Styles ===== */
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
    padding: 20,
    borderWidth: 1,
    borderColor: BORDER,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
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
  avatarUploadingOverlay: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  avatarInitials: { color: '#fff', fontSize: 28, fontWeight: '700' },
  identity: { marginLeft: 16, flexShrink: 1 },
  nameText: { color: TEXT_DARK, fontSize: 22, fontWeight: '800' },
  emailText: { color: TEXT_MUTED, fontSize: 14, marginTop: 4 },
  subtleText: { color: TEXT_MUTED, fontSize: 12, marginTop: 4 },
  rolePill: {
    backgroundColor: '#EAEFF6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D6DEEB',
  },
  rolePillText: { color: '#1F3A8A', fontWeight: '700', fontSize: 12 },

  secondaryButton: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10,
  },
  secondaryButtonText: { color: '#fff', fontWeight: '600', fontSize: 13 },

  /* Profile meta / completion */
  metaCard: {
    marginTop: 14,
    marginBottom: 4,
    backgroundColor: CARD_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  metaLabel: {
    color: TEXT_MUTED,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  metaProgressBar: {
    marginTop: 6,
    width: '100%',
    height: 6,
    borderRadius: 999,
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
  },
  metaProgressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: ACCENT,
  },
  metaSummary: {
    marginTop: 6,
    color: TEXT_DARK,
    fontSize: 13,
    fontWeight: '600',
  },
  metaBadges: {
    flexShrink: 0,
    alignItems: 'flex-end',
    gap: 4,
  },
  metaPill: {
    backgroundColor: '#F3F4FF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#D1D5F0',
    maxWidth: 210,
  },
  metaPillText: {
    color: '#1E3A8A',
    fontSize: 11,
    fontWeight: '700',
  },
  metaPillDone: {
    backgroundColor: '#ECFDF5',
    borderColor: '#6EE7B7',
  },
  metaPillTextDone: {
    color: '#065F46',
    fontSize: 11,
    fontWeight: '800',
  },

  /* Generic cards */
  card: {
    backgroundColor: CARD_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    padding: 20,
  },
  cardHeader: {
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingBottom: 8,
  },
  cardTitle: { fontSize: 18, fontWeight: '700', color: TEXT_DARK },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },

  /* About */
  aboutRow: { flexDirection: 'row', alignItems: 'stretch' },
  descriptionBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    padding: 14,
    backgroundColor: '#fafafa',
    minHeight: 110,
  },
  descriptionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: TEXT_MUTED,
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  descriptionText: { fontSize: 15, color: TEXT_DARK, lineHeight: 21 },

  primaryButton: {
    backgroundColor: BRAND,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 10,
    alignSelf: 'center',
    minWidth: 180,
    alignItems: 'center',
    marginLeft: 16,
  },
  primaryButtonText: { color: '#fff', fontWeight: '700' },

  /* Links / Interests / Skills tags */
  linkButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#0b1226',
  },
  linkButtonText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  tagSaved: {
    backgroundColor: CHIP_BG,
    borderColor: BORDER,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  tagSavedText: { color: TEXT_DARK, fontWeight: '600' },
  requestRow: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#fafafa',
  },
  linkChip: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  linkText: { color: TEXT_DARK, fontWeight: '600', maxWidth: 260, fontSize: 13 },
  skillChip: { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' },
  emptyInterestsText: { color: TEXT_MUTED, marginTop: 4, fontSize: 14 },

  /* Modals */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 640,
    backgroundColor: CARD_BG,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 18,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: TEXT_DARK, marginBottom: 10 },
  textInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  inputLabel: {
    fontWeight: '800',
    color: TEXT_MUTED,
    marginBottom: 6,
    fontSize: 12,
    letterSpacing: 0.5,
  },
  helperText: { textAlign: 'right', color: TEXT_MUTED, fontSize: 12, marginTop: 6 },
  modalActions: { flexDirection: 'row', marginTop: 14, justifyContent: 'flex-end' },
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
    marginLeft: 10,
  },
  modalSaveText: { color: '#fff', fontWeight: '700' },

  tagOption: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#fff',
  },
  tagOptionSelected: { backgroundColor: BRAND, borderColor: BRAND },
  tagOptionText: { fontWeight: '700', color: TEXT_DARK },
  tagOptionTextSelected: { color: '#fff' },

  skillChipWithRemove: { flexDirection: 'row', alignItems: 'center' },
  removeButton: {
    marginLeft: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  removeButtonText: { color: '#DC2626', fontWeight: '700', lineHeight: 18 },

  /* Skeleton helper */
  skelLine: { height: 12, borderRadius: 8, backgroundColor: SKEL },
});
