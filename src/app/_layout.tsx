import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { MonetizationProvider } from '../monetization';
import { SUN } from '../ui/theme';
import { useAppFonts } from '../ui/useAppFonts';

export default function Layout() {
  if (!useAppFonts()) return null;
  return (
    <MonetizationProvider>
      <StatusBar style="auto" />
      {/* Swiping back is off: it would fire while steering, dragging a mallet or tapping near the edge. */}
      <Stack screenOptions={{ headerShown: false, gestureEnabled: false, contentStyle: { backgroundColor: SUN } }} />
    </MonetizationProvider>
  );
}
