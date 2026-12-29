import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { DISPLAY, INK } from './theme';

interface Props {
  onPress: () => void;
  label: string;
  color: string;
  edge: string;
  textColor?: string;
  disabled?: boolean;
  size?: number;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Chunky button that sinks into its own edge when pressed. */
export function ToyButton({ onPress, label, color, edge, textColor = INK, disabled, size = 20, icon, style }: Props) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} style={[{ opacity: disabled ? 0.45 : 1 }, style]}>
      {({ pressed }) => (
        <View style={[styles.edge, { backgroundColor: edge }]}>
          <View style={[styles.face, { backgroundColor: color, transform: [{ translateY: pressed ? 0 : -5 }] }]}>
            {icon}
            <Text style={{ fontFamily: DISPLAY, fontSize: size, color: textColor, textAlign: 'center' }}>{label}</Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  edge: { borderRadius: 18, marginTop: 5 },
  face: { minHeight: 48, borderRadius: 18, paddingHorizontal: 20, paddingVertical: 10, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
});
