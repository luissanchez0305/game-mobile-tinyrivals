import { Redirect, useLocalSearchParams } from 'expo-router';
import { isPartyGame } from '../../party/games/registry';
import { cleanCode, isCode } from '../../party/logic/invite';
import { RoomEntry } from '../../party/ui/RoomEntry';
import { goHome } from '../../ui/goHome';

/** Also where the link in the QR code leads, when it is scanned with the phone's own camera app. */
export default function RoomRoute() {
  const params = useLocalSearchParams<{ code: string; game?: string }>();
  const code = cleanCode(params.code ?? '');
  if (!isCode(code)) return <Redirect href="/party/join" />;
  return <RoomEntry key={code} code={code} wanted={isPartyGame(params.game) ? params.game : null} onExit={goHome} />;
}
