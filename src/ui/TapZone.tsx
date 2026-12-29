import type { ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Reacts the moment a finger lands, for both players at once. Pressable cannot do this:
 * React Native gives the responder to one view at a time, so a second player's tap would be lost.
 */
export function TapZone(props: { onTap: () => void; label: string; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const handlers = Platform.OS === 'web' ? { onPointerDown: props.onTap } : { onTouchStart: props.onTap };
  return (
    <View
      {...handlers}
      accessible
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={props.onTap}
      style={props.style}
    >
      {props.children}
    </View>
  );
}
