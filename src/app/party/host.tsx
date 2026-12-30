import { router, useLocalSearchParams } from 'expo-router';
import { isPartyGame } from '../../party/games/registry';
import { HostScreen } from '../../party/ui/HostScreen';
import { goHome } from '../../ui/goHome';

export default function HostRoute() {
  const { game } = useLocalSearchParams<{ game?: string }>();
  const wanted = isPartyGame(game) ? game : null;
  return <HostScreen game={wanted} onBack={goHome} onSeat={({ code }) => router.replace({ pathname: '/party/[code]', params: { code, ...(wanted ? { game: wanted } : null) } })} />;
}
