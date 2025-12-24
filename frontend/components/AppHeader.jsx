import React from 'react';
import { View, Text, Image, StyleSheet, Platform } from 'react-native';

const UVA_LOGO_URI = 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/59/Virginia_Cavaliers_logo.svg/512px-Virginia_Cavaliers_logo.svg.png';

export default function AppHeader() {
  return (
    <View style={styles.wrapper}>
      <View style={styles.container}>
        <Text style={styles.title}>Hoos Clubs</Text>
        <Image source={{ uri: UVA_LOGO_URI }} style={styles.logo} resizeMode="contain" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: '#232D4B',
    paddingTop: Platform.select({ ios: 20, android: 24, default: 16 }),
    paddingBottom: 12,
    paddingHorizontal: 20,
  },
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    color: '#ffffff',
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  logo: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 48,
    height: 48,
  },
});
