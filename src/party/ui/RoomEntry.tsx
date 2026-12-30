import { useEffect, useState } from 'react';
import { SUN } from '../../ui/theme';
import type { PartyGameId } from '../logic/room';
import type { Seat } from '../net/api';
import { PARTY_SERVER } from '../net/config';
import { loadSeat } from '../net/session';
import { Frame } from './Frame';
import { NameForm } from './NameForm';
import { RoomScreen } from './RoomScreen';

/** Goes straight to the room when this phone already has a seat there. Otherwise it asks for a name first. */
export function RoomEntry({ code, wanted, onExit }: { code: string; wanted: PartyGameId | null; onExit: () => void }) {
  const [seat, setSeat] = useState<Seat | null | undefined>(undefined);
  useEffect(() => {
    let on = true;
    void loadSeat().then((s) => on && setSeat(s?.code === code ? s : null));
    return () => {
      on = false;
    };
  }, [code]);
  if (seat && PARTY_SERVER) return <RoomScreen key={seat.token} seat={seat} wanted={wanted} onExit={onExit} />;
  return (
    <Frame title="Join a room" onBack={onExit} backLabel="Back to all games" stage={SUN}>
      {seat === undefined ? null : <NameForm title={`Room ${code}`} action="Join" onSubmit={(api, name) => api.join(code, name, null)} onSeat={setSeat} />}
    </Frame>
  );
}
