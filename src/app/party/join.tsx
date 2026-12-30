import { router } from 'expo-router';
import { JoinScreen } from '../../party/ui/JoinScreen';
import { goHome } from '../../ui/goHome';

export default function JoinRoute() {
  return <JoinScreen onBack={goHome} onCode={(code) => router.replace({ pathname: '/party/[code]', params: { code } })} />;
}
