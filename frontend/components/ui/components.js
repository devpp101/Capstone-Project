import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { palette, radius, shadow, spacing, typography } from './theme';

export function Card({ style, children, padded = true }) {
  return (
    <View style={[styles.card, padded && { padding: spacing(4) }, style]}>{children}</View>
  );
}

export function SectionHeader({ title, action, subtitle }) {
  return (
    <View style={styles.sectionHead}>
      <View style={{ flex: 1 }}>
        <Text style={[typography.h1, { color: palette.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.muted, { marginTop: spacing(1) }]}>{subtitle}</Text> : null}
      </View>
      {action || null}
    </View>
  );
}

export function Button({ children, onPress, kind = 'primary', disabled, style }) {
  const kindStyle =
    kind === 'primary' ? styles.btnPrimary :
    kind === 'accent'  ? styles.btnAccent  :
    kind === 'ghost'   ? styles.btnGhost   : styles.btnPrimary;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.9}
      style={[styles.btnBase, kindStyle, disabled && { opacity: 0.6 }, style]}
    >
      <Text style={styles.btnText}>{children}</Text>
    </TouchableOpacity>
  );
}

export function Chip({ children, active, onPress, style }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      style={[
        styles.chip,
        active && { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
        style,
      ]}
    >
      <Text style={[styles.chipText, active && { color: '#065F46' }]}>{children}</Text>
    </TouchableOpacity>
  );
}

export function Stat({ value, label, style }) {
  return (
    <View style={[styles.stat, style]}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function Empty({ title = 'Nothing here yet', subtitle }) {
  return (
    <Card style={{ alignItems: 'center' }}>
      <Text style={[typography.h2, { color: palette.text }]}>{title}</Text>
      {subtitle ? <Text style={[styles.muted, { marginTop: spacing(2), textAlign: 'center' }]}>{subtitle}</Text> : null}
    </Card>
  );
}

export function Loading({ label = 'Loading…' }) {
  return (
    <Card style={{ alignItems: 'center' }}>
      <ActivityIndicator color={palette.brand} />
      <Text style={[styles.muted, { marginTop: spacing(2) }]}>{label}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    ...shadow.card,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing(2),
    marginBottom: spacing(2),
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  btnBase: {
    paddingHorizontal: spacing(4),
    paddingVertical: spacing(3),
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 120,
  },
  btnPrimary: { backgroundColor: palette.brand },
  btnAccent:  { backgroundColor: palette.brandAccent },
  btnGhost:   { backgroundColor: '#E5E7EB' },
  btnText:    { color: '#fff', fontWeight: '700' },
  chip: {
    backgroundColor: '#F3F4F6',
    borderColor: palette.border,
    borderWidth: 1,
    paddingHorizontal: spacing(3),
    paddingVertical: spacing(2),
    borderRadius: radius.pill,
  },
  chipText: { color: palette.text, fontWeight: '800' },
  stat: {
    minWidth: 180,
    paddingVertical: spacing(3),
    paddingHorizontal: spacing(4),
    backgroundColor: '#F8FAFC',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: { fontSize: 28, fontWeight: '900', color: palette.text, marginBottom: spacing(1) },
  statLabel: { color: palette.muted, fontWeight: '700' },
  muted: { color: palette.muted },
});