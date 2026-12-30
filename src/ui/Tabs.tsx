import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DISPLAY, INK } from './theme';

export interface TabItem<K extends string> {
  key: K;
  label: string;
  /** A dot that says something is waiting there. */
  alert?: boolean;
}
/** Two or more views, one at a time. */
export function Tabs<K extends string>({ items, value, onChange }: { items: readonly TabItem<K>[]; value: K; onChange: (key: K) => void }) {
  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {items.map((t) => {
        const on = t.key === value;
        return (
          <Pressable key={t.key} onPress={() => onChange(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.alert ? `${t.label}, your turn` : t.label} style={[styles.tab, on && styles.on]}>
            <Text style={[styles.text, { color: on ? INK : '#fff' }]} numberOfLines={1}>{t.label}</Text>
            {t.alert ? <View style={styles.dot} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: INK, borderRadius: 24, padding: 4, gap: 4 },
  tab: { flex: 1, minHeight: 44, borderRadius: 20, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  on: { backgroundColor: '#fff' },
  text: { fontFamily: DISPLAY, fontSize: 18 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#F9423A', borderWidth: 2, borderColor: '#fff' },
});
