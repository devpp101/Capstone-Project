// frontend/app/Signup.jsx (or wherever this lives)
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { useRouter } from 'expo-router';

/* Theme */
const BRAND = '#232D4B';
const ACCENT = '#D67820';
const BG = '#eef1f5';
const CARD = '#ffffff';
const BORDER = '#E5E7EB';
const TEXT = '#0f172a';
const MUTED = '#6B7280';

export default function Signup() {
  const [firstName, setFirstName] = useState('');
  const [lastName,  setLastName]  = useState('');
  const [email,     setEmail]     = useState('');
  const [password,  setPassword]  = useState('');
  const [loading,   setLoading]   = useState(false);

  const { signup } = useAuth();
  const router = useRouter();

  // Enforce @virginia.edu emails
  const isUvaEmail = (val) => /^[^@\s]+@virginia\.edu$/i.test((val || '').trim());

  const handleSignup = async () => {
    if (!firstName || !lastName || !email || !password) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }

    if (!isUvaEmail(email)) {
      Alert.alert('Invalid email', 'You must sign up with your @virginia.edu email.');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Password too short', 'Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    console.log('[Signup] submitting…', { firstName, lastName, email });

    // Pass a default role in case backend expects it
    const result = await signup(firstName, lastName, email, password, 'member');

    setLoading(false);
    console.log('[Signup] result:', result);

    if (result?.success) {
      try {
        if (result.user) {
          router.replace('/(tabs)/Logged_In/Profile');
        } else {
          router.replace('/(tabs)/Logged_In/homepage');
        }
      } finally {
        Alert.alert('Success', 'Account created successfully!');
      }
    } else {
      const msg = result?.error || 'Failed to create account';
      Alert.alert('Signup Failed', msg);
    }
  };

  const emailInvalid = email.length > 0 && !isUvaEmail(email);
  const weakPassword = password.length > 0 && password.length < 6;

  const goToLogin = () => {
    // Adjust this route if your login screen lives somewhere else
    try {
      router.replace('/login');
    } catch {
      // graceful failure: do nothing
    }
  };

  return (
    <View style={styles.page}>
      <KeyboardAvoidingView
        style={styles.kb}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.eyebrow}>Create your account</Text>
            <Text style={styles.title}>Join HoosHub</Text>
            <Text style={styles.subtitle}>
              Sign up with your @virginia.edu email to explore CIOs, events, and announcements.
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            <View style={styles.inlineRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>First name</Text>
                <TextInput
                  placeholder="First name"
                  value={firstName}
                  onChangeText={setFirstName}
                  autoCapitalize="words"
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Last name</Text>
                <TextInput
                  placeholder="Last name"
                  value={lastName}
                  onChangeText={setLastName}
                  autoCapitalize="words"
                  style={styles.input}
                />
              </View>
            </View>

            <Text style={[styles.helperTop, { marginTop: 10 }]}>
              Use your official UVA email to access CIO features.
            </Text>
            <Text style={styles.label}>UVA email</Text>
            <TextInput
              placeholder="you@virginia.edu"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                styles.input,
                emailInvalid && { borderColor: '#DC2626', backgroundColor: '#FEF2F2' },
              ]}
            />
            {emailInvalid && (
              <Text style={styles.errorText}>
                Please enter a valid @virginia.edu email.
              </Text>
            )}

            <Text style={[styles.label, { marginTop: 12 }]}>Password</Text>
            <TextInput
              placeholder="At least 6 characters"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              style={[
                styles.input,
                weakPassword && { borderColor: '#F97316', backgroundColor: '#FFFBEB' },
              ]}
            />
            <Text style={styles.helperText}>
              Use at least 6 characters. A mix of letters, numbers, and symbols is recommended.
            </Text>

            <TouchableOpacity
              style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
              onPress={handleSignup}
              disabled={loading}
              activeOpacity={0.9}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryBtnText}>Create account</Text>
              )}
            </TouchableOpacity>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Already have an account?</Text>
              <TouchableOpacity onPress={goToLogin} activeOpacity={0.8}>
                <Text style={styles.footerLink}>Sign in</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: BG,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  kb: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: CARD,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 22,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  header: {
    marginBottom: 18,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: MUTED,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: TEXT,
    marginTop: 4,
  },
  subtitle: {
    fontSize: 13,
    color: MUTED,
    marginTop: 6,
    lineHeight: 18,
  },

  form: {
    marginTop: 8,
  },
  inlineRow: {
    flexDirection: 'row',
    gap: 10,
  },
  label: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    color: MUTED,
    marginBottom: 6,
    marginTop: 6,
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
  },
  helperTop: {
    fontSize: 11,
    color: MUTED,
    marginBottom: 4,
  },
  helperText: {
    fontSize: 11,
    color: MUTED,
    marginTop: 4,
  },
  errorText: {
    fontSize: 11,
    color: '#B91C1C',
    marginTop: 4,
  },

  primaryBtn: {
    marginTop: 18,
    backgroundColor: ACCENT,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },

  footerRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 6,
  },
  footerText: {
    fontSize: 13,
    color: MUTED,
  },
  footerLink: {
    fontSize: 13,
    color: BRAND,
    fontWeight: '700',
  },
});
