import React, { useEffect } from 'react';
import { View, Text, Modal, Pressable, TouchableOpacity, TextInput, StyleSheet, Platform } from 'react-native';

/**
 * Minimal admin event modal. Purposefully simple so we can guarantee visibility on web.
 * Props: visible, onClose, cioId, onEventCreated
 */
export default function AdminCreateEventModal({ visible, onClose, cioId, onEventCreated }) {
  if (!visible) return null;

  const content = (
    <View style={styles.backdrop} pointerEvents="auto">
      <View style={styles.card}>
        <Text style={styles.title}>Admin: Create Event</Text>
        <Text style={styles.sub}>CIO id: {String(cioId)}</Text>

        <TextInput placeholder="Event title" style={styles.input} />
        <TextInput placeholder="Optional description" style={[styles.input, { minHeight: 80 }]} multiline />

        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
          <TouchableOpacity onPress={onClose} style={[styles.btn, { backgroundColor: '#6B7280' }]}>
            <Text style={styles.btnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              try {
                console.log('[AdminCreateEventModal] submit (mock) for cioId=', cioId);
              } catch (e) {}
              onEventCreated?.();
              onClose?.();
            }}
            style={[styles.btn, { backgroundColor: '#2563EB' }]}
          >
            <Text style={[styles.btnText, { color: '#fff' }]}>Post event</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  // On web, mount into document.body via portal for reliable stacking.
  if (Platform.OS === 'web') {
    try {
      // lazy require react-dom to avoid native bundling issues
      // eslint-disable-next-line global-require
      const ReactDOM = require('react-dom');
      let container = document.getElementById('admin-event-modal-root');
      if (!container) {
        container = document.createElement('div');
        container.id = 'admin-event-modal-root';
        // ensure it's on top
        container.style.position = 'relative';
        document.body.appendChild(container);
      }
      return ReactDOM.createPortal(content, container);
    } catch (e) {
      console.warn('[AdminCreateEventModal] portal failed, rendering inline', e && e.message);
      return content;
    }
  }

  // For native, wrap in Modal to preserve RN semantics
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
  btn: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8 },
  btnText: { color: '#fff', fontWeight: '800' },
});
