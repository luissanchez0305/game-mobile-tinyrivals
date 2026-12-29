import type { ComponentType } from 'react';
import type { Player, Winner } from '../logic/types';

export interface GameProps {
  /** Space the game may use, in points. */
  width: number;
  height: number;
  /** Who moves first. Alternates every round. */
  starter: Player;
  /** Highlights the active player in the header; null when both play at once. */
  onTurn: (player: Player | null) => void;
  /** Call exactly once, when the round is decided. */
  onFinish: (winner: Winner) => void;
}

export interface GameDef {
  id: string;
  title: string;
  tagline: string;
  rules: string[];
  /** Tile colour in the menu. */
  color: string;
  edge: string;
  /** Background behind the game, and the text colour that reads on it. */
  stage: string;
  onStage: string;
  /** Pause before the result card, so a winning move can be seen. */
  resultDelay?: number;
  Art: ComponentType<{ size: number }>;
  Game: ComponentType<GameProps>;
}
