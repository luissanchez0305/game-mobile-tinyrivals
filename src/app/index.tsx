import { router } from 'expo-router';
import { HomeScreen } from '../ui/HomeScreen';

export default function Index() {
  return <HomeScreen onOpen={(id) => router.push({ pathname: '/game/[id]', params: { id } })} />;
}
