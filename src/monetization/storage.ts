import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'adFree';
/** The purchase is remembered on the device so it still counts offline. */
export async function loadAdFree(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === '1';
  } catch {
    return false;
  }
}
export async function saveAdFree(): Promise<void> {
  await AsyncStorage.setItem(KEY, '1').catch(() => {});
}
