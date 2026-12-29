import type { Player } from '../logic/types';

export const INK = '#1C1A24';
export const SUN = '#FFC933';
export const PAPER = '#FFFFFF';
export const DISPLAY = 'LilitaOne_400Regular';
export const BODY = 'Nunito_700Bold';

export const PLAYERS: Record<Player, { name: string; color: string; dark: string; light: string }> = {
  0: { name: 'Red', color: '#F9423A', dark: '#B3201C', light: '#FFB199' },
  1: { name: 'Blue', color: '#1E9BF0', dark: '#0B5FA5', light: '#A9E2FF' },
};
export const RAINBOW = ['#FF3B5C', '#FF9F1C', '#FFE14D', '#3DDC84', '#25C5FF', '#A66BFF'] as const;
