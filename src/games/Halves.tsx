import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { Player } from '../logic/types';
import { PLAYERS } from '../ui/theme';
import { TapZone } from '../ui/TapZone';

/** Two giant buttons, one per player, with the far one turned to face them. */
export function Halves({ onTap, color, label, children }: { onTap: (p: Player) => void; color: (p: Player) => string; label: string; children: (p: Player) => ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      {([1, 0] as const).map((p) => (
        <TapZone key={p} label={`${PLAYERS[p].name}: ${label}`} onTap={() => onTap(p)} style={{ flex: 1, backgroundColor: color(p), alignItems: 'center', justifyContent: 'center', padding: 20, transform: [{ rotate: p === 1 ? '180deg' : '0deg' }] }}>
          {children(p)}
        </TapZone>
      ))}
    </View>
  );
}
