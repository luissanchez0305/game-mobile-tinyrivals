import { LilitaOne_400Regular } from '@expo-google-fonts/lilita-one/400Regular';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { useFonts } from 'expo-font';

/** True once fonts are usable, or have failed and the system font will do. */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts({ LilitaOne_400Regular, Nunito_700Bold });
  return loaded || error !== null;
}
