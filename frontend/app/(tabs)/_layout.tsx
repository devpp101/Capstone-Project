import React, { useMemo } from 'react';
import { Tabs, useRouter, usePathname } from 'expo-router';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { HapticTab } from '@/components/haptic-tab';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '../../contexts/AuthContext';

function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, user, logout, isAdmin } = useAuth();
  const navItems = useMemo(() => {
    if (isAuthenticated) {
        const base = [
        { label: 'Home', href: '/(tabs)/Logged_In/homepage' },
        { label: 'CIOs', href: '/(tabs)/Logged_In/CIOs' },
        { label: 'Public Events', href: '/(tabs)/Logged_In/Events' },
        { label: 'Profile', href: '/(tabs)/Logged_In/Profile' },
      ];
      if (isAdmin) base.push({ label: 'Admin', href: '/(tabs)/Logged_In/admintools' });
      return base;
    }

    // Not authenticated: hide Home and Explore tabs
    return [];
  }, [isAuthenticated]);

  const visibleNavItems = isAuthenticated
    ? navItems
    : navItems.filter(item => !['Home', 'Explore'].includes(item.label));
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPop = (e: PopStateEvent) => console.log('[nav] popstate', window.location.pathname, e);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  
  return (
    <View style={styles.header}>
      {/* Debug: log popstate events to help trace back-button navigation */}
      {typeof window !== 'undefined' ? (
        <View style={{ display: 'none' }}>
          <script>
            {`(function(){ window.addEventListener('popstate', function(e){ console.log('[nav] popstate', location.pathname, e); }); })()`}
          </script>
        </View>
      ) : null}
      {/* Brand */}
      <TouchableOpacity
        onPress={() => router.push(isAuthenticated ? '/(tabs)/Logged_In/homepage' : '/')}
      >
        {/* CHANGED: brand text Blue2 -> HoosHub */}
        <Text style={styles.brand}>HoosHub</Text> {/* CHANGED */}
      </TouchableOpacity>

      {/* Tabs */}
      <View style={styles.navTabs}>
        {visibleNavItems.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
          return (
            <TouchableOpacity
              key={item.href}
              style={active ? [styles.tabBtn, styles.tabBtnActive] : styles.tabBtn}
              onPress={() => router.push(item.href as any)}
            >
              <Text style={active ? [styles.tabText, styles.tabTextActive] : styles.tabText}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Right-side auth actions */}
      <View style={styles.rightActions}>
        {isAuthenticated ? (
          <>
            <Text style={styles.userText}>
              {user?.firstName} {user?.lastName}
            </Text>
            <TouchableOpacity style={[styles.actionBtn, styles.logoutBtn]} onPress={logout}>
              <Text style={styles.actionText}>Logout</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity
              style={[styles.actionBtn, styles.loginBtn]}
              onPress={() => router.push('/')}
            >
              <Text style={styles.actionText}>Login</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, styles.signupBtn]}
              onPress={() => router.push('/(tabs)/signup')}
            >
              <Text style={styles.actionText}>Sign Up</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

export default function TabLayout() {
  useColorScheme(); // kept if you theme later

  return (
    <Tabs
      screenOptions={{
        tabBarStyle: { display: 'none' }, // hide bottom bar
        headerShown: true,
        header: () => <TopNav />,        // custom top header
        tabBarButton: HapticTab,
      }}
    >
      {/* Public routes */}
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore' }} />
      <Tabs.Screen name="login" options={{ title: 'Login' }} />
      <Tabs.Screen name="signup" options={{ title: 'Sign-up' }} />

      {/* Auth routes */}
      <Tabs.Screen name="Logged_In/homepage" options={{ title: 'Home' }} />
      <Tabs.Screen name="Logged_In/CIOs" options={{ title: 'CIOs' }} />
      <Tabs.Screen name="Logged_In/Events" options={{ title: 'Public Events' }} />
      <Tabs.Screen name="Logged_In/Profile" options={{ title: 'Profile' }} />
      <Tabs.Screen name="Logged_In/admintools" options={{ title: 'Admin Tools' }} />
      <Tabs.Screen
        name="Logged_In/create_club"
        options={{ title: 'Create CIO', href: null }}
      />
    </Tabs>
  );
}

const NAV_BG = '#0f172a';
const NAV_ACCENT = '#232D4B';
const NAV_MUTED = '#94a3b8';
const BRAND = '#D67820';

const styles = StyleSheet.create({
  header: {
    width: '100%',
    backgroundColor: NAV_BG,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'web' ? 14 : 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    // gap is not supported on web via RN styles; using margins instead when needed
  },
  brand: {
    color: BRAND,
    fontWeight: '800',
    fontSize: 20,
    marginRight: 8,
  },
  navTabs: {
    flexDirection: 'row',
    // gap removed for web compatibility
    flex: 1,
  },
  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'transparent',
  },
  tabBtnActive: {
    backgroundColor: NAV_ACCENT,
  },
  tabText: {
    color: NAV_MUTED,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  tabTextActive: {
    color: '#ffffff',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    // gap removed for web compatibility
  },
  userText: {
    color: '#e5e7eb',
    fontWeight: '600',
    marginRight: 4,
  },
  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  loginBtn: { backgroundColor: NAV_ACCENT },
  signupBtn: { backgroundColor: BRAND },
  logoutBtn: { backgroundColor: '#374151' },
  actionText: { color: '#fff', fontWeight: '700' },
});