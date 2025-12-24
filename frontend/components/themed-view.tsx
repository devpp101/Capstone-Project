import { View, type ViewProps, StyleSheet } from 'react-native';

import { useThemeColor } from '@/hooks/use-theme-color';

export type ThemedViewProps = ViewProps & {
  lightColor?: string;
  darkColor?: string;
};

export function ThemedView({ style, lightColor, darkColor, ...otherProps }: ThemedViewProps) {
  const backgroundColor = useThemeColor({ light: lightColor, dark: darkColor }, 'background');

  // Ensure style is flattened to a plain object to avoid nested arrays being forwarded to web DOM
  const finalStyle = StyleSheet.flatten([{ backgroundColor }, style]);

  return <View style={finalStyle} {...otherProps} />;
}
