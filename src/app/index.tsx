import { router } from 'expo-router';
import { HomeScreen } from '../ui/HomeScreen';

export default function Index() {
  return (
    <HomeScreen
      onOpen={(id) => router.push({ pathname: '/game/[id]', params: { id } })}
      onDoor={(door) => {
        if (door.to === 'join') router.push('/party/join');
        else if (door.to === 'host') router.push({ pathname: '/party/host', params: door.game ? { game: door.game } : {} });
        else router.push({ pathname: '/party/[code]', params: { code: door.code } });
      }}
    />
  );
}
