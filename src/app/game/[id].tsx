import { Redirect, useLocalSearchParams } from 'expo-router';
import { findGame } from '../../games/registry';
import { GameScreen } from '../../ui/GameScreen';
import { goHome } from '../../ui/goHome';

export default function GameRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const game = findGame(id);
  if (!game) return <Redirect href="/" />;
  return <GameScreen game={game} onExit={goHome} />;
}
