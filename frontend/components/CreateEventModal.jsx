// frontend/components/CreateEventModal.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  View,
  Text,
  Modal,
  TextInput,
  Switch,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Platform,
  Animated,
} from 'react-native';
import { Calendar } from 'react-native-calendars';

/* ===== Theme ===== */
const NAVY = '#0f172a';
const BRAND = '#232D4B';
const ACCENT = '#D67820';
const GREEN = '#10B981';
const RED = '#EF4444';
const CARD = '#ffffff';
const BORDER = '#E5E7EB';
const TEXT_DARK = '#0f172a';
const TEXT_MUTED = '#6B7280';

// Members & Groups



function CreateEventModalContent({ visible, onClose, cioId, onEventCreated }) {

const [members, setMembers] = useState([]);
const [groups, setGroups] = useState([]);
const [selectedMembers, setSelectedMembers] = useState([]);
const [selectedGroups, setSelectedGroups] = useState([]);
const [searchQuery, setSearchQuery] = useState('');
  const { token, user } = useAuth();

  // Core fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');

  // Privacy
  const [isPrivate, setIsPrivate] = useState(false);
  const [includeAllMembers, setIncludeAllMembers] = useState(false);
  const [invitedUserIds, setInvitedUserIds] = useState('');

  // Date & time
  const [selectedDate, setSelectedDate] = useState(null); // 'YYYY-MM-DD'
  const [startHour, setStartHour] = useState('');
  const [startMinute, setStartMinute] = useState('');
  const [startAmPm, setStartAmPm] = useState('AM');
  const [endHour, setEndHour] = useState('');
  const [endMinute, setEndMinute] = useState('');
  const [endAmPm, setEndAmPm] = useState('PM');

  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState(null);

  // Popup animation
  const scale = useRef(new Animated.Value(0.95)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    
    if (visible) {
      Animated.parallel([
        Animated.timing(scale, { toValue: 1, duration: 170, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 170, useNativeDriver: true }),
      ]).start();
    } else {
      scale.setValue(0.95);
      opacity.setValue(0);
    }
  }, [visible, scale, opacity]);

  useEffect(() => {
  if (!visible) return;

  async function fetchMembers() {
    try {
      console.log('Fetching members for cioId:', cioId);
      const memres = await fetch(`http://127.0.0.1:3000/api/cios/${cioId}/members`);
      const groupres = await fetch(`http://127.0.0.1:3000/api/cios/${cioId}/groups`);
      const memdata = await memres.json();
      const groupdata = await groupres.json();
      setMembers(memdata || []);
      setGroups(groupdata.groups || []);
    } catch (err) {
      console.error('Failed to load members/groups:', err);
    }
  }

  fetchMembers();
}, [visible, cioId]);


  

  const to24Hour = (hourStr, ampm) => {
    const h = parseInt(hourStr, 10);
    if (Number.isNaN(h) || h < 1 || h > 12) return null;
    if (ampm === 'AM') return h === 12 ? 0 : h;
    return h === 12 ? 12 : h + 12;
  };

  const canSubmit = useMemo(() => {
    const okTitle = title.trim().length > 0;
    const okDate = !!selectedDate;

    const sh24 = to24Hour(startHour, startAmPm);
    const eh24 = to24Hour(endHour, endAmPm);

    const sm = parseInt(startMinute, 10);
    const em = parseInt(endMinute, 10);
    const okStartMin = !Number.isNaN(sm) && sm >= 0 && sm <= 59;
    const okEndMin = !Number.isNaN(em) && em >= 0 && em <= 59;

    const okStart = sh24 !== null && okStartMin;
    const okEnd = eh24 !== null && okEndMin;

    return okTitle && okDate && okStart && okEnd;
  }, [title, selectedDate, startHour, startMinute, startAmPm, endHour, endMinute, endAmPm]);

  function resetForm() {
    setTitle('');
    setDescription('');
    setLocation('');
    setIsPrivate(false);
    setIncludeAllMembers(false);
    setInvitedUserIds('');
    setSelectedDate(null);
    setStartHour('');
    setStartMinute('');
    setStartAmPm('AM');
    setEndHour('');
    setEndMinute('');
    setEndAmPm('PM');
    setFormError(null);
  }

  async function handleCreateEvent() {
    if (!canSubmit || formLoading) return;
    setFormLoading(true);
    setFormError(null);

    try {
      const sh24 = to24Hour(startHour, startAmPm);
      const eh24 = to24Hour(endHour, endAmPm);

      if (sh24 === null || eh24 === null) {
        setFormError('Please provide valid start and end times.');
        setFormLoading(false);
        return;
      }

      const sm = Math.max(0, Math.min(59, parseInt(startMinute, 10) || 0));
      const em = Math.max(0, Math.min(59, parseInt(endMinute, 10) || 0));
      const [Y, M, D] = selectedDate.split('-').map((n) => parseInt(n, 10));

      const startTime = new Date(Y, M - 1, D, sh24, sm).getTime();
      const endTime = new Date(Y, M - 1, D, eh24, em).getTime();
      const eventDate = new Date(Y, M - 1, D).getTime();

      // From direct member selection:
    let finalInvites = [...selectedMembers];

 selectedGroups.forEach(groupId => {
  const group = groups.find(g => g.groupId === groupId);
  console.log("Selected group object:", group);
  if (group && Array.isArray(group.memberIds)) {
    finalInvites.push(...group.memberIds);
  }
});

    // Remove duplicates:
    finalInvites = [...new Set(finalInvites)];


      if (endTime <= startTime) {
        setFormError('End time must be after start time.');
        setFormLoading(false);
        return;
      }

      const newEvent = {
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        private: isPrivate,
        includeAllMembers,
        invitedUserIds: finalInvites,
        date: eventDate,
        startTime,
        endTime,
        createdAt: Date.now(),
        cioID: cioId,
        creatorId: user?.id,
      };

      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };

      const res = await fetch('http://127.0.0.1:3000/api/events', {
        method: 'POST',
        headers,
        body: JSON.stringify(newEvent),
      });

      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        throw new Error(`Failed to create event: ${res.status} ${txt}`);
      }

      await res.json();
      resetForm();
      onClose?.();
      onEventCreated?.();
    } catch (err) {
      console.error('[CreateEvent] error:', err);
      setFormError('Failed to create event. Please try again.');
    } finally {
      setFormLoading(false);
    }
  }

  const filteredMembers = members.filter(m =>
  `${m.firstName} ${m.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
  m.email.toLowerCase().includes(searchQuery.toLowerCase())
);

  return (
    // This component only renders the inner overlay and card. The caller
    // can choose to wrap it in a <Modal> or render it inline (useful on web).
    <>
      {/* Backdrop */}
      <Pressable style={styles.backdrop} onPress={onClose}>
        {/* Inner pressable to prevent backdrop close when tapping inside card */}
        <Pressable onPress={() => {}} style={{ width: '100%' }}>
          <Animated.View style={[styles.cardWrap, { transform: [{ scale }], opacity }]}>
            {/* Header */}
            <View style={styles.headerGrad}>
              <View style={styles.headerRow}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>New event</Text>
                </View>
                <Text style={styles.headerTitle}>Create an event</Text>
              </View>
              <Text style={styles.headerSub}>
                Share the what, where, and when.
              </Text>
              <TouchableOpacity style={styles.closePill} onPress={onClose}>
                <Text style={styles.closePillText}>Close</Text>
              </TouchableOpacity>
            </View>

            {/* Content */}
            <ScrollView
              style={styles.contentScroll}
              contentContainerStyle={{ paddingBottom: 18 }}
              showsVerticalScrollIndicator={false}
            >
              {/* Section: Basics */}
              <Text style={styles.sectionLabel}>Event basics</Text>

              <Text style={styles.label}>Title</Text>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g., HackUVA Info Session"
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={description}
                onChangeText={setDescription}
                placeholder="What is this about?"
                multiline
              />

              <Text style={styles.label}>Location</Text>
              <TextInput
                style={styles.input}
                value={location}
                onChangeText={setLocation}
                placeholder="e.g., Rice Hall 130 / Zoom"
              />

              {/* Section: Privacy */}
              <Text style={[styles.sectionLabel, { marginTop: 14 }]}>Visibility & invites</Text>

              <View style={styles.pillRow}>
                <View style={styles.pill}>
                  <Text style={styles.pillIcon}>{isPrivate ? '🔒' : '🌐'}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pillText}>{isPrivate ? 'Private event' : 'Public event'}</Text>
                    <Text style={styles.pillSub}>
                      {isPrivate
                        ? 'Only invited members will see and RSVP.'
                        : 'Visible to students browsing public events.'}
                    </Text>
                  </View>
                  <Switch style={{ marginLeft: 8 }} value={isPrivate} onValueChange={setIsPrivate} />
                </View>

                {isPrivate && (
                  <View style={styles.pill}>
                    <Text style={styles.pillIcon}>👥</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pillText}>Include all members</Text>
                      <Text style={styles.pillSub}>
                        Add everyone in this CIO automatically. Turn off to invite specific users.
                      </Text>
                    </View>
                    <Switch
                      style={{ marginLeft: 8 }}
                      value={includeAllMembers}
                      onValueChange={setIncludeAllMembers}
                    />
                  </View>
                )}
              </View>

              {isPrivate && !includeAllMembers && (
  <>
    {/* Search Bar */}
    <Text style={styles.label}>Search members</Text>
    <TextInput
      style={styles.input}
      value={searchQuery}
      onChangeText={setSearchQuery}
      placeholder="Search by name or email"
    />

    {/* Members List */}
    <Text style={[styles.sectionLabel, { marginTop: 12 }]}>Select Members</Text>
    <View style={{ maxHeight: 200, borderWidth: 1, borderColor: BORDER, borderRadius: 12 }}>
      <ScrollView style={{ padding: 10 }}>
        {filteredMembers.map(member => {
          const isSelected = selectedMembers.includes(member.userId);
          return (
            <TouchableOpacity
              key={member.userId}
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6 }}
              onPress={() => {
                setSelectedMembers(prev =>
                  isSelected
                    ? prev.filter(id => id !== member.userId)
                    : [...prev, member.userId]
                );
              }}
            >
              <View style={{
                width: 20,
                height: 20,
                borderWidth: 1,
                borderColor: '#888',
                borderRadius: 4,
                marginRight: 10,
                backgroundColor: isSelected ? BRAND : 'transparent'
              }} />
              <Text>{member.firstName} {member.lastName} ({member.email})</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>

    {/* Groups List */}
    <Text style={[styles.sectionLabel, { marginTop: 14 }]}>Select Groups</Text>
    <View style={{ maxHeight: 160, borderWidth: 1, borderColor: BORDER, borderRadius: 12 }}>
      <ScrollView style={{ padding: 10 }}>
        {groups.map(group => {
          const isSelected = selectedGroups.includes(group.groupId);
          return (
            <TouchableOpacity
              key={group.groupId}
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6 }}
              onPress={() => {
                setSelectedGroups(prev =>
                  isSelected
                    ? prev.filter(id => id !== group.groupId)
                    : [...prev, group.groupId]
                );
              }}
            >
              <View style={{
                width: 20,
                height: 20,
                borderWidth: 1,
                borderColor: '#888',
                borderRadius: 4,
                marginRight: 10,
                backgroundColor: isSelected ? ACCENT : 'transparent'
              }} />
              <Text>{group.name}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  </>
)}

              {/* Section: Date & time */}
              <Text style={[styles.sectionLabel, { marginTop: 16 }]}>Date & time</Text>

              <Text style={[styles.label, { marginBottom: 8 }]}>Select date</Text>
              <View style={styles.calendarWrap}>
                <Calendar
                  onDayPress={(d) => setSelectedDate(d.dateString)}
                  markedDates={
                    selectedDate
                      ? { [selectedDate]: { selected: true, selectedColor: ACCENT } }
                      : {}
                  }
                  theme={{
                    todayTextColor: ACCENT,
                    arrowColor: BRAND,
                    selectedDayBackgroundColor: ACCENT,
                    selectedDayTextColor: '#fff',
                    textSectionTitleColor: TEXT_MUTED,
                    monthTextColor: BRAND,
                  }}
                />
              </View>

              {/* Time inputs */}
              <Text style={[styles.label, { marginTop: 16 }]}>Start time</Text>
              <View style={[styles.rowBetween, { gap: 12 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.smallLabel}>Hour (1–12)</Text>
                  <TextInput
                    style={styles.input}
                    value={startHour}
                    onChangeText={setStartHour}
                    placeholder="HH"
                    keyboardType="numeric"
                    maxLength={2}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.smallLabel}>Minute (0–59)</Text>
                  <TextInput
                    style={styles.input}
                    value={startMinute}
                    onChangeText={setStartMinute}
                    placeholder="MM"
                    keyboardType="numeric"
                    maxLength={2}
                  />
                </View>
                <View style={{ flex: 0.7 }}>
                  <Text style={styles.smallLabel}>AM / PM</Text>
                  <View style={styles.amPmContainer}>
                    <TouchableOpacity
                      style={[styles.amPmBtn, startAmPm === 'AM' && styles.amPmBtnActive]}
                      onPress={() => setStartAmPm('AM')}
                    >
                      <Text style={[styles.amPmText, startAmPm === 'AM' && styles.amPmTextActive]}>
                        AM
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.amPmBtn, startAmPm === 'PM' && styles.amPmBtnActive]}
                      onPress={() => setStartAmPm('PM')}
                    >
                      <Text style={[styles.amPmText, startAmPm === 'PM' && styles.amPmTextActive]}>
                        PM
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              <Text style={[styles.label, { marginTop: 16 }]}>End time</Text>
              <View style={[styles.rowBetween, { gap: 12 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.smallLabel}>Hour (1–12)</Text>
                  <TextInput
                    style={styles.input}
                    value={endHour}
                    onChangeText={setEndHour}
                    placeholder="HH"
                    keyboardType="numeric"
                    maxLength={2}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.smallLabel}>Minute (0–59)</Text>
                  <TextInput
                    style={styles.input}
                    value={endMinute}
                    onChangeText={setEndMinute}
                    placeholder="MM"
                    keyboardType="numeric"
                    maxLength={2}
                  />
                </View>
                <View style={{ flex: 0.7 }}>
                  <Text style={styles.smallLabel}>AM / PM</Text>
                  <View style={styles.amPmContainer}>
                    <TouchableOpacity
                      style={[styles.amPmBtn, endAmPm === 'AM' && styles.amPmBtnActive]}
                      onPress={() => setEndAmPm('AM')}
                    >
                      <Text style={[styles.amPmText, endAmPm === 'AM' && styles.amPmTextActive]}>
                        AM
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.amPmBtn, endAmPm === 'PM' && styles.amPmBtnActive]}
                      onPress={() => setEndAmPm('PM')}
                    >
                      <Text style={[styles.amPmText, endAmPm === 'PM' && styles.amPmTextActive]}>
                        PM
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {formError ? <Text style={styles.formError}>{formError}</Text> : null}

              {/* Actions */}
              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.cancelBtn]}
                  onPress={onClose}
                  disabled={formLoading}
                >
                  <Text style={[styles.actionText, { color: NAVY }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.postBtn, !canSubmit && { opacity: 0.6 }]}
                  onPress={handleCreateEvent}
                  disabled={formLoading || !canSubmit}
                >
                  <Text style={styles.actionText}>
                    {formLoading ? 'Posting…' : 'Post event'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </Animated.View>
        </Pressable>
      </Pressable>
    </>
  );
}

// Default export keeps previous behaviour: wrap content in a Modal so native apps continue to use RN modal semantics.
export default function AddEventModal(props) {
  const { visible, onClose } = props;
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <CreateEventModalContent {...props} />
    </Modal>
  );
}

/* ===== Styles ===== */
const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },

  cardWrap: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 720,
    maxHeight: Platform.OS === 'web' ? 640 : 640,
    backgroundColor: CARD,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.9)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },

  /* Header */
  headerGrad: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: BRAND,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: {
    backgroundColor: '#FDE68A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  badgeText: { color: '#7C2D12', fontWeight: '800', fontSize: 12, letterSpacing: 0.3 },
  headerTitle: { color: '#fff', fontWeight: '900', fontSize: 18 },
  headerSub: { color: 'rgba(255,255,255,0.86)', marginTop: 4, fontSize: 12, maxWidth: 400 },
  closePill: {
    position: 'absolute',
    top: 12,
    right: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: NAVY,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  closePillText: { color: '#fff', fontWeight: '800' },

  contentScroll: { paddingHorizontal: 18, paddingVertical: 14, backgroundColor: '#F8FAFC' },

  /* Inputs */
  sectionLabel: {
    color: TEXT_MUTED,
    fontWeight: '800',
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  label: {
    color: TEXT_MUTED,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginTop: 10,
    marginBottom: 4,
    fontSize: 12,
  },
  smallLabel: {
    color: TEXT_MUTED,
    fontWeight: '700',
    fontSize: 11,
    marginBottom: 4,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  textArea: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  helperText: {
    marginTop: 4,
    fontSize: 11,
    color: TEXT_MUTED,
  },

  pillRow: { flexDirection: 'column', gap: 8, marginTop: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  pillIcon: { marginRight: 8, fontSize: 14 },
  pillText: { color: TEXT_DARK, fontWeight: '700' },
  pillSub: { color: TEXT_MUTED, fontSize: 11, marginTop: 2 },

  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },

  /* Calendar */
  calendarWrap: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: 'hidden',
    backgroundColor: '#FFF',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },

  formError: {
    color: RED,
    marginTop: 12,
    fontWeight: '800',
  },

  /* Footer Actions */
  actionsRow: {
    marginTop: 18,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  actionBtn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    minWidth: 130,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: '#E5E7EB',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  postBtn: {
    backgroundColor: ACCENT,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  actionText: { color: '#fff', fontWeight: '800' },

  amPmContainer: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 4,
  },
  amPmBtn: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  amPmBtnActive: {
    backgroundColor: BRAND,
    borderColor: BRAND,
  },
  amPmText: {
    color: TEXT_DARK,
    fontWeight: '700',
    fontSize: 14,
  },
  amPmTextActive: {
    color: '#fff',
  },
});
