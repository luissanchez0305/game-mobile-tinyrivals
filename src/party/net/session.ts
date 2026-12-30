import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Seat } from './api';

const NAME = 'party.name';
const SEAT = 'party.seat';
/** The database forgets rooms after six quiet hours. */
const KEEP_MS = 6 * 3_600_000;

async function read(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}
export const loadName = async () => (await read(NAME)) ?? '';
export const saveName = (name: string) => AsyncStorage.setItem(NAME, name).catch(() => {});

/** The seat outlives the app, so a phone that restarts gets the same hand back. */
export async function loadSeat(): Promise<Seat | null> {
  try {
    const saved = JSON.parse((await read(SEAT)) ?? 'null') as (Seat & { at: number }) | null;
    return saved && Date.now() - saved.at < KEEP_MS ? { code: saved.code, token: saved.token, id: saved.id } : null;
  } catch {
    return null;
  }
}
export const saveSeat = (seat: Seat) => AsyncStorage.setItem(SEAT, JSON.stringify({ ...seat, at: Date.now() })).catch(() => {});
export const forgetSeat = () => AsyncStorage.removeItem(SEAT).catch(() => {});
